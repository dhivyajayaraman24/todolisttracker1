import js from '@eslint/js';

export default [
  {
    ignores: ['coverage/**', 'dist/**', 'node_modules/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: {
        document: 'readonly',
      },
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
        sourceType: 'module',
      },
    },
  },
  {
    files: ['tests/**/*.cjs', '*.config.cjs'],
    languageOptions: {
      globals: {
        __dirname: 'readonly',
        beforeEach: 'readonly',
        describe: 'readonly',
        expect: 'readonly',
        jest: 'readonly',
        module: 'readonly',
        require: 'readonly',
        test: 'readonly',
      },
      sourceType: 'commonjs',
    },
  },
];
