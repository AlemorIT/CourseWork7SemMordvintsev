import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, CalendarDays, Check, ChevronDown, Delete, StickyNote, X } from 'lucide-react'
import api from './api.js'
import { categoryIcon, day, gradient, money, types } from './presentation.js'

const segment = { expense: 'on-exp', income: 'on-inc', transfer: 'on-tr' }
const dateLabel = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' })

export function Sheet({ title, onClose, children }) {
  const heading = useId()
  const dialog = useRef(null)
  useEffect(() => {
    dialog.current.focus()
  }, [])
  return <>
    <div className="dim" onClick={onClose} aria-hidden="true" />
    <section className="sheet" ref={dialog} role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
        if (event.key !== 'Tab') return
        const controls = Array.from(dialog.current.querySelectorAll('button:not(:disabled), input, select'))
        if (!controls.length) return
        const first = controls[0]
        const last = controls.at(-1)
        if (event.shiftKey && [first, dialog.current].includes(document.activeElement)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }}>
      <span className="grab" />
      <div className="sheet-head"><h2 className="st" id={heading}>{title}</h2>
        <button className="sheet-close" aria-label="Закрыть" onClick={onClose}><X size={18} /></button>
      </div>
      {children}
    </section>
  </>
}

export function Operation({ type: startType, transaction, selected, accounts, categories, onClose, onChange, onExpenseAccount }) {
  const [type, setType] = useState(startType)
  const [amount, setAmount] = useState(transaction ? String(transaction.amount).replace('.', ',') : '')
  const [accountId, setAccountId] = useState(transaction?.account_id ?? selected)
  const [targetId, setTargetId] = useState(transaction?.to_account_id)
  const [comment, setComment] = useState(transaction?.comment ?? '')
  const [date, setDate] = useState(transaction?.transacted_at ? day(new Date(transaction.transacted_at)) : day())
  const [step, setStep] = useState('amount')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(null)
  const account = accounts.find((item) => String(item.id) === String(accountId)) ?? accounts[0]
  const description = types[type]
  const numeric = Number(amount.replace(',', '.'))

  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(onClose, 900)
    return () => clearTimeout(timer)
  }, [saved, onClose])

  function digit(key) {
    if (key === 'delete') return setAmount((previous) => previous.slice(0, -1))
    setAmount((previous) => {
      const next = previous + key
      return /^\d{0,7}(,\d{0,2})?$/.test(next) ? (next === ',' ? '0,' : next) : previous
    })
  }

  async function save(category, target) {
    if (saving) return
    setSaving(true)
    setError('')
    const time = transaction ? new Date(transaction.transacted_at) : new Date()
    const [year, month, dayOfMonth] = date.split('-').map(Number)
    time.setFullYear(year, month - 1, dayOfMonth)
    try {
      const payload = {
        id: transaction?.id ?? crypto.randomUUID(), type, amount: numeric, currency: account.currency,
        account_id: account.id, category_id: category?.id ?? null, to_account_id: target?.id ?? null,
        comment: comment.trim(), transacted_at: time.toISOString(),
      }
      if (transaction) await api.put('/transactions/' + transaction.id, payload)
      else await api.post('/transactions', payload)
      await onChange()
      if (!transaction && type === 'expense') onExpenseAccount(account.id)
      setSaved({ name: category?.name ?? description.label, account: account.name })
    } catch {
      setError('Не сохранилось. Попробуйте ещё раз.')
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (saving) return
    setSaving(true)
    try {
      await api.delete('/transactions/' + transaction.id)
      await onChange()
      onClose()
    } catch {
      setError('Не удалось удалить операцию.')
      setSaving(false)
    }
  }

  const titles = {
    amount: transaction ? 'Изменить операцию' : 'Новая операция',
    account: type === 'transfer' ? 'Откуда' : 'Счёт',
    category: type === 'transfer' ? 'Куда' : 'Выберите категорию',
    note: 'Заметка', date: 'Дата операции', delete: 'Удалить операцию?',
  }
  function goBack() { setError(''); setStep('amount') }

  return <Sheet title={saved ? 'Сохранено' : titles[step]} onClose={onClose}>
    {saved ? <div className="rcpt glass" role="status">
      <div className="list-row"><Check size={18} className="plus" /><span>{saved.name}<small>{saved.account}</small></span>
        <b className={description.tone}>{description.sign}{money(numeric)} {account.currency}</b></div>
    </div> : <>
      {step === 'amount' && <div className="entry-stack">
        <div className="seg" aria-label="Тип операции">
          {['expense', 'income', 'transfer'].map((key) => <button key={key} className={type === key ? segment[key] : ''}
            aria-pressed={type === key} onClick={() => { setType(key); setError('') }}>{types[key].label}</button>)}
        </div>
        <div className="amt"><div className="v">{amount || '0'}<small>{account.currency}</small></div></div>
        <div className="chips">
          <button className="fchip glass" onClick={() => setStep('account')}>
            <i className="dot" style={{ background: account.color }} />{type === 'transfer' && <span className="pre">Откуда</span>}
            {account.name}<ChevronDown size={14} />
          </button>
          <button className="fchip glass" onClick={() => setStep('date')}><CalendarDays size={14} />
            {date === day() ? 'Сегодня' : dateLabel.format(new Date(date + 'T12:00:00'))}</button>
          <button className="fchip glass" onClick={() => setStep('note')}><StickyNote size={14} />{comment.trim() || 'Заметка'}</button>
        </div>
        <div className="pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'delete'].map((key) =>
            <button key={key} onClick={() => digit(key)} aria-label={key === 'delete' ? 'Стереть' : undefined}>
              {key === 'delete' ? <Delete size={22} /> : key}
            </button>)}
        </div>
        <button className="primary" disabled={numeric <= 0} onClick={() => setStep('category')}>Далее</button>
        {transaction && <button className="textbtn" onClick={() => setStep('delete')}>Удалить операцию</button>}
      </div>}
      {step !== 'amount' && <div className="backrow">
        <button className="bk" aria-label="Назад" onClick={goBack}><ArrowLeft size={18} /></button>
        <b className={description.tone}>{description.sign}{money(numeric)} {account.currency}</b><span>· {account.name}</span>
      </div>}
      {(['account', 'category'].includes(step) && (step === 'account' || type === 'transfer')) && <div className="opts">
        {accounts.filter((item) => step === 'account' || String(item.id) !== String(account.id)).map((item) =>
          <button className={`opt ${String(item.id) === String(step === 'account' ? account.id : targetId) ? 'on' : ''}`}
            key={item.id} disabled={saving} onClick={() => {
              if (step === 'account') { setAccountId(item.id); setStep('amount') }
              else { setTargetId(item.id); save(null, item) }
            }}>
            <span className="chip" style={{ background: gradient(item.color) }} /><span className="nm">{item.name}</span>
            <span className="r">{money(item.balance)} {item.currency}</span>
          </button>)}
        {step === 'category' && accounts.length < 2 && <p className="cap2">Для перевода нужен второй счёт.</p>}
      </div>}
      {step === 'category' && type !== 'transfer' && <div className="cats">
        {categories.filter((category) => category.type === type || category.type === 'any').map((category) => {
          const Icon = categoryIcon(category)
          return <button className="cat" key={category.id} disabled={saving} onClick={() => save(category)}>
            <span className="ic" style={{ color: category.color, background: `color-mix(in srgb, ${category.color} 18%, transparent)` }}><Icon size={24} /></span>
            <span>{category.name}</span>
          </button>
        })}
      </div>}
      {step === 'note' && <form className="input-stack" onSubmit={(event) => { event.preventDefault(); goBack() }}>
        <label>Комментарий<input value={comment} maxLength={500} onChange={(event) => setComment(event.target.value)} /></label>
        <button className="primary">Готово</button>
      </form>}
      {step === 'date' && <form className="input-stack" onSubmit={(event) => { event.preventDefault(); goBack() }}>
        <label>Дата<input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <button className="primary">Готово</button>
      </form>}
      {step === 'delete' && <div className="two">
        <button className="btn2 glass" onClick={goBack}>Отмена</button>
        <button className="btn2 glass danger" disabled={saving} onClick={remove}>Удалить</button>
      </div>}
      {error && <p className="minus" role="alert">{error}</p>}
    </>}
  </Sheet>
}
