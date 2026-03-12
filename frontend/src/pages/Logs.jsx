import React, { useState, useEffect } from 'react'
import { Card, Table, Input, Button, Space, Tag, Typography, Modal, Spin, Empty, Select } from 'antd'
import { SearchOutlined, FileTextOutlined, EyeOutlined, CodeOutlined } from '@ant-design/icons'
import axios from 'axios'

const { Text } = Typography
const { TextArea } = Input
const { Option } = Select
const API_BASE = '/api'

function Logs() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(false)
  const [searchKeyword, setSearchKeyword] = useState('')
  const [logType, setLogType] = useState('all')
  const [viewModalVisible, setViewModalVisible] = useState(false)
  const [selectedLog, setSelectedLog] = useState(null)
  const [logContent, setLogContent] = useState('')
  const [contentLoading, setContentLoading] = useState(false)
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 })

  useEffect(() => {
    fetchLogs(searchKeyword, logType, 1, 20)
  }, [])

  const fetchLogs = async (keyword = '', type = 'all', page = 1, pageSize = 20) => {
    try {
      setLoading(true)
      const params = { 
        page: page.toString(),
        page_size: pageSize.toString()
      }
      if (keyword) params.keyword = keyword
      if (type !== 'all') params.log_type = type
      
      const res = await axios.get(`${API_BASE}/logs/`, { params })
      // 后端返回格式：{ items: [...], total: N, page: N, page_size: N }
      const items = res.data.items || res.data
      const total = res.data.total || items.length
      
      setLogs(items)
      setPagination(prev => ({
        ...prev,
        total: total
      }))
    } catch (error) {
      console.error('获取日志列表失败:', error)
      setLogs([])
      setPagination(prev => ({ ...prev, total: 0 }))
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = () => {
    setPagination(prev => ({ ...prev, current: 1 }))
    fetchLogs(searchKeyword, logType, 1, pagination.pageSize)
  }

  const handleViewLog = async (record) => {
    try {
      setContentLoading(true)
      setSelectedLog(record)
      setViewModalVisible(true)
      
      // 如果是数据库日志，传递 db_id
      const url = record.db_id 
        ? `${API_BASE}/logs/${encodeURIComponent(record.filename)}?db_id=${record.db_id}`
        : `${API_BASE}/logs/${encodeURIComponent(record.filename)}`
      
      const res = await axios.get(url)
      setLogContent(res.data.content)
    } catch (error) {
      console.error('获取日志内容失败:', error)
    } finally {
      setContentLoading(false)
    }
  }

  const columns = [
    {
      title: '消息',
      dataIndex: 'filename',
      key: 'filename',
      render: (text, record) => (
        <Space>
          {record.path === 'database' ? <CodeOutlined /> : record.type === 'md' ? <FileTextOutlined /> : <CodeOutlined />}
          <Text strong>{record.message || text}</Text>
          {record.level && (
            <Tag color={
              record.level === 'ERROR' ? 'red' : 
              record.level === 'WARNING' ? 'orange' : 'blue'
            }>
              {record.level}
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: '类型',
      key: 'type',
      width: 100,
      render: (_, record) => {
        if (record.path === 'database') {
          return <Tag color="green">采集日志</Tag>
        }
        const colors = {
          'system': 'blue',
          'trading': 'green',
          'strategy': 'purple'
        }
        const labels = {
          'system': '系统',
          'trading': '交易',
          'strategy': '策略'
        }
        return (
          <Tag color={colors[record.type] || 'default'}>
            {labels[record.type] || record.type}
          </Tag>
        )
      },
    },
    {
      title: '大小',
      dataIndex: 'size',
      key: 'size',
      width: 100,
      render: (size) => {
        if (size > 1024 * 1024) {
          return `${(size / 1024 / 1024).toFixed(1)} MB`
        } else if (size > 1024) {
          return `${(size / 1024).toFixed(1)} KB`
        }
        return `${size} B`
      },
    },
    {
      title: '修改时间',
      dataIndex: 'modified',
      key: 'modified',
      width: 180,
      render: (time) => {
        // 转换为 UTC+8 时区
        const date = new Date(time)
        const utc8Time = new Date(date.getTime() + (8 * 60 * 60 * 1000) - (date.getTimezoneOffset() * 60 * 1000))
        return utc8Time.toLocaleString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        })
      },
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Button
          type="link"
          icon={<EyeOutlined />}
          onClick={() => handleViewLog(record)}
        >
          查看
        </Button>
      ),
    },
  ]

  return (
    <div>
      <Card>
        <Space style={{ marginBottom: 16, width: '100%', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Input
            placeholder="搜索日志文件名..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            onPressEnter={handleSearch}
            style={{ width: 300 }}
            prefix={<SearchOutlined />}
            allowClear
          />
          <Select
            value={logType}
            onChange={setLogType}
            style={{ width: 150 }}
          >
            <Option value="all">全部类型</Option>
            <Option value="system">系统日志</Option>
            <Option value="trading">交易日志</Option>
            <Option value="strategy">策略日志</Option>
            <Option value="data_collector">采集日志</Option>
          </Select>
          <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
            搜索
          </Button>
          <Button onClick={() => { setSearchKeyword(''); setLogType('all'); fetchLogs()}}>
            重置
          </Button>
        </Space>

        <Table
          columns={columns}
          dataSource={logs}
          rowKey="filename"
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, pageSize) => {
              setPagination({ current: page, pageSize, total: pagination.total })
              fetchLogs(searchKeyword, logType, page, pageSize)
            },
            onShowSizeChange: (current, pageSize) => {
              setPagination({ current, pageSize, total: pagination.total })
              fetchLogs(searchKeyword, logType, current, pageSize)
            }
          }}
          locale={{
            emptyText: (
              <Empty description="暂无日志文件" />
            ),
          }}
        />
      </Card>

      {/* 查看日志内容弹窗 */}
      <Modal
        title={
          <Space>
            {selectedLog?.type === 'md' ? <FileTextOutlined /> : <CodeOutlined />}
            {selectedLog?.filename}
          </Space>
        }
        open={viewModalVisible}
        onCancel={() => {
          setViewModalVisible(false)
          setSelectedLog(null)
          setLogContent('')
        }}
        width={1000}
        footer={[
          <Button key="close" onClick={() => {
            setViewModalVisible(false)
            setSelectedLog(null)
            setLogContent('')
          }}>
            关闭
          </Button>
        ]}
      >
        {contentLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" tip="加载日志内容..." />
          </div>
        ) : (
          <div style={{ maxHeight: '60vh', overflow: 'auto' }}>
            <TextArea
              value={logContent}
              readOnly
              rows={30}
              style={{ fontFamily: 'monospace', fontSize: 12 }}
            />
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Logs
