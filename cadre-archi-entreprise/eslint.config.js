import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/.nuxt/**', '**/.output/**', '**/.nuxt-maquette/**', '**/.output-maquette/**', '**/coverage/**', 'outillage/tests/fixtures/**', 'docs/maquettes/**', 'packages/e2e/rapport/**', 'packages/e2e/resultats/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...vue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    languageOptions: { globals: { ...globals.node }, ecmaVersion: 2023, sourceType: 'module' },
    rules: {
      // Le compilateur vérifie les identifiants (dont les auto-imports Nuxt) : no-undef ferait doublon.
      'no-undef': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': ['error', { selector: 'TSEnumDeclaration', message: 'Pas d’enum TypeScript : union de littéraux (codes neutres).' }],
    },
  },
  {
    // Domaine et application : pas d’assertion non nulle.
    files: ['packages/domaine/**/*.ts', 'packages/application/**/*.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'error' },
  },
  {
    // Front : aucun texte en dur dans les templates, tout passe par vue-i18n.
    files: ['packages/front/**/*.vue'],
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      'vue/no-bare-strings-in-template': ['error', { allowlist: ['(', ')', ',', '.', '&', '+', '-', '=', '*', '/', '#', '%', '!', '?', ':', '[', ']', '{', '}', '<', '>', '·', '…', '|', '—', '–'] }],
      'vue/multi-word-component-names': 'off',
    },
  },
)
