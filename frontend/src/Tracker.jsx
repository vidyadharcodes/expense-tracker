import { useState } from 'react'
import { CalendarDays, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import { monthLabel, shiftMonth, summarize, today, trend } from './finance'
import { useTransactions } from './useTransactions'
import TransactionDialog from './TransactionDialog'
import Transactions from './Transactions'
import Dashboard from './Dashboard'
import Planning from './Planning'

export default function Tracker({ session, refresh }) {
  const { rows, error, retry, save, remove, budgets, rules, budget } = useTransactions(session, refresh)
  const current = today().slice(0, 7)
  const [period, setPeriod] = useState(current)
  const [dialog, setDialog] = useState(null)
  const months = [...new Set([current, period, ...budgets.map(item => item.period), ...(rows || []).map(row => row.date.slice(0, 7))])]
    .filter(Boolean).sort().reverse()
  const selected = rows?.filter(row => row.date.startsWith(period))
  const end = period || months[0]
  const totals = selected && summarize(selected)

  async function submit(data) {
    if (dialog.action === 'Stop') await remove(dialog.row.id, true)
    else if (dialog.action === 'Delete') await remove(dialog.row.id)
    else {
      await save(dialog.row?.id, data)
      if (period && !data.frequency) setPeriod(data.date.slice(0, 7))
    }
    setDialog(null)
  }

  return <>
    <main className="wrap">
      <div className="toolbar">
        <h1>Overview</h1>
        <div className="picker">
          <button className="icon" aria-label="Previous month" disabled={!period || period === '0001-01'}
            onClick={() => setPeriod(shiftMonth(period, -1))}><ChevronLeft /></button>
          <CalendarDays />
          <select aria-label="Reporting period" value={period} onChange={e => setPeriod(e.target.value)}>
            <option value="">All time</option>
            {months.map(month => <option key={month} value={month}>{monthLabel(month)}</option>)}
          </select>
          <button className="icon" aria-label="Next month" disabled={!period || period === '9999-12'}
            onClick={() => setPeriod(shiftMonth(period, 1))}><ChevronRight /></button>
        </div>
        <button className="primary" disabled={!rows} onClick={() => setDialog({ action: 'Add' })}>
          <Plus /> Add transaction
        </button>
      </div>
      {error ? <section role="alert">{error} <button onClick={retry}>Retry</button></section>
        : !rows ? <p role="status">Loading transactions…</p> :
        <>
          <Dashboard totals={totals} history={trend(rows, end)} />
          <Planning period={period} spent={totals.expenses} budgets={budgets} rules={rules} budget={budget} open={setDialog} />
          <Transactions key={period} period={period} rows={selected} open={setDialog} />
        </>}
      {dialog && <TransactionDialog {...dialog} close={() => setDialog(null)} submit={submit} />}
    </main>
  </>
}
