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

// #rgb, #rrggbb, #rrggbbaa, rgb(...), rgba(...), hsl(...). Not matched: a bare
// '#' or a number after text ("facebook/react-native#47635" sits in a comment).
const HEX = '#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})';
const HARD_COLOR = new RegExp(`^\\s*${HEX}\\s*$|\\dpx[^'"]*\\s${HEX}\\b|\\b(?:rgba?|hsla?)\\(`, 'i');

const NAMED_COLOR = /^(white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|brown|cyan|magenta)$/i;
const isColorSlot = (p) => {
  const parent = p.parent;
  const key = parent.type === 'ObjectProperty' && parent.value === p.node ? parent.key.name ?? parent.key.value
    : parent.type === 'JSXAttribute' ? parent.name.name : null;
  return typeof key === 'string' && /colou?r$/i.test(key);
};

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

// Dev hooks (devHandle.*, globalThis.__shelfDev) only exist in dev builds.
// A use counts as guarded only on the branch where the guard holds:
//   if (devHandle) / devHandle && / devHandle ? use : ...   (positive test)
//   if (!devHandle) ... else use / !devHandle || use / !devHandle ? ... : use
//   an earlier `if (!devHandle) return` in an enclosing block.
const testText = (src, n) => (n ? src.slice(n.start, n.end) : '');
// Read the guard's structure, not its text, so `!devHandle && x` (which can
// be false while devHandle is null) is never taken for a guard.
//   1: when the test is TRUE, devHandle is set:  devHandle, devHandle && x, x && devHandle
//  -1: when the test is FALSE, devHandle is set: !devHandle, !devHandle || x, x || !devHandle
//   0: anything else (no guarantee either way)
const isDevId = (n) => n?.type === 'Identifier' && (n.name === 'devHandle' || n.name === '__DEV__');
const isPositive = (n) =>
  isDevId(n) || (n?.type === 'LogicalExpression' && n.operator === '&&' && (isPositive(n.left) || isPositive(n.right)));
const isNegative = (n) =>
  (n?.type === 'UnaryExpression' && n.operator === '!' && isDevId(n.argument)) ||
  (n?.type === 'LogicalExpression' && n.operator === '||' && (isNegative(n.left) || isNegative(n.right)));
const guardSign = (_src, test) => (isPositive(test) ? 1 : isNegative(test) ? -1 : 0);
const returnsEarly = (stmt) =>
  stmt.type === 'ReturnStatement' || !!stmt.body?.some?.((x) => x.type === 'ReturnStatement');
const isDevGuarded = (path, src) => {
  for (let p = path; p.parentPath; p = p.parentPath) {
    const parent = p.parentPath.node;
    if (parent.type === 'IfStatement' || parent.type === 'ConditionalExpression') {
      const sign = guardSign(src, parent.test);
      if ((sign === 1 && p.key === 'consequent') || (sign === -1 && p.key === 'alternate')) return true;
    }
    if (parent.type === 'LogicalExpression' && p.key === 'right') {
      const sign = guardSign(src, parent.left);
      if ((sign === 1 && parent.operator === '&&') || (sign === -1 && parent.operator === '||')) return true;
    }
    if (Array.isArray(p.container) && typeof p.key === 'number') {
      for (let i = 0; i < p.key; i++) {
        const prev = p.container[i];
        if (prev.type === 'IfStatement' && guardSign(src, prev.test) === -1 && returnsEarly(prev.consequent)) return true;
      }
    }
  }
  return false;
};

for (const file of files) {
  let ast;
  let src = '';
  try {
    src = readFileSync(file, 'utf8');
    ast = parse(src, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  } catch (e) { out.push(`${relative(join(APP, '..'), file)}  [parse] ${e.message}`); continue; }

  traverse(ast, {
    MemberExpression(p) {
      const n = p.node;
      // Skia.Path.Make(): SkPath has no mutators in Skia 2.x, so an empty path
      // is only ever a step toward a crash (p.addCircle is undefined on device).
      if (n.property.name === 'Make' && n.object.type === 'MemberExpression' &&
          n.object.object.name === 'Skia' && n.object.property.name === 'Path' &&
          p.parentPath.isCallExpression({ callee: n }))
        report(file, n, 'skia-path', 'Skia.Path.Make() — paths are immutable; use Skia.Path.Circle/Rect/... or Skia.PathBuilder');
      // Removed in React Native 0.88: undefined at runtime, so the view gets
      // no size (this is what left every gradient button flat yellow).
      if (n.object.name === 'StyleSheet' && n.property.name === 'absoluteFillObject')
        report(file, n, 'absolute-fill', 'StyleSheet.absoluteFillObject is gone in RN 0.88 — use StyleSheet.absoluteFill');
      // Every dev hook sits behind a devHandle / __DEV__ guard.
      if ((n.object.name === 'devHandle' && !p.parentPath.isMemberExpression({ property: n })) ||
          n.property.name === '__shelfDev') {
        if (!isDevGuarded(p, src)) report(file, n, 'dev-hook', 'dev hook used outside a devHandle / __DEV__ guard');
      }
      if (n.object.name === 'AbortSignal' && (n.property.name === 'timeout' || n.property.value === 'timeout'))
        report(file, n, 'abort-timeout', 'bare AbortSignal.timeout — use AbortController + setTimeout');
    },
    // The barrel import ships every icon family's font (~4 MB). Import one
    // family by path, or better, use components/Icon.
    // devHandle itself may only be built inside __DEV__.
    VariableDeclarator(p) {
      if (p.node.id.name === 'devHandle' && !/^__DEV__\b/.test(testText(src, p.node.init)))
        report(file, p.node, 'dev-hook', 'devHandle must be created as `__DEV__ ? {...} : null`');
    },
    ImportDeclaration(p) {
      if (p.node.source.value === '@expo/vector-icons')
        report(file, p.node, 'icon-barrel', "import from '@expo/vector-icons' ships every icon font — use components/Icon");
    },
    // Colors live only in app/theme/ (CLAUDE.md: kitchen-theme tokens only).
    StringLiteral(p) {
      if (HARD_COLOR.test(p.node.value))
        report(file, p.node, 'hard-color', `hard-coded color "${p.node.value}" — use a token from app/theme/`);
      // Named colors on a color prop: { color: 'white' }, color="red".
      else if (NAMED_COLOR.test(p.node.value) && isColorSlot(p))
        report(file, p.node, 'hard-color', `named color "${p.node.value}" — use a token from app/theme/`);
    },
    TemplateElement(p) {
      if (HARD_COLOR.test(p.node.value.raw))
        report(file, p.node, 'hard-color', 'hard-coded color in a template string — use a token from app/theme/');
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
