import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Table, Button, Modal, Form, Input, Select, InputNumber, Switch, Tag, Space, message, Popconfirm, Card, Row, Col, Alert, Collapse } from 'antd'
import axios from 'axios'
import { PlusOutlined, EditOutlined, DeleteOutlined, SyncOutlined, QuestionCircleOutlined } from '@ant-design/icons'

const API_BASE = '/api'
const { TextArea } = Input
const { Option } = Select

function Strategies() {
  const [strategies, setStrategies] = useState([])
  const [configs, setConfigs] = useState([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingStrategy, setEditingStrategy] = useState(null)
  const [form] = Form.useForm()

  useEffect(() => {
    fetchStrategies()
    fetchConfigs()
  }, [])

  const fetchStrategies = async () => {
    try {
      setLoading(true)
      const res = await axios.get(`${API_BASE}/strategies/`)
      setStrategies(res.data)
      setLoading(false)
    } catch (error) {
      message.error('获取策略列表失败')
      setLoading(false)
    }
  }

  const fetchConfigs = async () => {
    try {
      const res = await axios.get(`${API_BASE}/strategies/configs/`)
      setConfigs(res.data)
    } catch (error) {
      console.error('获取配置失败:', error)
    }
  }

  const handleCreate = () => {
    setEditingStrategy(null)
    form.resetFields()
    setModalVisible(true)
  }

  const handleEdit = (record) => {
    setEditingStrategy(record)
    form.setFieldsValue(record)
    setModalVisible(true)
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      
      if (editingStrategy) {
        await axios.put(`${API_BASE}/strategies/${editingStrategy.id}`, values)
        message.success('策略更新成功')
      } else {
        await axios.post(`${API_BASE}/strategies/`, values)
        message.success('策略创建成功')
      }
      
      setModalVisible(false)
      fetchStrategies()
    } catch (error) {
      if (error.response) {
        message.error(error.response.data.detail || '操作失败')
      }
    }
  }

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/strategies/${id}`)
      message.success('策略删除成功')
      fetchStrategies()
    } catch (error) {
      message.error('删除失败')
    }
  }

  const handleToggleMode = async (configId) => {
    try {
      const res = await axios.post(`${API_BASE}/strategies/configs/${configId}/toggle-mode`)
      message.success(res.data.message)
      fetchConfigs()
    } catch (error) {
      message.error('切换失败')
    }
  }

  const columns = [
    { title: '策略名称', dataIndex: 'name', key: 'name' },
    {
      title: '市场类型', dataIndex: 'market_type', key: 'market_type',
      render: (text) => {
        const colors = { 'A 股': 'red', '美股': 'blue', '加密货币': 'gold' }
        return <Tag color={colors[text] || 'default'}>{text}</Tag>
      }
    },
    { title: '策略类型', dataIndex: 'strategy_type', key: 'strategy_type' },
    {
      title: '状态', dataIndex: 'is_active', key: 'is_active',
      render: (active) => active ? <Tag color="green">启用</Tag> : <Tag color="red">禁用</Tag>
    },
    {
      title: '操作', key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>编辑</Button>
          <Popconfirm title="确定删除吗？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const configColumns = [
    { title: '策略', dataIndex: 'strategy_id', key: 'strategy_id', render: (id) => strategies.find(s => s.id === id)?.name || id },
    { title: '交易模式', dataIndex: 'trading_mode', key: 'trading_mode', render: (mode) => mode === 'live' ? <Tag color="red">实盘</Tag> : <Tag color="blue">模拟</Tag> },
    { title: '初始资金', dataIndex: 'initial_capital', key: 'initial_capital', render: (val) => `¥${val}` },
    { title: '仓位比例', dataIndex: 'position_size_pct', key: 'position_size_pct', render: (val) => `${val}%` },
    { title: '止损/止盈', key: 'stop_take', render: (_, record) => `${record.stop_loss_pct || '-'}% / ${record.take_profit_pct || '-'}%` },
    {
      title: '操作', key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<SyncOutlined />} onClick={() => handleToggleMode(record.id)}>切换模式</Button>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="action-bar" style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate} className="add-btn">
          创建策略
        </Button>
      </div>

      <Card title="策略列表" style={{ marginBottom: 24 }}>
        <Table 
          columns={columns} 
          dataSource={strategies} 
          loading={loading} 
          rowKey="id" 
          pagination={{ pageSize: 10 }}
          scroll={{ x: 800 }}
        />
      </Card>

      <Card title="交易配置">
        <Table 
          columns={configColumns} 
          dataSource={configs} 
          rowKey="id" 
          pagination={{ pageSize: 10 }}
          scroll={{ x: 800 }}
        />
      </Card>

      <Modal
        title={editingStrategy ? '编辑策略' : '创建策略'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        className="strategy-modal"
        width={700}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="策略名称" rules={[{ required: true, message: '请输入策略名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="策略描述">
            <TextArea rows={3} />
          </Form.Item>
          <Form.Item name="market_type" label="市场类型" rules={[{ required: true, message: '请选择市场类型' }]}>
            <Select>
              <Option value="A 股">A 股</Option>
              <Option value="美股">美股</Option>
              <Option value="加密货币">加密货币</Option>
            </Select>
          </Form.Item>
          <Form.Item name="strategy_type" label="策略类型" rules={[{ required: true, message: '请选择策略类型' }]}>
            <Select>
              <Option value="moving_average">均线策略</Option>
              <Option value="momentum">动量策略</Option>
              <Option value="grid">网格交易</Option>
              <Option value="mean_reversion">均值回归</Option>
              <Option value="breakout">突破策略</Option>
            </Select>
          </Form.Item>
          <Form.Item 
            name="parameters" 
            label={
              <span>
                <QuestionCircleOutlined style={{ marginRight: 8, color: '#1890ff' }} />
                策略参数 (JSON)
              </span>
            }
            extra="根据选择的策略类型填写相应参数，示例见下方说明"
          >
            <TextArea rows={5} defaultValue="{}" />
          </Form.Item>
        </Form>

        <Alert
          message="💡 策略参数提示"
          description="策略参数使用 JSON 格式。不同策略类型有不同参数，请参考文档或使用默认值。示例：{short_period: 5, long_period: 20}"
          type="info"
          showIcon
          style={{ marginTop: 16 }}
        />
      </Modal>
    </div>
  )
}

export default Strategies
