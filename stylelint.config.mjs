const tailwindAtRules = ['apply', 'config', 'custom-variant', 'plugin', 'reference', 'source', 'theme', 'utility', 'variant']
const tailwindValue = '/--(?:alpha|spacing)\\(/'

/** @type {import('stylelint').Config} */
export default {
  extends: ['stylelint-config-standard'],
  rules: {
    'at-rule-no-unknown': [true, { ignoreAtRules: tailwindAtRules }],
    'at-rule-prelude-no-invalid': [true, { ignoreAtRules: tailwindAtRules }],
    'declaration-property-value-no-unknown': [true, { ignoreProperties: { '/.+/': [tailwindValue] } }],
    'import-notation': 'string',
  },
  overrides: [
    {
      files: ['**/*.vue'],
      customSyntax: 'postcss-html',
      rules: {
        'declaration-property-value-no-unknown': [true, {
          ignoreProperties: { '/.+/': [tailwindValue, '/\\bv-bind\\(/'] },
        }],
        'function-no-unknown': [true, { ignoreFunctions: ['v-bind'] }],
        'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['deep', 'global', 'slotted'] }],
      },
    },
  ],
}
