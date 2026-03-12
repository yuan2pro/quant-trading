#!/bin/bash
# 新闻采集定时任务 - 每 10 分钟运行一次

cd /home/n100/.openclaw/workspace/quant-trading-system/backend
sudo docker exec quant-backend python3 app/services/news_collector.py >> /var/log/news_collector.log 2>&1
