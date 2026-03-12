import React, { useState, useEffect } from 'react'
import { Card, Row, Col, Form, Input, Select, Switch, Button, Table, Tag, Space, message, Modal, Typography, Divider, Alert } from 'antd'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { PlusOutlined, EditOutlined, DeleteOutlined, ApiOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons'

const { Text, Title } = Typography
const API_BASE = '/api'
const { Option } = Select
const { TextArea, Password } = Input

// 数据源预设配置
const DATA_SOURCE_PRESETS = [
  { 
    market: 'A 股', 
    name: 'Tushare', 
    icon: '📈',
    description: 'A 股行情数据',
    fields: ['token', 'base_url'],
    placeholders: {
      token: 'Tushare API Token',
      base_url: 'http://api.tushare.pro'
    }
  },
  { 
    market: 'A 股', 
    name: 'AkShare', 
    icon: '📊',
    description: '开源财经数据',
    fields: ['base_url'],
    placeholders: {
      base_url: 'https://www.akshare.xyz'
    }
  },
  { 
    market: '港股', 
    name: '富途牛牛', 
    icon: '🐂',
    description: '港股行情数据',
    fields: ['api_key', 'secret'],
    placeholders: {
      api_key: 'Futu API Key',
      secret: 'Futu Secret'
    }
  },
  { 
    market: '港股', 
    name: '老虎证券', 
    icon: '🐯',
    description: '港股行情数据',
    fields: ['api_key', 'account_id'],
    placeholders: {
      api_key: 'Tiger API Key',
      account_id: 'Tiger Account ID'
    }
  },
  { 
    market: '美股', 
    name: 'Alpha Vantage', 
    icon: '📉',
    description: '美股行情数据',
    fields: ['api_key'],
    placeholders: {
      api_key: 'Alpha Vantage API Key'
    }
  },
  { 
    market: '美股', 
    name: 'Yahoo Finance', 
    icon: '💰',
    description: '美股行情数据',
    fields: ['base_url'],
    placeholders: {
      base_url: 'https://query1.finance.yahoo.com'
    }
  },
  { 
    market: '加密货币', 
    name: 'Binance', 
    icon: '🟡',
    description: '币安行情数据',
    fields: ['api_key', 'api_secret'],
    placeholders: {
      api_key: 'Binance API Key',
      api_secret: 'Binance API Secret'
    }
  },
  { 
    market: '加密货币', 
    name: 'CoinGecko', 
    icon: '🦎',
    description: '加密货币行情数据',
    fields: ['api_key'],
    placeholders: {
      api_key: 'CoinGecko API Key (可选)'
    }
  },
  { 
    market: '加密货币', 
    name: 'OKX', 
    icon: '🔵',
    description: 'OKX 行情数据',
    fields: ['api_key', 'api_secret', 'api_passphrase'],
    placeholders: {
      api_key: 'OKX API Key',
      api_secret: 'OKX API Secret',
      api_passphrase: 'OKX API Passphrase'
    }
  },
]

function DataSources() {
  const { t } = useTranslation()
  const [configs, setConfigs] = useState([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingConfig, setEditingConfig] = useState(null)
  const [selectedPreset, setSelectedPreset] = useState(null)
  const [form] = Form.useForm()
  const [testing, setTesting] = useState(null)

  useEffect(() => {
    fetchConfigs()
  }, [])

  const fetchConfigs = async () => {
    try {
      setLoading(true)
      const res = await axios.get(`${API_BASE}/data-sources/`)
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
      is_active: true
    })
    setModalVisible(true)
  }

  const handlePresetSelect = (preset) => {
    setSelectedPreset(preset)
    form.setFieldsValue({
      market_type: preset.market,
      source_name: preset.name
    })
  }

  const handleEdit = (record) => {
    setEditingConfig(record)
    setSelectedPreset(DATA_SOURCE_PRESETS.find(p => p.name === record.source_name && p.market === record.market_type))
    form.setFieldsValue({
      ...record,
      config_data: record.config_data || {}
    })
    setModalVisible(true)
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      const configData = {}
      
      if (selectedPreset?.fields) {
        selectedPreset.fields.forEach(field => {
          if (values[field]) {
            configData[field] = values[field]
          }
        })
      }
      
      const payload = {
        market_type: values.market_type,
        source_name: values.source_name,
        config_data: configData,
        is_active: values.is_active,
        priority: values.priority || 0
      }
      
      console.log('提交数据源配置:', payload)
      
      if (editingConfig) {
        await axios.put(`${API_BASE}/data-sources/${editingConfig.id}`, payload)
        message.success(t('Configuration saved successfully'))
      } else {
        await axios.post(`${API_BASE}/data-sources/`, payload)
        message.success(t('Configuration saved successfully'))
      }
      
      setModalVisible(false)
      setSelectedPreset(null)
      form.resetFields()
      fetchConfigs()
    } catch (error) {
      console.error('保存失败:', error)
      message.error(error.response?.data?.detail || t('Operation failed'))
    }
  }

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/data-sources/${id}`)
      message.success(t('Configuration deleted successfully'))
      fetchConfigs()
    } catch (error) {
      message.error(t('Delete failed'))
    }
  }

  const handleToggle = async (id) => {
    try {
      await axios.put(`${API_BASE}/data-sources/${id}/toggle`)
      message.success(t('Status updated'))
      fetchConfigs()
    } catch (error) {
      message.error(t('Toggle failed'))
    }
  }

  const handleTest = async (configId) => {
    try {
      setTesting(configId)
      message.loading(t('Testing connection...'), 0)
      const res = await axios.post(`${API_BASE}/data-sources/${configId}/test`)
      message.destroy()
      message.success(res.data.message || t('Connection successful'))
      setTesting(null)
    } catch (error) {
      message.destroy()
      message.error(error.response?.data?.detail || t('Connection failed'))
      setTesting(null)
    }
  }

  const columns = [
    { 
      title: t('Market'), 
      dataIndex: 'market_type', 
      key: 'market_type',
      width: 100,
      render: (text) => {
        const colors = { 'A 股': 'red', '港股': 'orange', '美股': 'blue', '加密货币': 'gold' }
        return <Tag color={colors[text] || 'default'}>{text}</Tag>
      }
    },
    { 
      title: t('Name'), 
      dataIndex: 'source_name', 
      key: 'source_name',
      render: (text, record) => {
        const preset = DATA_SOURCE_PRESETS.find(p => p.name === text)
        return (
          <Space>
            <Text strong>{preset?.icon} {text}</Text>
          </Space>
        )
      }
    },
    { 
      title: t('Description'), 
      dataIndex: 'description', 
      key: 'description',
      ellipsis: true
    },
    { 
      title: t('Status'), 
      dataIndex: 'is_active', 
      key: 'is_active',
      width: 100,
      render: (active) => active ? <Tag color="green">{t('Enabled')}</Tag> : <Tag color="default">{t('Disabled')}</Tag>
    },
    { 
      title: t('Actions'), 
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space size="small">
          <Button 
            type="link" 
            size="small" 
            icon={<ApiOutlined />} 
            onClick={() => handleTest(record.id)}
            loading={testing === record.id}
          >
            {t('Test')}
          </Button>
          <Button 
            type="link" 
            size="small" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
          >
            {t('Edit')}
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
      <div style={{ marginBottom: 16 }}>
        <Alert
          message={t('Data Source Configuration')}
          description={t('Configure data sources for different markets to fetch real-time market data.')}
          type="info"
          showIcon
          style={{ display: 'inline-block', maxWidth: '600px' }}
        />
      </div>

      <div className="action-bar" style={{ marginBottom: 16 }}>
        <Button 
          type="primary" 
          icon={<PlusOutlined />} 
          onClick={handleCreate}
        >
          {t('Add Data Source')}
        </Button>
      </div>

      <Card title={t('Data Sources')}>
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
            {t('No data source configurations')}
          </div>
        )}
      </Card>

      <Modal
        title={editingConfig ? t('Edit Data Source') : t('Add Data Source')}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => {
          setModalVisible(false)
          form.resetFields()
          setSelectedPreset(null)
        }}
        width={800}
        destroyOnClose={false}
      >
        {!selectedPreset && !editingConfig && (
          <div style={{ marginBottom: 24 }}>
            <Title level={5}>{t('Select Market')}</Title>
            <Row gutter={[12, 12]}>
              {['A 股', '港股', '美股', '加密货币'].map(market => (
                <Col xs={12} sm={6} key={market}>
                  <Card
                    size="small"
                    hoverable
                    onClick={() => {
                      const presets = DATA_SOURCE_PRESETS.filter(p => p.market === market)
                      if (presets.length === 1) {
                        handlePresetSelect(presets[0])
                      } else {
                        // 显示该市场的所有数据源
                        setSelectedPreset({ market, selectSource: true })
                        form.setFieldsValue({ market_type: market })
                      }
                    }}
                    style={{ 
                      cursor: 'pointer',
                      height: '100%',
                      textAlign: 'center'
                    }}
                  >
                    <div style={{ fontSize: 24, marginBottom: 8 }}>
                      {market === 'A 股' ? '📈' : market === '港股' ? '🐂' : market === '美股' ? '📉' : '🟡'}
                    </div>
                    <strong>{market}</strong>
                  </Card>
                </Col>
              ))}
            </Row>

            {selectedPreset && selectedPreset.selectSource && (
              <>
                <Title level={5} style={{ marginTop: 24 }}>{t('Select Data Source')}</Title>
                <Row gutter={[12, 12]}>
                  {DATA_SOURCE_PRESETS.filter(p => p.market === selectedPreset.market).map(preset => (
                    <Col xs={12} sm={8} key={preset.name}>
                      <Card
                        size="small"
                        hoverable
                        onClick={() => handlePresetSelect(preset)}
                        style={{ 
                          cursor: 'pointer',
                          height: '100%',
                          borderColor: selectedPreset?.name === preset.name ? '#1890ff' : '#d9d9d9',
                          background: selectedPreset?.name === preset.name ? 'rgba(24, 145, 255, 0.1)' : 'transparent'
                        }}
                      >
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: 28, marginBottom: 8 }}>{preset.icon}</div>
                          <strong>{preset.name}</strong>
                          <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                            {preset.description}
                          </div>
                        </div>
                      </Card>
                    </Col>
                  ))}
                </Row>
              </>
            )}
          </div>
        )}

        {(selectedPreset || editingConfig) && (!selectedPreset?.selectSource) && (
          <Form form={form} layout="vertical">
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item 
                  name="market_type" 
                  label={t('Market Type')}
                  rules={[{ required: true }]}
                >
                  <Select disabled={!!selectedPreset || !!editingConfig}>
                    <Option value="A 股">A 股</Option>
                    <Option value="港股">港股</Option>
                    <Option value="美股">美股</Option>
                    <Option value="加密货币">加密货币</Option>
                  </Select>
                </Form.Item>
              </Col>
              
              <Col xs={24} sm={12}>
                <Form.Item 
                  name="source_name" 
                  label={t('Data Source Name')}
                  rules={[{ required: true }]}
                >
                  <Input disabled={!!selectedPreset || !!editingConfig} />
                </Form.Item>
              </Col>
            </Row>

            <Divider orientation="left">{t('API Configuration')}</Divider>

            {selectedPreset?.fields?.includes('token') && (
              <Form.Item
                name="token"
                label="Tushare Token"
                rules={[{ required: true, message: '请输入 Tushare Token' }]}
                extra="在 tushare.pro 官网获取"
              >
                <Password placeholder="输入你的 Tushare Token" />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('base_url') && (
              <Form.Item
                name="base_url"
                label={t('Base URL')}
                initialValue={selectedPreset.placeholders?.base_url}
              >
                <Input placeholder={selectedPreset.placeholders?.base_url} />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('api_key') && (
              <Form.Item
                name="api_key"
                label="API Key"
                rules={[{ required: true, message: '请输入 API Key' }]}
              >
                <Password placeholder={selectedPreset.placeholders?.api_key} />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('api_secret') && (
              <Form.Item
                name="api_secret"
                label="API Secret"
                rules={[{ required: true, message: '请输入 API Secret' }]}
              >
                <Password placeholder={selectedPreset.placeholders?.api_secret} />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('api_passphrase') && (
              <Form.Item
                name="api_passphrase"
                label="API Passphrase"
              >
                <Password placeholder={selectedPreset.placeholders?.api_passphrase} />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('secret') && (
              <Form.Item
                name="secret"
                label="Secret"
              >
                <Password placeholder={selectedPreset.placeholders?.secret} />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('account_id') && (
              <Form.Item
                name="account_id"
                label="Account ID"
              >
                <Input placeholder={selectedPreset.placeholders?.account_id} />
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
                  name="priority" 
                  label={t('Priority')}
                  extra={t('Higher priority will be used first')}
                >
                  <InputNumber min={0} max={100} style={{ width: '100%' }} defaultValue={0} />
                </Form.Item>
              </Col>
            </Row>
          </Form>
        )}
      </Modal>
    </div>
  )
}

export default DataSources
