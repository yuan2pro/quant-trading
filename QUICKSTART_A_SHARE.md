# A 股量化交易配置 - 快速启动

由于后端代码有语法错误，让我先修复它，然后配置完整的交易流程。

## 🔧 修复步骤

1. 修复 market_data.py 语法错误
2. 重启后端服务
3. 同步工业富联数据
4. 添加监控配置
5. 配置通知
6. 启动交易

## 📊 工业富联信息

- **代码**: 601138.SH
- **名称**: 工业富联
- **市场**: A 股
- **Symbol ID**: 3

## 🎯 配置命令

### 1. 同步数据
```bash
curl -X POST http://localhost:8001/api/market/symbols/sync
```

### 2. 添加监控
```bash
curl -X POST http://localhost:8001/api/monitor/symbols \
  -H "Content-Type: application/json" \
  -d '{"symbol_id": 3, "strategy_id": 1, "is_active": true}'
```

### 3. 配置通知
```bash
curl -X POST http://localhost:8001/api/notifications/configs \
  -H "Content-Type: application/json" \
  -d '{
    "name": "交易通知",
    "type": "bark",
    "is_active": true,
    "config_data": {"webhook_url": "https://api.day.app/YOUR_KEY/"},
    "notification_types": ["trade_signal", "order_filled"]
  }'
```

### 4. 启动监控
```bash
curl -X POST http://localhost:8001/api/monitor/start
```

## 📝 查看日志

- **系统日志**: http://localhost:3001/logs
- **监控页面**: http://localhost:3001/monitor
- **标的页面**: http://localhost:3001/symbols
