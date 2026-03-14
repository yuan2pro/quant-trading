import React, { useState, useEffect } from 'react'
import { Card, Form, Select, Button, Space, message, Alert, Typography, Radio } from 'antd'
import axios from 'axios'

const { Text } = Typography
const API_BASE = '/api'
const { Option } = Select

// 主题配置
const THEMES = [
  {
    key: 'cyberpunk',
    name: '赛博朋克',
    description: '深色主题 + 霓虹色彩',
    colors: {
      primary: '#00f5ff',
      secondary: '#7b2cbf',
      accent: '#ff006e',
      background: '#12121a',
      card: '#1e1e2f'
    }
  },
  {
    key: 'classic-dark',
    name: '经典深色',
    description: '专业深色主题',
    colors: {
      primary: '#1890ff',
      secondary: '#597ef7',
      accent: '#096dd9',
      background: '#141414',
      card: '#1f1f1f'
    }
  },
  {
    key: 'light',
    name: '明亮浅色',
    description: '清爽浅色主题',
    colors: {
      primary: '#1890ff',
      secondary: '#69c0ff',
      accent: '#0050b3',
      background: '#f0f2f5',
      card: '#ffffff'
    }
  },
  {
    key: 'finance-blue',
    name: '金融蓝',
    description: '专业金融风格',
    colors: {
      primary: '#0050b3',
      secondary: '#1890ff',
      accent: '#003a8c',
      background: '#e6f7ff',
      card: '#ffffff'
    }
  },
  {
    key: 'trading-green',
    name: '交易绿',
    description: '股票交易风格',
    colors: {
      primary: '#389e0d',
      secondary: '#73d13d',
      accent: '#135200',
      background: '#f6ffed',
      card: '#ffffff'
    }
  },
  {
    key: 'ocean',
    name: '海洋蓝',
    description: '深邃海洋风格',
    colors: {
      primary: '#0050b3',
      secondary: '#003a8c',
      accent: '#001529',
      background: '#e6f7ff',
      card: '#bae7ff'
    }
  },
  {
    key: 'sunset',
    name: '日落橙',
    description: '温暖日落风格',
    colors: {
      primary: '#fa8c16',
      secondary: '#ffd666',
      accent: '#d46b08',
      background: '#fff7e6',
      card: '#ffffff'
    }
  },
  {
    key: 'purple-haze',
    name: '紫色迷雾',
    description: '神秘紫色风格',
    colors: {
      primary: '#722ed1',
      secondary: '#9254de',
      accent: '#531dab',
      background: '#f9f0ff',
      card: '#ffffff'
    }
  }
]

