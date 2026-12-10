// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'dist-android/*', 'src/data/catalogue.js'] },
  {
    rules: {
      // Animated values are kept in refs (useRef(new Animated.Value(0)).current) and read while
      // rendering: the documented React Native pattern. Kept visible as warnings, not errors.
      'react-hooks/refs': 'warn',
    },
  },
  {
    files: ['__tests__/**/*.js', 'jest.setup.js'],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
      },
    },
  },
]);
