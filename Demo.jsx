import { useCallback, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import {
  ArrowDown, ArrowLeftRight, ArrowUp, BarChart2, Check, ChevronRight, Clock3, Grip,
  Eye, EyeOff, Home, Plus, Search, UserRound,
} from 'lucide-react'
import api, { getDemoUser } from './api.js'
import { Operation, Sheet } from './Operation.jsx'
import { categoryIcon, day, gradient, money, types } from './presentation.js'
const accountTypes = { card: 'Карта', cash: 'Наличные', deposit: 'Депозит', crypto: 'Криптовалюта' }
const dateFormat = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' })
const prefsKey = 'financeapp-demo-presentation'
const request = async (path, params) => (await api.get(path, { params })).data
const same = (left, right) => String(left) === String(right)

async function loadDemo() {
  const [accounts, categories, transactions, balance] = await Promise.all([
    request('/accounts'), request('/categories'), request('/transactions', { per_page: 10000 }), request('/stats/balance-summary'),
  ])
  return { accounts, categories, operations: transactions.data, balance: balance.total, user: getDemoUser() }
}

function Amount({ value }) {
  const [whole, cents] = money(value).split(',')
  return <>{whole}<span className="kop">,{cents}</span></>
}

function Section({ title, children }) {
  return <div className="sec"><h3>{title}</h3>{children}</div>
}

function ReceiptList({ transactions, onEdit, hideAmounts, takeDays = Infinity }) {
  const groups = new Map()
  for (const transaction of transactions) {
    const key = day(new Date(transaction.transacted_at))
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(transaction)
  }
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)

  return Array.from(groups).slice(0, takeDays).map(([key, rows]) => {
    const date = new Date(key + 'T12:00:00')
    const heading = key === day() ? 'Сегодня' : key === day(yesterday) ? 'Вчера' : dateFormat.format(date)
    const totals = new Map()
    for (const tx of rows) {
      if (tx.type === 'transfer') continue
      totals.set(tx.currency, (totals.get(tx.currency) ?? 0) + tx.amount * (tx.type === 'income' ? 1 : -1))
    }

    return <section className="ticket glass" key={key}>
      <div className="thead"><b>{heading}</b><span>{dateFormat.format(date)}</span></div>
      {rows.map((tx) => {
        const type = types[tx.type]
        const Icon = tx.type === 'transfer' ? ArrowLeftRight : categoryIcon(tx.category)
        const color = tx.category?.color ?? 'var(--accent)'
        return <button className="tx" key={tx.id} onClick={() => onEdit(tx)}>
          <span className="e" style={{ color, background: `color-mix(in srgb, ${color} 18%, transparent)` }}><Icon size={18} /></span>
          <span className="m">
            <span className="n">{tx.comment || tx.category?.name || type.label}</span>
            <span className="s">
              {tx.type === 'transfer' ? `${tx.account?.name} → ${tx.to_account?.name ?? 'Счёт'}` : <>
                {tx.category?.name ?? type.label} · <i style={{ background: tx.account?.color }} />{tx.account?.name}
              </>}
            </span>
          </span>
          <span className="lead" />
          <span className={`a num ${type.tone}`}>{hideAmounts ? '••••' : `${type.sign}${money(tx.amount)} ${tx.currency}`}</span>
        </button>
      })}
      {!hideAmounts && totals.size > 0 && <div className="ttotal">
        <span>Итого за день</span>
        <b className="num">{Array.from(totals, ([currency, value]) => `${value < 0 ? '−' : '+'}${money(Math.abs(value))} ${currency}`).join(' · ')}</b>
      </div>}
    </section>
  })
}

