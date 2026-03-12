"""
实时监控 API
"""
from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.orm import Session
from typing import Dict, List, Optional
from pydantic import BaseModel
from datetime import datetime
import threading
import time

from app.database import get_db
from app.models import TradingConfig, Symbol, Trade, Position, Account, Strategy, SymbolMonitor

router = APIRouter()

# 全局监控状态
monitor_state = {
    'running': False,
    'started_at': None,
    'last_check': None,
    'total_signals': 0,
    'total_trades': 0
}

class MonitorStatus(BaseModel):
    running: bool
    started_at: Optional[datetime] = None
    last_check: Optional[datetime] = None
    total_signals: int = 0
    total_trades: int = 0

class MonitorStart(BaseModel):
    check_interval: int = 60  # 检查间隔（秒）

@router.get("/")
async def monitor_root():
    """监控首页"""
    return {"message": "实时监控 API", "status": "running" if monitor_state['running'] else "stopped"}

@router.get("/status", response_model=MonitorStatus)
async def get_monitor_status():
    """获取监控状态"""
    return MonitorStatus(**monitor_state)

@router.post("/start")
async def start_monitoring(
    params: MonitorStart = None,
    db: Session = Depends(get_db)
):
    """启动实时监控"""
    global monitor_state
    
    if monitor_state['running']:
        return {"message": "监控已在运行中"}
    
    check_interval = params.check_interval if params else 60
    
    # 启动后台任务
    from app.services.trading_engine import TradingEngine
    
    def run_monitor():
        engine = TradingEngine()
        monitor_state['running'] = True
        monitor_state['started_at'] = datetime.utcnow()
        
        try:
            engine.run(check_interval=check_interval)
        except Exception as e:
            monitor_state['running'] = False
            raise e
        finally:
            engine.stop()
            monitor_state['running'] = False
    
    # 在后台线程中运行
    thread = threading.Thread(target=run_monitor, daemon=True)
    thread.start()
    
    return {
        "message": f"监控已启动，检查间隔：{check_interval}秒",
        "check_interval": check_interval
    }

@router.post("/stop")
async def stop_monitoring():
    """停止实时监控"""
    global monitor_state
    
    if not monitor_state['running']:
        return {"message": "监控未运行"}
    
    monitor_state['running'] = False
    return {"message": "监控已停止"}

@router.get("/stats")
async def get_monitoring_stats(
    hours: int = 24,
    db: Session = Depends(get_db)
):
    """获取监控统计"""
    from sqlalchemy import func
    from datetime import timedelta
    
    since = datetime.utcnow() - timedelta(hours=hours)
    
    # 交易统计
    trade_count = db.query(func.count(Trade.id)).filter(
        Trade.order_time >= since
    ).scalar()
    
    # 盈亏统计
    total_pnl = db.query(func.sum(Trade.pnl)).filter(
        Trade.order_time >= since
    ).scalar() or 0
    
    # 持仓统计
    position_count = db.query(func.count(Position.id)).scalar()
    
    # 账户统计
    accounts = db.query(Account).all()
    total_equity = sum(float(acc.total_equity) for acc in accounts) if accounts else 0
    
    return {
        "period_hours": hours,
        "total_trades": trade_count,
        "total_pnl": float(total_pnl),
        "active_positions": position_count,
        "total_equity": total_equity,
        "monitor_running": monitor_state['running']
    }

class SymbolMonitorCreate(BaseModel):
    symbol_id: int
    strategy_id: int
    config_id: int
    is_active: bool = True
    priority: int = 0

class SymbolMonitorResponse(BaseModel):
    id: int
    symbol_id: int
    strategy_id: int
    config_id: int
    is_active: bool
    priority: int
    symbol_name: Optional[str] = None
    symbol_symbol: Optional[str] = None
    strategy_name: Optional[str] = None
    created_at: datetime
    
    class Config:
        from_attributes = True

