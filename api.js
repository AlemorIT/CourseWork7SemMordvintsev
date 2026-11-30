import { demoName, initialDemo } from './data.js'

const storageKey = 'financeapp-demo-v1'
const rates = { BYN: 1, USD: 2.8186, EUR: 3.3172, RUB: 0.037821 }
const dateOnly = /^\d{4}-\d{2}-\d{2}$/
const dateKey = (date) => date.toLocaleDateString('en-CA')
const round = (amount, digits = 2) => Number(amount.toFixed(digits))
const find = (rows, id) => rows.find((row) => String(row.id) === String(id))

function save(state) {
  localStorage.setItem(storageKey, JSON.stringify(state))
}

function load() {
  const stored = localStorage.getItem(storageKey)
  if (stored) {
    const state = JSON.parse(stored)
    if (state.user.name === 'Алекс' && state.user.email === 'demo@example.test') {
      state.user.name = demoName
      save(state)
    }
    return state
  }
  const state = initialDemo()
  save(state)
  return state
}

export const resetDemo = () => localStorage.removeItem(storageKey)
export const getDemoUser = () => load().user

function boundary(value, end) {
  if (!value) return end ? Infinity : -Infinity
  if (dateOnly.test(value)) return +new Date(value + (end ? 'T23:59:59.999' : 'T00:00:00'))
  return +new Date(value.replace(' ', 'T'))
}

function matchingTransactions(state, params) {
  const from = boundary(params.from, false)
  const to = boundary(params.to, true)
  const search = params.search?.trim().toLocaleLowerCase()
  return state.transactions.filter((tx) => {
    const time = +new Date(tx.transacted_at)
    return time >= from && time <= to
      && (!params.type || tx.type === params.type)
      && (!params.account_id || String(tx.account_id) === String(params.account_id))
      && (!params.category_id || String(tx.category_id) === String(params.category_id))
      && (!search || tx.comment?.toLocaleLowerCase().includes(search))
  })
}

function transactionDetails(state, tx) {
  return {
    ...tx,
    account: find(state.accounts, tx.account_id) ?? null,
    category: find(state.categories, tx.category_id) ?? null,
    to_account: find(state.accounts, tx.to_account_id) ?? null,
  }
}

function changeBalances(state, tx, direction) {
  const amount = Number(tx.amount) * direction
  const account = find(state.accounts, tx.account_id)
  account.balance = round(account.balance + (tx.type === 'income' ? amount : -amount), 4)
  if (tx.type === 'transfer' && tx.to_account_id != null) {
    const target = find(state.accounts, tx.to_account_id)
    target.balance = round(target.balance + amount, 4)
  }
}

function convert(state, amount, currency) {
  const from = rates[currency]
  const to = rates[state.user.base_currency]
  return from && to ? Number(amount) * from / to : Number(amount)
}

function categoriesReport(state, transactions) {
  const totals = new Map()
  for (const tx of transactions) {
    const categoryId = tx.category_id == null ? null : Number(tx.category_id)
    totals.set(categoryId, (totals.get(categoryId) ?? 0) + convert(state, tx.amount, tx.currency))
  }
  return Array.from(totals, ([category_id, total]) => {
    const category = find(state.categories, category_id)
    return {
      category_id, category_name: category?.name ?? 'Без категории',
      color: category?.color ?? '#6b7280', icon: category?.icon ?? '📦', total: round(total),
    }
  })
}

function dailyReport(state, transactions, { from, to }) {
  const totals = new Map()
  for (const tx of transactions) {
    const date = dateKey(new Date(tx.transacted_at))
    totals.set(date, (totals.get(date) ?? 0) + convert(state, tx.amount, tx.currency))
  }
  const days = []
  for (const date = new Date(boundary(from, false)); +date <= boundary(to, true); date.setDate(date.getDate() + 1)) {
    const key = dateKey(date)
    days.push({ date: key, total: round(totals.get(key) ?? 0) })
  }
  return days
}

