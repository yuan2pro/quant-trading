# 新闻时间 UTC+8 修复

## 🐛 问题描述

仪表盘新闻显示的时间是 UTC 时间，而不是北京时间（UTC+8）。

**问题表现**：
- 数据库存储时间：`2026-03-14 00:27:05+00` (UTC)
- 前端显示时间：`00:27` ❌（应该是 `08:27`）
- 实际北京时间：`08:27` ✅

---

## 🔍 根本原因

新闻 API (`backend/app/api/news.py`) 中直接使用数据库的 `publish_time` 格式化时间，没有进行时区转换：

```python
# ❌ 问题代码
'time': row.publish_time.strftime('%H:%M')
```

数据库中的 `publish_time` 字段存储的是 UTC 时间（`+00`），但中国用户需要看到北京时间（UTC+8）。

---

## ✅ 修复方案

### 1. 时区转换逻辑

```python
from datetime import timezone, timedelta

# 将 UTC 时间转换为 UTC+8（北京时间）
publish_time = row.publish_time
if publish_time:
    if publish_time.tzinfo:
        # 有时区信息，转换为 UTC+8
        cst_time = publish_time.astimezone(timezone(timedelta(hours=8)))
    else:
        # 无时区信息，假设是 UTC 时间，添加 UTC+8 时区
        cst_time = publish_time.replace(tzinfo=timezone.utc).astimezone(timezone(timedelta(hours=8)))
    time_str = cst_time.strftime('%H:%M')
else:
    time_str = datetime.now(timezone(timedelta(hours=8))).strftime('%H:%M')
```

### 2. 支持两种时间格式

- **有时区信息**：直接转换为 UTC+8
- **无时区信息**：假设为 UTC 时间，然后转换为 UTC+8

---

## 📊 测试验证

### 数据库时间对比

| 新闻标题 | UTC 时间 | 北京时间 | API 返回 |
|---------|---------|---------|---------|
| Meta 或将裁员至少 20% | 2026-03-14 00:27:05+00 | 2026-03-14 08:27:05 | **08:27** ✅ |
| "养龙虾"潮背后 | 2026-03-14 00:00:00+00 | 2026-03-14 08:00:00 | **08:00** ✅ |
| 港交所开启上市机制改革 | 2026-03-13 23:52:10+00 | 2026-03-14 07:52:10 | **07:52** ✅ |

### API 测试

**测试命令**：
```bash
curl -s "http://localhost:8001/api/news/" | python3 -m json.tool | head -20
```

**测试结果**：
```json
{
  "id": "574",
  "time": "08:27",  // ✅ 已转换为北京时间
  "title": "Meta 或将裁员至少 20%",
  "source": "新浪财经",
  "impact": "neutral"
}
```

---

## 🔄 部署步骤

1. **提交代码**：
   ```bash
   git add backend/app/api/news.py
   git commit -m "fix: 修复新闻时间显示为 UTC+8"
   ```

2. **重启后端服务**：
   ```bash
   docker-compose restart backend
   ```

3. **验证时间**：
   ```bash
   curl "http://localhost:8001/api/news/" | python3 -c "import sys,json; print(json.load(sys.stdin)[0]['time'])"
   ```

---

## 📝 相关文件

- **修改文件**: `backend/app/api/news.py`
- **影响范围**: 仪表盘新闻时间显示
- **时区设置**: UTC → Asia/Shanghai (UTC+8)

---

## 🎯 最佳实践建议

### 1. 数据库时间存储

建议在数据库层面统一使用 UTC 时间存储，应用层根据用户时区转换：

```sql
-- 数据库存储 UTC 时间
INSERT INTO news (publish_time) VALUES (NOW() AT TIME ZONE 'UTC');
```

### 2. 应用层时区转换

在 API 层根据用户时区动态转换：

```python
# 获取用户时区（从设置或请求头）
user_timezone = 'Asia/Shanghai'  # 默认北京时间

# 转换为当地时区
local_time = utc_time.astimezone(timezone(timedelta(hours=8)))
```

### 3. 前端显示

前端显示时间时也应该标注时区或转换为本地时间：

```javascript
// 如果后端返回的是 UTC 时间，前端转换
const localTime = new Date(utcTime).toLocaleTimeString('zh-CN', {
  timeZone: 'Asia/Shanghai',
  hour: '2-digit',
  minute: '2-digit'
})
```

---

## ✅ 修复完成

- ✅ 数据库 UTC 时间正确转换为北京时间
- ✅ 支持有时区和无时区的时间戳
- ✅ 前端显示时间与本地时间一致
- ✅ 所有新闻时间已更新为 UTC+8

**修复时间**: 2026-03-14 08:36 (Asia/Shanghai)

---

*现在仪表盘新闻显示的时间是北京时间（UTC+8）！* 🎉
