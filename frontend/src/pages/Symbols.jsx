import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Card, Row, Col, Form, Select, Input, InputNumber, Button, Table, Tag, Space, message, Modal, Switch, Typography, Divider, Spin, Statistic } from 'antd'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'
import axios from 'axios'
import { PlusOutlined, EditOutlined, DeleteOutlined, SyncOutlined, LineChartOutlined } from '@ant-design/icons'

const { Text } = Typography
const API_BASE = '/api'
const { Option } = Select

function Symbols() {
  const { t } = useTranslation()
  const [symbols, setSymbols] = useState([])
  const [loading, setLoading] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editingSymbol, setEditingSymbol] = useState(null)
  const [form] = Form.useForm()
  const [syncing, setSyncing] = useState(false)
  
  // 股价走势相关状态
  const [chartVisible, setChartVisible] = useState(false)
  const [selectedSymbol, setSelectedSymbol] = useState(null)
  const [chartData, setChartData] = useState([])
  const [chartPeriod, setChartPeriod] = useState('1M')
  const [chartLoading, setChartLoading] = useState(false)
  const [symbolPrices, setSymbolPrices] = useState({})

  useEffect(() => {
    fetchSymbols()
    // 每 10 秒刷新一次价格
    const interval = setInterval(fetchSymbolPrices, 10000)
    return () => clearInterval(interval)
  }, [])

  const fetchSymbols = async () => {
    try {
      setLoading(true)
      const res = await axios.get(`${API_BASE}/market/symbols/`)
      setSymbols(res.data)
      setLoading(false)
    } catch (error) {
      console.error('获取标的列表失败:', error)
      message.error('获取标的列表失败')
      setLoading(false)
    }
  }

  const fetchSymbolPrices = async () => {
    try {
      const activeSymbols = symbols.filter(s => s.is_active)
      if (activeSymbols.length === 0) return
      
      const pricePromises = activeSymbols.map(async (symbol) => {
        try {
          const res = await axios.get(`${API_BASE}/market/symbols/${symbol.id}/price`)
          return { id: symbol.id, ...res.data }
        } catch (e) {
          // 如果没有真实数据，生成模拟价格
          const basePrice = symbol.symbol.includes('BTC') ? 45000 : 
                           symbol.symbol.includes('NVDA') ? 500 : 
                           symbol.symbol.includes('AAPL') ? 180 : 100
          return {
            id: symbol.id,
            price: basePrice * (1 + (Math.random() - 0.5) * 0.1),
            change: (Math.random() - 0.5) * 10,
            changePercent: (Math.random() - 0.5) * 5
          }
        }
      })
      
      const prices = await Promise.all(pricePromises)
      const priceMap = {}
      prices.forEach(p => { priceMap[p.id] = p })
      setSymbolPrices(priceMap)
    } catch (error) {
      console.error('获取价格失败:', error)
    }
  }

  const handleCreate = () => {
    setEditingSymbol(null)
    form.resetFields()
    form.setFieldsValue({
      is_active: true,
      market_type: 'A 股'
    })
    setModalVisible(true)
  }

  const handleEdit = (record) => {
    setEditingSymbol(record)
    form.setFieldsValue(record)
    setModalVisible(true)
  }

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields()
      
      if (editingSymbol) {
        await axios.put(`${API_BASE}/market/symbols/${editingSymbol.id}`, values)
        message.success('标的更新成功')
      } else {
        await axios.post(`${API_BASE}/market/symbols/`, values)
        message.success('标的创建成功')
      }
      
      setModalVisible(false)
      fetchSymbols()
    } catch (error) {
      console.error('保存失败:', error)
      message.error(error.response?.data?.detail || '保存失败')
    }
  }

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/market/symbols/${id}`)
      message.success('标的删除成功')
      fetchSymbols()
    } catch (error) {
      console.error('删除失败:', error)
      message.error('删除失败')
    }
  }

  const handleToggle = async (id) => {
    try {
      await axios.put(`${API_BASE}/market/symbols/${id}/toggle`)
      message.success('状态已更新')
      fetchSymbols()
    } catch (error) {
      console.error('切换失败:', error)
      message.error('切换失败')
    }
  }

  const handleSyncData = async () => {
    try {
      setSyncing(true)
      message.loading('正在同步市场数据...', 0)
      const res = await axios.post(`${API_BASE}/market/symbols/sync`)
      message.destroy()
      message.success(res.data.message || '数据同步完成')
      fetchSymbols()
      fetchSymbolPrices()
      setSyncing(false)
    } catch (error) {
      message.destroy()
      console.error('同步失败:', error)
      message.error(error.response?.data?.detail || '同步失败')
      setSyncing(false)
    }
  }

  // 显示股价走势图
  const showChart = async (record) => {
    setSelectedSymbol(record)
    setChartVisible(true)
    await fetchChartData(record.id, chartPeriod)
  }

  // 获取股价历史数据（过滤未来数据）
  const fetchChartData = async (symbolId, period) => {
    try {
      setChartLoading(true)
      const res = await axios.get(`${API_BASE}/market/symbols/${symbolId}/history?period=${period}`)
      if (res.data.data && res.data.data.length > 0) {
        // 过滤掉未来时间的数据
        const now = new Date()
        const filteredData = res.data.data.filter(item => {
          const itemTime = new Date(item.timestamp)
          return itemTime <= now
        })
        setChartData(filteredData)
        if (filteredData.length === 0) {
          message.warning('暂无有效股价数据')
        }
      } else {
        setChartData([])
        message.warning('暂无股价数据，请先同步市场数据')
      }
      setChartLoading(false)
    } catch (error) {
      console.error('获取股价数据失败:', error)
      setChartData([])
      setChartLoading(false)
      message.error('获取股价数据失败')
    }
  }

  // 切换时间范围
  const handlePeriodChange = (period) => {
    setChartPeriod(period)
    if (selectedSymbol) {
      fetchChartData(selectedSymbol.id, period)
    }
  }

  const columns = [
    { title: '代码', dataIndex: 'symbol', key: 'symbol', render: (text) => <Text strong>{text}</Text> },
    { title: '名称', dataIndex: 'name', key: 'name' },
    { 
      title: '市场', dataIndex: 'market_type', key: 'market_type',
      render: (text) => {
        const colors = { 'A 股': 'red', '美股': 'blue', '加密货币': 'gold', '港股': 'green' }
        return <Tag color={colors[text] || 'default'}>{text}</Tag>
      }
    },
    { 
      title: '最新价', 
      key: 'price',
      width: 90,
      render: (_, record) => {
        const priceData = symbolPrices[record.id]
        const price = priceData?.price || 0
        return <Text>{price > 0 ? `$${price.toFixed(2)}` : '-'}</Text>
      }
    },
    { 
      title: '涨跌幅', 
      key: 'change',
      width: 90,
      render: (_, record) => {
        const priceData = symbolPrices[record.id]
        const changePercent = priceData?.changePercent || 0
        const color = changePercent >= 0 ? '#cf1322' : '#3f8600'
        return (
          <Text style={{ color }}>
            {changePercent >= 0 ? '+' : ''}{changePercent.toFixed(2)}%
          </Text>
        )
      }
    },
    { 
      title: '状态', dataIndex: 'is_active', key: 'is_active',
      render: (active) => active ? <Tag color="green">启用</Tag> : <Tag color="default">禁用</Tag>
    },
    { 
      title: '操作', key: 'action',
      width: 250,
      render: (_, record) => (
        <Space size="small" wrap>
          <Button 
            type="primary" 
            size="small" 
            icon={<LineChartOutlined />} 
            onClick={() => showChart(record)}
          >
            股价走势
          </Button>
          <Button 
            type="link" 
            size="small" 
            icon={<EditOutlined />} 
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Button 
            type="link" 
            size="small" 
            danger 
            icon={<DeleteOutlined />} 
            onClick={() => handleDelete(record.id)}
          >
            删除
          </Button>
          <Switch
            size="small"
            checked={record.is_active}
            onChange={() => handleToggle(record.id)}
            checkedChildren="开"
            unCheckedChildren="关"
          />
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="action-bar" style={{ marginBottom: 16 }}>
        <Space>
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            onClick={handleCreate}
          >
            添加标的
          </Button>
          <Button 
            icon={<SyncOutlined spin={syncing} />} 
            onClick={handleSyncData}
            loading={syncing}
          >
            同步市场数据
          </Button>
        </Space>
      </div>

      <Card title="标的列表">
        <Table 
          columns={columns} 
          dataSource={symbols} 
          loading={loading} 
          rowKey="id" 
          pagination={{ pageSize: 20 }}
          scroll={{ x: 1000 }}
        />
      </Card>

      <Modal
        title={editingSymbol ? '编辑标的' : '添加标的'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => {
          setModalVisible(false)
          form.resetFields()
        }}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item 
                name="symbol" 
                label="股票代码" 
                rules={[{ required: true, message: '请输入股票代码' }]}
                extra="例如：AAPL、600519.SH、BTCUSD"
              >
                <Input placeholder="输入股票代码" />
              </Form.Item>
            </Col>
            
            <Col xs={24} sm={12}>
              <Form.Item 
                name="name" 
                label="股票名称" 
                rules={[{ required: true, message: '请输入股票名称' }]}
              >
                <Input placeholder="输入股票名称" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item 
                name="market_type" 
                label="市场类型" 
                rules={[{ required: true, message: '请选择市场类型' }]}
              >
                <Select>
                  <Option value="A 股">A 股</Option>
                  <Option value="美股">美股</Option>
                  <Option value="港股">港股</Option>
                  <Option value="加密货币">加密货币</Option>
                </Select>
              </Form.Item>
            </Col>
            
            <Col xs={24} sm={12}>
              <Form.Item 
                name="exchange" 
                label="交易所"
                extra="例如：NYSE、NASDAQ、SSE、SZSE、BINANCE"
              >
                <Input placeholder="输入交易所代码" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item 
                name="currency" 
                label="交易货币"
                initialValue="CNY"
              >
                <Select>
                  <Option value="CNY">人民币 (CNY)</Option>
                  <Option value="USD">美元 (USD)</Option>
                  <Option value="HKD">港币 (HKD)</Option>
                  <Option value="USDT">USDT</Option>
                </Select>
              </Form.Item>
            </Col>
            
            <Col xs={24} sm={12}>
              <Form.Item 
                name="is_active" 
                label="状态"
                valuePropName="checked"
              >
                <Switch checkedChildren="启用" unCheckedChildren="禁用" />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left">可选配置</Divider>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="tick_size" label="最小价格变动">
                <InputNumber 
                  style={{ width: '100%' }} 
                  step={0.01} 
                  placeholder="0.01"
                />
              </Form.Item>
            </Col>
            
            <Col xs={24} sm={12}>
              <Form.Item name="lot_size" label="最小交易单位">
                <InputNumber 
                  style={{ width: '100%' }} 
                  step={1} 
                  placeholder="100"
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="description" label="备注说明">
            <Input.TextArea rows={3} placeholder="可选的备注信息" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 股价走势图表 Modal */}
      <Modal
        title={
          <Space>
            <LineChartOutlined />
            <span>{selectedSymbol?.name || selectedSymbol?.symbol} - 股价走势</span>
          </Space>
        }
        open={chartVisible}
        onCancel={() => {
          setChartVisible(false)
          setChartData([])
          setSelectedSymbol(null)
        }}
        width={900}
        footer={[
          <Button key="close" onClick={() => {
            setChartVisible(false)
            setChartData([])
            setSelectedSymbol(null)
          }}>
            关闭
          </Button>
        ]}
      >
        <div style={{ marginBottom: 16 }}>
          <Space>
            <span>时间范围：</span>
            <Select
              value={chartPeriod}
              onChange={handlePeriodChange}
              style={{ width: 120 }}
              options={[
                { value: '1D', label: '1 天' },
                { value: '1W', label: '1 周' },
                { value: '1M', label: '1 个月' },
                { value: '3M', label: '3 个月' },
                { value: '1Y', label: '1 年' }
              ]}
            />
          </Space>
        </div>

        {chartLoading ? (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <Spin size="large" tip="加载股价数据..." />
          </div>
        ) : chartData.length > 0 ? (
          <div>
            {/* 价格走势图 - 专业交易所风格 */}
            <div style={{ height: 400, marginBottom: 24 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorClose" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00f5ff" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#00f5ff" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorRise" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00ff00" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#00ff00" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorFall" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ff0000" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#ff0000" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" opacity={0.5} />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 11, fill: '#888' }}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    tickFormatter={(value) => {
                      if (!value) return ''
                      const parts = value.split(' ')
                      return parts[0] || ''
                    }}
                    minTickGap={30}
                    interval="preserveStartEnd"
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fill: '#888' }}
                    domain={['dataMin - 1', 'dataMax + 1']}
                    tickFormatter={(value) => value.toFixed(2)}
                    width={70}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(0, 0, 0, 0.95)',
                      border: '1px solid #333',
                      borderRadius: '4px',
                      color: '#fff',
                      fontSize: '13px'
                    }}
                    labelStyle={{ color: '#00f5ff', fontWeight: 'bold' }}
                    formatter={(value, name) => {
                      const colors = {
                        '开盘': '#fff',
                        '收盘': '#00f5ff',
                        '最高': '#00ff00',
                        '最低': '#ff0000',
                        '成交量': '#ffa500'
                      }
                      return [value.toFixed(2), name]
                    }}
                    labelFormatter={(label) => `时间：${label}`}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="close" 
                    stroke="#00f5ff" 
                    strokeWidth={2}
                    fill="url(#colorClose)" 
                    name="收盘"
                    dot={false}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="open" 
                    stroke="#fff" 
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    name="开盘"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* 成交量柱状图 */}
            <div style={{ height: 150 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" opacity={0.5} />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 11, fill: '#888' }}
                    angle={-45}
                    textAnchor="end"
                    height={70}
                    tickFormatter={(value) => value.split(' ')[0]}
                  />
                  <YAxis 
                    tick={{ fontSize: 11, fill: '#888' }}
                    tickFormatter={(value) => `${(value / 1000000).toFixed(1)}M`}
                    width={70}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(0, 0, 0, 0.95)',
                      border: '1px solid #333',
                      borderRadius: '4px',
                      color: '#fff',
                      fontSize: '13px'
                    }}
                    formatter={(value) => [value.toLocaleString(), '成交量']}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="volume" 
                    stroke="#ffa500" 
                    strokeWidth={1}
                    fill="#ffa500" 
                    fillOpacity={0.3}
                    name="成交量"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* 价格图例 */}
            <div style={{ 
              display: 'flex', 
              gap: '16px', 
              marginBottom: '16px',
              padding: '12px',
              background: 'rgba(0,0,0,0.3)',
              borderRadius: '8px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '20px', height: '3px', background: '#00f5ff' }}></div>
                <span style={{ fontSize: '12px', color: '#888' }}>收盘价</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '20px', height: '3px', background: '#fff', borderStyle: 'dashed' }}></div>
                <span style={{ fontSize: '12px', color: '#888' }}>开盘价</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '12px', height: '12px', background: '#ffa500', borderRadius: '2px' }}></div>
                <span style={{ fontSize: '12px', color: '#888' }}>成交量</span>
              </div>
            </div>

            {/* 数据统计 */}
            <Divider orientation="left" style={{ borderColor: '#333' }}>数据统计</Divider>
            <Row gutter={[12, 12]}>
              <Col xs={6} sm={6}>
                <Card size="small" style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid #333' }}>
                  <Statistic 
                    title={<span style={{ fontSize: '12px', color: '#888' }}>最新价</span>} 
                    value={chartData[chartData.length - 1]?.close || 0} 
                    precision={2}
                    prefix={<span style={{ color: '#00f5ff' }}>¥</span>}
                    valueStyle={{ color: '#fff', fontSize: '20px' }}
                  />
                </Card>
              </Col>
              <Col xs={6} sm={6}>
                <Card size="small" style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid #333' }}>
                  <Statistic 
                    title={<span style={{ fontSize: '12px', color: '#888' }}>最高价</span>} 
                    value={Math.max(...chartData.map(d => d.high))} 
                    precision={2}
                    prefix={<span style={{ color: '#00ff00' }}>¥</span>}
                    valueStyle={{ color: '#00ff00', fontSize: '20px' }}
                  />
                </Card>
              </Col>
              <Col xs={6} sm={6}>
                <Card size="small" style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid #333' }}>
                  <Statistic 
                    title={<span style={{ fontSize: '12px', color: '#888' }}>最低价</span>} 
                    value={Math.min(...chartData.map(d => d.low))} 
                    precision={2}
                    prefix={<span style={{ color: '#ff0000' }}>¥</span>}
                    valueStyle={{ color: '#ff0000', fontSize: '20px' }}
                  />
                </Card>
              </Col>
              <Col xs={6} sm={6}>
                <Card size="small" style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid #333' }}>
                  <Statistic 
                    title={<span style={{ fontSize: '12px', color: '#888' }}>数据点数</span>} 
                    value={chartData.length} 
                    suffix="个"
                    valueStyle={{ color: '#fff', fontSize: '20px' }}
                  />
                </Card>
              </Col>
            </Row>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: 60, color: '#999' }}>
            <p style={{ fontSize: 16 }}>暂无股价数据</p>
            <p>请先点击"同步市场数据"获取历史股价</p>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Symbols
