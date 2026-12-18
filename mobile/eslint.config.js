const {defineConfig} = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    rules: {
      // These rules only matter with the React Compiler, which is not enabled
      'react-hooks/immutability': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    // Project convention: variables are never reassigned, so const only
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "VariableDeclaration[kind='let']",
          message: 'Convention du projet : utiliser const, jamais let.',
        },
      ],
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
  {
    // scripts/ : drafts that are injected in web pages, not used by the app
    ignores: ['android/*', 'ios/*', 'dist/*', 'scripts/*'],
  },
]);
