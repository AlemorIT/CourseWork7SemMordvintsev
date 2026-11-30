const account = (id, name, type, balance, color) => ({
  id, name, type, balance, color, currency: 'BYN', group_id: 1, is_archived: false,
})

const category = (id, name, type, icon, color) => ({ id, name, type, icon, color })

export const demoName = 'Александр'

export function initialDemo() {
  const operations = [
    [0, 9, 1, 1, 12.5, 'Кофе и завтрак'],
    [1, 18, 1, 1, 43.8, 'Продукты на неделю'],
    [2, 14, 2, 2, 7.5, 'Проезд'],
    [3, 12, 1, 3, 32, 'Кино'],
    [5, 10, 1, 4, 1800, 'Зарплата'],
    [6, 16, 1, 1, 28.9, 'Продукты'],
    [8, 15, 2, 2, 10, 'Проезд'],
    [10, 19, 1, 3, 25, 'Книга'],
  ]

  return {
    user: {
      id: 1, name: demoName, email: 'demo@example.test', base_currency: 'BYN',
      daily_limit: 60, theme: 'dark', created_at: new Date().toISOString(),
    },
    groups: [{ id: 1, name: 'Личные счета', sort_order: 0 }],
    accounts: [
      account(1, 'Основная карта', 'card', 1240.5, '#5b8cff'),
      account(2, 'Наличные', 'cash', 85, '#d8b04a'),
      account(3, 'Накопления', 'deposit', 500, '#10b981'),
    ],
    categories: [
      category(1, 'Продукты', 'expense', '🛒', '#a3e635'),
      category(2, 'Транспорт', 'expense', '🚌', '#60a5fa'),
      category(3, 'Досуг', 'expense', '🎬', '#8b5cf6'),
      category(4, 'Зарплата', 'income', '💰', '#10b981'),
    ],
    transactions: operations.map(([daysAgo, hour, accountId, categoryId, amount, comment]) => {
      const date = new Date()
      date.setDate(date.getDate() - daysAgo)
      date.setHours(hour, 0, 0, 0)
      return {
        id: crypto.randomUUID(), account_id: accountId, category_id: categoryId, to_account_id: null,
        type: categoryId === 4 ? 'income' : 'expense', currency: 'BYN',
        amount, comment, transacted_at: date.toISOString(),
      }
    }),
  }
}
