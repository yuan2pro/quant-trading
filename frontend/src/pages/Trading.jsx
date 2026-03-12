import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Table, Tag, Select, Space, Card, Row, Col, Statistic, Typography } from 'antd'
import axios from 'axios'

const { Text } = Typography
const API_BASE = '/api'
const { Option } = Select

function Trading() {
  const [trades, setTrades] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState({})
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20 })

  useEffect(() => {
    fetchTrades(pagination.current, pagination.pageSize)
    fetchStats()
  }, [filters])

  const fetchTrades = async (page = 1, pageSize = 20) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        ...filters,
        page: page.toString(),
        page_size: pageSize.toString()
      }).toString()
      const res = await axios.get(`${API_BASE}/trading/?${params}`)
      setTrades(res.data.items || res.data)
      setPagination(prev => ({
        ...prev,
        total: res.data.total || res.data.length
      }))
      setLoading(false)
    } catch (error) {
      console.error('获取交易记录失败:', error)
      setLoading(false)
    }
  }

  const fetchStats = async () => {
    try {
      const params = new URLSearchParams(filters).toString()
      const res = await axios.get(`${API_BASE}/trading/stats/summary?${params}`)
      setStats(res.data)
    } catch (error) {
      console.error('获取统计失败:', error)
    }
  }

  const columns = [
    { title: '交易 ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: '时间', dataIndex: 'order_time', key: 'order_time', render: (time) => time?.split('T')[0] + ' ' + time?.split('T')[1]?.split('.')[0] },
    { title: '标的', dataIndex: 'symbol_id', key: 'symbol_id', render: (id) => `股票${id}` },
    { title: '方向', dataIndex: 'side', key: 'side', render: (side) => side === 'buy' ? <Tag color="red">买入</Tag> : <Tag color="green">卖出</Tag> },
    { title: '数量', dataIndex: 'quantity', key: 'quantity', render: (val) => val?.toFixed(4) },
    { title: '价格', dataIndex: 'price', key: 'price', render: (val) => `¥${val?.toFixed(2)}` },
    { title: '总额', dataIndex: 'total_amount', key: 'total_amount', render: (val) => `¥${val?.toFixed(2)}` },
    { title: '盈亏', dataIndex: 'pnl', key: 'pnl', render: (val) => <Tag color={val >= 0 ? 'green' : 'red'}>¥{val?.toFixed(2) || 0}</Tag> },
    { title: '模式', dataIndex: 'trading_mode', key: 'trading_mode', render: (mode) => mode === 'live' ? <Tag color="red">实盘</Tag> : <Tag color="blue">模拟</Tag> },
  ]

  // 格式化数字（K/M 单位）
  const formatNumber = (num) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(2)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(2)}K`
    return num.toFixed(2)
  }

  return (
    <div>
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={8} md={4}>
          <Card size="small">
            <Statistic 
              title={<span style={{ fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>总交易次数</span>} 
              value={formatNumber(stats?.total_trades || 0)} 
              valueStyle={{ fontSize: 20 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small">
            <Statistic 
              title={<span style={{ fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>买入</span>} 
              value={formatNumber(stats?.total_buy || 0)} 
              valueStyle={{ fontSize: 20 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small">
            <Statistic 
              title={<span style={{ fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>卖出</span>} 
              value={formatNumber(stats?.total_sell || 0)} 
              valueStyle={{ fontSize: 20 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small">
            <Statistic 
              title={<span style={{ fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>总成交量</span>} 
              value={formatNumber(stats?.total_volume || 0)} 
              precision={2}
              prefix="¥"
              valueStyle={{ fontSize: 20 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small">
            <Statistic 
              title={<span style={{ fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>总盈亏</span>} 
              value={formatNumber(Math.abs(stats?.total_pnl || 0))} 
              precision={2}
              prefix="¥"
              valueStyle={{ color: (stats?.total_pnl || 0) >= 0 ? '#3f8600' : '#cf1322', fontSize: 20 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Card size="small">
            <Statistic 
              title={<span style={{ fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>胜率</span>} 
              value={(stats?.win_rate || 0).toFixed(1)} 
              suffix="%"
              valueStyle={{ fontSize: 20 }}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Space style={{ marginBottom: 16 }} wrap>
          <Select placeholder="交易模式" allowClear style={{ width: 120 }} onChange={(val) => setFilters({ ...filters, trading_mode: val })}>
            <Option value="simulation">模拟盘</Option>
            <Option value="live">实盘</Option>
          </Select>
          <Select placeholder="交易方向" allowClear style={{ width: 100 }} onChange={(val) => setFilters({ ...filters, side: val })}>
            <Option value="buy">买入</Option>
            <Option value="sell">卖出</Option>
          </Select>
        </Space>

        <Table 
          columns={columns} 
          dataSource={trades} 
          loading={loading} 
          rowKey="id" 
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, pageSize) => {
              setPagination({ current: page, pageSize, total: pagination.total })
              fetchTrades(page, pageSize)
            }
          }}
          scroll={{ x: 1200 }}
        />
      </Card>
    </div>
  )
}

export default Trading
