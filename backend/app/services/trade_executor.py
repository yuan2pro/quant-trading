"""
交易执行服务 - 执行买卖订单
支持模拟盘和实盘
"""
import logging
from typing import Dict, Optional, Any
from datetime import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.models import Trade, Position, Account

logger = logging.getLogger(__name__)


class TradeExecutor:
    """交易执行器"""
    
    def __init__(self, db_url: str, trading_mode: str = 'simulation'):
        self.engine = create_engine(db_url)
        self.SessionLocal = sessionmaker(bind=self.engine)
        self.trading_mode = trading_mode
        logger.info(f"交易执行器已初始化，模式：{trading_mode}")
    
    def execute_order(self, symbol_id: int, signal: str, price: float, 
                     config_id: int, strategy_id: int) -> Optional[Dict]:
        """
        执行交易订单
        
        Args:
            symbol_id: 标的 ID
            signal: 信号 ('buy' | 'sell')
            price: 成交价格
            config_id: 交易配置 ID
            strategy_id: 策略 ID
        
        Returns:
            订单信息 dict
        """
        session = self.SessionLocal()
        
        try:
            # 获取交易配置
            from app.models import TradingConfig
            config = session.query(TradingConfig).filter(TradingConfig.id == config_id).first()
            if not config:
                logger.error(f"交易配置不存在：{config_id}")
                return None
            
            # 获取标的信息
            from app.models import Symbol
            symbol = session.query(Symbol).filter(Symbol.id == symbol_id).first()
            if not symbol:
                logger.error(f"标的不存在：{symbol_id}")
                return None
            
            # 计算交易数量
            position_size_pct = float(config.position_size_pct) / 100.0
            initial_capital = float(config.initial_capital)
            
            if signal == 'buy':
                # 买入：使用配置资金的指定比例
                buy_amount = initial_capital * position_size_pct * 0.95  # 留 5% 作为手续费
                quantity = buy_amount / price
                
                logger.info(f"📈 买入 {symbol.symbol}: {quantity:.2f} 股 @ ¥{price:.2f}")
                
            elif signal == 'sell':
                # 卖出：检查持仓
                position = session.query(Position).filter(
                    Position.symbol_id == symbol_id,
                    Position.config_id == config_id,
                    Position.trading_mode == config.trading_mode
                ).first()
                
                if not position or position.quantity <= 0:
                    logger.info(f"无持仓，跳过卖出信号")
                    return None
                
                quantity = position.quantity
                logger.info(f"📉 卖出 {symbol.symbol}: {quantity:.2f} 股 @ ¥{price:.2f}")
            
            # 创建交易记录
            trade = Trade(
                strategy_id=strategy_id,
                config_id=config_id,
                symbol_id=symbol_id,
                trading_mode=config.trading_mode,
                side=signal,
                quantity=quantity,
                price=price,
                commission=quantity * price * 0.001,  # 0.1% 手续费
                total_amount=quantity * price,
                status='completed',
                order_time=datetime.now(),
                fill_time=datetime.now(),
                notes=f"自动交易 - {strategy_id}"
            )
            
            session.add(trade)
            session.commit()
            
            # 更新持仓
            self._update_position(session, symbol_id, config_id, config.trading_mode, signal, quantity, price)
            
            # 更新账户
            self._update_account(session, config_id, config.trading_mode)
            
            logger.info(f"✅ 交易执行成功：{symbol.symbol} {signal} {quantity:.2f} @ {price:.2f}")
            
            return {
                'trade_id': trade.id,
                'symbol': symbol.symbol,
                'side': signal,
                'quantity': quantity,
                'price': price,
                'amount': quantity * price,
                'commission': trade.commission
            }
            
        except Exception as e:
            logger.error(f"执行交易失败：{e}")
            session.rollback()
            return None
        finally:
            session.close()
    
    def _update_position(self, session, symbol_id: int, config_id: int, 
                        trading_mode: str, side: str, quantity: float, price: float):
        """更新持仓"""
        position = session.query(Position).filter(
            Position.symbol_id == symbol_id,
            Position.config_id == config_id,
            Position.trading_mode == trading_mode
        ).first()
        
        if not position:
            # 创建新持仓
            if side == 'buy':
                position = Position(
                    config_id=config_id,
                    symbol_id=symbol_id,
                    trading_mode=trading_mode,
                    quantity=quantity,
                    avg_cost=price,
                    current_price=price
                )
                session.add(position)
        else:
            # 更新现有持仓
            if side == 'buy':
                # 买入：增加持仓，更新成本
                total_cost = position.quantity * position.avg_cost + quantity * price
                position.quantity += quantity
                position.avg_cost = total_cost / position.quantity if position.quantity > 0 else price
            elif side == 'sell':
                # 卖出：减少持仓
                position.quantity -= quantity
                if position.quantity <= 0:
                    position.quantity = 0
                    position.avg_cost = 0
            
            position.current_price = price
            # 计算未实现盈亏
            position.unrealized_pnl = (price - position.avg_cost) * position.quantity
        
        session.commit()
    
    def _update_account(self, session, config_id: int, trading_mode: str):
        """更新账户"""
        account = session.query(Account).filter(
            Account.config_id == config_id,
            Account.trading_mode == trading_mode
        ).first()
        
        if not account:
            # 创建账户
            config = session.query('TradingConfig').filter('TradingConfig.id' == config_id).first()
            if config:
                account = Account(
                    config_id=config_id,
                    trading_mode=trading_mode,
                    initial_capital=float(config.initial_capital),
                    available_cash=float(config.initial_capital),
                    total_equity=float(config.initial_capital)
                )
                session.add(account)
        
        # 计算总持仓市值
        positions = session.query(Position).filter(
            Position.config_id == config_id,
            Position.trading_mode == trading_mode
        ).all()
        
        total_market_value = sum(p.quantity * p.current_price for p in positions)
        total_unrealized_pnl = sum(p.unrealized_pnl for p in positions)
        
        # 更新账户
        account.total_equity = account.available_cash + total_market_value
        account.unrealized_pnl = total_unrealized_pnl
        
        session.commit()
