// A tiny ESM resolve hook used ONLY for running targets.test.mjs under
// plain Node — lets relative imports without a file extension (the
// convention every file in this Metro-bundled RN app uses, e.g.
// `from './trainingConstants'`) resolve the same way Metro resolves
// them, without changing any source file's import style just to
// satisfy Node's stricter ESM resolver. Never shipped in the app itself.
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (specifier.startsWith('.') && !/\.(m?js|json)$/.test(specifier)) {
      return nextResolve(`${specifier}.js`, context);
    }
    throw err;
  }
}
