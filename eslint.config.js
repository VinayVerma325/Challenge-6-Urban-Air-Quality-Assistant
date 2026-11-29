import js from '@eslint/js';
import globals from 'globals';

const rules = {
  eqeqeq: 'error',
  'no-var': 'error',
  'prefer-const': 'error',
  'no-unused-vars': ['error', { argsIgnorePattern: '^_' }]
};

export default [
  { ignores: ['vendor/**', 'node_modules/**'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, gsap: 'readonly', ScrollTrigger: 'readonly', SplitText: 'readonly' }
    },
    rules
  },
  { files: ['theme-init.js'], languageOptions: { sourceType: 'script', globals: globals.browser }, rules },
  {
    files: [
      'tests/**/*.js',
      'e2e/**/*.js',
      'scripts/**/*.js',
      'worker/**/*.js',
      'eslint.config.js',
      'playwright.config.js'
    ],
    languageOptions: {
      sourceType: 'module',
      globals: { ...globals.node, ...globals.serviceworker, ...globals.browser }
    },
    rules
  }
];
