import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Table, Button, Modal, Form, Input, Select, Tag, Space, message,
  Popconfirm, Card, Row, Col, Switch, Divider
} from 'antd'
import axios from 'axios'
import {
  PlusOutlined, EditOutlined, DeleteOutlined,
  SyncOutlined, CheckCircleOutlined, CloseCircleOutlined
} from '@ant-design/icons'

const API_BASE = '/api'
const { Option } = Select
const { TextArea, Password } = Input

// 交易所预设配置
const EXCHANGE_PRESETS = [
  { exchange_type: 'okx', name: 'OKX', market_type: '加密货币', fields: ['api_key', 'api_secret', 'api_passphrase'] },
  { exchange_type: 'binance', name: '币安 (Binance)', market_type: '加密货币', fields: ['api_key', 'api_secret'] },
  { exchange_type: 'ib', name: '盈透证券 (IB)', market_type: '美股', fields: ['account_id', 'api_key'], additional_fields: ['paper_trading'] },
  { exchange_type: 'eastmoney', name: '东方财富', market_type: 'A 股', fields: ['account_id', 'api_key'] },
  { exchange_type: 'huatai', name: '华泰证券', market_type: 'A 股', fields: ['account_id', 'api_key'] },
  { exchange_type: 'huabao', name: '华宝证券', market_type: 'A 股', fields: ['account_id', 'api_key'] },
]

