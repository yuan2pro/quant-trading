"""
数据采集服务 - 使用真实数据源
负责从 Tushare、Yahoo Finance、Binance 获取数据
"""
import logging
from datetime import datetime, timedelta
from sqlalchemy import create_engine, and_
from sqlalchemy.orm import sessionmaker
import os
import sys

# 配置日志
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# 添加路径
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from app.models import Symbol, OHLCVData, DataSourceConfig
from app.database import Base, engine, SessionLocal
from app.services.data_sources import create_data_source
from app.services.symbol_mapping import get_symbol_code

# 配置
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://quant:quant123@localhost:5433/quant_trading")
COLLECTION_INTERVAL = int(os.getenv("COLLECTION_INTERVAL", "300"))  # 5 分钟

class DataCollector:
    def __init__(self):
        self.engine = create_engine(DATABASE_URL)
        self.SessionLocal = sessionmaker(bind=self.engine)
        self.session = self.SessionLocal()
        logger.info("数据采集服务已启动")
    
    def run(self):
        """运行采集循环"""
        while True:
            try:
                self._collect_once()
                import time
                logger.info(f"等待 {COLLECTION_INTERVAL} 秒后进行下一次采集...")
                time.sleep(COLLECTION_INTERVAL)
            except KeyboardInterrupt:
                logger.info("收到停止信号")
                break
            except Exception as e:
                logger.error(f"采集循环错误：{e}")
                import time
                time.sleep(60)
    
    def _collect_once(self):
        """执行一次采集"""
        session = self.SessionLocal()
        
        try:
            # 获取所有活跃标的
            symbols = session.query(Symbol).filter(Symbol.is_active == True).all()
            logger.info(f"开始采集 {len(symbols)} 个标的数据...")
            
            saved_count = 0
            
            for symbol in symbols:
                try:
                    # 获取数据源配置
                    data_source_config = session.query(DataSourceConfig).filter(
                        DataSourceConfig.market_type == symbol.market_type,
                        DataSourceConfig.is_active == True
                    ).first()
                    
                    if not data_source_config:
                        logger.warning(f"没有配置{symbol.market_type}数据源，跳过 {symbol.symbol}")
                        continue
                    
                    # 创建数据源实例
                    data_source = create_data_source(
                        data_source_config.source_name.lower(),
                        data_source_config.config_data
                    )
                    
                    if not data_source:
                        logger.error(f"无法创建数据源：{data_source_config.source_name}")
                        continue
                    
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
                        continue
                    
                    logger.info(f"✓ {symbol.symbol} 价格：{price_data.get('price', 0):.2f}")
                    
                    # 保存价格数据
                    if self._save_price_data(session, symbol.id, price_data):
                        saved_count += 1
                    
                except Exception as e:
                    logger.error(f"采集 {symbol.symbol} 失败：{e}")
            
            session.commit()
            logger.info(f"数据采集完成，共保存 {saved_count} 条新数据")
            
        except Exception as e:
            logger.error(f"采集失败：{e}")
            session.rollback()
        finally:
            session.close()
    
    def _save_price_data(self, session, symbol_id: int, price_data: dict) -> bool:
        """保存价格数据"""
        try:
            timestamp_str = price_data.get('timestamp')
            if not timestamp_str:
                return False
            
            # 解析时间
            if 'T' in timestamp_str:
                timestamp = datetime.fromisoformat(timestamp_str.replace('Z', '+00:00'))
            else:
                timestamp = datetime.strptime(timestamp_str, '%Y-%m-%d')
            
            # 检查是否已存在
            existing = session.query(OHLCVData).filter(
                and_(
                    OHLCVData.symbol_id == symbol_id,
                    OHLCVData.timestamp == timestamp
                )
            ).first()
            
            if existing:
                logger.debug(f"数据已存在，跳过")
                return False
            
            # 创建新记录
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
            return True
            
        except Exception as e:
            logger.error(f"保存数据失败：{e}")
            return False


def run_collector():
    """运行采集器"""
    collector = DataCollector()
    collector.run()


if __name__ == "__main__":
    run_collector()
