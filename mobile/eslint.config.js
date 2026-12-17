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
    // scripts/ : drafts that are injected in web pages, not used by the app
    ignores: ['android/*', 'ios/*', 'dist/*', 'scripts/*'],
  },
]);
