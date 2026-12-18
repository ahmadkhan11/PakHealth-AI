module.exports = {
  root: true,
  env: { browser: true, es2020: true },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', '.eslintrc.cjs'],
  parser: '@typescript-eslint/parser',
  plugins: ['react-refresh'],
  rules: {
    'react-refresh/only-export-components': [
      'warn',
      { allowConstantExport: true },
    ],
  },
  overrides: [
    {
      // shadcn primitives and the template contexts intentionally export
      // variants, hooks, or context objects beside a component.
      files: [
        'src/components/ui/**/*.{ts,tsx}',
        'src/components/tables/data-table/DataTable.tsx',
        'src/context/blog-context/**/*.{ts,tsx}',
        'src/context/notes-context/**/*.{ts,tsx}',
        'src/context/ticket-context/**/*.{ts,tsx}',
        'src/context/shadcntheme/**/*.{ts,tsx}',
      ],
      rules: {
        'react-refresh/only-export-components': 'off',
      },
    },
  ],
}
