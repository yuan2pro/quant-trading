"""
行情数据 API
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime, date
import logging
from decimal import Decimal

from app.database import get_db
from app.models import Symbol, OHLCVData

logger = logging.getLogger(__name__)
router = APIRouter()

class SymbolBase(BaseModel):
    symbol: str
    name: Optional[str] = None
    market_type: str  # A 股，美股，加密货币
    exchange: Optional[str] = None
    currency: Optional[str] = "CNY"

class SymbolCreate(SymbolBase):
    pass

class SymbolResponse(SymbolBase):
    id: int
    is_active: bool
    created_at: datetime
    
    class Config:
        from_attributes = True

class OHLCVDataCreate(BaseModel):
    symbol_id: int
    timestamp: datetime
    open: float
    high: float
    low: float
    close: float
    volume: Optional[float] = 0

class OHLCVDataResponse(BaseModel):
    id: int
    symbol_id: int
    timestamp: datetime
    open: float
    high: float
    low: float
    close: float
    volume: float
    
    class Config:
        from_attributes = True

@router.post("/symbols/", response_model=SymbolResponse)
async def create_symbol(symbol: SymbolCreate, db: Session = Depends(get_db)):
    """添加新的交易标的"""
    db_symbol = Symbol(**symbol.dict())
    db.add(db_symbol)
    db.commit()
    db.refresh(db_symbol)
    return db_symbol

@router.get("/symbols/", response_model=List[SymbolResponse])
async def get_symbols(
    market_type: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    """获取标的列表"""
    query = db.query(Symbol)
    if market_type:
        query = query.filter(Symbol.market_type == market_type)
    if is_active is not None:
        query = query.filter(Symbol.is_active == is_active)
    return query.order_by(Symbol.symbol).all()

@router.get("/symbols/{symbol_id}", response_model=SymbolResponse)
async def get_symbol(symbol_id: int, db: Session = Depends(get_db)):
    """获取标的详情"""
    symbol = db.query(Symbol).filter(Symbol.id == symbol_id).first()
    if not symbol:
        raise HTTPException(status_code=404, detail="标的不存在")
    return symbol

@router.get("/symbols/{symbol_id}/price")
async def get_symbol_price(symbol_id: int, db: Session = Depends(get_db)):
    """获取标的最新价格 - 从真实数据源获取"""
    from app.services.data_sources import TushareDataSource, YahooFinanceDataSource
    from app.models import DataSourceConfig
    
    # 获取标的信息
    symbol = db.query(Symbol).filter(Symbol.id == symbol_id).first()
    if not symbol:
        raise HTTPException(status_code=404, detail="标的不存在")
    
    # 根据市场类型选择数据源
    try:
        if symbol.market_type == 'A 股':
            # 使用 Tushare 数据源
            config = db.query(DataSourceConfig).filter(
                DataSourceConfig.source_name == 'Tushare',
                DataSourceConfig.is_active == True
            ).first()
            
            if config:
                datasource = TushareDataSource(config.config_data)
                # 转换股票代码格式（如 600519.SH -> 600519.SH）
                ts_code = symbol.symbol
                if not ts_code.endswith('.SH') and not ts_code.endswith('.SZ'):
                    if ts_code.startswith('6'):
                        ts_code += '.SH'
                    else:
                        ts_code += '.SZ'
                
                price_data = datasource.get_price(ts_code)
                if price_data:
                    return {
                        "price": float(price_data['price']),
                        "change": float(price_data.get('change', 0)),
                        "changePercent": float(price_data.get('change_percent', 0)),
                        "timestamp": price_data.get('timestamp', datetime.now().isoformat()),
                        "source": "Tushare"
                    }
        
        elif symbol.market_type == '美股':
            # 使用 Yahoo Finance 数据源
            config = db.query(DataSourceConfig).filter(
                DataSourceConfig.source_name == 'yahoo',
                DataSourceConfig.is_active == True
            ).first()
            
            if config:
                datasource = YahooFinanceDataSource(config.config_data)
                price_data = datasource.get_price(symbol.symbol)
                if price_data:
                    return {
                        "price": float(price_data['price']),
                        "change": float(price_data.get('change', 0)),
                        "changePercent": float(price_data.get('change_percent', 0)),
                        "timestamp": price_data.get('timestamp', datetime.now().isoformat()),
                        "source": "Yahoo Finance"
                    }
        
        # 如果没有配置数据源或获取失败
        return {
            "price": 0,
            "change": 0,
            "changePercent": 0,
            "timestamp": datetime.now().isoformat(),
            "message": f"未配置{symbol.market_type}数据源或获取失败"
        }
        
    except Exception as e:
        logger.error(f"获取价格失败：{e}")
        return {
            "price": 0,
            "change": 0,
            "changePercent": 0,
            "timestamp": datetime.now().isoformat(),
            "error": str(e)
        }

@router.get("/symbols/{symbol_id}/history")
async def get_symbol_history(
    symbol_id: int,
    period: str = "1M",  # 1D, 1W, 1M, 3M, 1Y
    db: Session = Depends(get_db)
):
    """获取标的历史股价数据 - 从真实数据源获取"""
    from app.services.data_sources import TushareDataSource, YahooFinanceDataSource
    from app.models import DataSourceConfig
    from datetime import timedelta
    
    # 获取标的信息
    symbol = db.query(Symbol).filter(Symbol.id == symbol_id).first()
    if not symbol:
        return {
            "symbol_id": symbol_id,
            "period": period,
            "data": [],
            "message": "标的不存在"
        }
    
    # 计算时间范围
    now = datetime.now()
    if period == "1D":
        days = 1
    elif period == "1W":
        days = 7
    elif period == "1M":
        days = 30
    elif period == "3M":
        days = 90
    elif period == "1Y":
        days = 365
    else:
        days = 30
    
    start_date = now - timedelta(days=days)
    end_date = now
    
    try:
        if symbol.market_type == 'A 股':
            # 使用 Tushare 数据源
            config = db.query(DataSourceConfig).filter(
                DataSourceConfig.source_name == 'Tushare',
                DataSourceConfig.is_active == True
            ).first()
            
            if config:
                datasource = TushareDataSource(config.config_data)
                ts_code = symbol.symbol
                if not ts_code.endswith('.SH') and not ts_code.endswith('.SZ'):
                    if ts_code.startswith('6'):
                        ts_code += '.SH'
                    else:
                        ts_code += '.SZ'
                
                history_data = datasource.get_history(
                    ts_code,
                    start_date.strftime('%Y%m%d'),
                    end_date.strftime('%Y%m%d')
                )
                
                if history_data:
                    return {
                        "symbol_id": symbol_id,
                        "period": period,
                        "data": history_data,
                        "count": len(history_data),
                        "source": "Tushare"
                    }
        
        elif symbol.market_type == '美股':
            # 使用 Yahoo Finance 数据源
            config = db.query(DataSourceConfig).filter(
                DataSourceConfig.source_name == 'yahoo',
                DataSourceConfig.is_active == True
            ).first()
            
            if config:
                datasource = YahooFinanceDataSource(config.config_data)
                history_data = datasource.get_history(
                    symbol.symbol,
                    start_date.strftime('%Y-%m-%d'),
                    end_date.strftime('%Y-%m-%d')
                )
                
                if history_data:
                    return {
                        "symbol_id": symbol_id,
                        "period": period,
                        "data": history_data,
                        "count": len(history_data),
                        "source": "Yahoo Finance"
                    }
        
        # 如果没有数据
        return {
            "symbol_id": symbol_id,
            "period": period,
            "data": [],
            "count": 0,
            "message": f"未配置{symbol.market_type}数据源或获取失败"
        }
        
    except Exception as e:
        logger.error(f"获取历史数据失败：{e}")
        return {
            "symbol_id": symbol_id,
            "period": period,
            "data": [],
            "count": 0,
            "error": str(e)
        }

@router.post("/symbols/sync")
async def sync_market_data(db: Session = Depends(get_db)):
    """同步市场数据 - 从真实数据源获取"""
    try:
        from app.models import SystemLog, DataSourceConfig, OHLCVData
        from app.services.data_sources import TushareDataSource, YahooFinanceDataSource
        from datetime import datetime, timedelta
        
        # 记录开始同步日志
        start_log = SystemLog(
            level="INFO",
            module="data_collector",
            message="开始从真实数据源同步市场数据",
            details={"timestamp": datetime.now().isoformat()}
        )
        db.add(start_log)
        
        # 获取所有活跃的标的
        symbols = db.query(Symbol).filter(Symbol.is_active == True).all()
        
        if not symbols:
            error_log = SystemLog(
                level="WARNING",
                module="data_collector",
                message="没有活跃的标的",
                details={"timestamp": datetime.now().isoformat()}
            )
            db.add(error_log)
            db.commit()
            return {"message": "没有活跃的标的", "synced": 0}
        
        synced_count = 0
        failed_count = 0
        
        for symbol in symbols:
            logger.info(f"采集 {symbol.symbol} ({symbol.name})...")
            symbol_synced = 0
            
            try:
                # 根据市场类型选择数据源
                if symbol.market_type == 'A 股':
                    config = db.query(DataSourceConfig).filter(
                        DataSourceConfig.source_name == 'Tushare',
                        DataSourceConfig.is_active == True
                    ).first()
                    
                    if not config:
                        logger.warning(f"{symbol.symbol}: 未配置 Tushare 数据源")
                        failed_count += 1
                        continue
                    
                    datasource = TushareDataSource(config.config_data)
                    ts_code = symbol.symbol
                    if not ts_code.endswith('.SH') and not ts_code.endswith('.SZ'):
                        if ts_code.startswith('6'):
                            ts_code += '.SH'
                        else:
                            ts_code += '.SZ'
                    
                    # 获取最近 90 天的数据
                    end_date = datetime.now()
                    start_date = end_date - timedelta(days=90)
                    
                    history_data = datasource.get_history(
                        ts_code,
                        start_date.strftime('%Y%m%d'),
                        end_date.strftime('%Y%m%d')
                    )
                    
                elif symbol.market_type == '美股':
                    config = db.query(DataSourceConfig).filter(
                        DataSourceConfig.source_name == 'yahoo',
                        DataSourceConfig.is_active == True
                    ).first()
                    
                    if not config:
                        logger.warning(f"{symbol.symbol}: 未配置 Yahoo Finance 数据源")
                        failed_count += 1
                        continue
                    
                    datasource = YahooFinanceDataSource(config.config_data)
                    
                    # 获取最近 90 天的数据
                    end_date = datetime.now()
                    start_date = end_date - timedelta(days=90)
                    
                    history_data = datasource.get_history(
                        symbol.symbol,
                        start_date.strftime('%Y-%m-%d'),
                        end_date.strftime('%Y-%m-%d')
                    )
                
                else:
                    logger.warning(f"{symbol.symbol}: 不支持的市场类型 {symbol.market_type}")
                    failed_count += 1
                    continue
                
                # 保存数据到数据库
                if history_data:
                    for item in history_data:
                        try:
                            # 检查是否已存在
                            existing = db.query(OHLCVData).filter(
                                OHLCVData.symbol_id == symbol.id,
                                OHLCVData.timestamp == item['timestamp']
                            ).first()
                            
                            if not existing:
                                ohlcv = OHLCVData(
                                    symbol_id=symbol.id,
                                    timestamp=item['timestamp'],
                                    open=item.get('open', 0),
                                    high=item.get('high', 0),
                                    low=item.get('low', 0),
                                    close=item.get('close', 0),
                                    volume=item.get('volume', 0)
                                )
                                db.add(ohlcv)
                                synced_count += 1
                                symbol_synced += 1
                        except Exception as e:
                            logger.error(f"保存 {symbol.symbol} 数据失败：{e}")
                            continue
                
                # 记录每个标的的同步日志
                if symbol_synced > 0:
                    sync_log = SystemLog(
                        level="INFO",
                        module="data_collector",
                        message=f"✓ {symbol.symbol} 从真实数据源同步成功，新增 {symbol_synced} 条数据",
                        details={"symbol": symbol.symbol, "count": symbol_synced}
                    )
                    db.add(sync_log)
                else:
                    skip_log = SystemLog(
                        level="INFO",
                        module="data_collector",
                        message=f"○ {symbol.symbol} 数据已存在或无新数据",
                        details={"symbol": symbol.symbol}
                    )
                    db.add(skip_log)
        
        # 记录完成日志
        finish_log = SystemLog(
            level="INFO",
            module="data_collector",
            message=f"数据采集完成，共保存 {synced_count} 条新数据",
            details={"total": synced_count}
        )
        db.add(finish_log)
        
        db.commit()
        return {"message": f"同步完成，新增 {synced_count} 条数据", "synced": synced_count}
        
    except Exception as e:
        db.rollback()
        error_log = SystemLog(
            level="ERROR",
            module="data_collector",
            message=f"同步失败：{str(e)}",
            details={"error": str(e)}
        )
        db.add(error_log)
        db.commit()
        raise HTTPException(status_code=500, detail=f"同步失败：{str(e)}")

@router.get("/symbols/{symbol_id}/price")
async def get_symbol_price(symbol_id: int, db: Session = Depends(get_db)):
    """获取标的最新价格和涨跌幅"""
    symbol = db.query(Symbol).filter(Symbol.id == symbol_id).first()
    if not symbol:
        raise HTTPException(status_code=404, detail="标的不存在")
    
    try:
        # 美股使用 yfinance 获取真实数据
        if symbol.market_type == "美股":
            import yfinance as yf
            
            ticker = yf.Ticker(symbol.symbol)
            
            # 获取实时价格（使用 fast_info）
            try:
                current_price = float(ticker.fast_info['lastPrice'])
            except:
                # 如果 fast_info 失败，尝试从 history 获取最新价格
                hist = ticker.history(period='1d', interval='1m')
                if len(hist) > 0:
                    current_price = float(hist['Close'].iloc[-1])
                else:
                    return {"price": 0, "change": 0, "changePercent": 0, "timestamp": None}
            
            # 获取历史数据计算涨跌幅（获取 5 天数据以确保有昨收）
            hist = ticker.history(period='5d', interval='1d')
            
            if len(hist) >= 2:
                # 使用昨天的收盘价
                prev_close = float(hist['Close'].iloc[-2])
                change = current_price - prev_close
                change_percent = (change / prev_close) * 100 if prev_close > 0 else 0
            else:
                # 如果只有 1 天数据，使用开盘价作为参考
                if len(hist) == 1:
                    prev_close = float(hist['Open'].iloc[-1])
                    change = current_price - prev_close
                    change_percent = (change / prev_close) * 100 if prev_close > 0 else 0
                else:
                    change = 0
                    change_percent = 0
            
            return {
                "price": round(current_price, 2),
                "change": round(change, 2),
                "changePercent": round(change_percent, 2),
                "timestamp": datetime.utcnow()
            }
        
        # A 股和加密货币暂不支持
        return {
            "price": 0,
            "change": 0,
            "changePercent": 0,
            "timestamp": None
        }
    except Exception as e:
        # 出错时返回 0 但不报错
        return {
            "price": 0,
            "change": 0,
            "changePercent": 0,
            "timestamp": None,
            "error": str(e)
        }

@router.post("/ohlcv/", response_model=OHLCVDataResponse)
async def create_ohlcv(data: OHLCVDataCreate, db: Session = Depends(get_db)):
    """添加 OHLCV 数据"""
    db_data = OHLCVData(**data.dict())
    db.add(db_data)
    db.commit()
    db.refresh(db_data)
    return db_data

@router.get("/ohlcv/", response_model=List[OHLCVDataResponse])
async def get_ohlcv(
    symbol_id: int,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    limit: int = 1000,
    db: Session = Depends(get_db)
):
    """获取 OHLCV 数据"""
    from sqlalchemy import and_
    
    query = db.query(OHLCVData).filter(OHLCVData.symbol_id == symbol_id)
    
    if start_date:
        query = query.filter(OHLCVData.timestamp >= datetime.combine(start_date, datetime.min.time()))
    if end_date:
        query = query.filter(OHLCVData.timestamp <= datetime.combine(end_date, datetime.max.time()))
    
    return query.order_by(OHLCVData.timestamp.desc()).limit(limit).all()

@router.get("/ohlcv/latest/{symbol_id}", response_model=OHLCVDataResponse)
async def get_latest_ohlcv(symbol_id: int, db: Session = Depends(get_db)):
    """获取最新 OHLCV 数据"""
    data = db.query(OHLCVData).filter(
        OHLCVData.symbol_id == symbol_id
    ).order_by(OHLCVData.timestamp.desc()).first()
    
    if not data:
        raise HTTPException(status_code=404, detail="没有数据")
    
    return data

@router.get("/summary/{symbol_id}")
async def get_symbol_summary(
    symbol_id: int,
    days: int = 30,
    db: Session = Depends(get_db)
):
    """获取标的统计摘要"""
    from sqlalchemy import func, and_
    from datetime import timedelta
    
    start_date = datetime.utcnow() - timedelta(days=days)
    
    # 获取统计数据
    stats = db.query(
        func.min(OHLCVData.low).label('min_price'),
        func.max(OHLCVData.high).label('max_price'),
        func.avg(OHLCVData.close).label('avg_price'),
        func.sum(OHLCVData.volume).label('total_volume'),
        func.count(OHLCVData.id).label('data_points')
    ).filter(
        and_(
            OHLCVData.symbol_id == symbol_id,
            OHLCVData.timestamp >= start_date
        )
    ).first()
    
    # 获取最新价格
    latest = db.query(OHLCVData).filter(
        OHLCVData.symbol_id == symbol_id
    ).order_by(OHLCVData.timestamp.desc()).first()
    
    if not latest:
        raise HTTPException(status_code=404, detail="没有数据")
    
    # 计算涨跌幅
    old_data = db.query(OHLCVData).filter(
        OHLCVData.symbol_id == symbol_id
    ).order_by(OHLCVData.timestamp.asc()).first()
    
    price_change_pct = 0
    if old_data and float(old_data.close) > 0:
        price_change_pct = ((float(latest.close) - float(old_data.close)) / float(old_data.close)) * 100
    
    return {
        "symbol_id": symbol_id,
        "latest_price": float(latest.close),
        "latest_time": latest.timestamp,
        "period_days": days,
        "min_price": float(stats.min_price) if stats.min_price else 0,
        "max_price": float(stats.max_price) if stats.max_price else 0,
        "avg_price": float(stats.avg_price) if stats.avg_price else 0,
        "total_volume": float(stats.total_volume) if stats.total_volume else 0,
        "price_change_pct": round(price_change_pct, 2),
        "data_points": stats.data_points
    }
