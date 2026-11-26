// A tiny ESM resolve hook used ONLY for running tests under plain Node —
// lets extensionless relative imports resolve the way Metro resolves them
// (.js first, then .ts). Never shipped in the app itself.
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (specifier.startsWith('.') && !/\.(m?js|tsx?|json)$/.test(specifier)) {
      try {
        return await nextResolve(`${specifier}.js`, context);
      } catch {
        return nextResolve(`${specifier}.ts`, context);
      }
    }
    throw err;
  }
}