function HomeScreen({ accounts, balance, currency, selected, select, operations, open, onEdit, openSettings }) {
  const [hidden, setHidden] = useState(false)
  const cards = useRef(null)
  const Visibility = hidden ? EyeOff : Eye
  useEffect(() => {
    const active = cards.current?.querySelector('[aria-pressed="true"]')
    if (active) cards.current.scrollLeft = active.offsetLeft - 20
  }, [selected])

  return <>
    <header className="head">
      <div><div className="logo">FinApp</div><div className="sync"><i />Всё сохранено</div></div>
      <button className="ibtn glass" aria-label={hidden ? 'Показать суммы' : 'Скрыть суммы'} onClick={() => setHidden(!hidden)}><Visibility size={18} /></button>
    </header>
    <div className="bal">
      <div className="cap">Всего</div>
      <div className="sum num" data-testid="balance">{hidden ? '••••' : <Amount value={balance} />}<small>{currency}</small></div>
    </div>
    <Section title="Счета"><button className="link" onClick={() => openSettings('accounts')}>Все счета <ChevronRight size={14} /></button></Section>
    <div className="cards" ref={cards}>
      {accounts.map((account) => <button key={account.id} className={`card ${same(account.id, selected) ? 'on' : ''}`}
        aria-pressed={same(account.id, selected)} onClick={() => select(account.id)}
        style={{ '--glow': account.color, background: gradient(account.color) }}>
        <span className="nm">{account.name}</span>
        <span><span className="v num">{hidden ? '••••' : <Amount value={account.balance} />}</span>
          <span className="t">{accountTypes[account.type]} · {account.currency}</span></span>
      </button>)}
      <button className="card add" onClick={() => openSettings('new-account')}>+ Добавить счёт</button>
    </div>
    <div className="qa">
      {Object.entries(types).map(([type, { label, icon, tone }]) => {
        const Icon = icon
        return <button className="glass" key={type} onClick={() => open(type)}><span className={`q ${tone}`}><Icon size={15} /></span>{label}</button>
      })}
    </div>
    <Section title="Последние"><Link to="/history">Вся история <ChevronRight size={14} /></Link></Section>
    <ReceiptList transactions={operations} onEdit={onEdit} hideAmounts={hidden} takeDays={3} />
  </>
}

