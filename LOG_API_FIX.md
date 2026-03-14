# 日志页面数据采集日志修复

## 问题描述

日志页面无法显示和查看数据采集（data_collector）类型的日志。

## 根本原因

1. **API Bug**：`backend/app/api/logs.py` 中查询 `data_collector` 日志时使用了未定义的 `limit` 变量
2. **内容获取不支持**：获取单个日志内容的 API 没有处理数据库日志的情况

## 修复内容

### 1. 修复日志列表查询

**问题代码**：
```python
db_logs = db.query(SystemLog).filter(
    SystemLog.module == 'data_collector'
).order_by(desc(SystemLog.created_at)).limit(limit).all()  # ❌ limit 未定义
```

**修复后**：
```python
# 先查询所有符合条件的记录用于计算总数
query = db.query(SystemLog).filter(
    SystemLog.module == 'data_collector'
)

# 如果有关键词，先过滤
if keyword:
    query = query.filter(SystemLog.message.ilike(f'%{keyword}%'))

total = query.count()

# 分页查询
db_logs = query.order_by(desc(SystemLog.created_at))\
    .offset((page - 1) * page_size)\
    .limit(page_size)\
    .all()

return {
    "items": logs,
    "total": total,
    "page": page,
    "page_size": page_size,
    "total_pages": (total + page_size - 1) // page_size
}
```

### 2. 修复日志内容获取

**新增功能**：支持从数据库读取日志内容

```python
@router.get("/{filename}")
async def get_log_content(filename: str, db_id: Optional[int] = Query(None)):
    # 如果是从数据库读取的日志
    if db_id is not None:
        from app.database import get_db
        from app.models import SystemLog
        
        db = next(get_db())
        log = db.query(SystemLog).filter(SystemLog.id == db_id).first()
        
        if not log:
            raise HTTPException(status_code=404, detail="日志记录不存在")
        
        return {
            "filename": filename,
            "content": log.message,
            "lines": len(log.message.splitlines()),
            "modified": log.created_at
        }
    
    # ... 原有的文件系统日志读取逻辑
```

### 3. 前端已支持

前端 `Logs.jsx` 已经正确处理数据库日志：

```javascript
// 如果是数据库日志，传递 db_id
const url = record.db_id 
  ? `${API_BASE}/logs/${encodeURIComponent(record.filename)}?db_id=${record.db_id}`
  : `${API_BASE}/logs/${encodeURIComponent(record.filename)}`
```

## 日志类型说明

| 类型 | 数据来源 | 说明 |
|------|---------|------|
| `system` | 文件系统 `/app/logs/*.log` | 系统日志 |
| `trading` | 文件系统 `/app/logs/trading/*.log` | 交易日志 |
| `strategy` | 文件系统 `/app/logs/strategies/*.log` | 策略日志 |
| `data_collector` | 数据库 `system_logs` 表 | 数据采集日志 |

## 数据采集日志记录位置

数据采集日志通过 `SystemLog` 模型记录到数据库：

```python
from app.models import SystemLog

# 记录成功日志
log = SystemLog(
    level="INFO",
    module="data_collector",
    message=f"成功采集 {symbol} 数据",
    details={"symbol": symbol, "count": count}
)
db.add(log)
db.commit()

# 记录错误日志
error_log = SystemLog(
    level="ERROR",
    module="data_collector",
    message=f"采集失败：{str(e)}",
    details={"error": str(e)}
)
db.add(error_log)
db.commit()
```

## 测试步骤

1. **检查数据库中是否有数据采集日志**：
   ```sql
   SELECT COUNT(*) FROM system_logs WHERE module = 'data_collector';
   ```

2. **访问日志页面**：
   - 打开 `http://localhost:3000/logs`
   - 选择"采集日志"类型
   - 应该能看到数据库中的日志记录

3. **查看日志内容**：
   - 点击"查看"按钮
   - 应该能正确显示日志内容

4. **搜索测试**：
   - 输入关键词搜索
   - 应该能过滤出匹配的日志

## Git 提交

```bash
commit 94dde72
fix: 修复数据采集日志 API

1. 修复 data_collector 日志查询：
   - 使用 page_size 替代未定义的 limit 变量
   - 添加正确的分页逻辑（offset + limit）
   - 支持关键词过滤
   - 返回统一的分页格式

2. 修复日志内容获取：
   - 添加 db_id 参数支持从数据库读取日志
   - 前端传递 db_id 时从 SystemLog 表查询
   - 保持与文件系统日志的兼容
```

## 后续建议

1. **添加日志清理**：定期清理旧的日志记录，避免数据库过大
   ```python
   # 删除 30 天前的日志
   cutoff = datetime.utcnow() - timedelta(days=30)
   db.query(SystemLog).filter(
       SystemLog.module == 'data_collector',
       SystemLog.created_at < cutoff
   ).delete()
   ```

2. **添加日志级别过滤**：在 UI 中支持按级别（INFO/WARNING/ERROR）过滤

3. **添加导出功能**：支持将日志导出为 CSV 或文本文件

---

*修复时间：2026-03-14 08:25 (Asia/Shanghai)*
