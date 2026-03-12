# 多数据源备用架构设计

## 🎯 架构目标

1. **从配置的数据源获取数据** - 不硬编码数据源
2. **支持多个数据源备用** - 主数据源失败时自动切换备用
3. **按市场类型配置** - 不同市场使用不同的数据源组合
4. **故障转移** - 自动尝试下一个可用数据源

## 📊 数据源映射

```python
MARKET_DATA_SOURCES = {
    'A 股': ['Tushare', 'AkShare'],      # 主：Tushare, 备：AkShare
    '港股': ['Futu', 'Tiger'],           # 主：富途，备：老虎
    '美股': ['yahoo', 'alpha_vantage'],  # 主：Yahoo, 备：Alpha Vantage
    '加密货币': ['Binance', 'CoinGecko']  # 主：币安，备：CoinGecko
}
```

## 🔄 工作流程

```
1. 获取标的列表
   ↓
2. 根据市场类型获取数据源列表
   ↓
3. 按优先级尝试每个数据源
   ├─ 数据源 1（主）→ 成功 → 使用
   ├─ 失败 → 数据源 2（备 1）→ 成功 → 使用
   ├─ 失败 → 数据源 3（备 2）→ 成功 → 使用
   └─ 全部失败 → 记录错误，跳过该标的
   ↓
4. 保存数据到数据库
   ↓
5. 记录同步日志（包含使用的数据源）
```

## 💾 数据库配置

### 数据源配置表 (data_source_configs)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | int | 主键 |
| market_type | string | 市场类型（A 股/港股/美股/加密货币） |
| source_name | string | 数据源名称（Tushare/yahoo/Binance 等） |
| config_data | json | 配置数据（API Key、URL 等） |
| is_active | bool | 是否启用 |
| priority | int | 优先级（数字越小优先级越高） |

### 示例配置

**A 股数据源配置**:
```json
[
  {
    "market_type": "A 股",
    "source_name": "Tushare",
    "config_data": {
      "token": "your_tushare_token",
      "base_url": "http://api.tushare.pro"
    },
    "is_active": true,
    "priority": 0
  },
  {
    "market_type": "A 股",
    "source_name": "AkShare",
    "config_data": {
      "base_url": "https://www.akshare.xyz"
    },
    "is_active": true,
    "priority": 1
  }
]
```

**美股数据源配置**:
```json
[
  {
    "market_type": "美股",
    "source_name": "yahoo",
    "config_data": {
      "base_url": "https://query1.finance.yahoo.com/v8/finance/chart"
    },
    "is_active": true,
    "priority": 0
  },
  {
    "market_type": "美股",
    "source_name": "alpha_vantage",
    "config_data": {
      "api_key": "your_api_key",
      "base_url": "https://www.alphavantage.co/query"
    },
    "is_active": true,
    "priority": 1
  }
]
```

## 📝 同步日志

**成功日志**:
```
✓ 601138.SH 从 Tushare 同步成功，新增 90 条数据
```

**故障转移日志**:
```
⚠ 601138.SH: 数据源 Tushare 失败 - API rate limit exceeded
ℹ 601138.SH: 尝试使用数据源 AkShare...
✓ 601138.SH 从 AkShare 同步成功，新增 90 条数据
```

**全部失败日志**:
```
✗ 601138.SH 所有数据源失败
  tried_sources: ['Tushare', 'AkShare']
```

## 🔧 配置步骤

### 1. 配置主数据源

访问：http://localhost:3001/data-sources

添加 A 股数据源：
- 市场类型：A 股
- 数据源名称：Tushare
- Token: （从 tushare.pro 获取）
- Base URL: http://api.tushare.pro
- 优先级：0（最高）
- 启用：是

### 2. 配置备用数据源

添加 A 股备用数据源：
- 市场类型：A 股
- 数据源名称：AkShare
- Base URL: https://www.akshare.xyz
- 优先级：1
- 启用：是

### 3. 测试故障转移

1. 禁用主数据源 Tushare
2. 点击"同步市场数据"
3. 系统自动使用 AkShare
4. 查看日志确认故障转移成功

## 🎯 优势

1. **高可用性** - 主数据源故障时自动切换备用
2. **灵活配置** - 可以在管理界面随时调整数据源
3. **成本优化** - 可以配置免费/付费数据源组合
4. **数据质量** - 可以对比多个数据源的数据质量
5. **易于扩展** - 添加新数据源只需配置即可

## 📈 后续优化

- [ ] 数据源健康检查（定期检查可用性）
- [ ] 自动切换（检测到主数据源不可用时自动降级）
- [ ] 数据源对比（同时从多个数据源获取并对比）
- [ ] 缓存策略（减少 API 调用次数）
- [ ] 限流保护（避免触发 API 限流）

---

**更新时间**: 2026-03-13 00:06
**状态**: ✅ 架构设计完成，待实现
