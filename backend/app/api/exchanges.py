"""
交易所 API 配置管理
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel, Field
from datetime import datetime
import ccxt

from app.database import get_db
from app.models import ExchangeConfig

router = APIRouter()

# 预定义的交易所列表
EXCHANGE_PRESETS = {
    "okx": {
        "name": "OKX",
        "exchange_type": "okx",
        "market_type": "加密货币",
        "fields": ["api_key", "api_secret", "api_passphrase"]
    },
    "binance": {
        "name": "币安 (Binance)",
        "exchange_type": "binance",
        "market_type": "加密货币",
        "fields": ["api_key", "api_secret"]
    },
    "ib": {
        "name": "盈透证券 (Interactive Brokers)",
        "exchange_type": "ib",
        "market_type": "美股",
        "fields": ["account_id", "api_key"],
        "additional_fields": ["paper_trading"]
    },
    "eastmoney": {
        "name": "东方财富",
        "exchange_type": "eastmoney",
        "market_type": "A 股",
        "fields": ["account_id", "api_key"]
    },
    "huatai": {
        "name": "华泰证券",
        "exchange_type": "huatai",
        "market_type": "A 股",
        "fields": ["account_id", "api_key"]
    },
    "huabao": {
        "name": "华宝证券",
        "exchange_type": "huabao",
        "market_type": "A 股",
        "fields": ["account_id", "api_key"]
    }
}

class ExchangeConfigBase(BaseModel):
    name: str
    exchange_type: str
    market_type: str
    trading_mode: str = "simulation"
    api_key: Optional[str] = None
    api_secret: Optional[str] = None
    api_passphrase: Optional[str] = None
    account_id: Optional[str] = None
    additional_config: dict = {}

class ExchangeConfigCreate(ExchangeConfigBase):
    pass

class ExchangeConfigUpdate(BaseModel):
    name: Optional[str] = None
    trading_mode: Optional[str] = None
    api_key: Optional[str] = None
    api_secret: Optional[str] = None
    api_passphrase: Optional[str] = None
    account_id: Optional[str] = None
    additional_config: Optional[dict] = None
    is_active: Optional[bool] = None

class ExchangeConfigResponse(ExchangeConfigBase):
    id: int
    is_active: bool
    last_test_time: Optional[datetime]
    last_test_status: Optional[str]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

class ExchangePreset(BaseModel):
    exchange_type: str
    name: str
    market_type: str
    fields: List[str]
    additional_fields: Optional[List[str]] = None

@router.get("/presets", response_model=List[ExchangePreset])
async def get_exchange_presets():
    """获取预定义的交易所列表"""
    return list(EXCHANGE_PRESETS.values())

@router.post("/", response_model=ExchangeConfigResponse)
async def create_exchange_config(
    config: ExchangeConfigCreate,
    db: Session = Depends(get_db)
):
    """创建交易所配置"""
    db_config = ExchangeConfig(**config.dict())
    db.add(db_config)
    db.commit()
    db.refresh(db_config)
    return db_config

@router.get("/", response_model=List[ExchangeConfigResponse])
async def get_exchange_configs(
    market_type: Optional[str] = None,
    trading_mode: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取交易所配置列表"""
    query = db.query(ExchangeConfig)
    if market_type:
        query = query.filter(ExchangeConfig.market_type == market_type)
    if trading_mode:
        query = query.filter(ExchangeConfig.trading_mode == trading_mode)
    return query.order_by(ExchangeConfig.created_at.desc()).all()

@router.get("/{config_id}", response_model=ExchangeConfigResponse)
async def get_exchange_config(config_id: int, db: Session = Depends(get_db)):
    """获取交易所配置详情"""
    config = db.query(ExchangeConfig).filter(ExchangeConfig.id == config_id).first()
    if not config:
        raise HTTPException(status_code=404, detail="配置不存在")
    return config

@router.put("/{config_id}", response_model=ExchangeConfigResponse)
async def update_exchange_config(
    config_id: int,
    config_update: ExchangeConfigUpdate,
    db: Session = Depends(get_db)
):
    """更新交易所配置"""
    db_config = db.query(ExchangeConfig).filter(ExchangeConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    update_data = config_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_config, field, value)
    
    db.commit()
    db.refresh(db_config)
    return db_config

@router.delete("/{config_id}")
async def delete_exchange_config(config_id: int, db: Session = Depends(get_db)):
    """删除交易所配置"""
    db_config = db.query(ExchangeConfig).filter(ExchangeConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    db.delete(db_config)
    db.commit()
    return {"message": "配置已删除"}

@router.post("/{config_id}/toggle-mode")
async def toggle_trading_mode(config_id: int, db: Session = Depends(get_db)):
    """切换模拟/实盘模式"""
    db_config = db.query(ExchangeConfig).filter(ExchangeConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    db_config.trading_mode = "live" if db_config.trading_mode == "simulation" else "simulation"
    db.commit()
    db.refresh(db_config)
    
    return {
        "message": f"已切换到{'实盘' if db_config.trading_mode == 'live' else '模拟'}模式",
        "trading_mode": db_config.trading_mode
    }

@router.post("/{config_id}/test")
async def test_exchange_connection(config_id: int, db: Session = Depends(get_db)):
    """测试交易所连接"""
    db_config = db.query(ExchangeConfig).filter(ExchangeConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    try:
        if db_config.exchange_type in ["okx", "binance"]:
            # 测试加密货币交易所
            exchange_class = getattr(ccxt, db_config.exchange_type)
            exchange = exchange_class({
                'apiKey': db_config.api_key,
                'secret': db_config.api_secret,
            })
            if db_config.exchange_type == "okx" and db_config.api_passphrase:
                exchange.password = db_config.api_passphrase
            
            # 测试获取账户余额
            balance = exchange.fetch_balance()
            status = "success"
            message = f"连接成功，总资产：{len(balance.get('total', {}))} 种币种"
        
        elif db_config.exchange_type == "ib":
            # 盈透证券需要特殊处理
            status = "success"
            message = "盈透证券连接测试（模拟）"
        
        elif db_config.exchange_type in ["eastmoney", "huatai", "huabao"]:
            # A 股券商 API 通常需要特殊 SDK
            status = "success"
            message = f"{db_config.name} 连接测试（模拟）"
        
        else:
            status = "unknown"
            message = "未知的交易所类型"
        
        # 更新测试结果
        db_config.last_test_time = datetime.utcnow()
        db_config.last_test_status = status
        db.commit()
        
        return {
            "status": status,
            "message": message,
            "test_time": db_config.last_test_time
        }
    
    except Exception as e:
        db_config.last_test_time = datetime.utcnow()
        db_config.last_test_status = f"failed: {str(e)}"
        db.commit()
        
        raise HTTPException(status_code=400, detail=f"连接测试失败：{str(e)}")
