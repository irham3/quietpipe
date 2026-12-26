import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['dist', 'release', 'node_modules'] },
  js.configs.recommended,
  ...ts.configs.strictTypeChecked,
  {
    languageOptions: { parserOptions: { projectService: { allowDefaultProject: ['eslint.config.js'] }, tsconfigRootDir: import.meta.dirname } },
    rules: { '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }] },
  },
  { files: ['src/web/**/*.tsx', 'src/web/**/*.ts'], ...hooks.configs.flat.recommended },
  { files: ['**/*.js'], ...ts.configs.disableTypeChecked },
  { files: ['src/audit/canary-wallet.js'], languageOptions: { globals: { window: 'readonly', CustomEvent: 'readonly' } } },
);