@router.get("/symbols", response_model=List[SymbolMonitorResponse])
async def get_monitored_symbols(db: Session = Depends(get_db)):
    """获取所有监控中的股票及其策略配置"""
    monitors = db.query(SymbolMonitor).filter(
        SymbolMonitor.is_active == True
    ).all()
    
    response = []
    for m in monitors:
        response.append({
            "id": m.id,
            "symbol_id": m.symbol_id,
            "strategy_id": m.strategy_id,
            "config_id": m.config_id,
            "is_active": m.is_active,
            "priority": m.priority,
            "symbol_name": m.symbol.name if m.symbol else None,
            "symbol_symbol": m.symbol.symbol if m.symbol else None,
            "strategy_name": m.strategy.name if m.strategy else None,
            "created_at": m.created_at
        })
    
    return response

@router.post("/symbols", response_model=SymbolMonitorResponse)
async def add_symbol_monitor(
    monitor: SymbolMonitorCreate,
    db: Session = Depends(get_db)
):
    """添加监控股票和策略"""
    # 验证标的是否存在
    symbol = db.query(Symbol).filter(Symbol.id == monitor.symbol_id).first()
    if not symbol:
        raise HTTPException(status_code=404, detail="标的不存在")
    
    # 验证策略是否存在
    strategy = db.query(Strategy).filter(Strategy.id == monitor.strategy_id).first()
    if not strategy:
        raise HTTPException(status_code=404, detail="策略不存在")
    
    # 验证配置是否存在
    config = db.query(TradingConfig).filter(TradingConfig.id == monitor.config_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    # 检查是否已存在相同的股票 + 策略组合
    existing = db.query(SymbolMonitor).filter(
        SymbolMonitor.symbol_id == monitor.symbol_id,
        SymbolMonitor.strategy_id == monitor.strategy_id
    ).first()
    
    if existing:
        # 更新现有配置
        existing.is_active = monitor.is_active
        existing.priority = monitor.priority
        existing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        
        return {
            "id": existing.id,
            "symbol_id": existing.symbol_id,
            "strategy_id": existing.strategy_id,
            "config_id": existing.config_id,
            "is_active": existing.is_active,
            "priority": existing.priority,
            "symbol_name": existing.symbol.name if existing.symbol else None,
            "symbol_symbol": existing.symbol.symbol if existing.symbol else None,
            "strategy_name": existing.strategy.name if existing.strategy else None,
            "created_at": existing.created_at
        }
    else:
        # 创建新配置
        db_monitor = SymbolMonitor(**monitor.dict())
        db.add(db_monitor)
        db.commit()
        db.refresh(db_monitor)
        
        return {
            "id": db_monitor.id,
            "symbol_id": db_monitor.symbol_id,
            "strategy_id": db_monitor.strategy_id,
            "config_id": db_monitor.config_id,
            "is_active": db_monitor.is_active,
            "priority": db_monitor.priority,
            "symbol_name": db_monitor.symbol.name if db_monitor.symbol else None,
            "symbol_symbol": db_monitor.symbol.symbol if db_monitor.symbol else None,
            "strategy_name": db_monitor.strategy.name if db_monitor.strategy else None,
            "created_at": db_monitor.created_at
        }

@router.delete("/symbols/{monitor_id}")
async def remove_symbol_monitor(monitor_id: int, db: Session = Depends(get_db)):
    """移除监控配置"""
    monitor = db.query(SymbolMonitor).filter(SymbolMonitor.id == monitor_id).first()
    if not monitor:
        raise HTTPException(status_code=404, detail="监控配置不存在")
    
    db.delete(monitor)
    db.commit()
    
    return {"message": "已移除监控配置"}

@router.put("/symbols/{monitor_id}/toggle")
async def toggle_symbol_monitor(monitor_id: int, db: Session = Depends(get_db)):
    """切换监控状态"""
    monitor = db.query(SymbolMonitor).filter(SymbolMonitor.id == monitor_id).first()
    if not monitor:
        raise HTTPException(status_code=404, detail="监控配置不存在")
    
    monitor.is_active = not monitor.is_active
    monitor.updated_at = datetime.utcnow()
    db.commit()
    
    return {"is_active": monitor.is_active}
