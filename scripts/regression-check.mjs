// AST-based regression checks for the Shelf app (see CLAUDE.md hard rules).
// Prints one line per violation; exits 1 if any. Run via regression-greps.sh.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createRequire } from 'node:module';

const APP = new URL('../app/', import.meta.url).pathname;
const require = createRequire(join(APP, 'package.json'));
const { parse } = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const ROOTS = ['App.js', 'screens', 'components', 'context', 'lib', 'navigation', 'hooks'];
const files = [];
const walk = (p) => {
  const s = statSync(p);
  if (s.isDirectory()) {
    if (p.endsWith('__tests__') || p.endsWith('node_modules')) return;
    for (const f of readdirSync(p)) walk(join(p, f));
  } else if (/\.(js|jsx|ts|tsx)$/.test(p)) files.push(p);
};
for (const r of ROOTS) { try { walk(join(APP, r)); } catch {} }

const out = [];
const report = (file, node, rule, msg) =>
  out.push(`${relative(join(APP, '..'), file)}:${node.loc.start.line}  [${rule}] ${msg}`);

const INT_FNS = new Set(['round', 'floor', 'ceil', 'trunc']);
const isIntSafe = (n) => {
  if (n.type === 'NumericLiteral') return Number.isInteger(n.value);
  if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' &&
      n.callee.object.name === 'Math' && INT_FNS.has(n.callee.property.name)) return true;
  if (n.type === 'BinaryExpression') {
    if (n.operator === '/' || n.operator === '*' || n.operator === '**' || n.operator === '%') return false;
    return isIntSafe(n.left) && isIntSafe(n.right);
  }
  if (n.type === 'UnaryExpression') return isIntSafe(n.argument);
  // identifiers, .length, plain calls: trust (can't know statically)
  return n.type === 'Identifier' || n.type === 'MemberExpression' || n.type === 'CallExpression';
};

const isComponentFn = (path) => {
  const n = path.node;
  let name = n.id?.name;
  if (!name && path.parentPath.isVariableDeclarator()) name = path.parentPath.node.id.name;
  if (!name && path.parentPath.isCallExpression()) { // memo(function X…) / forwardRef
    const d = path.parentPath.parentPath;
    if (d?.isVariableDeclarator()) name = d.node.id.name;
  }
  return !!name && /^[A-Z]/.test(name);
};

for (const file of files) {
  let ast;
  try {
    ast = parse(readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  } catch (e) { out.push(`${relative(join(APP, '..'), file)}  [parse] ${e.message}`); continue; }

  traverse(ast, {
    MemberExpression(p) {
      const n = p.node;
      // Skia.Path.Make().addCircle(...) etc.: SkPath has no mutators in Skia 2.x.
      const o = n.object;
      if (o.type === 'CallExpression' && o.callee.type === 'MemberExpression' &&
          o.callee.property.name === 'Make' && o.callee.object.type === 'MemberExpression' &&
          o.callee.object.object.name === 'Skia' && o.callee.object.property.name === 'Path')
        report(file, n, 'skia-path', `Skia.Path.Make().${n.property.name} — paths are immutable; use Skia.Path.Circle/Rect/... or Skia.PathBuilder`);
      if (n.object.name === 'AbortSignal' && (n.property.name === 'timeout' || n.property.value === 'timeout'))
        report(file, n, 'abort-timeout', 'bare AbortSignal.timeout — use AbortController + setTimeout');
    },
    JSXAttribute(p) {
      if (p.node.name.name !== 'accessibilityValue') return;
      const e = p.node.value?.expression;
      if (e?.type !== 'ObjectExpression') return;
      for (const prop of e.properties) {
        const k = prop.key?.name;
        if (['min', 'max', 'now'].includes(k) && !isIntSafe(prop.value))
          report(file, prop, 'a11y-int', `accessibilityValue.${k} may be non-integer — wrap in Math.round`);
      }
    },
    JSXOpeningElement(p) {
      let n = p.node.name;
      while (n.type === 'JSXMemberExpression') n = n.object;
      if (n.type !== 'JSXIdentifier' || !/^[A-Z]/.test(n.name)) return;
      if (!p.scope.hasBinding(n.name))
        report(file, p.node, 'missing-import', `<${n.name}> used but not imported/declared`);
    },
    CallExpression(p) {
      const c = p.node.callee;
      if (c.type !== 'Identifier' || !/^set[A-Z]/.test(c.name)) return;
      const b = p.scope.getBinding(c.name);
      if (!b || !b.path.isVariableDeclarator()) return;
      const init = b.path.node.init;
      if (!(init?.type === 'CallExpression' &&
            /^(useState|useReducer)$/.test(init.callee.name ?? init.callee.property?.name))) return;
      const fn = p.getFunctionParent();
      if (fn && fn === b.path.getFunctionParent() && isComponentFn(fn))
        report(file, p.node, 'setstate-render', `${c.name}() called during render`);
    },
  });
}

if (out.length) { console.log(out.join('\n')); process.exit(1); }
