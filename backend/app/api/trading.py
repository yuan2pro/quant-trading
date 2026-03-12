"""
交易管理 API
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
from decimal import Decimal

from app.database import get_db
from app.models import Trade, Symbol, TradingConfig, Strategy

router = APIRouter()

class TradeBase(BaseModel):
    strategy_id: int
    config_id: int
    symbol_id: int
    trading_mode: str
    side: str  # buy or sell
    quantity: float
    price: float
    commission: Optional[float] = 0
    notes: Optional[str] = None

class TradeCreate(TradeBase):
    pass

class TradeResponse(TradeBase):
    id: int
    total_amount: float
    pnl: float
    status: str
    order_time: datetime
    fill_time: Optional[datetime]
    created_at: datetime
    
    class Config:
        from_attributes = True

class TradeFilter(BaseModel):
    config_id: Optional[int] = None
    strategy_id: Optional[int] = None
    symbol_id: Optional[int] = None
    trading_mode: Optional[str] = None
    side: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None

@router.post("/", response_model=TradeResponse)
async def create_trade(trade: TradeCreate, db: Session = Depends(get_db)):
    """创建交易记录"""
    # 验证相关实体存在
    strategy = db.query(Strategy).filter(Strategy.id == trade.strategy_id).first()
    if not strategy:
        raise HTTPException(status_code=404, detail="策略不存在")
    
    config = db.query(TradingConfig).filter(TradingConfig.id == trade.config_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    symbol = db.query(Symbol).filter(Symbol.id == trade.symbol_id).first()
    if not symbol:
        raise HTTPException(status_code=404, detail="标的不存在")
    
    # 计算总金额
    total_amount = Decimal(str(trade.quantity)) * Decimal(str(trade.price)) + Decimal(str(trade.commission or 0))
    
    db_trade = Trade(
        **trade.dict(),
        total_amount=float(total_amount),
        order_time=datetime.utcnow(),
        fill_time=datetime.utcnow(),
        status="completed"
    )
    
    db.add(db_trade)
    db.commit()
    db.refresh(db_trade)
    
    return db_trade

@router.get("/", response_model=List[TradeResponse])
async def get_trades(
    config_id: Optional[int] = None,
    strategy_id: Optional[int] = None,
    symbol_id: Optional[int] = None,
    trading_mode: Optional[str] = None,
    side: Optional[str] = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    """获取交易记录列表"""
    query = db.query(Trade)
    
    if config_id:
        query = query.filter(Trade.config_id == config_id)
    if strategy_id:
        query = query.filter(Trade.strategy_id == strategy_id)
    if symbol_id:
        query = query.filter(Trade.symbol_id == symbol_id)
    if trading_mode:
        query = query.filter(Trade.trading_mode == trading_mode)
    if side:
        query = query.filter(Trade.side == side)
    
    return query.order_by(Trade.order_time.desc()).offset(offset).limit(limit).all()

@router.get("/{trade_id}", response_model=TradeResponse)
async def get_trade(trade_id: int, db: Session = Depends(get_db)):
    """获取交易详情"""
    trade = db.query(Trade).filter(Trade.id == trade_id).first()
    if not trade:
        raise HTTPException(status_code=404, detail="交易记录不存在")
    return trade

@router.get("/stats/summary")
async def get_trade_stats(
    config_id: Optional[int] = None,
    trading_mode: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取交易统计"""
    query = db.query(Trade)
    
    if config_id:
        query = query.filter(Trade.config_id == config_id)
    if trading_mode:
        query = query.filter(Trade.trading_mode == trading_mode)
    
    trades = query.all()
    
    if not trades:
        return {
            "total_trades": 0,
            "total_buy": 0,
            "total_sell": 0,
            "total_volume": 0,
            "total_pnl": 0,
            "win_rate": 0
        }
    
    total_trades = len(trades)
    total_buy = sum(1 for t in trades if t.side == "buy")
    total_sell = sum(1 for t in trades if t.side == "sell")
    total_volume = sum(float(t.total_amount) for t in trades)
    total_pnl = sum(float(t.pnl or 0) for t in trades)
    winning_trades = sum(1 for t in trades if (t.pnl or 0) > 0)
    win_rate = (winning_trades / total_trades * 100) if total_trades > 0 else 0
    
    return {
        "total_trades": total_trades,
        "total_buy": total_buy,
        "total_sell": total_sell,
        "total_volume": round(total_volume, 2),
        "total_pnl": round(total_pnl, 2),
        "winning_trades": winning_trades,
        "losing_trades": total_trades - winning_trades,
        "win_rate": round(win_rate, 2)
    }
