# 真实数据源集成说明

## ✅ 已完成的修改

### 1. 清空模拟数据
- ✅ 清空了 `ohlcv_data` 表中的所有模拟数据
- ✅ 保留了标的列表（symbols 表）

### 2. 修改后端 API
- ✅ `GET /api/market/symbols/{id}/price` - 从真实数据源获取实时价格
- ✅ `GET /api/market/symbols/{id}/history` - 从真实数据源获取历史数据
- ✅ 自动根据市场类型选择数据源：
  - **A 股**: Tushare 数据源
  - **美股**: Yahoo Finance 数据源

### 3. 数据源配置
当前已配置的数据源：
- **Tushare** (A 股)
  - Token: 已配置
  - API: http://api.tushare.pro
- **Yahoo Finance** (美股)
  - API: https://query1.finance.yahoo.com/v8/finance/chart

## ⚠️ 注意事项

### Yahoo Finance 速率限制
- **限制**: 每分钟约 60 次请求
- **错误**: `429 Too Many Requests`
- **解决方案**: 
  1. 降低刷新频率（建议 5-10 分钟一次）
  2. 使用缓存
  3. 考虑升级到付费 API

### Tushare 限制
- **免费版**: 有调用次数限制
- **数据延迟**: 可能有 15 分钟延迟
- **解决方案**: 升级到付费版本获取实时数据

## 📊 当前状态

### 标的列表
```
ID | Symbol    | Name             | Market
---|-----------|------------------|--------
 1 | NVDA      | NVIDIA          | 美股
 2 | AAPL      | 苹果             | 美股
 3 | 601138.SH | 工业富联         | A 股
 4 | 600519.SH | 贵州茅台         | A 股
 5 | 000858.SZ | 五粮液           | A 股
 6 | 601318.SH | 中国平安         | A 股
 7 | 600036.SH | 招商银行         | A 股
 8 | 300750.SZ | 宁德时代         | A 股
 9 | 002594.SZ | 比亚迪           | A 股
```

### 数据状态
- ✅ OHLCV 数据表已清空
- ✅ API 已切换到真实数据源
- ⚠️ Yahoo Finance 有速率限制

## 🔄 获取真实数据

### 测试 API

```bash
# 获取实时价格（A 股）
curl "http://localhost:8001/api/market/symbols/4/price"

# 获取实时价格（美股）
curl "http://localhost:8001/api/market/symbols/1/price"

# 获取历史数据
curl "http://localhost:8001/api/market/symbols/4/history?period=1M"
```

### 前端展示
1. 访问 http://localhost:3001
2. 点击"标的"页面
3. 点击"股价走势"查看真实数据图表

## 💡 建议

### 1. 降低刷新频率
修改前端代码，将价格刷新间隔从 10 秒改为 5 分钟：
```javascript
// Symbols.jsx
const interval = setInterval(fetchSymbolPrices, 300000)  // 5 分钟
```

### 2. 添加数据缓存
在后端添加 Redis 缓存，避免频繁请求 API。

### 3. 考虑付费 API
- **Tushare 黄金版**: ¥268/年，无限次调用
- **Yahoo Finance**: 考虑使用 Alpha Vantage 或 IEX Cloud

### 4. 数据采集服务
运行数据采集服务，定期将数据存入数据库：
```bash
cd /home/n100/.openclaw/workspace/quant-trading-system
sudo docker-compose up -d data-collector
```

## 📝 后续优化

- [ ] 添加 Redis 缓存层
- [ ] 实现数据预采集（定时任务）
- [ ] 添加 API 限流保护
- [ ] 支持更多数据源（AkShare、聚宽等）
- [ ] 添加数据质量检查

---

**更新时间**: 2026-03-12 23:40
**状态**: 真实数据源已集成，模拟数据已清空
