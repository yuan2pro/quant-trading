import React, { useState, useEffect } from 'react'
import { Card, Row, Col, Statistic, Button, Tag, Space, Table, Typography, Alert, Switch, Modal, Form, Input, Select, InputNumber } from 'antd'
import { PlayCircleOutlined, StopOutlined, ReloadOutlined, CheckCircleOutlined, CloseCircleOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import axios from 'axios'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

const { Text } = Typography
const { Option } = Select
const API_BASE = '/api'

function Monitor() {
  const [monitorStatus, setMonitorStatus] = useState(null)
  const [stats, setStats] = useState(null)
  const [symbols, setSymbols] = useState([])
  const [monitoredSymbols, setMonitoredSymbols] = useState([])
  const [allSymbols, setAllSymbols] = useState([])
  const [strategies, setStrategies] = useState([])
  const [configs, setConfigs] = useState([])
  const [symbolPrices, setSymbolPrices] = useState({})
  const [loading, setLoading] = useState(false)
  const [starting, setStarting] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [addModalVisible, setAddModalVisible] = useState(false)
  const [addForm] = Form.useForm()
  const [autoTrade, setAutoTrade] = useState(() => {
    const saved = localStorage.getItem('autoTrade')
    return saved === 'true'
  })

  // 将同一股票的策略合并
  const mergeSymbolStrategies = (symbols) => {
    const merged = {}
    symbols.forEach(item => {
      const key = item.symbol_id
      if (!merged[key]) {
        merged[key] = {
          ...item,
          strategies: [item.strategy_name],
          monitor_id: item.id
        }
      } else {
        merged[key].strategies.push(item.strategy_name)
        // 如果有任何一个启用，则整体显示为启用
        if (item.is_active) {
          merged[key].is_active = true
        }
      }
    })
    return Object.values(merged)
  }

  useEffect(() => {
    fetchStatus()
    fetchStats()
    fetchMonitoredSymbols()
    fetchAllSymbols()
    fetchStrategies()
    fetchConfigs()
    // 每 10 秒刷新一次
    const interval = setInterval(() => {
      fetchStatus()
      fetchStats()
      fetchMonitoredSymbols()
      fetchSymbolPrices()
    }, 10000)
    return () => clearInterval(interval)
  }, [])

  const fetchStatus = async () => {
    try {
      const res = await axios.get(`${API_BASE}/monitor/status`)
      setMonitorStatus(res.data)
    } catch (error) {
      console.error('获取监控状态失败:', error)
    }
  }

  const fetchStats = async () => {
    try {
      const res = await axios.get(`${API_BASE}/monitor/stats?hours=24`)
      setStats(res.data)
    } catch (error) {
      console.error('获取统计失败:', error)
    }
  }

  const fetchMonitoredSymbols = async () => {
    try {
      const res = await axios.get(`${API_BASE}/monitor/symbols`)
      setMonitoredSymbols(res.data)
    } catch (error) {
      console.error('获取监控列表失败:', error)
    }
  }

  const fetchAllSymbols = async () => {
    try {
      const res = await axios.get(`${API_BASE}/market/symbols/`)
      setAllSymbols(res.data.filter(s => s.is_active))
    } catch (error) {
      console.error('获取标的列表失败:', error)
    }
  }

  const fetchStrategies = async () => {
    try {
      const res = await axios.get(`${API_BASE}/strategies/`)
      setStrategies(res.data.filter(s => s.is_active))
    } catch (error) {
      console.error('获取策略列表失败:', error)
    }
  }

  const fetchConfigs = async () => {
    try {
      const res = await axios.get(`${API_BASE}/strategies/configs/`)
      setConfigs(res.data.filter(c => c.is_active))
    } catch (error) {
      console.error('获取配置列表失败:', error)
    }
  }

  const fetchSymbolPrices = async () => {
    if (monitoredSymbols.length === 0) return
    try {
      const pricePromises = monitoredSymbols.map(async (item) => {
        try {
          const res = await axios.get(`${API_BASE}/market/symbols/${item.symbol_id}/price`)
          return { id: item.symbol_id, ...res.data }
        } catch (e) {
          return { id: item.symbol_id, price: 0, change: 0, changePercent: 0 }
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

  const handleAddSymbol = async (values) => {
    try {
      await axios.post(`${API_BASE}/monitor/symbols`, values)
      setAddModalVisible(false)
      addForm.resetFields()
      fetchMonitoredSymbols()
    } catch (error) {
      console.error('添加失败:', error)
    }
  }

  const handleRemoveSymbol = async (monitorId) => {
    try {
      await axios.delete(`${API_BASE}/monitor/symbols/${monitorId}`)
      fetchMonitoredSymbols()
    } catch (error) {
      console.error('删除失败:', error)
    }
  }

  const handleToggleSymbol = async (monitorId) => {
    try {
      await axios.put(`${API_BASE}/monitor/symbols/${monitorId}/toggle`)
      fetchMonitoredSymbols()
    } catch (error) {
      console.error('切换失败:', error)
    }
  }

  const handleStart = async () => {
    try {
      setStarting(true)
      await axios.post(`${API_BASE}/monitor/start`, { check_interval: 60 })
      await fetchStatus()
      await fetchStats()
    } catch (error) {
      console.error('启动监控失败:', error)
    } finally {
      setStarting(false)
    }
  }

  const handleStop = async () => {
    try {
      setStopping(true)
      await axios.post(`${API_BASE}/monitor/stop`)
      await fetchStatus()
      await fetchStats()
    } catch (error) {
      console.error('停止监控失败:', error)
    } finally {
      setStopping(false)
    }
  }

  const handleAutoTradeChange = async (checked) => {
    setAutoTrade(checked)
    // 保存到 localStorage
    localStorage.setItem('autoTrade', checked.toString())
    console.log('自动交易已', checked ? '开启' : '关闭')
    // TODO: 调用后端 API 启用/禁用自动交易
  }

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Alert
          message={
            <Space>
              {monitorStatus?.running ? (
                <CheckCircleOutlined style={{ color: '#52c41a' }} />
              ) : (
                <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
              )}
              <span>监控状态：{monitorStatus?.running ? '运行中' : '已停止'}</span>
            </Space>
          }
          description={
            monitorStatus?.running 
              ? `已运行 ${monitorStatus.started_at ? new Date(monitorStatus.started_at).toLocaleString() : '-'}`
              : '点击"启动监控"开始实时数据监控和自动交易'
          }
          type={monitorStatus?.running ? 'success' : 'warning'}
          showIcon
          style={{ display: 'inline-block', maxWidth: '800px' }}
          action={
            <Space>
              {!monitorStatus?.running ? (
                <Button 
                  size="small" 
                  type="primary" 
                  icon={<PlayCircleOutlined />} 
                  onClick={handleStart}
                  loading={starting}
                >
                  启动监控
                </Button>
              ) : (
                <Button 
                  size="small" 
                  danger 
                  icon={<StopOutlined />} 
                  onClick={handleStop}
                  loading={stopping}
                >
                  停止监控
                </Button>
              )}
            </Space>
          }
        />
      </div>

      {/* 格式化数字（K/M 单位） */}
      {(() => {
        const formatNumber = (num) => {
          if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`
          if (num >= 1000) return `${(num / 1000).toFixed(2)}K`
          return num.toFixed(2)
        }
        
        return (
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic 
                  title={<span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>24h 交易次数</span>} 
                  value={formatNumber(stats?.total_trades || 0)} 
                  valueStyle={{ color: '#1890ff', fontSize: 24 }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic 
                  title={<span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>24h 盈亏</span>} 
                  value={formatNumber(Math.abs(stats?.total_pnl || 0))} 
                  precision={2}
                  prefix="¥"
                  valueStyle={{ color: (stats?.total_pnl || 0) >= 0 ? '#3f8600' : '#cf1322', fontSize: 24 }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic 
                  title={<span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>活跃持仓</span>} 
                  value={stats?.active_positions || 0} 
                  suffix="个"
                  valueStyle={{ fontSize: 24 }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Card>
                <Statistic 
                  title={<span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>总权益</span>} 
                  value={formatNumber(stats?.total_equity || 0)} 
                  precision={2}
                  prefix="¥"
                  valueStyle={{ fontSize: 24 }}
                />
              </Card>
            </Col>
          </Row>
        )
      })()}

      <Card title="自动交易设置" style={{ marginTop: 16 }}>
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Space>
              <Text>自动交易开关：</Text>
              <Switch 
                checked={autoTrade} 
                onChange={handleAutoTradeChange}
                checkedChildren="开启"
                unCheckedChildren="关闭"
              />
            </Space>
          </Col>
          <Col xs={24} sm={12}>
            <Space>
              <Text>交易模式：</Text>
              <Tag color="blue">模拟盘</Tag>
              <Tag>实盘（暂未启用）</Tag>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card 
        title="监控标的" 
        style={{ marginTop: 16 }}
        extra={
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            onClick={() => setAddModalVisible(true)}
            size="small"
          >
            添加股票
          </Button>
        }
      >
        {monitoredSymbols.length === 0 ? (
          <Alert
            message="暂无监控标的"
            description="点击右上角添加股票按钮添加要监控的股票和策略"
            type="info"
            showIcon
          />
        ) : (
          <>
            <Table
              dataSource={mergeSymbolStrategies(monitoredSymbols)}
              rowKey="symbol_id"
              size="small"
              pagination={false}
              columns={[
                {
                  title: '股票代码',
                  dataIndex: 'symbol_symbol',
                  key: 'symbol_symbol',
                  width: 100,
                  render: (text) => <Text strong>{text}</Text>
                },
                {
                  title: '名称',
                  dataIndex: 'symbol_name',
                  key: 'symbol_name'
                },
                {
                  title: '最新价',
                  key: 'price',
                  width: 90,
                  render: (_, record) => {
                    const priceData = symbolPrices[record.symbol_id]
                    const price = priceData?.price || 0
                    const currency = record.symbol_currency === 'USD' ? '$' : record.symbol_currency === 'HKD' ? 'HK$' : '¥'
                    return <Text>{price > 0 ? `${currency}${price.toFixed(2)}` : '-'}</Text>
                  }
                },
                {
                  title: '涨跌幅',
                  key: 'change',
                  width: 90,
                  render: (_, record) => {
                    const priceData = symbolPrices[record.symbol_id]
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
                  title: '策略',
                  key: 'strategies',
                  width: 200,
                  render: (_, record) => (
                    <Space wrap size={4}>
                      {record.strategies.map((strategy, idx) => (
                        <Tag key={idx} color="purple">{strategy}</Tag>
                      ))}
                    </Space>
                  )
                },
                {
                  title: '状态',
                  key: 'is_active',
                  width: 80,
                  render: (_, record) => (
                    <Switch
                      size="small"
                      checked={record.is_active}
                      onChange={() => handleToggleSymbol(record.monitor_id)}
                      checkedChildren="开"
                      unCheckedChildren="关"
                    />
                  )
                },
                {
                  title: '操作',
                  key: 'action',
                  width: 80,
                  render: (_, record) => (
                    <Button
                      type="link"
                      danger
                      size="small"
                      icon={<DeleteOutlined />}
                      onClick={() => handleRemoveSymbol(record.monitor_id)}
                    >
                      删除
                    </Button>
                  )
                }
              ]}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              数据每 10 秒自动刷新 • 价格来源：Yahoo Finance • 支持一只股票添加多个策略叠加
            </Text>
          </>
        )}
      </Card>

      {/* 添加股票弹窗 */}
      <Modal
        title="添加监控股票"
        open={addModalVisible}
        onOk={() => addForm.submit()}
        onCancel={() => {
          setAddModalVisible(false)
          addForm.resetFields()
        }}
        okText="确定"
        cancelText="取消"
      >
        <Form
          form={addForm}
          layout="vertical"
          onFinish={handleAddSymbol}
          initialValues={{
            is_active: true,
            priority: 0
          }}
        >
          <Form.Item
            name="symbol_id"
            label="选择股票"
            rules={[{ required: true, message: '请选择股票' }]}
          >
            <Select placeholder="请选择要监控的股票">
              {allSymbols.map(s => (
                <Option key={s.id} value={s.id}>
                  {s.symbol} - {s.name} ({s.market_type})
                </Option>
              ))}
            </Select>
          </Form.Item>
          
          <Form.Item
            name="strategy_id"
            label="选择策略"
            rules={[{ required: true, message: '请选择策略' }]}
          >
            <Select placeholder="请选择交易策略">
              {strategies.map(s => (
                <Option key={s.id} value={s.id}>
                  {s.name} - {s.strategy_type}
                </Option>
              ))}
            </Select>
          </Form.Item>
          
          <Form.Item
            name="config_id"
            label="交易配置"
            rules={[{ required: true, message: '请选择配置' }]}
          >
            <Select placeholder="请选择交易配置">
              {configs.map(c => (
                <Option key={c.id} value={c.id}>
                  配置 #{c.id} - {c.trading_mode} (资金：${c.initial_capital})
                </Option>
              ))}
            </Select>
          </Form.Item>
          
          <Form.Item
            name="priority"
            label="策略优先级"
            extra="数字越大优先级越高，多个策略时优先执行高优先级策略"
          >
            <InputNumber min={0} max={100} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      <Card title="监控说明" style={{ marginTop: 16 }}>
        <ul style={{ paddingLeft: 20 }}>
          <li>监控启动后，系统会每 60 秒检查一次市场行情</li>
          <li>根据策略生成交易信号（买入/卖出/持有）</li>
          <li>自动执行交易并更新持仓和账户</li>
          <li>所有交易记录可在"交易记录"页面查看</li>
          <li>持仓情况可在"持仓管理"页面查看</li>
        </ul>
        <Alert
          message="风险提示"
          description="自动交易存在风险，请确保策略经过充分回测验证。模拟盘模式下的交易不会产生真实资金流动。"
          type="warning"
          showIcon
          style={{ marginTop: 16 }}
        />
      </Card>
    </div>
  )
}

export default Monitor
