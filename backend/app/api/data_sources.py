"""
数据源管理 API
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
from datetime import datetime

from app.database import get_db
from app.models import DataSourceConfig

router = APIRouter()

class DataSourceConfigCreate(BaseModel):
    market_type: str  # A 股，港股，美股，加密货币
    source_name: str  # Tushare, AkShare, etc.
    config_data: Dict[str, Any]  # 存储 JSON 配置
    is_active: bool = True
    priority: int = 0

class DataSourceConfigUpdate(BaseModel):
    market_type: Optional[str] = None
    source_name: Optional[str] = None
    config_data: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None
    priority: Optional[int] = None

class DataSourceConfigResponse(BaseModel):
    id: int
    market_type: str
    source_name: str
    config_data: Dict[str, Any]
    is_active: bool
    priority: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

@router.get("/", response_model=List[DataSourceConfigResponse])
async def get_data_sources(
    market_type: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    """获取数据源配置列表"""
    query = db.query(DataSourceConfig)
    
    if market_type:
        query = query.filter(DataSourceConfig.market_type == market_type)
    if is_active is not None:
        query = query.filter(DataSourceConfig.is_active == is_active)
    
    return query.order_by(DataSourceConfig.priority.desc(), DataSourceConfig.created_at.desc()).all()

@router.post("/", response_model=DataSourceConfigResponse)
async def create_data_source(
    config: DataSourceConfigCreate,
    db: Session = Depends(get_db)
):
    """创建数据源配置"""
    # 验证市场类型
    valid_markets = ['A 股', '港股', '美股', '加密货币']
    if config.market_type not in valid_markets:
        raise HTTPException(status_code=400, detail=f"不支持的市场类型：{config.market_type}")
    
    db_config = DataSourceConfig(
        market_type=config.market_type,
        source_name=config.source_name,
        config_data=config.config_data,
        is_active=config.is_active,
        priority=config.priority
    )
    
    db.add(db_config)
    db.commit()
    db.refresh(db_config)
    
    return db_config

@router.put("/{config_id}", response_model=DataSourceConfigResponse)
async def update_data_source(
    config_id: int,
    config: DataSourceConfigUpdate,
    db: Session = Depends(get_db)
):
    """更新数据源配置"""
    db_config = db.query(DataSourceConfig).filter(DataSourceConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    update_data = config.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_config, field, value)
    
    db.commit()
    db.refresh(db_config)
    
    return db_config

@router.delete("/{config_id}")
async def delete_data_source(config_id: int, db: Session = Depends(get_db)):
    """删除数据源配置"""
    db_config = db.query(DataSourceConfig).filter(DataSourceConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    db.delete(db_config)
    db.commit()
    
    return {"message": "配置已删除"}

@router.put("/{config_id}/toggle")
async def toggle_data_source(config_id: int, db: Session = Depends(get_db)):
    """切换数据源状态"""
    db_config = db.query(DataSourceConfig).filter(DataSourceConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    db_config.is_active = not db_config.is_active
    db.commit()
    
    return {
        "message": f"配置已{'启用' if db_config.is_active else '禁用'}",
        "is_active": db_config.is_active
    }

@router.post("/{config_id}/test")
async def test_data_source(config_id: int, db: Session = Depends(get_db)):
    """测试数据源连接"""
    db_config = db.query(DataSourceConfig).filter(DataSourceConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    try:
        import requests
        
        source_name = db_config.source_name
        data = db_config.config_data
        
        if source_name == 'Tushare':
            # 测试 Tushare 连接 - 使用 stock_basic 基础接口
            token = data.get('token')
            base_url = data.get('base_url', 'http://api.tushare.pro')
            
            resp = requests.post(
                base_url,
                json={"api_name": "stock_basic", "token": token, "params": {"exchange": "SSE", "fields": "ts_code"}},
                timeout=10
            )
            resp.raise_for_status()
            result = resp.json()
            
            if result.get('code') == 0:
                return {"message": "Tushare 连接成功", "success": True}
            else:
                raise HTTPException(status_code=400, detail=f"Tushare 返回错误：{result.get('msg')}")
        
        elif source_name == 'Alpha Vantage':
            # 测试 Alpha Vantage 连接
            api_key = data.get('api_key')
            resp = requests.get(
                f"https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=AAPL&apikey={api_key}",
                timeout=10
            )
            resp.raise_for_status()
            result = resp.json()
            
            if 'Global Quote' in result:
                return {"message": "Alpha Vantage 连接成功", "success": True}
            else:
                raise HTTPException(status_code=400, detail="Alpha Vantage 返回错误")
        
        elif source_name == 'Binance':
            # 测试 Binance 连接
            resp = requests.get("https://api.binance.com/api/v3/time", timeout=10)
            resp.raise_for_status()
            return {"message": "Binance 连接成功", "success": True}
        
        elif source_name == 'CoinGecko':
            # 测试 CoinGecko 连接
            resp = requests.get("https://api.coingecko.com/api/v3/ping", timeout=10)
            resp.raise_for_status()
            return {"message": "CoinGecko 连接成功", "success": True}
        
        elif source_name == 'OKX':
            # 测试 OKX 连接
            resp = requests.get("https://www.okx.com/api/v5/public/time", timeout=10)
            resp.raise_for_status()
            return {"message": "OKX 连接成功", "success": True}
        
        else:
            # 其他数据源，只做基本的 URL 测试
            base_url = data.get('base_url')
            if base_url:
                resp = requests.get(base_url, timeout=10)
                resp.raise_for_status()
                return {"message": f"{source_name} 连接成功", "success": True}
            else:
                return {"message": f"{source_name} 配置不完整，无法测试", "success": False}
                
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=500, detail="连接超时")
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=500, detail=f"连接失败：{str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"测试失败：{str(e)}")
