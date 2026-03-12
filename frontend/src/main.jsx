import React, { useState, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import zhTW from 'antd/locale/zh_TW'
import enUS from 'antd/locale/en_US'
import App from './App'
import './i18n'
import './index.css'

function Root() {
  const [locale, setLocale] = useState(zhCN)
  
  useEffect(() => {
    const lang = localStorage.getItem('language') || 'zh'
    if (lang === 'zh-TW') {
      setLocale(zhTW)
    } else if (lang === 'en') {
      setLocale(enUS)
    } else {
      setLocale(zhCN)
    }
  }, [])
  
  return (
    <React.StrictMode>
      <ConfigProvider locale={locale}>
        <App />
      </ConfigProvider>
    </React.StrictMode>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root />)
