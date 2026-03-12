import React, { useState, useEffect } from 'react'
import { Card, Row, Col, Form, Input, Select, Switch, Button, Table, Tag, Space, message, Modal, Typography, Divider, Alert } from 'antd'
import { useTranslation } from 'react-i18next'
import axios from 'axios'
import { PlusOutlined, EditOutlined, DeleteOutlined, RobotOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons'

const { Text, Title } = Typography
const API_BASE = '/api'
const { Option } = Select
const { TextArea, Password } = Input

// AI 服务商预设配置
const AI_PROVIDER_PRESETS = [
  { 
    provider: 'openai', 
    name: 'OpenAI', 
    icon: '🟢',
    description: 'GPT-4, GPT-3.5',
    default_url: 'https://api.openai.com/v1',
    fields: ['api_key', 'base_url'],
    models: ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo']
  },
  { 
    provider: 'anthropic', 
    name: 'Anthropic', 
    icon: '🟣',
    description: 'Claude 系列',
    default_url: 'https://api.anthropic.com',
    fields: ['api_key', 'base_url'],
    models: ['claude-3-opus', 'claude-3-sonnet', 'claude-3-haiku']
  },
  { 
    provider: 'azure', 
    name: 'Azure OpenAI', 
    icon: '🔵',
    description: 'Azure 部署的 GPT',
    default_url: 'https://{resource}.openai.azure.com',
    fields: ['api_key', 'base_url', 'deployment_name'],
    models: ['gpt-4', 'gpt-35-turbo']
  },
  { 
    provider: 'bailian', 
    name: '阿里云百炼', 
    icon: '🔶',
    description: '通义千问',
    default_url: 'https://dashscope.aliyuncs.com/api/v1',
    fields: ['api_key', 'base_url'],
    models: ['qwen-turbo', 'qwen-plus', 'qwen-max']
  },
  { 
    provider: 'deepseek', 
    name: 'DeepSeek', 
    icon: '🔷',
    description: '深度求索',
    default_url: 'https://api.deepseek.com/v1',
    fields: ['api_key', 'base_url'],
    models: ['deepseek-chat', 'deepseek-coder']
  },
  { 
    provider: 'moonshot', 
    name: '月之暗面', 
    icon: '🌙',
    description: 'Kimi',
    default_url: 'https://api.moonshot.cn/v1',
    fields: ['api_key', 'base_url'],
    models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k']
  },
  { 
    provider: 'zhipu', 
    name: '智谱 AI', 
    icon: '🧠',
    description: 'GLM 系列',
    default_url: 'https://open.bigmodel.cn/api/paas/v4',
    fields: ['api_key', 'base_url'],
    models: ['glm-4', 'glm-3-turbo']
  },
  { 
    provider: 'minimax', 
    name: 'MiniMax', 
    icon: '🤖',
    description: 'ABAB 系列',
    default_url: 'https://api.minimax.chat/v1',
    fields: ['api_key', 'base_url'],
    models: ['abab6.5', 'abab6.5s']
  },
  { 
    provider: 'custom', 
    name: '自定义', 
    icon: '⚙️',
    description: '其他兼容 OpenAI 的 API',
    default_url: '',
    fields: ['api_key', 'base_url'],
    models: []
  },
]

function AIConfig() {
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
      const res = await axios.get(`${API_BASE}/ai-configs/`)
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
      is_default: false
    })
    setModalVisible(true)
  }

  const handlePresetSelect = (preset) => {
    setSelectedPreset(preset)
    form.setFieldsValue({
      provider: preset.provider,
      name: preset.name,
      base_url: preset.default_url
    })
  }

  const handleEdit = (record) => {
    setEditingConfig(record)
    setSelectedPreset(AI_PROVIDER_PRESETS.find(p => p.provider === record.provider))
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
      
      configData.models = values.models || []
      
      const payload = {
        provider: values.provider,
        name: values.name,
        config_data: configData,
        is_active: values.is_active,
        is_default: values.is_default,
        priority: values.priority || 0
      }
      
      console.log('提交 AI 配置:', payload)
      
      if (editingConfig) {
        await axios.put(`${API_BASE}/ai-configs/${editingConfig.id}`, payload)
        message.success(t('Configuration saved successfully'))
      } else {
        await axios.post(`${API_BASE}/ai-configs/`, payload)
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
      await axios.delete(`${API_BASE}/ai-configs/${id}`)
      message.success(t('Configuration deleted successfully'))
      fetchConfigs()
    } catch (error) {
      message.error(t('Delete failed'))
    }
  }

  const handleToggle = async (id) => {
    try {
      await axios.put(`${API_BASE}/ai-configs/${id}/toggle`)
      message.success(t('Status updated'))
      fetchConfigs()
    } catch (error) {
      message.error(t('Toggle failed'))
    }
  }

  const handleSetDefault = async (id) => {
    try {
      await axios.post(`${API_BASE}/ai-configs/${id}/set-default`)
      message.success(t('Default model updated'))
      fetchConfigs()
    } catch (error) {
      message.error(t('Operation failed'))
    }
  }

  const handleTest = async (configId) => {
    try {
      setTesting(configId)
      message.loading(t('Testing connection...'), 0)
      const res = await axios.post(`${API_BASE}/ai-configs/${configId}/test`)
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
      title: t('Name'), 
      dataIndex: 'name', 
      key: 'name',
      render: (text, record) => (
        <Space>
          <Text strong>
            {AI_PROVIDER_PRESETS.find(p => p.provider === record.provider)?.icon} {text}
          </Text>
          {record.is_default && <Tag color="gold">默认</Tag>}
        </Space>
      )
    },
    { 
      title: t('Provider'), 
      dataIndex: 'provider', 
      key: 'provider',
      width: 120,
      render: (text) => {
        const preset = AI_PROVIDER_PRESETS.find(p => p.provider === text)
        return <Tag color="blue">{preset?.name || text}</Tag>
      }
    },
    { 
      title: t('Models'), 
      key: 'models',
      ellipsis: true,
      render: (_, record) => {
        const models = record.config_data?.models || []
        if (models.length === 0) return <Text type="secondary">-</Text>
        return (
          <Space wrap>
            {models.slice(0, 2).map(m => (
              <Tag key={m} color="purple">{m}</Tag>
            ))}
            {models.length > 2 && <Tag>+{models.length - 2}</Tag>}
          </Space>
        )
      }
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
      width: 250,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button 
            type="link" 
            size="small" 
            icon={<RobotOutlined />} 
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
          {!record.is_default && (
            <Button 
              type="link" 
              size="small" 
              onClick={() => handleSetDefault(record.id)}
            >
              {t('Set as Default')}
            </Button>
          )}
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
          message={t('AI Model Configuration')}
          description={t('Configure AI model service providers to enable AI-powered features such as intelligent analysis, automated reporting, and natural language queries.')}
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
          {t('Add AI Provider')}
        </Button>
      </div>

      <Card title={t('AI Providers')}>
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
            {t('No AI provider configurations')}
          </div>
        )}
      </Card>

      <Modal
        title={editingConfig ? t('Edit AI Provider') : t('Add AI Provider')}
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
            <Title level={5}>{t('Select AI Provider')}</Title>
            <Row gutter={[12, 12]}>
              {AI_PROVIDER_PRESETS.map(preset => (
                <Col xs={12} sm={8} key={preset.provider}>
                  <Card
                    size="small"
                    hoverable
                    onClick={() => handlePresetSelect(preset)}
                    style={{ 
                      cursor: 'pointer',
                      height: '100%',
                      borderColor: selectedPreset?.provider === preset.provider ? '#1890ff' : '#d9d9d9',
                      background: selectedPreset?.provider === preset.provider ? 'rgba(24, 145, 255, 0.1)' : 'transparent'
                    }}
                  >
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 32, marginBottom: 8 }}>{preset.icon}</div>
                      <strong>{preset.name}</strong>
                      <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                        {preset.description}
                      </div>
                      {preset.models.length > 0 && (
                        <div style={{ fontSize: 11, color: '#666', marginTop: 8 }}>
                          {preset.models.slice(0, 2).join(', ')}
                          {preset.models.length > 2 && ` +${preset.models.length - 2}`}
                        </div>
                      )}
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
                  name="provider" 
                  label={t('Provider')}
                  rules={[{ required: true }]}
                >
                  <Select disabled>
                    {AI_PROVIDER_PRESETS.map(p => (
                      <Option key={p.provider} value={p.provider}>{p.icon} {p.name}</Option>
                    ))}
                  </Select>
                </Form.Item>
              </Col>
              
              <Col xs={24} sm={12}>
                <Form.Item 
                  name="name" 
                  label={t('Name')}
                  rules={[{ required: true }]}
                >
                  <Input disabled />
                </Form.Item>
              </Col>
            </Row>

            <Divider orientation="left">{t('API Configuration')}</Divider>

            {selectedPreset?.fields?.includes('base_url') && (
              <Form.Item
                name="base_url"
                label={t('Base URL')}
                rules={[{ required: true, message: t('Please enter Base URL') }]}
                extra={selectedPreset.default_url}
              >
                <Input placeholder={selectedPreset.default_url || 'https://...'} />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('api_key') && (
              <Form.Item
                name="api_key"
                label="API Key"
                rules={[{ required: true, message: t('Please enter API Key') }]}
                extra={t('Keep your API key secure')}
              >
                <Password placeholder="sk-..." />
              </Form.Item>
            )}

            {selectedPreset?.fields?.includes('deployment_name') && (
              <Form.Item
                name="deployment_name"
                label="Deployment Name"
                rules={[{ required: true, message: t('Please enter Deployment Name') }]}
              >
                <Input placeholder="gpt-4-deployment" />
              </Form.Item>
            )}

            <Form.Item
              name="models"
              label={t('Available Models')}
              extra={t('Select models to use with this provider')}
            >
              <Select
                mode="multiple"
                placeholder={t('Select models')}
                style={{ width: '100%' }}
              >
                {selectedPreset?.models.map(m => (
                  <Option key={m} value={m}>{m}</Option>
                ))}
              </Select>
            </Form.Item>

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
                  name="is_default" 
                  label={t('Default Provider')}
                  valuePropName="checked"
                  extra={t('This provider will be used by default')}
                >
                  <Switch checkedChildren={t('Yes')} unCheckedChildren={t('No')} />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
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

export default AIConfig
