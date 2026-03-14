import React, { useState, useEffect } from 'react'
import { Card, Row, Col, Statistic, Table, Tag, Space, Typography, Timeline, Button, Badge, message } from 'antd'
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { ClockCircleOutlined, RiseOutlined, FallOutlined, SendOutlined, RobotOutlined, UserOutlined, ClearOutlined } from '@ant-design/icons'
import axios from 'axios'

const { Text, Title } = Typography
const API_BASE = '/api'

function Dashboard() {
  const [loading, setLoading] = useState(true)
  const [accountData, setAccountData] = useState(null)
  const [positionSummary, setPositionSummary] = useState(null)
  const [tradeStats, setTradeStats] = useState(null)
  const [equityCurve, setEquityCurve] = useState([])
  
  // 实时新闻数据（从 API 获取）
  const [newsList, setNewsList] = useState([])
  const [newsLoading, setNewsLoading] = useState(false)
  // 用户滚动状态追踪
  const [isUserScrolling, setIsUserScrolling] = useState(false)
  const scrollTimeoutRef = React.useRef(null)

  // 格式化数字（K/M 单位）
  const formatNumber = (num) => {
    if (num >= 1000000) {
      return `${(num / 1000000).toFixed(2)}M`
    } else if (num >= 1000) {
      return `${(num / 1000).toFixed(2)}K`
    }
    return num.toFixed(2)
  }

  // 检测用户滚动状态
  useEffect(() => {
    const newsContainer = document.querySelector('.news-timeline-container')
    if (!newsContainer) return

    const handleScroll = () => {
      // 用户正在滚动
      setIsUserScrolling(true)
      
      // 清除之前的定时器
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
      
      // 2 秒后认为用户停止滚动，恢复自动刷新
      scrollTimeoutRef.current = setTimeout(() => {
        setIsUserScrolling(false)
      }, 2000)
    }

    newsContainer.addEventListener('scroll', handleScroll)
    
    return () => {
      newsContainer.removeEventListener('scroll', handleScroll)
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [])

  useEffect(() => {
    fetchDashboardData()
    fetchNews()
    // 每 10 秒刷新一次新闻（用户未滚动时）
    const newsInterval = setInterval(() => {
      if (!isUserScrolling) {
        fetchNews()
      }
    }, 10000)
    // 每 30 秒刷新一次仪表盘数据
    const dashboardInterval = setInterval(fetchDashboardData, 30000)
    return () => {
      clearInterval(newsInterval)
      clearInterval(dashboardInterval)
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [isUserScrolling])

  const fetchNews = async () => {
    try {
      setNewsLoading(true)
      const res = await axios.get(`${API_BASE}/news/`)
      setNewsList(res.data)
      setNewsLoading(false)
    } catch (error) {
      console.error('获取新闻失败:', error)
      setNewsLoading(false)
    }
  }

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

  const statsData = [
    { key: '1', metric: '总交易次数', value: formatNumber(tradeStats?.total_trades || 0), trend: 'neutral' },
    { key: '2', metric: '胜率', value: `${(tradeStats?.win_rate || 0).toFixed(1)}%`, trend: tradeStats?.win_rate > 50 ? 'up' : 'down' },
    { key: '3', metric: '总盈亏', value: `$${formatNumber(Math.abs(tradeStats?.total_pnl || 0))}`, trend: (tradeStats?.total_pnl || 0) > 0 ? 'up' : 'down' },
    { key: '4', metric: '未实现盈亏', value: `$${formatNumber(Math.abs(positionSummary?.total_unrealized_pnl || 0))}`, trend: (positionSummary?.total_unrealized_pnl || 0) > 0 ? 'up' : 'down' },
  ]

  return (
    <div>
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

      {/* 权益曲线图和实时新闻 */}
      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col xs={24} lg={16}>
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
        
        {/* 实时新闻 */}
        <Col xs={24} lg={8}>
          <Card 
            title={
              <Space>
                <Badge count={newsList.length} overflowCount={99} style={{ backgroundColor: '#52c41a' }} />
                <span>📰 实时新闻</span>
                {isUserScrolling && (
                  <Tag color="orange" style={{ fontSize: 11 }}>👆 阅读中</Tag>
                )}
              </Space>
            }
            extra={
              <Space>
                <Button 
                  size="small" 
                  icon={<ClearOutlined />} 
                  onClick={fetchNews}
                  title="刷新新闻"
                  disabled={isUserScrolling}
                />
                <Button size="small" onClick={() => window.location.href='/logs'}>
                  查看更多
                </Button>
              </Space>
            }
            loading={newsLoading}
            bodyStyle={{ padding: '12px' }}
          >
            <div 
              className="news-timeline-container" 
              style={{ height: '300px', overflowY: 'auto', overflowX: 'hidden' }}
            >
              <Timeline
                style={{ maxWidth: '100%' }}
                items={newsList.slice(0, 10).map((news) => ({
                  key: news.id,
                  color: getImpactColor(news.impact),
                  dot: news.impact === 'positive' ? '🟢' : news.impact === 'negative' ? '🔴' : '🔵',
                  children: (
                    <Card 
                      size="small" 
                      style={{ 
                        marginBottom: 8, 
                        background: 'rgba(123, 44, 191, 0.05)',
                        border: '1px solid rgba(123, 44, 191, 0.2)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                            <Text strong style={{ fontSize: 12, color: '#9d4edd' }}>
                              {news.time}
                            </Text>
                            <Tag color={getImpactColor(news.impact)} style={{ fontSize: 11, margin: 0 }}>
                              {getImpactText(news.impact)}
                            </Tag>
                            <Tag color="default" style={{ fontSize: 11, margin: 0 }}>{news.source}</Tag>
                          </div>
                          <Text style={{ fontSize: 13, lineHeight: 1.5, display: 'block', wordBreak: 'break-word' }}>
                            {news.title}
                          </Text>
                          {news.content && (
                            <div 
                              style={{ 
                                fontSize: 11,
                                color: 'rgba(255, 255, 255, 0.65)',
                                marginTop: 4,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                lineHeight: 1.4
                              }}
                            >
                              {news.content}
                            </div>
                          )}
                        </div>
                      </div>
                      {news.symbols && news.symbols.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                          {news.symbols.map((symbol, idx) => (
                            <Tag
                              key={idx}
                              color="purple"
                              style={{ cursor: 'pointer', fontSize: 11, margin: 0 }}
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
            </div>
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
