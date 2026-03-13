#!/bin/bash
# 新闻采集服务 - 每 10 秒运行一次

set -e

echo "🚀 启动新闻采集服务（每 10 秒一次）..."

while true; do
    echo "📰 [$(date '+%Y-%m-%d %H:%M:%S')] 开始采集新闻..."
    
    cd /app
    python3 app/services/news_collector.py 2>&1 | while read line; do
        echo "   [$line]"
    done
    
    echo "⏳ 等待 10 秒..."
    sleep 10
done