function Settings() {
  const [timezone, setTimezone] = useState('Asia/Shanghai')
  const [selectedTheme, setSelectedTheme] = useState(() => {
    return localStorage.getItem('app-theme') || 'cyberpunk'
  })
  const [loading, setLoading] = useState(false)
  const [form] = Form.useForm()

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    try {
      setLoading(true)
      const res = await axios.get(`${API_BASE}/settings/`)
      setTimezone(res.data.timezone || 'Asia/Shanghai')
      form.setFieldsValue({ timezone: res.data.timezone || 'Asia/Shanghai' })
      setLoading(false)
    } catch (error) {
      console.error('获取设置失败:', error)
      setLoading(false)
    }
  }

  const handleSave = async () => {
    try {
      const values = await form.validateFields()
      await axios.put(`${API_BASE}/settings/`, { timezone: values.timezone })
      message.success('时区设置保存成功')
      setTimezone(values.timezone)
    } catch (error) {
      message.error('保存失败')
    }
  }

  const handleThemeChange = (e) => {
    const themeKey = e.target.value
    setSelectedTheme(themeKey)
    applyTheme(themeKey)
    localStorage.setItem('app-theme', themeKey)
    message.success(`主题已切换为：${THEMES.find(t => t.key === themeKey)?.name}`)
  }

  const applyTheme = (themeKey) => {
    const theme = THEMES.find(t => t.key === themeKey)
    if (!theme) return

    const root = document.documentElement
    root.style.setProperty('--primary-color', theme.colors.primary, 'important')
    root.style.setProperty('--secondary-color', theme.colors.secondary, 'important')
    root.style.setProperty('--accent-color', theme.colors.accent, 'important')
    root.style.setProperty('--background-color', theme.colors.background, 'important')
    root.style.setProperty('--card-color', theme.colors.card, 'important')
    
    // 强制浏览器重新计算样式
    root.style.display = 'none'
    root.offsetHeight // 触发重排
    root.style.display = ''
  }

  // 初始化主题
  useEffect(() => {
    applyTheme(selectedTheme)
  }, [])

  // 监听主题变化，确保切换后立即生效
  useEffect(() => {
    applyTheme(selectedTheme)
  }, [selectedTheme])

  return (
    <div>
      <Card title="系统设置">
        {/* 主题选择 */}
        <Alert
          message="🎨 主题设置"
          description="选择你喜欢的界面主题风格"
          type="info"
          showIcon
          style={{ marginBottom: 24 }}
        />

        <Form layout="vertical" style={{ marginBottom: 32 }}>
          <Form.Item label="主题风格">
            <Radio.Group value={selectedTheme} onChange={handleThemeChange} buttonStyle="solid">
              {THEMES.map(theme => (
                <Radio.Button 
                  key={theme.key} 
                  value={theme.key}
                  style={{ 
                    background: theme.colors.card,
                    border: `2px solid ${selectedTheme === theme.key ? theme.colors.primary : 'transparent'}`,
                    color: selectedTheme === theme.key ? theme.colors.primary : '#fff',
                    marginBottom: 8,
                    marginRight: 8
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{ 
                      width: 20, 
                      height: 20, 
                      borderRadius: '50%', 
                      background: `linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.secondary})`,
                      marginBottom: 4
                    }} />
                    <span style={{ fontSize: 12 }}>{theme.name}</span>
                  </div>
                </Radio.Button>
              ))}
            </Radio.Group>
          </Form.Item>

          <Form.Item>
            <Alert
              message={`当前主题：${THEMES.find(t => t.key === selectedTheme)?.name}`}
              description={
                <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
                  {THEMES.find(t => t.key === selectedTheme) && (
                    <>
                      <div style={{ 
                        width: 40, 
                        height: 40, 
                        borderRadius: 8, 
                        background: THEMES.find(t => t.key === selectedTheme).colors.primary,
                        display: 'inline-block'
                      }} title="主色" />
                      <div style={{ 
                        width: 40, 
                        height: 40, 
                        borderRadius: 8, 
                        background: THEMES.find(t => t.key === selectedTheme).colors.secondary,
                        display: 'inline-block'
                      }} title="辅助色" />
                      <div style={{ 
                        width: 40, 
                        height: 40, 
                        borderRadius: 8, 
                        background: THEMES.find(t => t.key === selectedTheme).colors.accent,
                        display: 'inline-block'
                      }} title="强调色" />
                      <div style={{ 
                        width: 40, 
                        height: 40, 
                        borderRadius: 8, 
                        background: THEMES.find(t => t.key === selectedTheme).colors.background,
                        border: '1px solid #333',
                        display: 'inline-block'
                      }} title="背景色" />
                      <div style={{ 
                        width: 40, 
                        height: 40, 
                        borderRadius: 8, 
                        background: THEMES.find(t => t.key === selectedTheme).colors.card,
                        border: '1px solid #333',
                        display: 'inline-block'
                      }} title="卡片色" />
                    </>
                  )}
                </div>
              }
              type="success"
              showIcon
            />
          </Form.Item>
        </Form>

        {/* 时区设置 */}
        <Alert
          message="⏰ 系统时区设置"
          description="所有系统时间（定时任务、日志、报告）将使用此时区"
          type="info"
          showIcon
          style={{ marginBottom: 24 }}
        />

        <Form form={form} layout="vertical">
          <Form.Item 
            name="timezone" 
            label="时区"
            rules={[{ required: true, message: '请选择时区' }]}
          >
            <Select
              placeholder="选择时区"
              size="large"
            >
              <Option value="Asia/Shanghai">Asia/Shanghai (UTC+8) - 北京时间</Option>
              <Option value="Asia/Hong_Kong">Asia/Hong_Kong (UTC+8) - 香港时间</Option>
              <Option value="Asia/Singapore">Asia/Singapore (UTC+8) - 新加坡时间</Option>
              <Option value="Asia/Tokyo">Asia/Tokyo (UTC+9) - 日本时间</Option>
              <Option value="Asia/Seoul">Asia/Seoul (UTC+9) - 韩国时间</Option>
              <Option value="Asia/Bangkok">Asia/Bangkok (UTC+7) - 泰国时间</Option>
              <Option value="Asia/Jakarta">Asia/Jakarta (UTC+7) - 印尼时间</Option>
              <Option value="Europe/London">Europe/London (UTC+0/UTC+1) - 伦敦时间</Option>
              <Option value="Europe/Paris">Europe/Paris (UTC+1/UTC+2) - 巴黎时间</Option>
              <Option value="Europe/Berlin">Europe/Berlin (UTC+1/UTC+2) - 柏林时间</Option>
              <Option value="America/New_York">America/New_York (UTC-5/UTC-4) - 纽约时间</Option>
              <Option value="America/Los_Angeles">America/Los_Angeles (UTC-8/UTC-7) - 洛杉矶时间</Option>
              <Option value="America/Chicago">America/Chicago (UTC-6/UTC-5) - 芝加哥时间</Option>
              <Option value="UTC">UTC (协调世界时)</Option>
            </Select>
          </Form.Item>

          <Form.Item>
            <Space wrap>
              <Button type="primary" onClick={handleSave} size="large">
                保存设置
              </Button>
              <Button onClick={fetchSettings} size="large">
                重置
              </Button>
            </Space>
          </Form.Item>
        </Form>

        <Alert
          message="💡 提示"
          description={
            <div>
              <Text type="secondary">
                • 默认推荐使用时区：<strong>Asia/Shanghai (UTC+8)</strong><br/>
                • 修改时区后，所有定时任务（如美股报告 09:00、A 股盘前报告 09:25）将基于新时区执行<br/>
                • 日志时间戳、报告生成时间等所有系统时间将同步更新<br/>
                • 主题切换后立即生效，无需刷新页面
              </Text>
            </div>
          }
          type="success"
          showIcon
          style={{ marginTop: 24 }}
        />
      </Card>
    </div>
  )
}

export default Settings