function History({ operations, accounts, onEdit }) {
  const [search, setSearch] = useState('')
  const [account, setAccount] = useState('')
  const [type, setType] = useState('')
  const [month, setMonth] = useState('')
  const term = search.trim().toLocaleLowerCase('ru')
  const filtered = operations.filter((tx) => (!type || tx.type === type) && (!account || same(tx.account_id, account))
    && (!month || day(new Date(tx.transacted_at)).startsWith(month))
    && (!term || [tx.comment, tx.category?.name, tx.account?.name].some((value) => value?.toLocaleLowerCase('ru').includes(term))))

  return <>
    <ScreenHeader title="История" />
    <div className="filters">
      <label className="search glass"><Search size={18} /><input placeholder="Поиск операций" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <div className="filter-row">
        <select aria-label="Тип операции" value={type} onChange={(event) => setType(event.target.value)}>
          <option value="">Все операции</option>
          {Object.entries(types).map(([key, value]) => <option value={key} key={key}>{value.label}</option>)}
        </select>
        <input aria-label="Месяц" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        <select aria-label="Счёт" value={account} onChange={(event) => setAccount(event.target.value)}>
          <option value="">Все счета</option>
          {accounts.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </div>
    </div>
    {filtered.length ? <ReceiptList transactions={filtered} onEdit={onEdit} /> : <p className="empty">Операций не найдено</p>}
  </>
}

function Analytics({ currency, operations }) {
  const [period, setPeriod] = useState('month')
  const [report, setReport] = useState(null)
  useEffect(() => {
    let active = true
    const start = new Date()
    if (period === 'week') start.setDate(start.getDate() - 6)
    if (period === 'month') start.setDate(1)
    const range = { from: day(start), to: day() }
    Promise.all([
      request('/stats/by-category', { ...range, type: 'expense' }),
      request('/stats/by-category', { ...range, type: 'income' }),
      request('/stats/by-day', range),
    ]).then(([expenses, incomes, dates]) => {
      if (active) setReport({ expenses, incomes, dates })
    })
    return () => { active = false }
  }, [period, currency, operations])

  const { expenses = [], incomes = [], dates = [] } = report ?? {}
  const total = (rows) => rows.reduce((sum, row) => sum + row.total, 0)
  const top = Math.max(1, ...dates.map((row) => row.total))
  return <>
    <ScreenHeader title="Аналитика" />
    <div className="dinl filters">
      {Object.entries({ day: 'День', week: 'Неделя', month: 'Месяц' }).map(([key, label]) =>
        <button key={key} className={`dchip ${period === key ? 'on' : ''}`} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
    </div>
    <div className="summary glass">
      <div><span>Расходы</span><strong className="minus num">{money(total(expenses))} {currency}</strong></div>
      <div><span>Доходы</span><strong className="plus num">{money(total(incomes))} {currency}</strong></div>
    </div>
    <Section title="Расходы по дням" />
    <div className="chart glass" aria-label="График расходов">
      {dates.map((row) => <div key={row.date} className="bar" title={`${row.date}: ${money(row.total)} ${currency}`}
        style={{ height: `${Math.max(3, row.total / top * 100)}%` }} />)}
    </div>
    <Section title="Категории расходов" />
    <div className="list glass">
      {[...expenses].sort((a, b) => b.total - a.total).map((row) => {
        const Icon = categoryIcon({ name: row.category_name })
        return <div className="list-row" key={row.category_id}>
          <Icon size={17} color={row.color} /><span>{row.category_name}</span>
          <b className="num">{money(row.total)} {currency}</b>
        </div>
      })}
      {!expenses.length && <div className="list-row">За этот период расходов нет</div>}
    </div>
  </>
}

function DevelopmentScreen({ children }) {
  return <div className="development-screen">
    <div className="development-content" inert aria-hidden="true">{children}</div>
    <p className="development-label glass" role="status">В разработке</p>
  </div>
}

function ScreenHeader({ title }) {
  return <header className="shead"><h1>{title}</h1></header>
}

function Profile({ user, accounts, categories, open }) {
  return <>
    <ScreenHeader title="Профиль" />
    <div className="list glass"><div className="list-row profile">
      <span className="avatar">{user.name[0]}</span><span><b>{user.name}</b><small>{user.email}</small></span>
    </div></div>
    <Section title="Учёт" />
    <div className="list glass">
      <button className="list-row preview" onClick={() => open('accounts')}>
        <span>Счета<small>Порядок и пополнение</small></span>
        <span className="mini-cards">{accounts.slice(0, 3).map((account) => <i key={account.id} style={{ background: gradient(account.color) }} />)}</span>
        <ChevronRight size={14} />
      </button>
      <button className="list-row preview" onClick={() => open('categories')}>
        <span>Категории<small>Доходы и расходы</small></span>
        <span className="mini-cats">{categories.slice(0, 3).map((category) => {
          const Icon = categoryIcon(category)
          return <Icon size={13} color={category.color} key={category.id} />
        })}</span><ChevronRight size={14} />
      </button>
      <button className="list-row" onClick={() => open('currency')}>
        <span>Основная валюта</span><b>{user.base_currency}</b><ChevronRight size={14} />
      </button>
    </div>
  </>
}

function Settings({ kind, close, accounts, categories, user, refresh, reorder, changeSettings }) {
  const [name, setName] = useState('')
  const [balance, setBalance] = useState('')
  const [type, setType] = useState('card')
  const [move, setMove] = useState(null)
  const titles = { accounts: 'Счета', categories: 'Категории', currency: 'Основная валюта', 'new-account': 'Добавить счёт' }
  async function apply(method, path, body) {
    await api[method](path, body)
    await refresh()
    close()
  }
  return <Sheet title={titles[kind]} onClose={close}>
    {kind === 'accounts' && <div className="reorder-list">
      {accounts.map((account, index) => <div className={`item ${same(move, account.id) ? 'focus' : ''}`} key={account.id}
        onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault()
          const from = accounts.findIndex((entry) => same(entry.id, event.dataTransfer.getData('text/plain')))
          if (from >= 0 && from !== index) reorder(from, index - from)
        }}>
        <span className="chip" style={{ background: gradient(account.color) }} />
        <span className="nm">{account.name}<small>{money(account.balance)} {account.currency}</small></span>
        {same(move, account.id) && <>
          <button className="order" aria-label={`Выше: ${account.name}`} disabled={index === 0} onClick={() => reorder(index, -1)}><ArrowUp size={17} /></button>
          <button className="order" aria-label={`Ниже: ${account.name}`} disabled={index === accounts.length - 1} onClick={() => reorder(index, 1)}><ArrowDown size={17} /></button>
        </>}
        <button className="handle" aria-label={`Переместить: ${account.name}`} aria-expanded={same(move, account.id)}
          draggable="true" onDragStart={(event) => event.dataTransfer.setData('text/plain', String(account.id))}
          onClick={() => setMove(same(move, account.id) ? null : account.id)}><Grip size={20} /></button>
      </div>)}
      <button className="primary" onClick={() => changeSettings('new-account')}>Добавить счёт</button>
    </div>}
    {kind === 'new-account' && <form className="input-stack" onSubmit={(event) => {
      event.preventDefault()
      apply('post', '/accounts', { name: name.trim(), type, balance: Number(balance), currency: user.base_currency, color: '#5b8cff' })
    }}>
      <label>Название<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label>Тип<select value={type} onChange={(event) => setType(event.target.value)}>
        {Object.entries(accountTypes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Остаток<input type="number" step="0.01" value={balance} onChange={(event) => setBalance(event.target.value)} /></label>
      <button className="primary" disabled={!name.trim()}>Сохранить</button>
    </form>}
    {kind === 'categories' && <div className="list glass inside">
      {categories.map((category) => {
        const Icon = categoryIcon(category)
        return <div className="list-row" key={category.id}><Icon size={17} color={category.color} /><span>{category.name}</span></div>
      })}
    </div>}
    {kind === 'currency' && <div className="opts">
      {['BYN', 'USD', 'EUR', 'RUB'].map((currency) => <button className="opt" key={currency}
        onClick={() => apply('patch', '/auth/me', { base_currency: currency })}><span className="nm">{currency}</span>{user.base_currency === currency && <Check size={18} />}</button>)}
    </div>}
  </Sheet>
}

function Nav({ open }) {
  return <nav className="nav glass" aria-label="Основная навигация">
    <div className="side">
      <NavLink end to="/"><Home size={22} />Главная</NavLink>
      <NavLink to="/insights"><BarChart2 size={22} />Аналитика</NavLink>
    </div>
    <div className="sp" />
    <div className="side">
      <NavLink to="/history"><Clock3 size={22} />История</NavLink>
      <NavLink to="/profile"><UserRound size={22} />Профиль</NavLink>
    </div>
    <button className="fab" aria-label="Добавить расход" onClick={() => open('expense')}><Plus size={28} /></button>
  </nav>
}

function App() {
  const [data, setData] = useState(null)
  const [prefs, setPrefs] = useState(() => JSON.parse(localStorage.getItem(prefsKey) || '{}'))
  const [operation, setOperation] = useState(null)
  const [settings, setSettings] = useState(null)
  const scroll = useRef(null)
  const { pathname } = useLocation()

  const refresh = () => loadDemo().then(setData)
  useEffect(() => { loadDemo().then(setData) }, [])
  const closeOperation = useCallback(() => setOperation(null), [])
  useEffect(() => { scroll.current?.scrollTo(0, 0) }, [pathname])
  useEffect(() => { localStorage.setItem(prefsKey, JSON.stringify(prefs)) }, [prefs])

  if (!data) return null
  const { user, categories, operations, balance } = data
  const order = prefs.order ?? data.accounts.map((account) => account.id).sort((a, b) => a - b)
  const ordered = order.map((id) => data.accounts.find((account) => same(account.id, id))).filter(Boolean)
  const accounts = [...ordered, ...data.accounts.filter((account) => !ordered.includes(account))]
  const selected = prefs.selected ?? accounts[0]?.id
  const select = (id) => setPrefs((previous) => ({ ...previous, selected: id }))
  const open = (type) => accounts.length ? setOperation({ type }) : setSettings('new-account')
  const onEdit = (transaction) => setOperation({ type: transaction.type, transaction })
  const reorder = (index, delta) => {
    const next = accounts.map((account) => account.id)
    const [id] = next.splice(index, 1)
    next.splice(index + delta, 0, id)
    setPrefs((previous) => ({ ...previous, order: next }))
  }
  return <div className="phone">
    <div className="blobs" aria-hidden="true"><i /><i /></div>
    <main className="scroll" ref={scroll} inert={operation || settings ? true : undefined}>
      <Routes>
        <Route path="/history" element={<DevelopmentScreen>
          <History operations={operations} accounts={accounts} onEdit={onEdit} />
        </DevelopmentScreen>} />
        <Route path="/insights" element={<DevelopmentScreen>
          <Analytics currency={user.base_currency} operations={operations} />
        </DevelopmentScreen>} />
        <Route path="/profile" element={<Profile user={user} accounts={accounts} categories={categories} open={setSettings} />} />
        <Route path="*" element={<HomeScreen accounts={accounts} balance={balance} currency={user.base_currency}
          selected={selected} select={select} operations={operations} open={open} onEdit={onEdit} openSettings={setSettings} />} />
      </Routes>
    </main>
    <div inert={operation || settings ? true : undefined}><Nav open={open} /></div>
    {operation && <Operation {...operation} accounts={accounts} categories={categories} selected={selected}
      onClose={closeOperation} onChange={refresh} onExpenseAccount={select} />}
    {settings && <Settings key={settings} kind={settings} close={() => setSettings(null)} accounts={accounts}
      categories={categories} user={user} refresh={refresh} reorder={reorder} changeSettings={setSettings} />}
  </div>
}

export default function Demo() {
  return <BrowserRouter><App /></BrowserRouter>
}
