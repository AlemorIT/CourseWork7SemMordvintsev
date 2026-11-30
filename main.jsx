import { createRoot } from 'react-dom/client'
import { resetDemo } from './api.js'
import Demo from './Demo.jsx'
import './mockups.css'
import './glass.css'

const url = new URL(location.href)
if (url.searchParams.get('reset') === '1') {
  resetDemo()
  localStorage.removeItem('financeapp-demo-presentation')
  url.searchParams.delete('reset')
  history.replaceState(null, '', url)
}

createRoot(document.getElementById('root')).render(<Demo />)
