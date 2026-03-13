import React, { useState, useEffect, useRef } from 'react'
import { Card, Select, Input, Button, Space, Typography, Spin, Alert, Avatar, List, message } from 'antd'
import { SendOutlined, RobotOutlined, UserOutlined, ClearOutlined } from '@ant-design/icons'
import axios from 'axios'

const { Text } = Typography
const { TextArea } = Input
const { Option } = Select

const API_BASE = '/api'

function AIChat() {
  const [aiConfigs, setAiConfigs] = useState([])
  const [selectedConfig, setSelectedConfig] = useState(null)
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: '你好！我是 AI 助手，有什么可以帮你的吗？',
      timestamp: new Date().toISOString()
    }
  ])
  const [inputValue, setInputValue] = useState('')
  const messagesEndRef = useRef(null)

  useEffect(() => {
    fetchAiConfigs()
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const fetchAiConfigs = async () => {
    try {
      setLoading(true)
      const res = await axios.get(`${API_BASE}/ai-configs/`)
      const activeConfigs = res.data.filter(c => c.is_active)
      setAiConfigs(activeConfigs)
      if (activeConfigs.length > 0) {
        // 选择默认配置或第一个配置
        const defaultConfig = activeConfigs.find(c => c.is_default) || activeConfigs[0]
        setSelectedConfig(defaultConfig)
      }
      setLoading(false)
    } catch (error) {
      console.error('获取 AI 配置失败:', error)
      setLoading(false)
    }
  }

  const handleSendMessage = async () => {
    if (!inputValue.trim() || !selectedConfig) return

    const userMessage = {
      role: 'user',
      content: inputValue.trim(),
      timestamp: new Date().toISOString()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setSending(true)

    try {
      const res = await axios.post(`${API_BASE}/ai-configs/${selectedConfig.id}/chat`, {
        messages: [...messages, userMessage].map(m => ({
          role: m.role,
          content: m.content
        }))
      })

      const assistantMessage = {
        role: 'assistant',
        content: res.data.response || res.data.message || '抱歉，我没有理解你的意思',
        timestamp: new Date().toISOString()
      }

      setMessages(prev => [...prev, assistantMessage])
    } catch (error) {
      console.error('发送消息失败:', error)
      message.error(error.response?.data?.detail || '发送消息失败，请重试')
      
      const errorMessage = {
        role: 'assistant',
        content: '抱歉，出错了：' + (error.response?.data?.detail || '请稍后重试'),
        timestamp: new Date().toISOString()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setSending(false)
    }
  }

  const handleClearChat = () => {
    setMessages([
      {
        role: 'assistant',
        content: '对话已清空，有什么可以帮你的吗？',
        timestamp: new Date().toISOString()
      }
    ])
    message.success('对话已清空')
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <Spin size="large" tip="加载中..." />
      </div>
    )
  }

  return (
    <div>
      <Card 
        title={
          <Space>
            <RobotOutlined />
            <span>AI 智能助手</span>
          </Space>
        }
        extra={
          <Space>
            <Select
              value={selectedConfig?.id}
              onChange={(value) => {
                const config = aiConfigs.find(c => c.id === value)
                setSelectedConfig(config)
              }}
              style={{ width: 200 }}
              placeholder="选择 AI 服务商"
              loading={loading}
            >
              {aiConfigs.map(config => (
                <Option key={config.id} value={config.id}>
                  {config.name} {config.is_default && '⭐'}
                </Option>
              ))}
            </Select>
            <Button 
              icon={<ClearOutlined />} 
              onClick={handleClearChat}
              title="清空对话"
            >
              清空
            </Button>
          </Space>
        }
        style={{ height: 'calc(100vh - 100px)' }}
      >
        {aiConfigs.length === 0 ? (
          <Alert
            message="未配置 AI 服务商"
            description={
              <div>
                请先在 <a href="/ai-config">AI 配置</a> 页面添加 AI 服务商配置
              </div>
            }
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
          />
        ) : (
          <>
            {/* 消息列表 */}
            <div style={{ 
              height: 'calc(100vh - 280px)', 
              overflowY: 'auto', 
              marginBottom: 16,
              padding: '16px',
              background: 'rgba(18, 18, 26, 0.95)',
              borderRadius: '8px',
              border: '1px solid rgba(123, 44, 191, 0.3)'
            }}>
              <List
                dataSource={messages}
                renderItem={(item) => (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: item.role === 'user' ? 'flex-end' : 'flex-start',
                      marginBottom: 16
                    }}
                  >
                    {item.role === 'assistant' && (
                      <Avatar 
                        icon={<RobotOutlined />} 
                        style={{ 
                          marginRight: 8, 
                          background: '#7b2cbf',
                          flexShrink: 0
                        }} 
                      />
                    )}
                    <div
                      style={{
                        maxWidth: '70%',
                        padding: '12px 16px',
                        borderRadius: '12px',
                        background: item.role === 'user' ? '#7b2cbf' : 'rgba(123, 44, 191, 0.15)',
                        color: item.role === 'user' ? '#ffffff' : '#e0e0e0',
                        boxShadow: '0 2px 8px rgba(123, 44, 191, 0.2)',
                        border: item.role === 'user' ? '1px solid rgba(123, 44, 191, 0.5)' : '1px solid rgba(123, 44, 191, 0.2)'
                      }}
                    >
                      <Text style={{ 
                        color: item.role === 'user' ? '#ffffff' : '#e0e0e0',
                        whiteSpace: 'pre-wrap',
                        lineHeight: 1.6
                      }}>
                        {item.content}
                      </Text>
                      <div style={{ 
                        fontSize: 12, 
                        marginTop: 8, 
                        opacity: 0.6,
                        textAlign: 'right'
                      }}>
                        {new Date(item.timestamp).toLocaleTimeString('zh-CN', { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </div>
                    </div>
                    {item.role === 'user' && (
                      <Avatar 
                        icon={<UserOutlined />} 
                        style={{ 
                          marginLeft: 8, 
                          background: '#52c41a',
                          flexShrink: 0
                        }} 
                      />
                    )}
                  </div>
                )}
              />
              <div ref={messagesEndRef} />
            </div>

            {/* 输入框 */}
            <div style={{ position: 'absolute', bottom: 16, left: 16, right: 16 }}>
              <Space.Compact style={{ width: '100%' }}>
                <TextArea
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="输入消息，按 Enter 发送..."
                  autoSize={{ minRows: 1, maxRows: 4 }}
                  disabled={!selectedConfig || sending}
                  style={{ fontSize: 14 }}
                />
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  onClick={handleSendMessage}
                  loading={sending}
                  disabled={!inputValue.trim() || !selectedConfig}
                  size="large"
                >
                  发送
                </Button>
              </Space.Compact>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}

export default AIChat
