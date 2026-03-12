"""
实时交易引擎 - 支持监控和自动交易
"""
import asyncio
import time
import logging
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Dict, List, Optional
from sqlalchemy import create_engine, and_
from sqlalchemy.orm import sessionmaker
import os
import sys
import ccxt
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from app.models import (
    Strategy, TradingConfig, Symbol, OHLCVData, 
    Trade, Position, Account, ExchangeConfig
)
from app.database import Base, engine, SessionLocal

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class TradingEngine:
    def __init__(self):
        self.session = SessionLocal()
        self.running = False
        self.positions: Dict[int, Position] = {}
        self.accounts: Dict[int, Account] = {}
        logger.info("交易引擎初始化完成")
    
    def get_active_configs(self) -> List[TradingConfig]:
        """获取所有活跃的交易配置"""
        return self.session.query(TradingConfig).filter(
            TradingConfig.is_active == True
        ).all()
    
    def get_exchange_config(self, market_type: str) -> Optional[ExchangeConfig]:
        """获取交易所配置"""
        return self.session.query(ExchangeConfig).filter(
            ExchangeConfig.market_type == market_type,
            ExchangeConfig.is_active == True
        ).first()
    
    def fetch_realtime_data(self, symbol: Symbol) -> Optional[pd.DataFrame]:
        """获取实时行情数据"""
        try:
            if symbol.market_type == "加密货币":
                exchange_config = self.get_exchange_config("加密货币")
                if not exchange_config:
                    logger.warning(f"未配置加密货币交易所")
                    return None
                
                exchange_class = getattr(ccxt, exchange_config.exchange_type)
                exchange = exchange_class({
                    'apiKey': exchange_config.api_key,
                    'secret': exchange_config.api_secret,
                })
                if exchange_config.api_passphrase:
                    exchange.password = exchange_config.api_passphrase
                
                # 获取最近 100 根 K 线
                ohlcv = exchange.fetch_ohlcv(symbol.symbol, timeframe='1m', limit=100)
                if ohlcv:
                    df = pd.DataFrame(ohlcv, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
                    df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
                    return df
            
            elif symbol.market_type == "美股":
                # 使用 yfinance 获取实时数据
                import yfinance as yf
                ticker = yf.Ticker(symbol.symbol)
                df = ticker.history(period='5d', interval='1m')
                return df
            
            elif symbol.market_type == "A 股":
                # A 股实时数据需要特殊 API
                logger.info(f"A 股实时数据（模拟模式）: {symbol.symbol}")
                return None
            
        except Exception as e:
            logger.error(f"获取实时数据失败 {symbol.symbol}: {e}")
        
        return None
    
    def calculate_indicators(self, df: pd.DataFrame, strategy: Strategy) -> Dict:
        """计算技术指标"""
        params = strategy.parameters
        
        if strategy.strategy_type == "moving_average":
            short_period = params.get('short_period', 5)
            long_period = params.get('long_period', 20)
            
            df['short_ma'] = df['close'].rolling(window=short_period).mean()
            df['long_ma'] = df['close'].rolling(window=long_period).mean()
            
            current = df.iloc[-1]
            prev = df.iloc[-2] if len(df) > 1 else None
            
            return {
                'short_ma': current['short_ma'],
                'long_ma': current['long_ma'],
                'prev_short_ma': prev['short_ma'] if prev is not None else None,
                'prev_long_ma': prev['long_ma'] if prev is not None else None,
                'current_price': current['close'],
            }
        
        elif strategy.strategy_type == "momentum":
            lookback = params.get('lookback_period', 20)
            threshold = params.get('threshold', 0.03)
            
            df['momentum'] = df['close'].pct_change(lookback)
            current = df.iloc[-1]
            
            return {
                'momentum': current['momentum'],
                'current_price': current['close'],
                'threshold': threshold,
            }
        
        return {}
    
    def generate_signal(self, indicators: Dict, strategy: Strategy, current_position: Optional[Position]) -> str:
        """生成交易信号：buy, sell, hold"""
        if strategy.strategy_type == "moving_average":
            short_ma = indicators.get('short_ma')
            long_ma = indicators.get('long_ma')
            prev_short = indicators.get('prev_short_ma')
            prev_long = indicators.get('prev_long_ma')
            
            # 金叉买入
            if prev_short and prev_long:
                if prev_short <= prev_long and short_ma > long_ma:
                    return 'buy'
                # 死叉卖出
                elif prev_short >= prev_long and short_ma < long_ma:
                    return 'sell'
        
        elif strategy.strategy_type == "momentum":
            momentum = indicators.get('momentum', 0)
            threshold = indicators.get('threshold', 0.03)
            
            if momentum > threshold and not current_position:
                return 'buy'
            elif momentum < -threshold and current_position:
                return 'sell'
        
        return 'hold'
    
    def execute_trade(self, config: TradingConfig, symbol: Symbol, side: str, 
                     quantity: float, price: float, strategy: Strategy) -> Optional[Trade]:
        """执行交易"""
        try:
            # 计算总金额和手续费
            total_amount = Decimal(str(quantity)) * Decimal(str(price))
            commission_rate = Decimal('0.001')  # 0.1%
            commission = total_amount * commission_rate
            
            # 创建交易记录
            trade = Trade(
                strategy_id=strategy.id,
                config_id=config.id,
                symbol_id=symbol.id,
                trading_mode=config.trading_mode,
                side=side,
                quantity=quantity,
                price=price,
                commission=float(commission),
                total_amount=float(total_amount + commission),
                order_time=datetime.utcnow(),
                fill_time=datetime.utcnow(),
                status='completed',
                notes=f"自动交易 - {strategy.name}"
            )
            
            self.session.add(trade)
            
            # 更新持仓
            self.update_position(config, symbol, side, quantity, price)
            
            # 更新账户
            self.update_account(config, side, float(total_amount), float(commission))
            
            self.session.commit()
            self.session.refresh(trade)
            
            logger.info(f"交易执行成功：{side} {symbol.symbol} {quantity} @ {price}")
            return trade
            
        except Exception as e:
            logger.error(f"交易执行失败：{e}")
            self.session.rollback()
            return None
    
    def update_position(self, config: TradingConfig, symbol: Symbol, 
                       side: str, quantity: float, price: float):
        """更新持仓"""
        position = self.session.query(Position).filter(
            and_(
                Position.config_id == config.id,
                Position.symbol_id == symbol.id,
                Position.trading_mode == config.trading_mode
            )
        ).first()
        
        if not position:
            position = Position(
                config_id=config.id,
                symbol_id=symbol.id,
                trading_mode=config.trading_mode,
                quantity=0,
                avg_cost=0
            )
            self.session.add(position)
        
        if side == 'buy':
            # 买入：更新平均成本
            total_cost = float(position.quantity) * float(position.avg_cost) + quantity * price
            position.quantity += quantity
            position.avg_cost = total_cost / position.quantity if position.quantity > 0 else 0
        elif side == 'sell':
            # 卖出：减少持仓
            position.quantity = max(0, position.quantity - quantity)
        
        position.updated_at = datetime.utcnow()
    
    def update_account(self, config: TradingConfig, side: str, amount: float, commission: float):
        """更新账户资金"""
        account = self.session.query(Account).filter(
            and_(
                Account.config_id == config.id,
                Account.trading_mode == config.trading_mode
            )
        ).first()
        
        if not account:
            account = Account(
                config_id=config.id,
                trading_mode=config.trading_mode,
                initial_capital=float(config.initial_capital),
                available_cash=float(config.initial_capital),
                total_equity=float(config.initial_capital)
            )
            self.session.add(account)
        
        if side == 'buy':
            account.available_cash -= (amount + commission)
        elif side == 'sell':
            account.available_cash += (amount - commission)
        
        account.updated_at = datetime.utcnow()
    
    def monitor_and_trade(self, config: TradingConfig):
        """监控并执行交易"""
        try:
            strategy = self.session.query(Strategy).filter(
                Strategy.id == config.strategy_id
            ).first()
            
            if not strategy or not strategy.is_active:
                return
            
            # 获取策略关联的标的
            symbols = self.session.query(Symbol).filter(
                Symbol.market_type == strategy.market_type,
                Symbol.is_active == True
            ).limit(5).all()  # 限制最多监控 5 个标的
            
            for symbol in symbols:
                # 获取实时数据
                df = self.fetch_realtime_data(symbol)
                if df is None or len(df) < 30:
                    continue
                
                # 计算指标
                indicators = self.calculate_indicators(df, strategy)
                
                # 获取当前持仓
                current_position = self.session.query(Position).filter(
                    and_(
                        Position.config_id == config.id,
                        Position.symbol_id == symbol.id,
                        Position.trading_mode == config.trading_mode
                    )
                ).first()
                
                # 生成信号
                signal = self.generate_signal(indicators, strategy, current_position)
                
                if signal != 'hold':
                    current_price = indicators.get('current_price', df.iloc[-1]['close'])
                    
                    # 计算交易数量
                    position_size_pct = float(config.position_size_pct) / 100
                    available_cash = float(config.initial_capital) * position_size_pct
                    
                    if signal == 'buy':
                        quantity = available_cash / current_price * 0.95  # 使用 95% 资金
                        logger.info(f"买入信号：{symbol.symbol} 价格={current_price} 数量={quantity:.4f}")
                        self.execute_trade(config, symbol, 'buy', quantity, current_price, strategy)
                    
                    elif signal == 'sell' and current_position and current_position.quantity > 0:
                        quantity = current_position.quantity  # 全部卖出
                        logger.info(f"卖出信号：{symbol.symbol} 价格={current_price} 数量={quantity:.4f}")
                        self.execute_trade(config, symbol, 'sell', quantity, current_price, strategy)
        
        except Exception as e:
            logger.error(f"监控交易出错：{e}")
    
    def run(self, check_interval: int = 60):
        """运行交易引擎"""
        logger.info(f"交易引擎启动，检查间隔：{check_interval}秒")
        self.running = True
        
        while self.running:
            try:
                configs = self.get_active_configs()
                logger.info(f"当前活跃配置数：{len(configs)}")
                
                for config in configs:
                    if config.trading_mode == 'live':  # 只交易实盘模式
                        logger.info(f"执行交易策略：{config.strategy_id} 模式：{config.trading_mode}")
                        self.monitor_and_trade(config)
                
                logger.info(f"等待 {check_interval} 秒后进行下一轮检查...")
                time.sleep(check_interval)
                
            except KeyboardInterrupt:
                logger.info("收到停止信号")
                break
            except Exception as e:
                logger.error(f"交易引擎出错：{e}")
                time.sleep(check_interval)
        
        self.stop()
    
    def stop(self):
        """停止交易引擎"""
        self.running = False
        self.session.close()
        logger.info("交易引擎已停止")

def main():
    engine = TradingEngine()
    try:
        engine.run(check_interval=60)  # 每分钟检查一次
    except Exception as e:
        logger.error(f"服务异常：{e}")
        raise
    finally:
        engine.stop()

if __name__ == "__main__":
    main()
