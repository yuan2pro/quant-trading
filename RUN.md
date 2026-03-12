# 量化交易系统 - 部署与运行指南

## 📋 系统说明

这是一个完整的量化交易系统，支持：
- ✅ 多市场支持（A 股、美股、加密货币）
- ✅ 多数据源（Tushare、Yahoo Finance、Binance 等）
- ✅ 实时监控价格
- ✅ 自动交易信号
- ✅ 策略回测
- ✅ 通知推送

## 🚀 快速开始

### 1. 环境要求

- Docker 和 Docker Compose
- Python 3.11+
- PostgreSQL 数据库
- 至少 2GB 内存

### 2. 配置数据源

#### 2.1 获取 Tushare Token（A 股数据）
1. 访问 https://tushare.pro
2. 注册账号
3. 进入个人中心 → API Token
4. 复制 Token

#### 2.2 配置数据源
1. 打开系统 → 点击"数据源"菜单
2. 点击"添加数据源"
3. 选择"A 股" → "Tushare"
4. 填写 Token
5. 点击"确定"

### 3. 添加股票标的

1. 点击"标的"菜单
2. 点击"添加标的"
3. 填写信息：
   - 股票代码：如 `600519.SH`
   - 股票名称：如 `贵州茅台`
   - 市场类型：A 股
   - 交易所：SSE
4. 点击"确定"

### 4. 创建策略

1. 点击"策略"菜单
2. 点击"创建策略"
3. 填写信息：
   - 策略名称：如 `双均线策略`
   - 市场类型：A 股
   - 策略类型：均线策略
   - 策略参数：
   ```json
   {
     "short_period": 5,
     "long_period": 20,
     "stop_loss_pct": 5,
     "take_profit_pct": 10
   }
   ```
4. 点击"确定"

### 5. 配置监控

1. 点击"监控"菜单
2. 点击"添加股票"
3. 选择：
   - 股票：选择添加的标的
   - 策略：选择创建的策略
   - 交易配置：选择或创建配置
4. 点击"确定"

### 6. 启动监控

1. 在监控页面点击"启动监控"
2. 系统开始实时采集数据
3. 查看日志确认运行状态

### 7. 配置通知（可选）

1. 点击"通知"菜单
2. 点击"添加通知渠道"
3. 选择通知方式（如飞书）
4. 填写 Webhook URL
5. 选择通知类型
6. 点击"确定"

## 📊 系统架构

```
┌─────────────────────────────────────┐
│         前端 (React)                 │
│   标的 | 策略 | 监控 | 交易 | 回测    │
└─────────────────────────────────────┘
                ↓
┌─────────────────────────────────────┐
│       后端 API (FastAPI)             │
│   /api/symbols  /api/strategies     │
│   /api/monitor  /api/trading        │
└─────────────────────────────────────┘
                ↓
┌─────────────────────────────────────┐
│        核心服务                      │
│  ┌──────────┐  ┌──────────┐        │
│  │数据采集  │  │策略引擎  │        │
│  └──────────┘  └──────────┘        │
│  ┌──────────┐  ┌──────────┐        │
│  │实时监控  │  │通知服务  │        │
│  └──────────┘  └──────────┘        │
└─────────────────────────────────────┘
                ↓
┌─────────────────────────────────────┐
│       PostgreSQL 数据库              │
│   symbols | strategies | trades     │
└─────────────────────────────────────┘
```

## 🔧 服务说明

### 前端服务 (quant-frontend)
- 端口：3001
- 技术：React + Vite
- 访问：http://localhost:3001

### 后端服务 (quant-backend)
- 端口：8001
- 技术：FastAPI
- API 文档：http://localhost:8001/docs

### 数据采集服务 (quant-collector)
- 定时采集价格数据
- 每 5 分钟执行一次
- 日志：docker logs quant-collector

### 数据库 (quant-db)
- 端口：5433
- 类型：PostgreSQL 15
- 数据持久化

## 📝 常用操作

### 查看日志
```bash
# 后端日志
docker logs quant-backend --tail 50

# 采集器日志
docker logs quant-collector --tail 50

# 数据库日志
docker logs quant-db --tail 50
```

### 重启服务
```bash
# 重启所有服务
docker-compose restart

# 重启单个服务
docker-compose restart backend
docker-compose restart frontend
docker-compose restart collector
```

### 查看数据
```bash
# 进入数据库
docker exec -it quant-db psql -U quant -d quant_trading

# 查看标的
SELECT * FROM symbols;

# 查看监控配置
SELECT * FROM symbol_monitors;

# 查看交易记录
SELECT * FROM trades ORDER BY created_at DESC LIMIT 10;
```

### 手动同步数据
```bash
# 通过 API 同步
curl -X POST http://localhost:8001/api/market/symbols/sync

# 查看同步结果
curl http://localhost:8001/api/logs/?log_type=data_collector
```

## ⚠️ 注意事项

### 1. 数据安全
- API Token 等敏感信息加密存储
- 不要将 Token 提交到代码仓库
- 定期备份数据库

### 2. 风控设置
- 设置最大仓位限制
- 设置单日最大亏损
- 新策略先模拟盘测试

### 3. 监控告警
- 配置价格预警
- 配置交易通知
- 定期检查系统日志

### 4. 数据源限制
- Tushare 免费接口有调用限制
- Yahoo Finance 可能限流
- 建议配置多个数据源冗余

## 🐛 故障排查

### 问题 1：数据采集无数据
**现象**：日志显示"✗ NVDA 无数据"

**解决**：
1. 检查数据源配置是否正确
2. 检查 Token 是否有效
3. 检查网络连接
4. 查看数据源 API 状态

### 问题 2：监控不启动
**现象**：点击"启动监控"没反应

**解决**：
1. 检查是否有活跃的监控配置
2. 检查后端日志
3. 重启监控服务

### 问题 3：回测数据不足
**现象**：回测提示"历史数据不足"

**解决**：
1. 点击"同步市场数据"获取历史数据
2. 检查数据源是否配置
3. 等待数据采集完成

## 📞 技术支持

- 查看文档：/workspace/DESIGN.md
- 查看日志：docker logs <service>
- API 文档：http://localhost:8001/docs

---

**版本**: v1.0
**更新时间**: 2026-03-11
