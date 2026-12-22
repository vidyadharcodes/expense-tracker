const headers = ['Date', 'Type', 'Category', 'Description', 'Amount (INR)']

function fields(row) {
  return [row.date, row.type, row.category, row.description || '', Number(row.amount)]
}

function quote(value) {
  if (typeof value === 'number') return value.toFixed(2)
  // Keep text that looks like spreadsheet formulas literal when opened in Excel.
  const prefix = /^[\s\p{Cc}\p{Cf}]*[=+@-]/u.test(value) ? "'" : ''
  return '"' + prefix + value.replaceAll('"', '""') + '"'
}

export function csv(rows) {
  return '\uFEFF' + [headers, ...rows.map(fields)]
    .map(line => line.map(quote).join(',')).join('\r\n') + '\r\n'
}

export async function workbook(rows) {
  const { default: write } = await import('write-excel-file/universal-single-thread')
  const header = headers.map(value => ({
    value, fontWeight: 'bold', color: '#FFFFFF', backgroundColor: '#113B49',
  }))
  const data = rows.map(row => fields(row).map(value => typeof value === 'number'
    ? { value, type: Number, format: '#,##0.00' } : { value, type: String }))
  return write([header, ...data], {
    sheet: 'Transactions', stickyRowsCount: 1,
    columns: [16, 14, 26, 48, 21].map(width => ({ width })),
  }).toBlob()
}

export async function download(rows, period, format) {
  const file = format === 'csv' ? new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }) : await workbook(rows)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'transactions-' + (period || 'all-time') + '.' + format
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
