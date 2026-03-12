"""
持仓管理 API
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
from decimal import Decimal

from app.database import get_db
from app.models import Position, Symbol, TradingConfig, OHLCVData

router = APIRouter()

class PositionResponse(BaseModel):
    id: int
    config_id: int
    symbol_id: int
    trading_mode: str
    quantity: float
    avg_cost: float
    current_price: Optional[float]
    unrealized_pnl: float
    updated_at: datetime
    symbol_name: Optional[str]
    symbol: Optional[str]
    
    class Config:
        from_attributes = True

@router.get("/", response_model=List[PositionResponse])
async def get_positions(
    config_id: Optional[int] = None,
    trading_mode: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取持仓列表"""
    from sqlalchemy.orm import joinedload
    
    query = db.query(Position).options(
        joinedload(Position.symbol)
    )
    
    if config_id:
        query = query.filter(Position.config_id == config_id)
    if trading_mode:
        query = query.filter(Position.trading_mode == trading_mode)
    
    positions = query.all()
    
    # 更新最新价格
    response_list = []
    for pos in positions:
        # 获取最新价格
        latest_ohlcv = db.query(OHLCVData).filter(
            OHLCVData.symbol_id == pos.symbol_id
        ).order_by(OHLCVData.timestamp.desc()).first()
        
        if latest_ohlcv:
            current_price = float(latest_ohlcv.close)
            pos.current_price = current_price
            # 计算未实现盈亏
            if pos.avg_cost > 0:
                pos.unrealized_pnl = (current_price - pos.avg_cost) * float(pos.quantity)
        
        response_list.append({
            "id": pos.id,
            "config_id": pos.config_id,
            "symbol_id": pos.symbol_id,
            "trading_mode": pos.trading_mode,
            "quantity": float(pos.quantity),
            "avg_cost": float(pos.avg_cost),
            "current_price": pos.current_price,
            "unrealized_pnl": float(pos.unrealized_pnl) if pos.unrealized_pnl else 0,
            "updated_at": pos.updated_at,
            "symbol_name": pos.symbol.name if pos.symbol else None,
            "symbol": pos.symbol.symbol if pos.symbol else None
        })
    
    return response_list

@router.get("/summary")
async def get_position_summary(
    config_id: Optional[int] = None,
    trading_mode: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取持仓汇总"""
    query = db.query(Position)
    
    if config_id:
        query = query.filter(Position.config_id == config_id)
    if trading_mode:
        query = query.filter(Position.trading_mode == trading_mode)
    
    positions = query.all()
    
    total_positions = len(positions)
    total_cost = sum(float(pos.quantity) * float(pos.avg_cost) for pos in positions)
    total_market_value = 0
    total_unrealized_pnl = 0
    
    for pos in positions:
        latest_ohlcv = db.query(OHLCVData).filter(
            OHLCVData.symbol_id == pos.symbol_id
        ).order_by(OHLCVData.timestamp.desc()).first()
        
        if latest_ohlcv:
            current_price = float(latest_ohlcv.close)
            market_value = float(pos.quantity) * current_price
            total_market_value += market_value
            total_unrealized_pnl += (current_price - float(pos.avg_cost)) * float(pos.quantity)
    
    return {
        "total_positions": total_positions,
        "total_cost": round(total_cost, 2),
        "total_market_value": round(total_market_value, 2),
        "total_unrealized_pnl": round(total_unrealized_pnl, 2),
        "unrealized_pnl_pct": round((total_unrealized_pnl / total_cost * 100) if total_cost > 0 else 0, 2)
    }
