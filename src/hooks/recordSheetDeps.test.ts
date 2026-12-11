// Device finding (iOS + Samsung final check, dev bf1a8942): a borrow or instalment added from the Budget Builder saved
// its "For your plan" fields (standing, agreed schedule, monthly payment, due day) as null. The save callback in
// useAddDebtSheet listed `plan`, `planFields`, `lenderRow` and `lenderCompany` on the wrong useCallback, so it kept
// the draft from before the person filled the plan group. A stale closure leaves no trace in a fixture-based test;
// the hooks rule is the check that sees it, run here on every sheet that writes those fields.
import path from 'node:path'
import { ESLint } from 'eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'
import { expect, test } from 'vitest'

const SHEETS = [
  'src/hooks/useAddDebtSheet.ts',
  'src/components/features/payments/PaymentMethodSetupSheet.tsx',
  'src/components/features/debts/redesign/AddBorrowForm.tsx',
  'src/components/features/debts/redesign/AddInstallmentForm.tsx',
]

test('every save callback of the debt and card sheets sees the current draft (no missing hook dependencies)', async () => {
  const eslint = new ESLint({
    cwd: path.resolve(__dirname, '../..'),
    overrideConfigFile: true,
    overrideConfig: [{
      files: ['**/*.ts', '**/*.tsx'],
      languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { 'react-hooks': reactHooks as unknown as ESLint.Plugin },
      rules: { 'react-hooks/exhaustive-deps': 'error' },
    }],
  })
  const results = await eslint.lintFiles(SHEETS)
  const found = results.flatMap((r) => r.messages.filter((m) => m.ruleId === 'react-hooks/exhaustive-deps').map((m) => `${path.basename(r.filePath)}:${m.line} ${m.message}`))
  expect(found).toEqual([])
}, 60_000)
