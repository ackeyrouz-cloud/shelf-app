const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expo,
  prettier,
  { ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*'] },
  {
    rules: {
      // RN <Text> renders apostrophes literally; this rule is for web HTML.
      'react/no-unescaped-entities': 'off',
      // Warnings until the existing cases are fixed, then raise to 'error'.
      // Several React Compiler rules misread Reanimated's `sv.value = …`.
      'react-hooks/exhaustive-deps': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/use-memo': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/refs': 'warn',
    },
  },
]);
