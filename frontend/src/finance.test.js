import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize, trend, shiftMonth } from './finance.js'

const rows = [
  { type: 'EXPENSE', category: 'Food', amount: 0.1, date: '2025-12-31' },
  { type: 'EXPENSE', category: 'food', amount: 0.2, date: '2026-01-01' },
  { type: 'INCOME', category: 'Salary', amount: 0.3, date: '2026-01-02' },
]

test('sums paise and groups expenses regardless of category case', () => {
  assert.deepEqual(summarize(rows), {
    income: 30, expenses: 30, balance: 0, categories: [{ name: 'Food', amount: 30 }],
  })
})

test('six months include empty months and cross the year boundary', () => {
  const months = trend(rows, '2026-01')
  assert.equal(shiftMonth('2026-01', -1), '2025-12')
  assert.deepEqual(months.map(item => item.balance), [0, 0, 0, 0, -10, 10])
})

test('empty periods have no totals or categories', () => {
  assert.deepEqual(summarize([]), { income: 0, expenses: 0, balance: 0, categories: [] })
})

test('ranks categories and combines differences in whitespace and case', () => {
  const totals = summarize([...rows,
    { type: 'EXPENSE', amount: '45.01', category: 'Rent' },
    { type: 'EXPENSE', amount: '0.05', category: ' FOOD ' },
  ])
  assert.deepEqual(totals.categories, [{ name: 'Rent', amount: 4501 }, { name: 'Food', amount: 35 }])
  assert.equal(totals.balance, -4506)
})

test('six-month charts exclude earlier transactions and later transactions', () => {
  const data = ['2025-07-31', '2025-08-01', '2026-01-31', '2026-02-01']
    .map(date => ({ date, amount: 1, type: 'INCOME' }))
  assert.deepEqual(trend(data, '2026-01').map(item => item.income), [100, 0, 0, 0, 0, 100])
})
