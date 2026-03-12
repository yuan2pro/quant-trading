"""
账户管理 API
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime
from decimal import Decimal

from app.database import get_db
from app.models import Account, TradingConfig, Position, OHLCVData, Trade

router = APIRouter()

class AccountResponse(BaseModel):
    id: int
    config_id: int
    trading_mode: str
    initial_capital: float
    available_cash: float
    total_equity: float
    unrealized_pnl: float
    realized_pnl: float
    updated_at: datetime
    total_return_pct: float
    total_return: float
    
    class Config:
        from_attributes = True

@router.get("/", response_model=List[AccountResponse])
async def get_accounts(
    config_id: Optional[int] = None,
    trading_mode: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取账户列表"""
    query = db.query(Account)
    
    if config_id:
        query = query.filter(Account.config_id == config_id)
    if trading_mode:
        query = query.filter(Account.trading_mode == trading_mode)
    
    accounts = query.all()
    
    response_list = []
    for acc in accounts:
        total_return = float(acc.total_equity) - float(acc.initial_capital)
        total_return_pct = (total_return / float(acc.initial_capital)) * 100 if float(acc.initial_capital) > 0 else 0
        
        response_list.append({
            "id": acc.id,
            "config_id": acc.config_id,
            "trading_mode": acc.trading_mode,
            "initial_capital": float(acc.initial_capital),
            "available_cash": float(acc.available_cash),
            "total_equity": float(acc.total_equity),
            "unrealized_pnl": float(acc.unrealized_pnl) if acc.unrealized_pnl else 0,
            "realized_pnl": float(acc.realized_pnl) if acc.realized_pnl else 0,
            "updated_at": acc.updated_at,
            "total_return": round(total_return, 2),
            "total_return_pct": round(total_return_pct, 2)
        })
    
    return response_list

@router.get("/{config_id}/{trading_mode}", response_model=AccountResponse)
async def get_account(
    config_id: int,
    trading_mode: str,
    db: Session = Depends(get_db)
):
    """获取账户详情"""
    account = db.query(Account).filter(
        Account.config_id == config_id,
        Account.trading_mode == trading_mode
    ).first()
    
    if not account:
        # 如果账户不存在，创建初始账户
        config = db.query(TradingConfig).filter(TradingConfig.id == config_id).first()
        if not config:
            raise HTTPException(status_code=404, detail="配置不存在")
        
        account = Account(
            config_id=config_id,
            trading_mode=trading_mode,
            initial_capital=float(config.initial_capital),
            available_cash=float(config.initial_capital),
            total_equity=float(config.initial_capital),
            unrealized_pnl=0,
            realized_pnl=0
        )
        db.add(account)
        db.commit()
        db.refresh(account)
    
    total_return = float(account.total_equity) - float(account.initial_capital)
    total_return_pct = (total_return / float(account.initial_capital)) * 100 if float(account.initial_capital) > 0 else 0
    
    return {
        "id": account.id,
        "config_id": account.config_id,
        "trading_mode": account.trading_mode,
        "initial_capital": float(account.initial_capital),
        "available_cash": float(account.available_cash),
        "total_equity": float(account.total_equity),
        "unrealized_pnl": float(account.unrealized_pnl) if account.unrealized_pnl else 0,
        "realized_pnl": float(account.realized_pnl) if account.realized_pnl else 0,
        "updated_at": account.updated_at,
        "total_return": round(total_return, 2),
        "total_return_pct": round(total_return_pct, 2)
    }

@router.post("/update/{config_id}/{trading_mode}")
async def update_account(
    config_id: int,
    trading_mode: str,
    db: Session = Depends(get_db)
):
    """更新账户状态（计算持仓市值和盈亏）"""
    account = db.query(Account).filter(
        Account.config_id == config_id,
        Account.trading_mode == trading_mode
    ).first()
    
    if not account:
        raise HTTPException(status_code=404, detail="账户不存在")
    
    # 计算持仓市值
    positions = db.query(Position).filter(
        Position.config_id == config_id,
        Position.trading_mode == trading_mode
    ).all()
    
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
            unrealized = (current_price - float(pos.avg_cost)) * float(pos.quantity)
            total_unrealized_pnl += unrealized
    
    # 计算已实现盈亏
    trades = db.query(Trade).filter(
        Trade.config_id == config_id,
        Trade.trading_mode == trading_mode,
        Trade.pnl != 0
    ).all()
    
    total_realized_pnl = sum(float(t.pnl or 0) for t in trades)
    
    # 更新账户
    account.unrealized_pnl = total_unrealized_pnl
    account.realized_pnl = total_realized_pnl
    account.total_equity = float(account.available_cash) + total_market_value
    account.updated_at = datetime.utcnow()
    
    db.commit()
    db.refresh(account)
    
    total_return = float(account.total_equity) - float(account.initial_capital)
    total_return_pct = (total_return / float(account.initial_capital)) * 100 if float(account.initial_capital) > 0 else 0
    
    return {
        "message": "账户已更新",
        "account": {
            "id": account.id,
            "config_id": account.config_id,
            "trading_mode": account.trading_mode,
            "initial_capital": float(account.initial_capital),
            "available_cash": float(account.available_cash),
            "total_equity": float(account.total_equity),
            "unrealized_pnl": round(total_unrealized_pnl, 2),
            "realized_pnl": round(total_realized_pnl, 2),
            "total_return": round(total_return, 2),
            "total_return_pct": round(total_return_pct, 2),
            "updated_at": account.updated_at
        }
    }

@router.get("/performance/{config_id}/{trading_mode}")
async def get_performance(
    config_id: int,
    trading_mode: str,
    days: int = 30,
    db: Session = Depends(get_db)
):
    """获取账户表现统计"""
    from datetime import timedelta
    from sqlalchemy import func
    
    account = db.query(Account).filter(
        Account.config_id == config_id,
        Account.trading_mode == trading_mode
    ).first()
    
    if not account:
        raise HTTPException(status_code=404, detail="账户不存在")
    
    # 获取交易统计
    start_date = datetime.utcnow() - timedelta(days=days)
    
    trades = db.query(Trade).filter(
        Trade.config_id == config_id,
        Trade.trading_mode == trading_mode,
        Trade.order_time >= start_date
    ).all()
    
    total_trades = len(trades)
    buy_trades = sum(1 for t in trades if t.side == "buy")
    sell_trades = sum(1 for t in trades if t.side == "sell")
    winning_trades = sum(1 for t in trades if (t.pnl or 0) > 0)
    losing_trades = sum(1 for t in trades if (t.pnl or 0) < 0)
    
    total_pnl = sum(float(t.pnl or 0) for t in trades)
    avg_pnl = total_pnl / total_trades if total_trades > 0 else 0
    
    return {
        "period_days": days,
        "total_trades": total_trades,
        "buy_trades": buy_trades,
        "sell_trades": sell_trades,
        "winning_trades": winning_trades,
        "losing_trades": losing_trades,
        "win_rate": round((winning_trades / total_trades * 100) if total_trades > 0 else 0, 2),
        "total_pnl": round(total_pnl, 2),
        "avg_pnl": round(avg_pnl, 2),
        "current_return_pct": round(
            ((float(account.total_equity) - float(account.initial_capital)) / float(account.initial_capital)) * 100,
            2
        )
    }
