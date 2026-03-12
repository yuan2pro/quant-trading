"""
策略引擎 - 生成交易信号
支持多种策略类型
"""
import logging
from typing import Dict, List, Optional, Any
from datetime import datetime
import json

logger = logging.getLogger(__name__)


class StrategyBase:
    """策略基类"""
    
    def __init__(self, parameters: Dict[str, Any]):
        self.parameters = parameters
        self.name = self.__class__.__name__
    
    def generate_signal(self, price_data: List[Dict], current_price: float) -> Optional[str]:
        """
        生成交易信号
        
        Args:
            price_data: 历史价格数据列表
            current_price: 当前价格
        
        Returns:
            'buy' | 'sell' | 'hold' | None
        """
        raise NotImplementedError
    
    def get_required_data_count(self) -> int:
        """获取需要的数据数量"""
        return 20


class MovingAverageStrategy(StrategyBase):
    """双均线策略"""
    
    def __init__(self, parameters: Dict[str, Any]):
        super().__init__(parameters)
        self.short_period = parameters.get('short_period', 5)
        self.long_period = parameters.get('long_period', 20)
    
    def generate_signal(self, price_data: List[Dict], current_price: float) -> Optional[str]:
        if len(price_data) < self.long_period:
            return None
        
        # 计算短期均线
        short_ma = sum(d['close'] for d in price_data[-self.short_period:]) / self.short_period
        
        # 计算长期均线
        long_ma = sum(d['close'] for d in price_data[-self.long_period:]) / self.long_period
        
        # 金叉买入
        if short_ma > long_ma * 1.01:  # 短期均线高于长期 1%
            logger.info(f"📈 金叉信号：MA{self.short_period}={short_ma:.2f} > MA{self.long_period}={long_ma:.2f}")
            return 'buy'
        
        # 死叉卖出
        elif short_ma < long_ma * 0.99:  # 短期均线低于长期 1%
            logger.info(f"📉 死叉信号：MA{self.short_period}={short_ma:.2f} < MA{self.long_period}={long_ma:.2f}")
            return 'sell'
        
        return 'hold'
    
    def get_required_data_count(self) -> int:
        return self.long_period


class MomentumStrategy(StrategyBase):
    """动量策略"""
    
    def __init__(self, parameters: Dict[str, Any]):
        super().__init__(parameters)
        self.lookback_period = parameters.get('lookback_period', 20)
        self.momentum_threshold = parameters.get('momentum_threshold', 5)
    
    def generate_signal(self, price_data: List[Dict], current_price: float) -> Optional[str]:
        if len(price_data) < self.lookback_period:
            return None
        
        # 计算动量（N 天涨幅）
        old_price = price_data[-self.lookback_period]['close']
        momentum = (current_price - old_price) / old_price * 100
        
        if momentum > self.momentum_threshold:
            logger.info(f"🚀 动量信号：{momentum:.2f}% > {self.momentum_threshold}%")
            return 'buy'
        elif momentum < -self.momentum_threshold:
            logger.info(f"📉 动量信号：{momentum:.2f}% < -{self.momentum_threshold}%")
            return 'sell'
        
        return 'hold'
    
    def get_required_data_count(self) -> int:
        return self.lookback_period


class GridTradingStrategy(StrategyBase):
    """网格交易策略"""
    
    def __init__(self, parameters: Dict[str, Any]):
        super().__init__(parameters)
        self.grid_size = parameters.get('grid_size', 10)
        self.grid_spacing_pct = parameters.get('grid_spacing_pct', 2)
        self.upper_price = parameters.get('upper_price', 100)
        self.lower_price = parameters.get('lower_price', 80)
    
    def generate_signal(self, price_data: List[Dict], current_price: float) -> Optional[str]:
        if not price_data:
            return None
        
        # 简单实现：低于下轨买入，高于上轨卖出
        if current_price <= self.lower_price:
            logger.info(f"📈 网格买入：{current_price:.2f} <= {self.lower_price:.2f}")
            return 'buy'
        elif current_price >= self.upper_price:
            logger.info(f"📉 网格卖出：{current_price:.2f} >= {self.upper_price:.2f}")
            return 'sell'
        
        return 'hold'
    
    def get_required_data_count(self) -> int:
        return 1


def create_strategy(strategy_type: str, parameters: Dict[str, Any]) -> Optional[StrategyBase]:
    """工厂方法 - 创建策略实例"""
    strategies = {
        'moving_average': MovingAverageStrategy,
        'momentum': MomentumStrategy,
        'grid': GridTradingStrategy,
    }
    
    if strategy_type not in strategies:
        logger.error(f"不支持的策略类型：{strategy_type}")
        return None
    
    return strategies[strategy_type](parameters)
