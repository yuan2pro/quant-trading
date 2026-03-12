"""
策略管理 API
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from app.database import get_db
from app.models import Strategy, TradingConfig

router = APIRouter()

# Pydantic 模型
class StrategyBase(BaseModel):
    name: str
    description: Optional[str] = None
    market_type: str  # A 股，美股，加密货币
    strategy_type: str
    parameters: dict = {}

class StrategyCreate(StrategyBase):
    pass

class StrategyUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    parameters: Optional[dict] = None
    is_active: Optional[bool] = None

class StrategyResponse(StrategyBase):
    id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class TradingConfigBase(BaseModel):
    trading_mode: str = "simulation"
    initial_capital: float = 100000
    position_size_pct: float = 20
    stop_loss_pct: Optional[float] = None
    take_profit_pct: Optional[float] = None

class TradingConfigCreate(TradingConfigBase):
    strategy_id: int

class TradingConfigResponse(TradingConfigBase):
    id: int
    strategy_id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

@router.post("/", response_model=StrategyResponse)
async def create_strategy(strategy: StrategyCreate, db: Session = Depends(get_db)):
    """创建新策略"""
    db_strategy = Strategy(**strategy.dict())
    db.add(db_strategy)
    db.commit()
    db.refresh(db_strategy)
    return db_strategy

@router.get("/", response_model=List[StrategyResponse])
async def get_strategies(
    market_type: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    """获取策略列表"""
    query = db.query(Strategy)
    if market_type:
        query = query.filter(Strategy.market_type == market_type)
    if is_active is not None:
        query = query.filter(Strategy.is_active == is_active)
    return query.order_by(Strategy.created_at.desc()).all()

@router.get("/{strategy_id}", response_model=StrategyResponse)
async def get_strategy(strategy_id: int, db: Session = Depends(get_db)):
    """获取策略详情"""
    strategy = db.query(Strategy).filter(Strategy.id == strategy_id).first()
    if not strategy:
        raise HTTPException(status_code=404, detail="策略不存在")
    return strategy

@router.put("/{strategy_id}", response_model=StrategyResponse)
async def update_strategy(
    strategy_id: int,
    strategy_update: StrategyUpdate,
    db: Session = Depends(get_db)
):
    """更新策略"""
    db_strategy = db.query(Strategy).filter(Strategy.id == strategy_id).first()
    if not db_strategy:
        raise HTTPException(status_code=404, detail="策略不存在")
    
    update_data = strategy_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_strategy, field, value)
    
    db.commit()
    db.refresh(db_strategy)
    return db_strategy

@router.delete("/{strategy_id}")
async def delete_strategy(strategy_id: int, db: Session = Depends(get_db)):
    """删除策略"""
    db_strategy = db.query(Strategy).filter(Strategy.id == strategy_id).first()
    if not db_strategy:
        raise HTTPException(status_code=404, detail="策略不存在")
    
    db.delete(db_strategy)
    db.commit()
    return {"message": "策略已删除"}

# 交易配置相关 API
@router.post("/configs/", response_model=TradingConfigResponse)
async def create_config(config: TradingConfigCreate, db: Session = Depends(get_db)):
    """创建交易配置"""
    # 验证策略存在
    strategy = db.query(Strategy).filter(Strategy.id == config.strategy_id).first()
    if not strategy:
        raise HTTPException(status_code=404, detail="策略不存在")
    
    db_config = TradingConfig(**config.dict())
    db.add(db_config)
    db.commit()
    db.refresh(db_config)
    return db_config

@router.get("/configs/", response_model=List[TradingConfigResponse])
async def get_configs(
    strategy_id: Optional[int] = None,
    trading_mode: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取交易配置列表"""
    query = db.query(TradingConfig)
    if strategy_id:
        query = query.filter(TradingConfig.strategy_id == strategy_id)
    if trading_mode:
        query = query.filter(TradingConfig.trading_mode == trading_mode)
    return query.order_by(TradingConfig.created_at.desc()).all()

@router.get("/configs/{config_id}", response_model=TradingConfigResponse)
async def get_config(config_id: int, db: Session = Depends(get_db)):
    """获取交易配置详情"""
    config = db.query(TradingConfig).filter(TradingConfig.id == config_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="配置不存在")
    return config

@router.put("/configs/{config_id}", response_model=TradingConfigResponse)
async def update_config(
    config_id: int,
    config_update: TradingConfigBase,
    db: Session = Depends(get_db)
):
    """更新交易配置"""
    db_config = db.query(TradingConfig).filter(TradingConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    update_data = config_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_config, field, value)
    
    db.commit()
    db.refresh(db_config)
    return db_config

@router.post("/configs/{config_id}/toggle-mode")
async def toggle_trading_mode(config_id: int, db: Session = Depends(get_db)):
    """切换模拟/实盘模式"""
    db_config = db.query(TradingConfig).filter(TradingConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    # 切换模式
    db_config.trading_mode = "live" if db_config.trading_mode == "simulation" else "simulation"
    db.commit()
    db.refresh(db_config)
    
    return {
        "message": f"已切换到{'实盘' if db_config.trading_mode == 'live' else '模拟'}模式",
        "trading_mode": db_config.trading_mode
    }
