import React, { useState, useEffect } from 'react'
import { Card, Row, Col, Form, Input, Select, Switch, Button, Table, Tag, Space, message, Modal, Typography, Divider, Alert } from 'antd'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { PlusOutlined, EditOutlined, DeleteOutlined, BellOutlined } from '@ant-design/icons'

const { Text, Title } = Typography
const API_BASE = '/api'
const { Option } = Select
const { TextArea, Password } = Input

function Notifications() {
  const { t } = useTranslation()
  const [configs, setConfigs] = useState([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingConfig, setEditingConfig] = useState(null)
  const [selectedPreset, setSelectedPreset] = useState(null)
  const [form] = Form.useForm()
  const [testing, setTesting] = useState(null)

  // 通知渠道预设配置
  const NOTIFICATION_PRESETS = [
    { type: 'bark', name: t('Bark'), icon: '📱', description: 'iOS 推送通知', fields: ['webhook_url'], placeholders: { webhook_url: 'https://api.day.app/YOUR_KEY/' } },
    { type: 'feishu', name: t('Feishu'), icon: '📲', description: t('Feishu Bot Webhook'), fields: ['webhook_url'] },
    { type: 'telegram', name: t('Telegram'), icon: '✈️', description: t('Telegram Bot Push'), fields: ['bot_token', 'chat_id'] },
    { type: 'discord', name: t('Discord'), icon: '🎮', description: t('Discord Webhook'), fields: ['webhook_url'] },
    { type: 'email', name: t('Email'), icon: '📧', description: t('SMTP Email Notification'), fields: ['smtp_server', 'smtp_port', 'sender_email', 'sender_password', 'receiver_email'] },
    { type: 'wechat', name: t('WeChat Work'), icon: '💼', description: t('WeChat Work Bot'), fields: ['webhook_url'] },
    { type: 'dingtalk', name: t('DingTalk'), icon: '🔔', description: t('DingTalk Bot'), fields: ['webhook_url', 'secret'] },
    { type: 'pushdeer', name: t('PushDeer'), icon: '🦌', description: t('PushDeer Push'), fields: ['server_url', 'push_key'] },
  ]

  // 通知类型选项
  const NOTIFICATION_TYPES = [
    { value: 'trade_signal', label: t('Trade Signal'), description: t('Buy/Sell Signal Notification') },
    { value: 'order_filled', label: t('Order Filled'), description: t('Order Execution Notification') },
    { value: 'price_alert', label: t('Price Alert'), description: t('Price Threshold Alert') },
    { value: 'system_alert', label: t('System Alert'), description: t('System Error Alert') },
    { value: 'daily_report', label: t('Daily Report'), description: t('Daily Trading Summary') },
    { value: 'risk_warning', label: t('Risk Warning'), description: t('Position/Drawdown Risk Alert') },
  ]

  useEffect(() => {
    fetchConfigs()
  }, [])

  const fetchConfigs = async () => {
    try {
      setLoading(true)
      const res = await axios.get(`${API_BASE}/notifications/configs/`)
      setConfigs(res.data)
      setLoading(false)
    } catch (error) {
      console.error('获取配置列表失败:', error)
      setConfigs([])
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setEditingConfig(null)
    setSelectedPreset(null)
    form.resetFields()
    form.setFieldsValue({
      is_active: true,
      retry_count: 3,
      retry_interval: 60
    })
    setModalVisible(true)
  }

  const handlePresetSelect = (preset) => {
    setSelectedPreset(preset)
    form.setFieldsValue({
      channel_type: preset.type,
      name: preset.name
    })
  }

  const handleEdit = (record) => {
    setEditingConfig(record)
    setSelectedPreset(NOTIFICATION_PRESETS.find(p => p.type === record.channel_type))
    form.setFieldsValue({
      ...record,
      config_data: record.config_data || {}
    })
    setModalVisible(true)
  }

  const handleSubmit = async (e) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    
    try {
      const values = await form.validateFields()
      const configData = {}
      
      // 收集所选渠道的配置字段
      if (selectedPreset?.fields) {
        selectedPreset.fields.forEach(field => {
          if (values[field]) {
            configData[field] = values[field]
          }
        })
      }
      
      configData.notification_types = values.notification_types || []
      
      const payload = {
        name: values.name,
        channel_type: values.channel_type,
        config_data: configData,
        is_active: values.is_active,
        retry_count: values.retry_count,
        retry_interval: values.retry_interval
      }
      
      console.log('提交通知配置:', payload)
      
      if (editingConfig) {
        await axios.put(`${API_BASE}/notifications/configs/${editingConfig.id}`, payload)
        message.success(t('Configuration saved successfully'))
      } else {
        await axios.post(`${API_BASE}/notifications/configs/`, payload)
        message.success(t('Configuration saved successfully'))
      }
      
      setModalVisible(false)
      setSelectedPreset(null)
      form.resetFields()
      fetchConfigs()
    } catch (error) {
      console.error('保存失败:', error)
      if (error.response?.status === 404) {
        message.error('后端 API 未找到，请检查后端服务是否正常运行')
      } else {
        message.error(error.response?.data?.detail || t('Operation failed'))
      }
    }
  }

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/notifications/configs/${id}`)
      message.success(t('Configuration deleted successfully'))
      fetchConfigs()
    } catch (error) {
      message.error(t('Delete failed'))
    }
  }

  const handleToggle = async (id) => {
    try {
      await axios.put(`${API_BASE}/notifications/configs/${id}/toggle`)
      message.success(t('Status updated'))
      fetchConfigs()
    } catch (error) {
      message.error(t('Toggle failed'))
    }
  }

  const handleTest = async (configId) => {
    try {
      setTesting(configId)
      message.loading(t('Sending test notification...'), 0)
      const res = await axios.post(`${API_BASE}/notifications/configs/${configId}/test`)
      message.destroy()
      message.success(res.data.message || t('Test notification sent'))
      setTesting(null)
    } catch (error) {
      message.destroy()
      message.error(error.response?.data?.detail || t('Send failed'))
      setTesting(null)
    }
  }

  const columns = [
    { 
      title: t('Name'), 
      dataIndex: 'name', 
      key: 'name',
      render: (text, record) => (
        <Space>
          <Text strong>{text}</Text>
          {NOTIFICATION_PRESETS.find(p => p.type === record.channel_type)?.icon}
        </Space>
      )
    },
    { 
      title: t('Channel'), 
      dataIndex: 'channel_type', 
      key: 'channel_type',
      render: (type) => {
        const preset = NOTIFICATION_PRESETS.find(p => p.type === type)
        return <Tag color="blue">{preset?.name || type}</Tag>
      }
    },
    { 
      title: t('Notification Types'), 
      key: 'notification_types',
      render: (_, record) => {
        const types = record.config_data?.notification_types || []
        if (types.length === 0) return <Text type="secondary">{t('All')}</Text>
        return (
          <Space wrap>
            {types.slice(0, 3).map(t_type => {
              const type = NOTIFICATION_TYPES.find(nt => nt.value === t_type)
              return <Tag key={t_type} color="purple">{type?.label || t_type}</Tag>
            })}
            {types.length > 3 && <Tag>+{types.length - 3}</Tag>}
          </Space>
        )
      }
    },
    { 
      title: t('Status'), 
      dataIndex: 'is_active', 
      key: 'is_active',
      render: (active) => active ? <Tag color="green">{t('Enabled')}</Tag> : <Tag color="default">{t('Disabled')}</Tag>
    },
    { 
      title: t('Actions'), 
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button 
            type="link" 
            size="small" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
          >
            {t('Edit')}
          </Button>
          <Button 
            type="link" 
            size="small" 
            icon={<BellOutlined />} 
            onClick={() => handleTest(record.id)}
            loading={testing === record.id}
          >
            {t('Test')}
          </Button>
          <Switch
            size="small"
            checked={record.is_active}
            onChange={() => handleToggle(record.id)}
          />
          <Button 
            type="link" 
            size="small" 
            danger 
            icon={<DeleteOutlined />} 
            onClick={() => handleDelete(record.id)}
          >
            {t('Delete')}
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <Alert
        message={t('Notification Configuration')}
        description={t('Configure trading system notification channels, supporting multiple push methods.')}
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
      />

      <div className="action-bar" style={{ marginBottom: 16 }}>
        <Button 
          type="primary" 
          icon={<PlusOutlined />} 
          onClick={handleCreate}
        >
          {t('Add Notification Channel')}
        </Button>
      </div>

      <Card title={t('Notification Channels')}>
        <Table
          columns={columns}
          dataSource={configs}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
        />
        {configs.length === 0 && !loading && (
          <div style={{ textAlign: 'center', color: '#999', padding: 24 }}>
            {t('No notification configurations')}
          </div>
        )}
      </Card>

      <Modal
        title={editingConfig ? t('Edit Notification Configuration') : t('Add Notification Channel')}
        open={modalVisible}
        onOk={(e) => handleSubmit(e)}
        onCancel={() => {
          setModalVisible(false)
          form.resetFields()
          setSelectedPreset(null)
        }}
        width={750}
        destroyOnClose
        okText={t('OK')}
        cancelText={t('Cancel')}
      >
        {!selectedPreset && !editingConfig && (
          <div style={{ marginBottom: 24 }}>
            <Title level={5}>{t('Select Notification Channel')}</Title>
            <Row gutter={[12, 12]}>
              {NOTIFICATION_PRESETS.map(preset => (
                <Col xs={12} sm={8} key={preset.type}>
                  <Card
                    size="small"
                    hoverable
                    onClick={() => handlePresetSelect(preset)}
                    style={{ 
                      cursor: 'pointer',
                      height: '100%',
                      borderColor: selectedPreset?.type === preset.type ? '#1890ff' : '#d9d9d9',
                      background: selectedPreset?.type === preset.type ? 'rgba(24, 145, 255, 0.1)' : 'transparent'
                    }}
                  >
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 32, marginBottom: 8 }}>{preset.icon}</div>
                      <strong>{preset.name}</strong>
                      <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                        {preset.description}
                      </div>
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          </div>
        )}

        {(selectedPreset || editingConfig) && (
          <Form form={form} layout="vertical">
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item 
                  name="name" 
                  label={t('Configuration Name')} 
                  rules={[{ required: true, message: t('Please enter configuration name') }]}
                >
                  <Input placeholder={t('Give this configuration a name')} />
                </Form.Item>
              </Col>
              
              <Col xs={24} sm={12}>
                <Form.Item label={t('Channel Type')}>
                  <Tag color="blue">{selectedPreset?.icon} {selectedPreset?.name || editingConfig?.channel_type}</Tag>
                  <Button 
                    type="link" 
                    size="small" 
                    onClick={() => setSelectedPreset(null)}
                    style={{ marginLeft: 8 }}
                  >
                    {t('Change')}
                  </Button>
                </Form.Item>
              </Col>
            </Row>

            <Form.Item 
              name="notification_types" 
              label={t('Notification Types')}
              extra={t('Leave empty to receive all types')}
            >
              <Select
                mode="multiple"
                placeholder={t('Select notification types')}
                style={{ width: '100%' }}
              >
                {NOTIFICATION_TYPES.map(type => (
                  <Option key={type.value} value={type.value}>
                    {type.label}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Divider orientation="left">{t('API Configuration')}</Divider>

            {selectedPreset?.fields?.includes('server_url') && (
              <Form.Item
                name="server_url"
                label={t('Server URL')}
                rules={[{ required: true, message: t('Please enter server URL') }]}
              >
                <Input placeholder="https://..." />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('device_key') && (
              <Form.Item
                name="device_key"
                label={t('Device Key')}
                rules={[{ required: true, message: t('Please enter device key') }]}
              >
                <Password />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('webhook_url') && (
              <Form.Item
                name="webhook_url"
                label={t('Webhook URL')}
                rules={[{ required: true, message: t('Please enter Webhook URL') }]}
                extra={selectedPreset.type === 'bark' ? '格式：https://api.day.app/YOUR_DEVICE_KEY/' : undefined}
              >
                <TextArea 
                  rows={2} 
                  placeholder={selectedPreset.placeholders?.webhook_url || 'https://...'} 
                />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('bot_token') && (
              <Form.Item
                name="bot_token"
                label={t('Bot Token')}
                rules={[{ required: true, message: t('Please enter Bot Token') }]}
              >
                <Password />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('chat_id') && (
              <Form.Item
                name="chat_id"
                label={t('Chat ID')}
                rules={[{ required: true, message: t('Please enter Chat ID') }]}
              >
                <Input />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('smtp_server') && (
              <>
                <Form.Item
                  name="smtp_server"
                  label={t('SMTP Server')}
                  rules={[{ required: true, message: t('Please enter SMTP server') }]}
                >
                  <Input placeholder="smtp.example.com" />
                </Form.Item>
                
                <Form.Item
                  name="smtp_port"
                  label={t('SMTP Port')}
                  rules={[{ required: true, message: t('Please enter SMTP port') }]}
                >
                  <Input placeholder="587" />
                </Form.Item>
                
                <Form.Item
                  name="sender_email"
                  label={t('Sender Email')}
                  rules={[{ required: true, message: t('Please enter sender email') }]}
                >
                  <Input placeholder="your@email.com" />
                </Form.Item>
                
                <Form.Item
                  name="sender_password"
                  label={t('Password')}
                  rules={[{ required: true, message: t('Please enter password') }]}
                >
                  <Password />
                </Form.Item>
                
                <Form.Item
                  name="receiver_email"
                  label={t('Receiver Email')}
                  rules={[{ required: true, message: t('Please enter receiver email') }]}
                >
                  <Input placeholder="receiver@email.com" />
                </Form.Item>
              </>
            )}

            {selectedPreset?.fields?.includes('secret') && (
              <Form.Item
                name="secret"
                label={t('Secret')}
                extra={t('Optional signing secret')}
              >
                <Password />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('push_key') && (
              <Form.Item
                name="push_key"
                label={t('Push Key')}
                rules={[{ required: true, message: t('Please enter Push Key') }]}
              >
                <Password />
              </Form.Item>
            )}

            <Divider orientation="left">{t('Advanced Settings')}</Divider>

            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item 
                  name="is_active" 
                  label={t('Status')}
                  valuePropName="checked"
                  initialValue={true}
                >
                  <Switch checkedChildren={t('Enabled')} unCheckedChildren={t('Disabled')} />
                </Form.Item>
              </Col>
              
              <Col xs={24} sm={12}>
                <Form.Item 
                  name="retry_count" 
                  label={t('Retry Count')}
                >
                  <InputNumber min={0} max={10} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item 
                  name="retry_interval" 
                  label={t('Retry Interval')}
                  extra={t('seconds')}
                >
                  <InputNumber min={10} max={3600} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </Form>
        )}
      </Modal>
    </div>
  )
}

export default Notifications
