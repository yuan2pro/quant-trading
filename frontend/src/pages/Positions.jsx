import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Table, Tag, Select, Space, Card, Row, Col, Statistic, Button, Typography } from 'antd'
import axios from 'axios'
import { ReloadOutlined } from '@ant-design/icons'

const { Text } = Typography
const API_BASE = '/api'
const { Option } = Select

function Positions() {
  const [positions, setPositions] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState({})

  useEffect(() => {
    fetchPositions()
  }, [filters])

  const fetchPositions = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams(filters).toString()
      const [posRes, sumRes] = await Promise.all([
        axios.get(`${API_BASE}/positions/?${params}`),
        axios.get(`${API_BASE}/positions/summary?${params}`)
      ])
      setPositions(posRes.data)
      setSummary(sumRes.data)
      setLoading(false)
    } catch (error) {
      console.error('获取持仓失败:', error)
      setLoading(false)
    }
  }

  const handleRefresh = () => {
    fetchPositions()
  }

  const columns = [
    { title: '标的代码', dataIndex: 'symbol', key: 'symbol' },
    { title: '标的名称', dataIndex: 'symbol_name', key: 'symbol_name' },
    { title: '持仓数量', dataIndex: 'quantity', key: 'quantity', render: (val) => val?.toFixed(4) },
    { title: '持仓成本', dataIndex: 'avg_cost', key: 'avg_cost', render: (val) => `¥${val?.toFixed(2)}` },
    { title: '当前价格', dataIndex: 'current_price', key: 'current_price', render: (val) => val ? `¥${val?.toFixed(2)}` : '-' },
    { title: '市值', key: 'market_value', render: (_, record) => record.current_price ? `¥${(record.quantity * record.current_price)?.toFixed(2)}` : '-' },
    { title: '未实现盈亏', dataIndex: 'unrealized_pnl', key: 'unrealized_pnl', render: (val) => <Tag color={val >= 0 ? 'green' : 'red'}>¥{val?.toFixed(2) || 0}</Tag> },
    { title: '交易模式', dataIndex: 'trading_mode', key: 'trading_mode', render: (mode) => mode === 'live' ? <Tag color="red">实盘</Tag> : <Tag color="blue">模拟</Tag> }
  ]

  return (
    <div>
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={12} md={6}>
          <Card size="small">
            <Statistic title="持仓数量" value={summary?.total_positions || 0} suffix="个" />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={6}>
          <Card size="small">
            <Statistic title="持仓成本" value={summary?.total_cost || 0} precision={2} prefix="¥" />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={6}>
          <Card size="small">
            <Statistic title="持仓市值" value={summary?.total_market_value || 0} precision={2} prefix="¥" />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={6}>
          <Card size="small">
            <Statistic title="未实现盈亏" value={summary?.total_unrealized_pnl || 0} precision={2} prefix="¥" valueStyle={{ color: (summary?.total_unrealized_pnl || 0) >= 0 ? '#3f8600' : '#cf1322' }} />
          </Card>
        </Col>
      </Row>

      <Card>
        <Space style={{ marginBottom: 16 }} wrap>
          <Select placeholder="交易模式" allowClear style={{ width: 120 }} onChange={(val) => setFilters({ ...filters, trading_mode: val })}>
            <Option value="simulation">模拟盘</Option>
            <Option value="live">实盘</Option>
          </Select>
          <Button icon={<ReloadOutlined />} onClick={handleRefresh}>刷新</Button>
        </Space>

        <Table 
          columns={columns} 
          dataSource={positions} 
          loading={loading} 
          rowKey="id" 
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1000 }}
        />
      </Card>
    </div>
  )
}

export default Positions
