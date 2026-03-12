#!/bin/bash
# A 股量化交易配置脚本 - 工业富联 (601138.SH)

set -e

echo "🚀 开始配置 A 股量化交易流程..."

API_BASE="http://localhost:8001"

# 1. 同步工业富联数据
echo "📊 1. 同步工业富联市场数据..."
curl -X POST "$API_BASE/api/market/symbols/sync" \
  -H "Content-Type: application/json" \
  -d '{}' | python3 -m json.tool

# 2. 添加监控股票
echo "📈 2. 添加工业富联到监控列表..."
curl -X POST "$API_BASE/api/monitor/symbols" \
  -H "Content-Type: application/json" \
  -d '{
    "symbol_id": 3,
    "strategy_id": 1,
    "is_active": true
  }' | python3 -m json.tool

# 3. 配置通知（Bark）
echo "🔔 3. 配置交易通知..."
curl -X POST "$API_BASE/api/notifications/configs" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "A 股交易通知",
    "type": "bark",
    "is_active": true,
    "config_data": {
      "webhook_url": "https://api.day.app/YOUR_KEY/"
    },
    "notification_types": ["trade_signal", "order_filled", "system_alert"]
  }' | python3 -m json.tool

# 4. 检查监控状态
echo "📋 4. 检查监控状态..."
curl "$API_BASE/api/monitor/status" | python3 -m json.tool

# 5. 启动监控
echo "▶️ 5. 启动监控..."
curl -X POST "$API_BASE/api/monitor/start" | python3 -m json.tool

echo ""
echo "✅ A 股量化交易配置完成！"
echo ""
echo "📊 查看数据:"
echo "  - 监控页面：http://localhost:3001/monitor"
echo "  - 交易日志：http://localhost:3001/logs"
echo "  - 标的页面：http://localhost:3001/symbols"
echo ""
echo "💡 下一步:"
echo "  1. 在监控页面查看工业富联的实时价格"
echo "  2. 查看策略是否生成交易信号"
echo "  3. 在日志页面查看交易记录"
