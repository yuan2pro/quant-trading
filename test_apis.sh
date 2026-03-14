#!/bin/bash
# 测试量化交易系统 API

API_BASE="http://localhost:8001/api"

echo "=== 测试数据源 API ==="
echo "1. 获取数据源列表"
curl -s "$API_BASE/data-sources/" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'  ✅ 成功：{len(d)} 个数据源')"

echo "2. 创建数据源"
RESULT=$(curl -s -X POST "$API_BASE/data-sources/" -H "Content-Type: application/json" -d '{"market_type":"A 股","source_name":"测试 API","config_data":{},"is_active":true,"priority":0}')
echo "  $RESULT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'  ✅ 成功：ID={d.get(\"id\",\"N/A\")}')" 2>/dev/null || echo "  ❌ 失败：$RESULT"

echo ""
echo "=== 测试 AI 配置 API ==="
echo "1. 获取 AI 配置列表"
curl -s "$API_BASE/ai-configs/" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'  ✅ 成功：{len(d)} 个 AI 配置')"

echo "2. 创建 AI 配置"
RESULT=$(curl -s -X POST "$API_BASE/ai-configs/" -H "Content-Type: application/json" -d '{"provider":"openai","name":"测试 API","config_data":{},"is_active":true}')
echo "  $RESULT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'  ✅ 成功：ID={d.get(\"id\",\"N/A\")}')" 2>/dev/null || echo "  ❌ 失败：$RESULT"

echo ""
echo "=== 测试通知配置 API ==="
echo "1. 获取通知配置列表"
curl -s "$API_BASE/notifications/configs/" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'  ✅ 成功：{len(d)} 个通知配置')"

echo "2. 创建通知配置"
RESULT=$(curl -s -X POST "$API_BASE/notifications/configs/" -H "Content-Type: application/json" -d '{"name":"测试 API","channel_type":"bark","config_data":{"webhook_url":"https://test.com/"},"is_active":true,"retry_count":3,"retry_interval":60}')
echo "  $RESULT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'  ✅ 成功：ID={d.get(\"id\",\"N/A\")}')" 2>/dev/null || echo "  ❌ 失败：$RESULT"

echo ""
echo "=== 测试完成 ==="
