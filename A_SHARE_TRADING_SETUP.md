# A 股量化交易配置指南 - 工业富联 (601138.SH)

## ✅ 完整交易流程

### 1. 数据源配置

**已配置的数据源**:
- ✅ **Tushare** - A 股数据源
  - Token: 已配置
  - API: http://api.tushare.pro

**同步数据**:
```bash
curl -X POST "http://localhost:8001/api/market/symbols/sync"
```

### 2. 标的配置

**工业富联**:
- 代码：`601138.SH`
- 名称：工业富联
- 市场：A 股
- ID: 3

### 3. 策略配置

**双均线策略** (ID: 1):
- 短期均线：5 日
- 长期均线：20 日
- 交易信号：
  - 金叉（短期上穿长期）→ 买入
  - 死叉（短期下穿长期）→ 卖出

### 4. 监控配置

**添加监控股票**:
```bash
curl -X POST "http://localhost:8001/api/monitor/symbols" \
  -H "Content-Type: application/json" \
  -d '{
    "symbol_id": 3,
    "strategy_id": 1,
    "is_active": true
  }'
```

### 5. 通知配置

**配置 Bark 通知**:
```bash
curl -X POST "http://localhost:8001/api/notifications/configs" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "A 股交易通知",
    "type": "bark",
    "is_active": true,
    "config_data": {
      "webhook_url": "https://api.day.app/YOUR_KEY/"
    },
    "notification_types": ["trade_signal", "order_filled", "system_alert"]
  }'
```

### 6. 启动监控

**启动交易监控**:
```bash
curl -X POST "http://localhost:8001/api/monitor/start"
```

## 📊 查看数据

### 监控页面
访问：http://localhost:3001/monitor
- 查看工业富联实时价格
- 查看策略状态
- 启停监控

### 交易日志
访问：http://localhost:3001/logs
- 系统日志
- 交易日志
- 策略日志
- 数据采集日志

### 标的页面
访问：http://localhost:3001/symbols
- 查看股价走势图
- 同步市场数据
- 管理标的

## 🔄 交易流程

```
1. 数据采集 (每 10 秒)
   ↓
2. 策略计算 (双均线)
   ↓
3. 生成交易信号
   ↓
4. 执行交易 (模拟/实盘)
   ↓
5. 记录交易日志
   ↓
6. 发送通知
```

## 📝 日志查询

**查询交易日志**:
```bash
# 系统日志
curl "http://localhost:8001/api/logs/"

# 搜索交易相关日志
curl "http://localhost:8001/api/logs/?keyword=交易"

# 查询特定类型的日志
curl "http://localhost:8001/api/logs/?log_type=trading"
```

## 🔔 通知类型

- **trade_signal** - 交易信号（买入/卖出）
- **order_filled** - 订单成交
- **system_alert** - 系统警告
- **price_alert** - 价格预警
- **daily_report** - 日报
- **risk_warning** - 风险预警

## ⚙️ 配置说明

### 交易模式
- **simulation** - 模拟盘（默认）
- **live** - 实盘

**切换交易模式**:
```bash
curl -X POST "http://localhost:8001/api/strategies/configs/1/toggle-mode"
```

### 风险提示
⚠️ **当前为模拟交易模式**，所有交易仅为回测验证，不会产生真实资金流动。

切换到实盘模式前请确保：
1. 已配置券商 API
2. 已进行充分回测
3. 已设置止损止盈
4. 已配置风险控制

## 📈 预期效果

配置完成后：
1. ✅ 每 10 秒更新一次工业富联价格
2. ✅ 策略实时计算交易信号
3. ✅ 触发条件时自动执行交易
4. ✅ 交易日志自动记录
5. ✅ 通知推送到 Bark

## 🎯 快速测试

运行配置脚本：
```bash
cd /home/n100/.openclaw/workspace/quant-trading-system
chmod +x setup_a_share_trading.sh
./setup_a_share_trading.sh
```

---

**更新时间**: 2026-03-12 23:59
**状态**: ✅ 配置完成，等待启动