function Exchanges() {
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
      const res = await axios.get(`${API_BASE}/exchanges/`)
      setConfigs(res.data)
      setLoading(false)
    } catch (error) {
      message.error('获取配置列表失败')
      setLoading(false)
    }
  }

  const handleCreate = () => {
    setEditingConfig(null)
    setSelectedPreset(null)
    form.resetFields()
    setModalVisible(true)
  }

  const handlePresetSelect = (preset) => {
    setSelectedPreset(preset)
    form.setFieldsValue({
      exchange_type: preset.exchange_type,
      market_type: preset.market_type,
      name: preset.name,
      trading_mode: 'simulation'
    })
  }

  const handleEdit = (record) => {
    setEditingConfig(record)
    setSelectedPreset(EXCHANGE_PRESETS.find(p => p.exchange_type === record.exchange_type))
    form.setFieldsValue(record)
    setModalVisible(true)
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      
      if (editingConfig) {
        await axios.put(`${API_BASE}/exchanges/${editingConfig.id}`, values)
        message.success('配置更新成功')
      } else {
        await axios.post(`${API_BASE}/exchanges/`, values)
        message.success('配置创建成功')
      }
      
      setModalVisible(false)
      fetchConfigs()
    } catch (error) {
      if (error.response) {
        message.error(error.response.data.detail || '操作失败')
      }
    }
  }

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/exchanges/${id}`)
      message.success('配置删除成功')
      fetchConfigs()
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleToggleMode = async (configId) => {
    try {
      const res = await axios.post(`${API_BASE}/exchanges/${configId}/toggle-mode`)
      message.success(res.data.message)
      fetchConfigs()
    } catch (error) {
      message.error('切换失败')
    }
  }

  const handleTest = async (configId) => {
    try {
      setTesting(configId)
      const res = await axios.post(`${API_BASE}/exchanges/${configId}/test`)
      message.success(res.data.message)
      fetchConfigs()
      setTesting(null)
    } catch (error) {
      message.error(error.response?.data?.detail || '连接测试失败')
      setTesting(null)
    }
  }

  const columns = [
    {
      title: '交易所',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '类型',
      dataIndex: 'exchange_type',
      key: 'exchange_type',
      render: (type) => {
        const colors = {
          okx: 'orange',
          binance: 'yellow',
          ib: 'blue',
          eastmoney: 'red',
          huatai: 'green',
          huabao: 'purple'
        }
        return <Tag color={colors[type] || 'default'}>{type.toUpperCase()}</Tag>
      }
    },
    {
      title: '市场',
      dataIndex: 'market_type',
      key: 'market_type',
      render: (text) => {
        const colors = { '加密货币': 'gold', '美股': 'blue', 'A 股': 'red', '港股': 'green' }
        return <Tag color={colors[text] || 'default'}>{text}</Tag>
      }
    },
    {
      title: '模式',
      dataIndex: 'trading_mode',
      key: 'trading_mode',
      render: (mode) => mode === 'live' ? <Tag color="red">实盘</Tag> : <Tag color="blue">模拟</Tag>
    },
    {
      title: '状态',
      dataIndex: 'is_active',
      key: 'is_active',
      render: (active) => active ? <Tag color="green">启用</Tag> : <Tag color="red">禁用</Tag>
    },
    {
      title: '最后测试',
      key: 'last_test',
      render: (_, record) => (
        <Space>
          {record.last_test_status?.includes('success') ? (
            <CheckCircleOutlined style={{ color: '#52c41a' }} />
          ) : record.last_test_status ? (
            <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
          ) : null}
          <span>{record.last_test_time ? new Date(record.last_test_time).toLocaleString() : '未测试'}</span>
        </Space>
      )
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space size="small" direction="vertical">
          <Space>
            <Button 
              type="link" 
              size="small" 
              icon={<EditOutlined />} 
              onClick={() => handleEdit(record)}
            >
              编辑
            </Button>
            <Popconfirm title="确定删除吗？" onConfirm={() => handleDelete(record.id)}>
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
            </Popconfirm>
          </Space>
          <Space>
            <Button 
              type="link" 
              size="small" 
              icon={<SyncOutlined spin={testing === record.id} />} 
              onClick={() => handleTest(record.id)}
            >
              测试连接
            </Button>
            <Button 
              type="link" 
              size="small" 
              onClick={() => handleToggleMode(record.id)}
            >
              切换到{record.trading_mode === 'simulation' ? '实盘' : '模拟'}
            </Button>
          </Space>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="action-bar">
        <Button 
          type="primary" 
          icon={<PlusOutlined />} 
          onClick={handleCreate}
          className="add-btn"
        >
          添加交易所
        </Button>
      </div>

      <Card title="已配置的交易所">
        <Table
          columns={columns}
          dataSource={configs}
          loading={loading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
        />
      </Card>

      <Modal
        title={editingConfig ? '编辑交易所配置' : '添加交易所'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        className="exchange-modal"
        width={700}
      >
        {!selectedPreset && !editingConfig && (
          <div style={{ marginBottom: 24 }}>
            <h4>选择交易所：</h4>
            <Row gutter={[8, 8]}>
              {EXCHANGE_PRESETS.map(preset => (
                <Col xs={12} sm={8} key={preset.exchange_type}>
                  <Card
                    size="small"
                    hoverable
                    onClick={() => handlePresetSelect(preset)}
                    className="preset-card"
                    style={{ 
                      cursor: 'pointer',
                      borderColor: selectedPreset?.exchange_type === preset.exchange_type ? '#1890ff' : '#d9d9d9',
                      height: '100%'
                    }}
                  >
                    <div style={{ textAlign: 'center' }}>
                      <strong className="preset-name">{preset.name}</strong>
                      <div className="preset-tag"><Tag color="gold">{preset.market_type}</Tag></div>
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          </div>
        )}

        {(selectedPreset || editingConfig) && (
          <Form form={form} layout="vertical">
            <Form.Item name="name" label="交易所名称" rules={[{ required: true }]}>
              <Input />
            </Form.Item>

            <Form.Item name="exchange_type" label="交易所类型" hidden>
              <Input />
            </Form.Item>

            <Form.Item name="market_type" label="市场类型" hidden>
              <Input />
            </Form.Item>

            <Form.Item
              name="trading_mode"
              label="交易模式"
              rules={[{ required: true }]}
              initialValue="simulation"
            >
              <Select>
                <Option value="simulation">模拟盘</Option>
                <Option value="live">实盘</Option>
              </Select>
            </Form.Item>

            <Divider orientation="left">API 配置</Divider>

            {(selectedPreset?.fields?.includes('api_key') || editingConfig?.api_key) && (
              <Form.Item
                name="api_key"
                label="API Key"
                rules={[{ required: selectedPreset?.fields?.includes('api_key'), message: '请输入 API Key' }]}
              >
                <Input placeholder="输入 API Key" />
              </Form.Item>
            )}

            {(selectedPreset?.fields?.includes('api_secret') || editingConfig?.api_secret) && (
              <Form.Item
                name="api_secret"
                label="API Secret"
                rules={[{ required: selectedPreset?.fields?.includes('api_secret'), message: '请输入 API Secret' }]}
              >
                <Password placeholder="输入 API Secret" />
              </Form.Item>
            )}

            {(selectedPreset?.fields?.includes('api_passphrase') || editingConfig?.api_passphrase) && (
              <Form.Item
                name="api_passphrase"
                label="API Passphrase (OKX 需要)"
              >
                <Password placeholder="输入 API Passphrase" />
              </Form.Item>
            )}

            {(selectedPreset?.fields?.includes('account_id') || editingConfig?.account_id) && (
              <Form.Item
                name="account_id"
                label="账户 ID"
                rules={[{ required: selectedPreset?.fields?.includes('account_id'), message: '请输入账户 ID' }]}
              >
                <Input placeholder="输入账户 ID" />
              </Form.Item>
            )}

            {selectedPreset?.additional_fields?.includes('paper_trading') && (
              <Form.Item
                name={['additional_config', 'paper_trading']}
                label="模拟交易"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch checkedChildren="模拟" unCheckedChildren="实盘" />
              </Form.Item>
            )}
          </Form>
        )}
      </Modal>
    </div>
  )
}

export default Exchanges
