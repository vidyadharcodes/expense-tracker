import { useState } from 'react'
import { Pencil, Trash2, Search, ArrowDownLeft, ArrowUpRight, ReceiptText } from 'lucide-react'
import { money } from './finance'

import { download } from './exports'

export default function Transactions({ rows, open, period }) {
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const visible = rows.filter(row =>
    (filter === 'All' || row.type === filter.toUpperCase()) &&
    [row.category, row.description || ''].some(value => value.toLowerCase().includes(query.trim().toLowerCase())))

  async function exportRows(format) {
    setExporting(true)
    setError('')
    try {
      await download(visible, period, format)
    } catch {
      setError('Download failed. Try again or choose another format.')
    } finally {
      setExporting(false)
    }
  }

  return <section>
    <div className="toolbar">
      <h2>Transactions <small>{visible.length}</small></h2>
      <label className="search"><Search /><input type="search" aria-label="Search transactions"
        placeholder="Search transactions" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <div className="tabs">
        {['All', 'Income', 'Expense'].map(type =>
          <button key={type} aria-pressed={filter === type} onClick={() => setFilter(type)}>{type}</button>)}
      </div>
      <div className="exports">
        <button disabled={exporting || !visible.length} onClick={() => exportRows('csv')}>Export CSV</button>
        <button disabled={exporting || !visible.length} onClick={() => exportRows('xlsx')}>Export Excel</button>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    {!visible.length ? <div className="empty" role="status"><ReceiptText />
      {rows.length ? 'No matching transactions found.' : 'No transactions for this period.'}</div> :
      <ul>{visible.map(row => {
        const income = row.type === 'INCOME'
        return <li key={row.id}>
          <span className={'badge ' + row.type}>{income ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
          <div className="details"><strong>{row.category}</strong><div>{row.description}</div></div>
          <time>{new Date(row.date + 'T12:00:00').toLocaleDateString('en-GB', { dateStyle: 'medium' })}</time>
          <strong className={row.type}>{income ? '+' : '−'}{money(Math.round(row.amount * 100))}</strong>
          <div className="actions">
            <button className="icon" aria-label={'Edit ' + row.category} onClick={() => open({ action: 'Edit', row })}><Pencil /></button>
            <button className="icon" aria-label={'Delete ' + row.category} onClick={() => open({ action: 'Delete', row })}><Trash2 /></button>
          </div>
        </li>
      })}</ul>}
  </section>
}
