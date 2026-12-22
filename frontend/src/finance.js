const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

export const money = paise => currency.format(paise / 100)
export const today = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

export function monthLabel(month, short = false) {
  return new Date(month + '-01T12:00:00').toLocaleDateString('en-GB',
    short ? { month: 'short' } : { month: 'long', year: 'numeric' })
}

export function shiftMonth(month, offset) {
  const date = new Date(month + '-01T00:00:00Z')
  date.setUTCMonth(date.getUTCMonth() + offset)
  return date.toISOString().slice(0, 7)
}

export function summarize(rows) {
  const categories = new Map()
  let income = 0
  let expenses = 0
  for (const row of rows) {
    const amount = Math.round(row.amount * 100)
    if (row.type === 'INCOME') income += amount
    else {
      expenses += amount
      const key = row.category.trim().toLowerCase()
      const item = categories.get(key) ?? { name: row.category.trim(), amount: 0 }
      item.amount += amount
      categories.set(key, item)
    }
  }
  return {
    income, expenses, balance: income - expenses,
    categories: [...categories.values()].sort((a, b) => b.amount - a.amount),
  }
}

export function trend(rows, end) {
  return Array.from({ length: 6 }, (_, i) => {
    const month = shiftMonth(end, i - 5)
    return { month, ...summarize(rows.filter(row => row.date.startsWith(month))) }
  })
}
