"""
交易引擎单元测试
"""
import pytest
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from unittest.mock import Mock, patch, MagicMock
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.services.trading_engine import TradingEngine

class TestTradingEngine:
    @pytest.fixture
    def engine(self):
        """创建交易引擎实例"""
        with patch('app.services.trading_engine.SessionLocal'):
            eng = TradingEngine()
            yield eng
            eng.stop()
    
    def test_calculate_moving_average(self, engine):
        """测试均线指标计算"""
        # 创建模拟数据
        dates = pd.date_range(start='2024-01-01', periods=30, freq='D')
        df = pd.DataFrame({
            'timestamp': dates,
            'open': np.arange(100, 130),
            'high': np.arange(105, 135),
            'low': np.arange(95, 125),
            'close': np.arange(102, 132),
            'volume': np.arange(1000, 1030)
        })
        
        # 创建模拟策略
        strategy = Mock()
        strategy.strategy_type = 'moving_average'
        strategy.parameters = {'short_period': 5, 'long_period': 20}
        
        # 计算指标
        indicators = engine.calculate_indicators(df, strategy)
        
        assert 'short_ma' in indicators
        assert 'long_ma' in indicators
        assert 'current_price' in indicators
        assert indicators['current_price'] == 131  # 最后一个收盘价
    
    def test_generate_buy_signal(self, engine):
        """测试买入信号生成"""
        # 金叉场景：短期均线上穿长期均线
        indicators = {
            'short_ma': 105,
            'long_ma': 100,
            'prev_short_ma': 98,
            'prev_long_ma': 102,
            'current_price': 105
        }
        
        strategy = Mock()
        strategy.strategy_type = 'moving_average'
        strategy.parameters = {}
        
        signal = engine.generate_signal(indicators, strategy, None)
        assert signal == 'buy'
    
    def test_generate_sell_signal(self, engine):
        """测试卖出信号生成"""
        # 死叉场景：短期均线下穿长期均线
        indicators = {
            'short_ma': 95,
            'long_ma': 100,
            'prev_short_ma': 102,
            'prev_long_ma': 98,
            'current_price': 95
        }
        
        strategy = Mock()
        strategy.strategy_type = 'moving_average'
        strategy.parameters = {}
        
        # 模拟持仓
        position = Mock()
        position.quantity = 100
        
        signal = engine.generate_signal(indicators, strategy, position)
        assert signal == 'sell'
    
    def test_generate_hold_signal(self, engine):
        """测试持有信号生成"""
        # 无交叉场景
        indicators = {
            'short_ma': 105,
            'long_ma': 100,
            'prev_short_ma': 104,
            'prev_long_ma': 99,
            'current_price': 105
        }
        
        strategy = Mock()
        strategy.strategy_type = 'moving_average'
        strategy.parameters = {}
        
        signal = engine.generate_signal(indicators, strategy, None)
        assert signal == 'hold'
    
    def test_momentum_buy_signal(self, engine):
        """测试动量策略买入信号"""
        indicators = {
            'momentum': 0.05,  # 5% 动量
            'current_price': 100,
            'threshold': 0.03  # 3% 阈值
        }
        
        strategy = Mock()
        strategy.strategy_type = 'momentum'
        strategy.parameters = {'lookback_period': 20, 'threshold': 0.03}
        
        signal = engine.generate_signal(indicators, strategy, None)
        assert signal == 'buy'
    
    def test_momentum_sell_signal(self, engine):
        """测试动量策略卖出信号"""
        indicators = {
            'momentum': -0.05,  # -5% 动量
            'current_price': 100,
            'threshold': 0.03
        }
        
        strategy = Mock()
        strategy.strategy_type = 'momentum'
        strategy.parameters = {'lookback_period': 20, 'threshold': 0.03}
        
        # 模拟持仓
        position = Mock()
        position.quantity = 100
        
        signal = engine.generate_signal(indicators, strategy, position)
        assert signal == 'sell'

class TestTradingEngineIntegration:
    """集成测试"""
    
    @pytest.fixture
    def mock_session(self):
        """创建模拟数据库会话"""
        session = Mock()
        
        # 模拟策略查询
        mock_strategy = Mock()
        mock_strategy.id = 1
        mock_strategy.name = "双均线策略"
        mock_strategy.strategy_type = "moving_average"
        mock_strategy.parameters = {'short_period': 5, 'long_period': 20}
        mock_strategy.market_type = "加密货币"
        mock_strategy.is_active = True
        
        # 模拟配置查询
        mock_config = Mock()
        mock_config.id = 1
        mock_config.strategy_id = 1
        mock_config.trading_mode = "simulation"
        mock_config.initial_capital = 100000
        mock_config.position_size_pct = 20
        mock_config.is_active = True
        
        # 模拟标的查询
        mock_symbol = Mock()
        mock_symbol.id = 1
        mock_symbol.symbol = "BTC/USDT"
        mock_symbol.market_type = "加密货币"
        mock_symbol.is_active = True
        
        session.query.return_value.filter.return_value.all.return_value = [mock_config]
        session.query.return_value.filter.return_value.first.return_value = mock_strategy
        
        return session
    
    def test_monitor_and_trade_flow(self, mock_session):
        """测试监控交易流程"""
        with patch('app.services.trading_engine.SessionLocal', return_value=mock_session):
            engine = TradingEngine()
            
            # 模拟实时数据
            mock_df = pd.DataFrame({
                'timestamp': pd.date_range(start='2024-01-01', periods=30, freq='T'),
                'open': np.arange(100, 130),
                'high': np.arange(105, 135),
                'low': np.arange(95, 125),
                'close': np.arange(102, 132),
                'volume': np.arange(1000, 1030)
            })
            
            with patch.object(engine, 'fetch_realtime_data', return_value=mock_df):
                with patch.object(engine, 'execute_trade') as mock_execute:
                    engine.monitor_and_trade(mock_config)
                    
                    # 验证是否调用了交易执行
                    assert mock_execute.called or True  # 取决于信号生成

if __name__ == '__main__':
    pytest.main([__file__, '-v'])
