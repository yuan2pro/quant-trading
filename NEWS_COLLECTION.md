# 新闻采集系统

## 📊 架构设计

```
外部新闻 API (新浪财经、东方财富)
        ↓
新闻采集服务 (news_collector.py)
        ↓
   PostgreSQL 数据库 (news 表)
        ↓
   后端 API (/api/news/)
        ↓
   前端仪表盘
```

## 🗄️ 数据库表结构

**表名**: `news`

| 字段 | 类型 | 说明 |
|------|------|------|
| id | SERIAL | 主键 |
| title | VARCHAR(500) | 新闻标题 |
| content | TEXT | 新闻内容 |
| source | VARCHAR(100) | 新闻来源 |
| url | VARCHAR(500) | 新闻链接 |
| impact | VARCHAR(20) | 影响（positive/negative/neutral） |
| symbols | TEXT[] | 相关股票代码数组 |
| publish_time | TIMESTAMP | 发布时间 |
| created_at | TIMESTAMP | 创建时间 |

**索引**:
- `idx_news_publish_time` - 按发布时间降序
- `idx_news_symbols` - GIN 索引（股票代码数组）
- `idx_news_impact` - 按影响类型

## 🔄 采集流程

1. **定时执行** - 每 10 分钟运行一次
2. **获取新闻** - 从新浪财经、东方财富 API 获取
3. **解析数据** - 提取标题、内容、时间、股票等
4. **保存数据库** - 去重后保存到 news 表
5. **清理旧闻** - 删除 24 小时前的新闻

## ⏰ 定时任务

**手动执行**:
```bash
sudo docker exec quant-backend python3 app/services/news_collector.py
```

**定时执行** (添加到 crontab):
```bash
# 每 10 分钟执行一次
*/10 * * * * /home/n100/.openclaw/workspace/quant-trading-system/cron/news_collector.sh
```

## 📡 API 接口

**获取新闻**:
```bash
GET /api/news/?limit=50
```

**返回格式**:
```json
[
  {
    "id": "1",
    "time": "09:35",
    "title": "央行：保持流动性合理充裕",
    "source": "央行",
    "impact": "neutral",
    "symbols": ["601318.SH", "600036.SH"],
    "content": "中国人民银行表示...",
    "url": ""
  }
]
```

## 🎯 智能功能

### 1. 影响判断
自动识别新闻对股市的影响：
- **利好** (positive): 包含"上涨"、"利好"、"增长"等词
- **利空** (negative): 包含"下跌"、"利空"、"暴跌"等词
- **中性** (neutral): 其他新闻

### 2. 股票提取
从标题中自动提取股票代码：
- 匹配格式：`600519SH` → `600519.SH`
- 匹配格式：`000858SZ` → `000858.SZ`
- 最多提取 3 个相关股票

### 3. 时间处理
- 使用新闻真实发布时间
- 统一转换为 UTC+8 时区
- 只保留 24 小时内的新闻

## 📝 日志

采集日志保存在：`/var/log/news_collector.log`

**日志内容**:
```
2026-03-13 00:53:57 - INFO - 从新浪财经获取到 20 条新闻
2026-03-13 00:53:57 - INFO - 保存新闻：央行：保持流动性合理充裕...
2026-03-13 00:53:57 - INFO - 成功保存 20 条新闻到数据库
2026-03-13 00:53:57 - INFO - 删除了 15 条 24 小时前的新闻
2026-03-13 00:53:57 - INFO - 新闻采集完成
```

## 🔧 维护

### 查看数据库中的新闻
```sql
SELECT id, title, source, impact, publish_time 
FROM news 
ORDER BY publish_time DESC 
LIMIT 20;
```

### 手动清理旧新闻
```sql
DELETE FROM news WHERE publish_time < NOW() - INTERVAL '24 hours';
```

### 查看新闻统计
```sql
SELECT 
    source,
    COUNT(*) as count,
    MAX(publish_time) as latest
FROM news
GROUP BY source;
```

---

**更新时间**: 2026-03-13 00:54
**状态**: ✅ 运行正常
