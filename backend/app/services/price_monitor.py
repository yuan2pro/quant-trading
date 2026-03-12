"""
价格监控服务 - 实时监控股票价格
定时采集数据，触发策略信号
"""
import asyncio
import logging
from datetime import datetime
from typing import List, Dict, Optional
from sqlalchemy import create_engine, and_
from sqlalchemy.orm import sessionmaker

from app.models import Symbol, SymbolMonitor, Strategy, TradingConfig, OHLCVData
from app.services.data_sources import create_data_source
from app.services.symbol_mapping import get_symbol_code, is_market_open
from app.services.strategy_engine import create_strategy
from app.services.trade_executor import TradeExecutor
import os

logger = logging.getLogger(__name__)


class PriceMonitor:
    """价格监控服务"""
    
    def __init__(self, db_url: str):
        self.engine = create_engine(db_url)
        self.SessionLocal = sessionmaker(bind=self.engine)
        self.running = False
        self.check_interval = 60  # 检查间隔（秒）
        
        # 初始化交易执行器
        trading_mode = os.getenv('TRADING_MODE', 'simulation')
        self.trade_executor = TradeExecutor(db_url, trading_mode)
        logger.info(f"交易执行器已初始化：{trading_mode}")
    
    def start(self):
        """启动监控服务"""
        self.running = True
        logger.info("价格监控服务已启动")
        
        while self.running:
            try:
                self._check_once()
                asyncio.run(asyncio.sleep(self.check_interval))
            except KeyboardInterrupt:
                self.stop()
            except Exception as e:
                logger.error(f"监控循环错误：{e}")
                asyncio.run(asyncio.sleep(10))
    
    def stop(self):
        """停止监控服务"""
        self.running = False
        logger.info("价格监控服务已停止")
    
    def _check_once(self):
        """执行一次检查"""
        session = self.SessionLocal()
        
        try:
            # 获取所有活跃的监控配置
            monitors = session.query(SymbolMonitor).filter(
                SymbolMonitor.is_active == True
            ).all()
            
            logger.info(f"当前活跃监控数：{len(monitors)}")
            
            for monitor in monitors:
                self._check_symbol(session, monitor)
            
        except Exception as e:
            logger.error(f"检查监控配置失败：{e}")
        finally:
            session.close()
    
    def _check_symbol(self, session, monitor: SymbolMonitor):
        """检查单个标的"""
        try:
            # 获取标的信息
            symbol = session.query(Symbol).filter(Symbol.id == monitor.symbol_id).first()
            if not symbol:
                logger.error(f"标的不存在：{monitor.symbol_id}")
                return
            
            # 获取策略
            strategy = session.query(Strategy).filter(Strategy.id == monitor.strategy_id).first()
            if not strategy:
                logger.error(f"策略不存在：{monitor.strategy_id}")
                return
            
            # 获取交易配置
            config = session.query(TradingConfig).filter(TradingConfig.id == monitor.config_id).first()
            if not config:
                logger.error(f"交易配置不存在：{monitor.config_id}")
                return
            
            # 检查市场是否开盘
            if not is_market_open(symbol.market_type):
                logger.debug(f"{symbol.symbol} 市场未开盘，跳过")
                return
            
            # 获取数据源配置
            from app.models import DataSourceConfig
            data_source_config = session.query(DataSourceConfig).filter(
                DataSourceConfig.market_type == symbol.market_type,
                DataSourceConfig.is_active == True
            ).first()
            
            if not data_source_config:
                logger.warning(f"没有配置{symbol.market_type}数据源")
                return
            
            # 创建数据源实例
            data_source = create_data_source(
                data_source_config.source_name.lower(),
                data_source_config.config_data
            )
            
            if not data_source:
                logger.error(f"无法创建数据源：{data_source_config.source_name}")
                return
            
            # 获取数据源代码
            data_source_code = get_symbol_code(
                symbol.id,
                symbol.symbol,
                symbol.market_type,
                data_source_config.source_name.lower()
            )
            
            logger.info(f"采集 {symbol.symbol} ({data_source_code})...")
            
            # 获取实时价格
            price_data = data_source.get_price(data_source_code)
            
            if not price_data:
                logger.warning(f"✗ {symbol.symbol} 无数据")
                return
            
            logger.info(f"✓ {symbol.symbol} 价格：{price_data['price']}")
            
            # 保存价格数据
            self._save_price_data(session, symbol.id, price_data)
            
            # 检查交易信号
            self._check_signal(session, monitor, symbol, strategy, config, price_data)
            
        except Exception as e:
            logger.error(f"检查标的失败：{e}")
    
    def _save_price_data(self, session, symbol_id: int, price_data: Dict):
        """保存价格数据"""
        try:
            timestamp = datetime.fromisoformat(price_data['timestamp'])
            
            # 检查是否已存在
            existing = session.query(OHLCVData).filter(
                and_(
                    OHLCVData.symbol_id == symbol_id,
                    OHLCVData.timestamp == timestamp
                )
            ).first()
            
            if not existing:
                ohlcv = OHLCVData(
                    symbol_id=symbol_id,
                    timestamp=timestamp,
                    open=price_data.get('open', 0),
                    high=price_data.get('high', 0),
                    low=price_data.get('low', 0),
                    close=price_data.get('price', 0),
                    volume=price_data.get('volume', 0)
                )
                session.add(ohlcv)
                session.commit()
                logger.debug(f"保存价格数据：{symbol_id}")
        except Exception as e:
            logger.error(f"保存价格数据失败：{e}")
            session.rollback()
    
    def _check_signal(self, session, monitor, symbol, strategy, config, price_data):
        """检查交易信号并执行交易"""
        try:
            current_price = price_data['price']
            
            # 创建策略实例
            strategy_engine = create_strategy(strategy.strategy_type, strategy.parameters)
            if not strategy_engine:
                return
            
            # 获取历史数据
            recent_data = session.query(OHLCVData).filter(
                OHLCVData.symbol_id == symbol.id
            ).order_by(OHLCVData.timestamp.desc()).limit(strategy_engine.get_required_data_count() * 2).all()
            
            if len(recent_data) < strategy_engine.get_required_data_count():
                logger.debug(f"{symbol.symbol} 数据不足，跳过")
                return
            
            # 反转数据（从旧到新）
            recent_data.reverse()
            price_list = [{'close': float(d.close), 'open': float(d.open), 
                          'high': float(d.high), 'low': float(d.low)} for d in recent_data]
            
            # 生成信号
            signal = strategy_engine.generate_signal(price_list, current_price)
            
            if signal in ['buy', 'sell']:
                logger.info(f"🎯 {symbol.symbol} 信号：{signal} @ {current_price:.2f}")
                
                # 执行交易
                result = self.trade_executor.execute_order(
                    symbol_id=symbol.id,
                    signal=signal,
                    price=current_price,
                    config_id=config.id,
                    strategy_id=strategy.id
                )
                
                if result:
                    logger.info(f"✅ 交易执行成功：{symbol.symbol} {signal} {result['quantity']:.2f} @ {result['price']:.2f}")
                    # TODO: 发送通知
                else:
                    logger.warning(f"❌ 交易执行失败：{symbol.symbol}")
            elif signal == 'hold':
                logger.debug(f"⏸️ {symbol.symbol} 持有")
            
        except Exception as e:
            logger.error(f"检查信号失败：{e}", exc_info=True)


def run_monitor():
    """运行监控服务"""
    import os
    import logging
    from app.database import DATABASE_URL
    
    # 配置日志
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    
    logger = logging.getLogger(__name__)
    logger.info("启动价格监控服务...")
    
    monitor = PriceMonitor(DATABASE_URL)
    
    # 可以配置检查间隔
    monitor.check_interval = int(os.getenv('MONITOR_INTERVAL', '30'))
    
    logger.info(f"监控间隔：{monitor.check_interval}秒")
    
    try:
        monitor.start()
    except KeyboardInterrupt:
        logger.info("收到停止信号")
        monitor.stop()


if __name__ == "__main__":
    run_monitor()
