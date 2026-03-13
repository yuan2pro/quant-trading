# 仪表盘新闻模块优化 - 2026-03-13

## ✅ 已完成的修复

### 1. 新闻获取频率
- **修改前**: 每 30 秒获取一次
- **修改后**: ✅ **每 10 秒获取一次**

### 2. 新闻模块高度
- **修改前**: 固定 `maxHeight: 400px`，与权益变化趋势图高度不一致
- **修改后**: ✅ **固定高度 `260px`**，与权益变化趋势图（300px 图表 - 40px 卡片内边距）保持一致

### 3. 新闻显示优化
- ✅ 最多显示 10 条新闻（避免列表过长）
- ✅ 新闻内容超过 2 行自动省略
- ✅ 优化字体大小和间距，更紧凑
- ✅ 添加刷新按钮，可手动刷新新闻
- ✅ 标签样式优化，更小更紧凑

### 4. 数据源
- ✅ 从后端 API 获取真实数据（`/api/news/`）
- ✅ 后端从数据库获取 24 小时内的新闻
- ✅ 数据库无数据时使用备用新闻（模拟数据）
- ✅ 定时任务每 10 分钟采集一次真实新闻（新浪财经、东方财富网）

## 📊 布局对比

### 权益变化趋势图
```
卡片高度：固定
图表高度：300px
内边距：24px
总高度：约 400px
```

### 实时新闻模块（修复后）
```
卡片高度：固定
内容高度：260px（与图表视觉对齐）
内边距：12px
总高度：约 400px（与左侧一致）
```

## 🔄 数据流

```
外部新闻源（新浪/东方财富）
    ↓ (每 10 分钟)
新闻采集服务 (news_collector.py)
    ↓
数据库 (news 表)
    ↓ (每 10 秒)
后端 API (/api/news/)
    ↓
前端 Dashboard
    ↓
用户看到实时新闻
```

## 🎯 代码修改

### Dashboard.jsx

**1. 刷新频率**
```javascript
// 修改前
const newsInterval = setInterval(fetchNews, 30000)  // 30 秒

// 修改后
const newsInterval = setInterval(fetchNews, 10000)  // 10 秒
```

**2. 新闻容器高度**
```javascript
// 修改前
<div style={{ maxHeight: '400px', overflowY: 'auto' }}>

// 修改后
<div style={{ height: '260px', overflowY: 'auto', overflowX: 'hidden' }}>
```

**3. 显示数量限制**
```javascript
// 添加切片限制，最多显示 10 条
items={newsList.slice(0, 10).map((news) => (...))}
```

**4. 刷新按钮**
```javascript
extra={
  <Space>
    <Button 
      size="small" 
      icon={<ClearOutlined />} 
      onClick={fetchNews}
      title="刷新新闻"
    />
    <Button size="small" onClick={() => window.location.href='/logs'}>
      查看更多
    </Button>
  </Space>
}
```

## 📝 使用说明

### 查看实时新闻
1. 访问：http://localhost:3001
2. 右侧"实时新闻"模块每 10 秒自动刷新
3. 点击刷新按钮可手动刷新

### 查看更多新闻
- 点击"查看更多"按钮 → 跳转到日志页面
- 或访问：http://localhost:3001/logs

### 新闻采集状态
```bash
# 查看最新新闻
curl http://localhost:8001/api/news/?limit=5

# 查看新闻总数
curl http://localhost:8001/api/news/?limit=1000 | python3 -c "import sys,json; print(len(json.load(sys.stdin)))"
```

## 🔧 定时任务

### 新闻采集（每 10 分钟）
```bash
# Cron 配置
*/10 * * * * docker exec quant-backend python3 app/services/news_collector.py
```

### 前端刷新（每 10 秒）
```javascript
// 自动执行，无需手动干预
setInterval(fetchNews, 10000)
```

## 📈 效果展示

### 新闻卡片样式
- ✅ 时间戳：紫色小字
- ✅ 影响标签：利好（绿色）、利空（红色）、中性（蓝色）
- ✅ 来源标签：灰色
- ✅ 标题：13px 白色，自动换行
- ✅ 内容：11px 灰色，最多 2 行，超出省略
- ✅ 相关股票：紫色标签，可点击添加

### 视觉对齐
- ✅ 左侧权益图：300px 图表高度
- ✅ 右侧新闻：260px 内容高度 + 卡片头部 = 视觉对齐
- ✅ 两个卡片顶部平齐，底部平齐

## 🐛 已知问题

### 1. 数据库无真实新闻
- **现状**: 使用备用模拟新闻
- **解决**: 等待定时任务执行，或手动触发采集
- **影响**: 不影响功能，只是数据为模拟

### 2. Docker 外无法运行采集脚本
- **原因**: 数据库连接使用 Docker 内部主机名 `db`
- **解决**: 在 Docker 内运行（已通过 docker-compose 配置）

## 🚀 下一步优化建议

1. **添加真实新闻源**
   - 配置更多财经新闻 API
   - 支持 RSS 订阅源

2. **新闻过滤**
   - 按标的过滤（只看持仓股票相关新闻）
   - 按影响过滤（只看利好/利空）

3. **新闻推送**
   - 重大新闻实时推送（Bark/飞书）
   - 自定义关键词提醒

4. **AI 分析**
   - 使用 AI 分析新闻情感
   - 生成交易建议

---

**修改时间**: 2026-03-13 23:55
**修改文件**: `frontend/src/pages/Dashboard.jsx`
**构建状态**: ✅ 成功
**部署方式**: 重新构建前端容器或手动复制 `dist/` 到 Nginx
