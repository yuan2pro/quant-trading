"""
日志管理 API - 读取量化系统日志
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
import os
import glob

router = APIRouter()

# 量化系统日志目录
SYSTEM_LOGS_DIR = "/app/logs"
TRADING_LOGS_DIR = "/app/logs/trading"
STRATEGY_LOGS_DIR = "/app/logs/strategies"

class LogFile(BaseModel):
    filename: str
    path: str
    size: int
    modified: datetime
    type: str  # log 或 md

class LogContent(BaseModel):
    filename: str
    content: str
    lines: int
    modified: datetime

@router.get("/", response_model=dict)
async def get_logs(
    log_type: Optional[str] = Query(None, description="日志类型：system, trading, strategy, data_collector"),
    keyword: Optional[str] = Query(None, description="搜索关键词"),
    page: int = Query(1, ge=1, description="页码"),
    page_size: int = Query(20, ge=1, le=100, description="每页条数")
):
    """获取量化系统日志文件列表，支持搜索和分页"""
    logs = []
    
    # 确定要搜索的目录
    search_dirs = []
    if log_type == 'trading':
        search_dirs = [TRADING_LOGS_DIR]
    elif log_type == 'strategy':
        search_dirs = [STRATEGY_LOGS_DIR]
    elif log_type == 'data_collector':
        # 数据采集日志从数据库读取
        from app.database import get_db
        from app.models import SystemLog
        from sqlalchemy import desc
        
        db = next(get_db())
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
        
        for log in db_logs:
            log_entry = {
                'filename': f"{log.module}_{log.created_at.strftime('%Y%m%d_%H%M%S')}.log",
                'path': 'database',
                'size': len(log.message),
                'modified': log.created_at,
                'type': 'log',
                'db_id': log.id,
                'level': log.level,
                'message': log.message
            }
            logs.append(log_entry)
        
        return {
            "items": logs,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": (total + page_size - 1) // page_size
        }
    else:
        search_dirs = [SYSTEM_LOGS_DIR]
        if not log_type or log_type == 'all':
            search_dirs.extend([TRADING_LOGS_DIR, STRATEGY_LOGS_DIR])
    
    for dir_path in search_dirs:
        if not os.path.exists(dir_path):
            continue
            
        # 查找 .log 文件
        for file_path in glob.glob(os.path.join(dir_path, "*.log")):
            try:
                stat = os.stat(file_path)
                filename = os.path.basename(file_path)
                
                # 关键词搜索
                if keyword and keyword.lower() not in filename.lower():
                    continue
                
                # 确定日志类型
                log_cat = "system"
                if TRADING_LOGS_DIR in file_path:
                    log_cat = "trading"
                elif STRATEGY_LOGS_DIR in file_path:
                    log_cat = "strategy"
                
                logs.append({
                    "filename": filename,
                    "path": file_path,
                    "size": stat.st_size,
                    "modified": datetime.fromtimestamp(stat.st_mtime),
                    "type": log_cat
                })
            except Exception:
                pass
    
    # 按修改时间排序
    logs.sort(key=lambda x: x["modified"], reverse=True)
    
    # 分页
    total = len(logs)
    start = (page - 1) * page_size
    end = start + page_size
    paginated_logs = logs[start:end]
    
    return {
        "items": paginated_logs,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": (total + page_size - 1) // page_size
    }

@router.get("/{filename}")
async def get_log_content(filename: str, db_id: Optional[int] = Query(None, description="数据库日志 ID")):
    """获取量化系统日志文件内容"""
    # 安全检查：防止路径遍历攻击
    if ".." in filename or filename.startswith("/"):
        raise HTTPException(status_code=400, detail="无效的文件名")
    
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
    
    # 在量化系统日志目录中查找
    possible_paths = [
        os.path.join(SYSTEM_LOGS_DIR, filename),
        os.path.join(TRADING_LOGS_DIR, filename),
        os.path.join(STRATEGY_LOGS_DIR, filename)
    ]
    
    file_path = None
    for path in possible_paths:
        if os.path.exists(path):
            file_path = path
            break
    
    if not file_path:
        raise HTTPException(status_code=404, detail="日志文件不存在")
    
    try:
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
        
        stat = os.stat(file_path)
        lines = len(content.splitlines())
        
        return {
            "filename": filename,
            "content": content,
            "lines": lines,
            "modified": datetime.fromtimestamp(stat.st_mtime)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"读取文件失败：{str(e)}")

@router.get("/search/content")
async def search_log_content(
    keyword: str = Query(..., min_length=1, description="搜索关键词"),
    limit: int = Query(20, ge=1, le=100)
):
    """搜索量化系统日志文件内容"""
    results = []
    
    # 搜索所有量化系统日志文件
    all_files = []
    for dir_path in [SYSTEM_LOGS_DIR, TRADING_LOGS_DIR, STRATEGY_LOGS_DIR]:
        if os.path.exists(dir_path):
            all_files.extend(glob.glob(os.path.join(dir_path, "*.log")))
    
    for file_path in all_files:
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
            
            if keyword.lower() in content.lower():
                # 找到包含关键词的行
                matching_lines = []
                for i, line in enumerate(content.splitlines(), 1):
                    if keyword.lower() in line.lower():
                        matching_lines.append({
                            "line_number": i,
                            "content": line.strip()[:200]  # 限制每行长度
                        })
                
                if matching_lines:
                    results.append({
                        "filename": os.path.basename(file_path),
                        "path": file_path,
                        "matches": matching_lines[:10],  # 最多显示 10 个匹配行
                        "total_matches": len(matching_lines)
                    })
        except Exception:
            pass
        
        if len(results) >= limit:
            break
    
    return results