function transactionsRequest(state, method, id, params, body) {
  if (method === 'get') {
    const rows = matchingTransactions(state, params)
      .sort((a, b) => b.transacted_at.localeCompare(a.transacted_at))
    const page = Number(params.page ?? 1)
    const size = Number(params.per_page ?? 20)
    return {
      data: rows.slice((page - 1) * size, page * size).map((tx) => transactionDetails(state, tx)),
      current_page: page, last_page: Math.max(1, Math.ceil(rows.length / size)), total: rows.length,
    }
  }
  const previous = find(state.transactions, id ?? body?.id)
  if (method === 'post' && previous) return transactionDetails(state, previous)
  if (previous) changeBalances(state, previous, -1)
  if (method === 'delete') {
    state.transactions = state.transactions.filter((tx) => tx !== previous)
    return null
  }
  const tx = { ...previous, ...body }
  changeBalances(state, tx, 1)
  find(state.accounts, tx.account_id).last_used_at = new Date().toISOString()
  if (previous) Object.assign(previous, tx)
  else state.transactions.push(tx)
  return transactionDetails(state, tx)
}

const collections = { accounts: 'accounts', 'account-groups': 'groups', categories: 'categories' }

function removeAccount(state, account) {
  state.accounts = state.accounts.filter((row) => row !== account)
  state.transactions = state.transactions.filter((tx) => String(tx.account_id) !== String(account.id))
  for (const tx of state.transactions) {
    if (String(tx.to_account_id) === String(account.id)) tx.to_account_id = null
  }
}

function collectionRequest(state, method, resource, id, action, params, body) {
  const key = collections[resource]
  const rows = state[key]
  if (method === 'get') {
    if (key !== 'accounts') return rows
    return rows.filter((account) => !account.is_archived
      && (!params.group_id || String(account.group_id) === String(params.group_id))
      && (!params.type || account.type === params.type))
      .sort((a, b) => (b.last_used_at ?? '').localeCompare(a.last_used_at ?? ''))
      .map((account) => ({ ...account, group: find(state.groups, account.group_id) ?? null }))
  }
  if (method === 'post') {
    const defaults = key === 'accounts' ? { balance: 0, currency: 'BYN', is_archived: false } : {}
    const row = { ...defaults, ...body, id: Math.max(0, ...rows.map((entry) => entry.id)) + 1 }
    rows.push(row)
    return row
  }
  const row = find(rows, id)
  if (!row) throw new Error('Запись не найдена')
  if (method === 'delete') {
    if (key === 'accounts') {
      removeAccount(state, row)
      return null
    }
    state[key] = rows.filter((entry) => entry !== row)
    if (key === 'groups') {
      for (const account of state.accounts.filter((entry) => String(entry.group_id) === id)) {
        if (params.delete_accounts) removeAccount(state, account)
        else account.group_id = null
      }
    }
    if (key === 'categories') {
      for (const tx of state.transactions) {
        if (String(tx.category_id) === id) tx.category_id = null
      }
    }
    return null
  }
  if (action === 'archive') row.is_archived = true
  else if (action === 'touch') row.last_used_at = new Date().toISOString()
  else Object.assign(row, body)
  return row
}

function handle(state, method, path, params, body) {
  const [, resource, id, action] = path.split('/')
  if (resource === 'auth') {
    if (id === 'logout') return null
    if (id === 'me') return Object.assign(state.user, body)
    // Login and registration return the local demo profile. Credentials are discarded.
    return { user: state.user, token: 'financeapp-demo' }
  }
  if (resource === 'transactions') return transactionsRequest(state, method, id, params, body)
  if (Object.hasOwn(collections, resource)) return collectionRequest(state, method, resource, id, action, params, body)
  if (id === 'balance-summary') {
    const accounts = state.accounts.filter((account) => !account.is_archived)
    return { total: round(accounts.reduce((sum, account) => sum + convert(state, account.balance, account.currency), 0)) }
  }
  const transactions = matchingTransactions(state, { ...params, type: params.type ?? 'expense' })
  if (id === 'by-category') return categoriesReport(state, transactions)
  if (id === 'by-day') return dailyReport(state, transactions, params)
  throw new Error(`Неизвестный маршрут демоверсии: ${path}`)
}

async function request(method, path, body, { params = {} } = {}) {
  const state = load()
  const data = handle(state, method, path, params, body)
  if (method !== 'get') save(state)
  return { data }
}

export default {
  get: (path, config) => request('get', path, undefined, config),
  post: (path, body) => request('post', path, body),
  put: (path, body) => request('put', path, body),
  patch: (path, body) => request('patch', path, body),
  delete: (path, config) => request('delete', path, undefined, config),
}
