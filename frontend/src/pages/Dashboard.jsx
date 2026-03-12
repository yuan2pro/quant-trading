import React, { useState, useEffect } from 'react'
import { Card, Row, Col, Statistic, Table, Tag, Space, Typography, Timeline, Button, Badge, List, message } from 'antd'
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

import axios from 'axios'

const { Text, Title } = Typography
const API_BASE = '/api'

// UTC+8 时区格式化
const formatTimeUTC8 = (date) => {
  return new Date(date).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

function Dashboard() {
  const [loading, setLoading] = useState(true)
  const [accountData, setAccountData] = useState(null)
  const [positionSummary, setPositionSummary] = useState(null)
  const [tradeStats, setTradeStats] = useState(null)
  const [equityCurve, setEquityCurve] = useState([])
  
  // 实时新闻数据（示例）
  const [newsList, setNewsList] = useState([
    {
      id: 1,
      time: '09:35',
      title: '工信部：加快人工智能与制造业深度融合',
      source: '新华社',
      impact: 'positive',
      symbols: ['601138.SH', '300750.SZ'],
      content: '工业和信息化部今日发布指导意见，提出加快人工智能技术在制造业的应用...'
    },
    {
      id: 2,
      time: '09:28',
      title: '贵州茅台发布 2025 年业绩预告',
      source: '公司公告',
      impact: 'positive',
      symbols: ['600519.SH'],
      content: '贵州茅台公告显示，2025 年预计实现净利润同比增长 18%...'
    },
    {
      id: 3,
      time: '09:15',
      title: '美联储维持利率不变',
      source: '路透社',
      impact: 'neutral',
      symbols: [],
      content: '美联储宣布维持联邦基金利率目标区间不变，符合市场预期...'
    },
    {
      id: 4,
      time: '09:05',
      title: '宁德时代获得新电池技术专利',
      source: '证券时报',
      impact: 'positive',
      symbols: ['300750.SZ'],
      content: '宁德时代宣布获得固态电池新技术专利，能量密度提升 30%...'
    },
    {
      id: 5,
      time: '08:50',
      title: '比亚迪 2 月销量同比增长 45%',
      source: '公司公告',
      impact: 'positive',
      symbols: ['002594.SZ'],
      content: '比亚迪发布 2 月产销快报，新能源汽车销量同比增长 45%...'
    },
    {
      id: 6,
      time: '08:30',
      title: '央行开展 1000 亿元逆回购操作',
      source: '央行',
      impact: 'neutral',
      symbols: ['601318.SH', '600036.SH'],
      content: '中国人民银行今日开展 1000 亿元 7 天期逆回购操作...'
    }
  ])

  useEffect(() => {
    fetchDashboardData()
    // 每 30 秒刷新一次
    const newsInterval = setInterval(fetchNews, 30000)
    const dashboardInterval = setInterval(fetchDashboardData, 30000)
    return () => {
      clearInterval(newsInterval)
      clearInterval(dashboardInterval)
    }
  }, [])

  const fetchDashboardData = async () => {
    try {
      setLoading(true)
      const accountRes = await axios.get(`${API_BASE}/account/`)
      if (accountRes.data.length > 0) {
        setAccountData(accountRes.data[0])
      }

      const positionRes = await axios.get(`${API_BASE}/positions/summary`)
      setPositionSummary(positionRes.data)

      const tradeRes = await axios.get(`${API_BASE}/trading/stats/summary`)
      setTradeStats(tradeRes.data)

      // 生成模拟的权益曲线数据（实际应从后端获取）
      generateEquityCurve(accountRes.data[0]?.total_equity || 100000)

      setLoading(false)
    } catch (error) {
      console.error('获取数据失败:', error)
      setLoading(false)
    }
  }

  const handleAddSymbol = async (symbolCode) => {
    try {
      await axios.post(`${API_BASE}/market/symbols/`, {
        symbol: symbolCode,
        market_type: symbolCode.includes('.SH') || symbolCode.includes('.SZ') ? 'A 股' : '美股',
        is_active: true
      })
      message.success(`已添加 ${symbolCode} 到标的列表`)
    } catch (error) {
      if (error.response?.status === 400) {
        message.info(`${symbolCode} 已在标的列表中`)
      } else {
        message.error('添加失败')
      }
    }
  }

  const getImpactColor = (impact) => {
    if (impact === 'positive') return 'green'
    if (impact === 'negative') return 'red'
    return 'blue'
  }

  const getImpactText = (impact) => {
    if (impact === 'positive') return '利好'
    if (impact === 'negative') return '利空'
    return '中性'
  }

  const generateEquityCurve = (currentEquity) => {
    const now = new Date()
    const data = []
    for (let i = 6; i >= 0; i--) {
      const time = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
      const baseValue = currentEquity * (0.95 + Math.random() * 0.1)
      data.push({
        date: time.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }),
        equity: parseFloat(baseValue.toFixed(2)),
        profit: parseFloat((baseValue - 100000).toFixed(2))
      })
    }
    // 添加当前值
    data.push({
      date: '今天',
      equity: parseFloat(currentEquity.toFixed(2)),
      profit: parseFloat((currentEquity - 100000).toFixed(2))
    })
    setEquityCurve(data)
  }



  // 格式化数字（K/M 单位）
  const formatNumber = (num) => {
    if (num >= 1000000) {
      return `${(num / 1000000).toFixed(2)}M`
    } else if (num >= 1000) {
      return `${(num / 1000).toFixed(2)}K`
    }
    return num.toFixed(2)
  }

  const statsData = [
    { key: '1', metric: '总交易次数', value: formatNumber(tradeStats?.total_trades || 0), trend: 'neutral' },
    { key: '2', metric: '胜率', value: `${(tradeStats?.win_rate || 0).toFixed(1)}%`, trend: tradeStats?.win_rate > 50 ? 'up' : 'down' },
    { key: '3', metric: '总盈亏', value: `$${formatNumber(Math.abs(tradeStats?.total_pnl || 0))}`, trend: (tradeStats?.total_pnl || 0) > 0 ? 'up' : 'down' },
    { key: '4', metric: '未实现盈亏', value: `$${formatNumber(Math.abs(positionSummary?.total_unrealized_pnl || 0))}`, trend: (positionSummary?.total_unrealized_pnl || 0) > 0 ? 'up' : 'down' },
  ]

  return (
    <div className="dashboard-container">
      <Title level={2} className="cyber-glow" style={{ marginBottom: 24, textAlign: 'center' }}>
        🚀 量化交易系统
      </Title>

      {/* 主要统计卡片 */}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="cyber-pulse">
            <Statistic
              title={<span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>总权益</span>}
              value={accountData?.total_equity ? formatNumber(accountData.total_equity) : '0'}
              precision={2}
              prefix="$"
              valueStyle={{ 
                color: '#00f5ff',
                fontSize: 24,
                fontFamily: 'Orbitron',
                textShadow: '0 0 10px rgba(0, 245, 255, 0.5)'
              }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={<span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>可用资金</span>}
              value={accountData?.available_cash ? formatNumber(accountData.available_cash) : '0'}
              precision={2}
              prefix="$"
              valueStyle={{ 
                color: '#9d4edd',
                fontSize: 24,
                fontFamily: 'Orbitron'
              }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={<span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>收益率</span>}
              value={accountData?.total_return_pct ? formatNumber(accountData.total_return_pct) : '0'}
              precision={1}
              suffix="%"
              valueStyle={{ 
                color: (accountData?.total_return_pct || 0) >= 0 ? '#00f5ff' : '#ff006e',
                fontSize: 24,
                fontFamily: 'Orbitron',
                textShadow: (accountData?.total_return_pct || 0) >= 0 ? '0 0 10px rgba(0, 245, 255, 0.5)' : '0 0 10px rgba(255, 0, 110, 0.5)'
              }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={<span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>持仓数</span>}
              value={positionSummary?.total_positions || 0}
              suffix="个"
              valueStyle={{ 
                color: '#ffbe0b',
                fontSize: 24,
                fontFamily: 'Orbitron'
              }}
            />
          </Card>
        </Col>
      </Row>

      {/* 权益曲线图 */}
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col xs={24}>
          <Card title="📈 权益变化趋势">
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={equityCurve}>
                  <defs>
                    <linearGradient id="colorEquity" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7b2cbf" stopOpacity={0.8}/>
                      <stop offset="95%" stopColor="#7b2cbf" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(123, 44, 191, 0.3)" />
                  <XAxis 
                    dataKey="date" 
                    stroke="#9d4edd"
                    tick={{ fill: '#9d4edd', fontFamily: 'Orbitron' }}
                  />
                  <YAxis 
                    stroke="#9d4edd"
                    tick={{ fill: '#9d4edd', fontFamily: 'Orbitron' }}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(18, 18, 26, 0.95)',
                      border: '1px solid rgba(123, 44, 191, 0.5)',
                      borderRadius: '8px',
                      fontFamily: 'Orbitron'
                    }}
                    labelStyle={{ color: '#00f5ff' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="equity" 
                    stroke="#7b2cbf" 
                    strokeWidth={3}
                    fillOpacity={1} 
                    fill="url(#colorEquity)" 
                    name="总权益"
                  />
                  <Line 
                    type="monotone" 
                    dataKey="profit" 
                    stroke="#00f5ff" 
                    strokeWidth={2}
                    dot={{ fill: '#00f5ff', strokeWidth: 2 }}
                    name="盈亏"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
      </Row>

      {/* 实时新闻 */}
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col xs={24}>
          <Card 
            title={
              <Space>
                <Badge count={newsList.length} overflowCount={99} style={{ backgroundColor: '#52c41a' }} />
                <span>📰 实时新闻</span>
              </Space>
            }
            extra={
              <Button size="small" onClick={() => window.location.href='/logs'}>
                查看更多
              </Button>
            }
          >
            <Timeline
              style={{ maxWidth: '100%' }}
              items={newsList.map((news) => ({
                key: news.id,
                color: getImpactColor(news.impact),
                dot: news.impact === 'positive' ? '🟢' : news.impact === 'negative' ? '🔴' : '🔵',
                children: (
                  <Card size="small" style={{ marginBottom: 8, background: 'rgba(123, 44, 191, 0.05)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <Text strong style={{ fontSize: 14, color: getImpactColor(news.impact) }}>
                            {news.time}
                          </Text>
                          <Tag color={getImpactColor(news.impact)}>
                            {getImpactText(news.impact)}
                          </Tag>
                          <Tag color="default">{news.source}</Tag>
                        </div>
                        <Text style={{ fontSize: 14, lineHeight: 1.6 }}>{news.title}</Text>
                        {news.content && (
                          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
                            {news.content}
                          </Text>
                        )}
                      </div>
                    </div>
                    {news.symbols && news.symbols.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                        {news.symbols.map((symbol, idx) => (
                          <Tag
                            key={idx}
                            color="purple"
                            style={{ cursor: 'pointer' }}
                            onClick={() => handleAddSymbol(symbol)}
                          >
                            + {symbol}
                          </Tag>
                        ))}
                      </div>
                    )}
                  </Card>
                ),
              }))}
            />
          </Card>
        </Col>
      </Row>

      {/* 交易统计 */}
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col xs={24}>
          <Card title="📊 交易统计">
            <Table
              dataSource={statsData}
              pagination={false}
              size="small"
              columns={[
                {
                  title: '指标',
                  dataIndex: 'metric',
                  key: 'metric',
                  render: (text) => (
                    <Text style={{ color: '#e0e0e0', fontFamily: 'Orbitron' }}>{text}</Text>
                  )
                },
                {
                  title: '数值',
                  dataIndex: 'value',
                  key: 'value',
                  render: (value, record) => (
                    <Text 
                      strong 
                      style={{ 
                        color: record.trend === 'up' ? '#00f5ff' : record.trend === 'down' ? '#ff006e' : '#e0e0e0',
                        fontFamily: 'Orbitron',
                        fontSize: 18,
                        textShadow: record.trend === 'up' ? '0 0 10px rgba(0, 245, 255, 0.5)' : record.trend === 'down' ? '0 0 10px rgba(255, 0, 110, 0.5)' : 'none'
                      }}
                    >
                      {value}
                    </Text>
                  )
                }
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default Dashboard
