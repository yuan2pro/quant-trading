#!/bin/bash
# 配置工业富联量化交易

API_BASE="http://localhost:8001"

echo "🚀 开始配置工业富联 (601138.SH) 量化交易..."

# 1. 同步市场数据
echo ""
echo "📊 1. 同步工业富联市场数据..."
curl -s -X POST "$API_BASE/api/market/symbols/sync" \
  -H "Content-Type: application/json" | python3 -m json.tool

# 2. 查询 OHLCV 数据
echo ""
echo "📈 2. 查询工业富联 OHLCV 数据..."
curl -s "$API_BASE/api/market/ohlcv/?symbol_id=3&limit=5" | python3 -m json.tool

# 3. 查看策略配置
echo ""
echo "📋 3. 查看可用策略..."
curl -s "$API_BASE/api/strategies/" | python3 -m json.tool | head -30

echo ""
echo "✅ 配置完成！"
echo ""
echo "📊 访问地址:"
echo "  - 标的页面：http://localhost:3001/symbols"
echo "  - 监控页面：http://localhost:3001/monitor"
echo "  - AI 聊天：http://localhost:3001/ai-chat"
