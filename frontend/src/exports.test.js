import test from 'node:test'
import assert from 'node:assert/strict'
import { csv, workbook } from './exports.js'

const rows = [{ date: '2026-01-01', type: 'EXPENSE', category: 'Food, "tea"',
  description: '=1+2\n₹', amount: 10.5 }]

test('CSV retains quotes, commas, newlines, Unicode and literal formula-like text', () => {
  assert.ok(csv(rows).endsWith(`"2026-01-01","EXPENSE","Food, ""tea""","'=1+2\n₹",10.50\r\n`))
})

test('Excel export creates a workbook archive', async () => {
  const file = await workbook(rows)
  assert.equal(await file.slice(0, 2).text(), 'PK')
})
