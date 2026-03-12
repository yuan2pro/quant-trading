import React, { useState, useEffect, useMemo } from 'react'
import { Card, Row, Col, Form, Select, InputNumber, Button, Table, Tag, Space, message, Statistic, Typography, DatePicker } from 'antd'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import axios from 'axios'
import { PlayCircleOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'

const { Text } = Typography
const API_BASE = '/api'
const { Option } = Select

function Backtest() {
  const [strategies, setStrategies] = useState([])
  const [symbols, setSymbols] = useState([])
  const [backtestResults, setBacktestResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [currentResult, setCurrentResult] = useState(null)
  const [form] = Form.useForm()

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [strategyRes, symbolRes, backtestRes] = await Promise.all([
        axios.get(`${API_BASE}/strategies/`),
        axios.get(`${API_BASE}/market/symbols/`),
        axios.get(`${API_BASE}/backtest/`)
      ])
      setStrategies(strategyRes.data)
      setSymbols(symbolRes.data)
      setBacktestResults(backtestRes.data)
    } catch (error) {
      console.error('获取数据失败:', error)
    }
  }

  const handleRunBacktest = async () => {
    try {
      const values = await form.validateFields()
      setRunning(true)
      
      // 将 dayjs 对象转换为日期字符串
      const payload = {
        ...values,
        start_date: values.start_date.format('YYYY-MM-DD'),
        end_date: values.end_date.format('YYYY-MM-DD')
      }
      
      console.log('提交回测请求:', payload)
      const res = await axios.post(`${API_BASE}/backtest/run`, payload)
      console.log('回测结果:', res.data)
      message.success('回测完成')
      setCurrentResult(res.data)
      fetchData()
      setRunning(false)
    } catch (error) {
      console.error('回测失败:', error)
      message.error(error.response?.data?.detail || '回测失败')
      setRunning(false)
    }
  }

  const columns = [
    { title: '策略', dataIndex: 'strategy_id', key: 'strategy_id', render: (id) => strategies.find(s => s.id === id)?.name || id },
    { title: '标的', dataIndex: 'symbol_id', key: 'symbol_id', render: (id) => symbols.find(s => s.id === id)?.symbol || id },
    { title: '时间段', key: 'period', render: (_, record) => `${record.start_date?.split('T')[0]} ~ ${record.end_date?.split('T')[0]}` },
    { title: '收益率', dataIndex: 'total_return_pct', key: 'total_return_pct', render: (val) => <Tag color={val >= 0 ? 'green' : 'red'}>{val?.toFixed(2)}%</Tag> },
    { title: '年化收益', dataIndex: 'annual_return_pct', key: 'annual_return_pct', render: (val) => val?.toFixed(2) + '%' },
    { title: '夏普比率', dataIndex: 'sharpe_ratio', key: 'sharpe_ratio', render: (val) => val?.toFixed(2) },
    { title: '最大回撤', dataIndex: 'max_drawdown_pct', key: 'max_drawdown_pct', render: (val) => <Tag color="orange">{val?.toFixed(2)}%</Tag> },
    { title: '胜率', dataIndex: 'win_rate_pct', key: 'win_rate_pct', render: (val) => `${val?.toFixed(2)}%` },
    { title: '交易次数', dataIndex: 'total_trades', key: 'total_trades' }
  ]

  return (
    <div>
      <Card title="回测参数配置" style={{ marginBottom: 16 }}>
        <Form form={form} layout={window.innerWidth < 768 ? 'vertical' : 'inline'}>
          <Form.Item name="strategy_id" label="策略" rules={[{ required: true }]}>
            <Select style={{ width: 200 }} placeholder="选择策略">
              {strategies.map(s => <Option key={s.id} value={s.id}>{s.name}</Option>)}
            </Select>
          </Form.Item>
          
          <Form.Item name="symbol_id" label="标的" rules={[{ required: true }]}>
            <Select style={{ width: 150 }} placeholder="选择标的">
              {symbols.map(s => <Option key={s.id} value={s.id}>{s.symbol}</Option>)}
            </Select>
          </Form.Item>
          
          <Form.Item name="start_date" label="开始日期" rules={[{ required: true }]}>
            <DatePicker 
              style={{ width: 140 }} 
              placeholder="选择开始日期"
              format="YYYY-MM-DD"
              disabledDate={(current) => current && current > dayjs().endOf('day')}
            />
          </Form.Item>
          
          <Form.Item name="end_date" label="结束日期" rules={[{ required: true }]}>
            <DatePicker 
              style={{ width: 140 }} 
              placeholder="选择结束日期"
              format="YYYY-MM-DD"
              disabledDate={(current) => current && current > dayjs().endOf('day')}
            />
          </Form.Item>
          
          <Form.Item name="initial_capital" label="初始资金" initialValue={100000}>
            <InputNumber style={{ width: 140 }} />
          </Form.Item>
          
          <Form.Item>
            <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleRunBacktest} loading={running}>
              运行回测
            </Button>
          </Form.Item>
        </Form>
      </Card>

      {currentResult && (
        <Card title="回测结果" style={{ marginBottom: 16 }}>
          <Row gutter={[12, 12]}>
            <Col xs={12} sm={8} md={4}>
              <Statistic title="总收益率" value={currentResult.total_return_pct} suffix="%" valueStyle={{ color: currentResult.total_return_pct >= 0 ? '#3f8600' : '#cf1322' }} />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic title="年化收益" value={currentResult.annual_return_pct} suffix="%" />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic title="夏普比率" value={currentResult.sharpe_ratio} precision={2} />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic title="最大回撤" value={currentResult.max_drawdown_pct} suffix="%" valueStyle={{ color: '#faad14' }} />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic title="胜率" value={currentResult.win_rate_pct} suffix="%" />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic title="交易次数" value={currentResult.total_trades} />
            </Col>
          </Row>
        </Card>
      )}

      <Card title="回测历史记录">
        <Table 
          columns={columns} 
          dataSource={backtestResults} 
          rowKey="id" 
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1000 }}
        />
      </Card>
    </div>
  )
}

export default Backtest
