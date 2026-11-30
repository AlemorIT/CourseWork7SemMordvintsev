import { ArrowDown, ArrowLeftRight, ArrowUp, Briefcase, Bus, Film, ShoppingCart, Wallet } from 'lucide-react'

export const types = {
  income: { label: 'Доход', icon: ArrowDown, tone: 'plus', sign: '+' },
  expense: { label: 'Расход', icon: ArrowUp, tone: 'minus', sign: '−' },
  transfer: { label: 'Перевод', icon: ArrowLeftRight, tone: 'accent', sign: '' },
}

const moneyFormat = new Intl.NumberFormat('ru', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = (value) => moneyFormat.format(value)
export const day = (date = new Date()) => date.toLocaleDateString('en-CA')
export const categoryIcon = (category) => ({
  'Продукты': ShoppingCart, 'Транспорт': Bus, 'Досуг': Film, 'Зарплата': Briefcase,
})[category?.name] ?? Wallet
export const gradient = (color) => `linear-gradient(135deg, color-mix(in srgb, ${color} 68%, #0b1220), color-mix(in srgb, ${color} 42%, #0b1220))`
