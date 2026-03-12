import React, { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom'
import { Layout, Menu, Dropdown, Select } from 'antd'
import { useTranslation } from 'react-i18next'
import {
  DashboardOutlined,
  LineChartOutlined,
  ExperimentOutlined,
  SettingOutlined,
  HistoryOutlined,
  WalletOutlined,
  SwapOutlined,
  MenuOutlined,
  PlayCircleOutlined,
  FileTextOutlined,
  BellOutlined,
  DownOutlined,
  ApiOutlined,
  RobotOutlined
} from '@ant-design/icons'
import Dashboard from './pages/Dashboard'
import Strategies from './pages/Strategies'
import Backtest from './pages/Backtest'
import Trading from './pages/Trading'
import Positions from './pages/Positions'
import Settings from './pages/Settings'
import Exchanges from './pages/Exchanges'
import Monitor from './pages/Monitor'
import Logs from './pages/Logs'
import Symbols from './pages/Symbols'
import Notifications from './pages/Notifications'
import DataSources from './pages/DataSources'
import AIConfig from './pages/AIConfig'
import AIChat from './pages/AIChat'

const { Header, Content, Sider } = Layout

function AppContent() {
  const location = useLocation()
  const { t, i18n } = useTranslation()
  const [collapsed, setCollapsed] = useState(false)
  const [current, setCurrent] = React.useState('')

  const handleLanguageChange = (lang) => {
    i18n.changeLanguage(lang)
    localStorage.setItem('language', lang)
  }

  useEffect(() => {
    const path = location.pathname === '/' ? '/' : location.pathname.replace('/', '')
    setCurrent(path)
  }, [location.pathname])

  const menuItems = [
    { key: '/', icon: <DashboardOutlined />, label: t('Dashboard'), link: '/' },
    { key: 'monitor', icon: <PlayCircleOutlined />, label: t('Monitor'), link: '/monitor' },
    { key: 'symbols', icon: <WalletOutlined />, label: t('Symbols'), link: '/symbols' },
    { key: 'data-sources', icon: <ApiOutlined />, label: t('Data Sources'), link: '/data-sources' },
    { key: 'ai-config', icon: <RobotOutlined />, label: t('AI Config'), link: '/ai-config' },
    { key: 'ai-chat', icon: <RobotOutlined />, label: 'AI 聊天', link: '/ai-chat' },
    { key: 'notifications', icon: <BellOutlined />, label: t('Notifications'), link: '/notifications' },
    { key: 'exchanges', icon: <SwapOutlined />, label: t('Exchanges'), link: '/exchanges' },
    { key: 'strategies', icon: <ExperimentOutlined />, label: t('Strategies'), link: '/strategies' },
    { key: 'backtest', icon: <LineChartOutlined />, label: t('Backtest'), link: '/backtest' },
    { key: 'trading', icon: <HistoryOutlined />, label: t('Trading'), link: '/trading' },
    { key: 'positions', icon: <WalletOutlined />, label: t('Positions'), link: '/positions' },
    { key: 'logs', icon: <FileTextOutlined />, label: t('Logs'), link: '/logs' },
    { key: 'settings', icon: <SettingOutlined />, label: t('Settings'), link: '/settings' },
  ]

  const handleMenuClick = (e) => {
    const item = menuItems.find(i => i.key === e.key)
    if (item) {
      window.location.href = item.link
    }
  }

  // 移动端下拉菜单
  const mobileMenuItems = menuItems.map(item => ({
    key: item.key,
    icon: item.icon,
    label: (
      <a href={item.link} style={{ color: '#fff' }}>
        {item.label}
      </a>
    )
  }))

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* 桌面端左侧菜单 */}
      <Sider
        className="desktop-sider"
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={200}
        style={{
          background: 'var(--cyber-dark)',
          borderRight: '1px solid rgba(123, 44, 191, 0.5)',
          boxShadow: 'var(--glow-purple)',
          overflow: 'auto',
          height: '100vh',
          position: 'sticky',
          top: 0,
          zIndex: 1000
        }}
      >
        {/* Logo */}
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(123, 44, 191, 0.2)',
          borderBottom: '1px solid rgba(123, 44, 191, 0.5)'
        }}>
          {collapsed ? (
            <span style={{ fontSize: 28 }}>🚀</span>
          ) : (
            <div style={{
              color: 'var(--cyber-cyan)',
              fontWeight: 'bold',
              fontSize: 14,
              fontFamily: 'Orbitron, sans-serif',
              textShadow: 'var(--glow-cyan)',
              textAlign: 'center',
              padding: '0 8px'
            }}>
              🚀 {t('Quant Trading System')}
            </div>
          )}
        </div>

        {/* 菜单 */}
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[current]}
          onClick={handleMenuClick}
          items={menuItems}
          style={{
            background: 'transparent',
            border: 'none',
            height: 'calc(100vh - 64px)',
            overflowY: 'auto'
          }}
        />
      </Sider>

      <Layout>
        {/* 顶部导航栏 */}
        <Header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--cyber-dark)',
            borderBottom: '1px solid rgba(123, 44, 191, 0.5)',
            boxShadow: 'var(--glow-purple)',
            padding: '0 24px',
            position: 'sticky',
            top: 0,
            zIndex: 999
          }}
        >
          {/* 左侧：页面标题 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              color: '#fff',
              fontSize: 16,
              fontWeight: 600
            }}>
              {menuItems.find(item => item.key === current)?.label || t('Dashboard')}
            </div>
          </div>

          {/* 右侧：语言切换 + 移动端菜单 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* 语言切换器（桌面端显示） */}
            <Select
              value={i18n.language}
              onChange={handleLanguageChange}
              style={{ width: 140 }}
              size="small"
              options={[
                { value: 'zh', label: '简体中文' },
                { value: 'zh-TW', label: '繁體中文' },
                { value: 'en', label: 'English' }
              ]}
            />

            {/* 移动端菜单按钮（右上角下拉） */}
            <Dropdown
              menu={{ items: mobileMenuItems }}
              trigger={['click']}
              placement="bottomRight"
              className="mobile-menu-dropdown"
            >
              <div
                style={{
                  display: 'none',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  background: 'rgba(123, 44, 191, 0.2)',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  border: '1px solid rgba(123, 44, 191, 0.5)'
                }}
                className="mobile-menu-trigger"
              >
                <MenuOutlined style={{ color: 'var(--cyber-cyan)', fontSize: 18 }} />
                <DownOutlined style={{ color: '#fff', fontSize: 12 }} />
              </div>
            </Dropdown>
          </div>
        </Header>

        {/* 内容区域 */}
        <Content style={{ margin: '16px', marginTop: '0' }}>
          <div
            style={{
              padding: 24,
              minHeight: 'calc(100vh - 80px)',
              background: 'rgba(18, 18, 26, 0.8)',
              borderRadius: 8,
              border: '1px solid rgba(123, 44, 191, 0.3)',
              boxShadow: 'var(--glow-purple)'
            }}
          >
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/monitor" element={<Monitor />} />
              <Route path="/symbols" element={<Symbols />} />
              <Route path="/data-sources" element={<DataSources />} />
              <Route path="/ai-config" element={<AIConfig />} />
              <Route path="/ai-chat" element={<AIChat />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/exchanges" element={<Exchanges />} />
              <Route path="/strategies" element={<Strategies />} />
              <Route path="/backtest" element={<Backtest />} />
              <Route path="/trading" element={<Trading />} />
              <Route path="/positions" element={<Positions />} />
              <Route path="/logs" element={<Logs />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </div>
        </Content>
      </Layout>

      {/* 主题 CSS 变量 + 移动端样式 */}
      <style>{`
        :root {
          --primary-color: #00f5ff;
          --secondary-color: #7b2cbf;
          --accent-color: #ff006e;
          --background-color: #12121a;
          --card-color: #1e1e2f;
          --text-color: #ffffff;
          --border-color: rgba(123, 44, 191, 0.3);
        }
        
        @media (max-width: 992px) {
          .mobile-menu-trigger {
            display: flex !important;
          }
        }
        @media (min-width: 993px) {
          .mobile-menu-trigger {
            display: none !important;
          }
        }
      `}</style>
    </Layout>
  )
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  )
}

export default App
