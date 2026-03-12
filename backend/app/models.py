"""
数据库模型定义
"""
from sqlalchemy import Column, Integer, String, DateTime, Boolean, Numeric, Text, ForeignKey, UniqueConstraint, Index
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True)
    username = Column(String(50), unique=True, nullable=False)
    email = Column(String(100))
    created_at = Column(DateTime, default=datetime.utcnow)

class Strategy(Base):
    __tablename__ = "strategies"
    
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False)
    description = Column(Text)
    market_type = Column(String(20), nullable=False)  # A 股，美股，加密货币
    strategy_type = Column(String(50), nullable=False)
    parameters = Column(JSONB, default={})
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    trades = relationship("Trade", back_populates="strategy")
    configs = relationship("TradingConfig", back_populates="strategy")
    backtest_results = relationship("BacktestResult", back_populates="strategy")

class TradingConfig(Base):
    __tablename__ = "trading_configs"
    
    id = Column(Integer, primary_key=True)
    strategy_id = Column(Integer, ForeignKey("strategies.id"))
    trading_mode = Column(String(20), nullable=False, default="simulation")
    initial_capital = Column(Numeric(20, 8), nullable=False, default=100000)
    position_size_pct = Column(Numeric(5, 2), default=10)
    stop_loss_pct = Column(Numeric(5, 2))
    take_profit_pct = Column(Numeric(5, 2))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    strategy = relationship("Strategy", back_populates="configs")
    trades = relationship("Trade", back_populates="config")
    positions = relationship("Position", back_populates="config")
    account = relationship("Account", back_populates="config", uselist=False)

class Symbol(Base):
    __tablename__ = "symbols"
    
    id = Column(Integer, primary_key=True)
    symbol = Column(String(20), nullable=False)
    name = Column(String(100))
    market_type = Column(String(20), nullable=False)
    exchange = Column(String(50))
    currency = Column(String(10), default="CNY")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    __table_args__ = (
        UniqueConstraint('symbol', 'market_type', name='uq_symbol_market'),
    )
    
    ohlcv_data = relationship("OHLCVData", back_populates="symbol")
    trades = relationship("Trade", back_populates="symbol")
    positions = relationship("Position", back_populates="symbol")

class OHLCVData(Base):
    __tablename__ = "ohlcv_data"
    
    id = Column(Integer, primary_key=True)
    symbol_id = Column(Integer, ForeignKey("symbols.id"))
    timestamp = Column(DateTime, nullable=False)
    open = Column(Numeric(20, 8), nullable=False)
    high = Column(Numeric(20, 8), nullable=False)
    low = Column(Numeric(20, 8), nullable=False)
    close = Column(Numeric(20, 8), nullable=False)
    volume = Column(Numeric(30, 8), default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    symbol = relationship("Symbol", back_populates="ohlcv_data")
    
    __table_args__ = (
        UniqueConstraint('symbol_id', 'timestamp', name='uq_symbol_time'),
        Index('idx_ohlcv_symbol_time', 'symbol_id', 'timestamp', postgresql_using='btree'),
    )

class Trade(Base):
    __tablename__ = "trades"
    
    id = Column(Integer, primary_key=True)
    strategy_id = Column(Integer, ForeignKey("strategies.id"))
    config_id = Column(Integer, ForeignKey("trading_configs.id"))
    symbol_id = Column(Integer, ForeignKey("symbols.id"))
    trading_mode = Column(String(20), nullable=False)
    side = Column(String(10), nullable=False)
    quantity = Column(Numeric(30, 8), nullable=False)
    price = Column(Numeric(20, 8), nullable=False)
    commission = Column(Numeric(20, 8), default=0)
    total_amount = Column(Numeric(20, 8), nullable=False)
    pnl = Column(Numeric(20, 8), default=0)
    status = Column(String(20), default="completed")
    order_time = Column(DateTime, nullable=False)
    fill_time = Column(DateTime)
    notes = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    strategy = relationship("Strategy", back_populates="trades")
    config = relationship("TradingConfig", back_populates="trades")
    symbol = relationship("Symbol", back_populates="trades")

class Position(Base):
    __tablename__ = "positions"
    
    id = Column(Integer, primary_key=True)
    config_id = Column(Integer, ForeignKey("trading_configs.id"))
    symbol_id = Column(Integer, ForeignKey("symbols.id"))
    trading_mode = Column(String(20), nullable=False)
    quantity = Column(Numeric(30, 8), nullable=False, default=0)
    avg_cost = Column(Numeric(20, 8), nullable=False, default=0)
    current_price = Column(Numeric(20, 8))
    unrealized_pnl = Column(Numeric(20, 8), default=0)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    config = relationship("TradingConfig", back_populates="positions")
    symbol = relationship("Symbol", back_populates="positions")
    
    __table_args__ = (
        UniqueConstraint('config_id', 'symbol_id', 'trading_mode', name='uq_position'),
    )

class Account(Base):
    __tablename__ = "accounts"
    
    id = Column(Integer, primary_key=True)
    config_id = Column(Integer, ForeignKey("trading_configs.id"), unique=True)
    trading_mode = Column(String(20), nullable=False)
    initial_capital = Column(Numeric(20, 8), nullable=False)
    available_cash = Column(Numeric(20, 8), nullable=False)
    total_equity = Column(Numeric(20, 8), nullable=False)
    unrealized_pnl = Column(Numeric(20, 8), default=0)
    realized_pnl = Column(Numeric(20, 8), default=0)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    config = relationship("TradingConfig", back_populates="account")

class BacktestResult(Base):
    __tablename__ = "backtest_results"
    
    id = Column(Integer, primary_key=True)
    strategy_id = Column(Integer, ForeignKey("strategies.id"))
    symbol_id = Column(Integer, ForeignKey("symbols.id"))
    start_date = Column(DateTime, nullable=False)
    end_date = Column(DateTime, nullable=False)
    initial_capital = Column(Numeric(20, 8), nullable=False)
    final_capital = Column(Numeric(20, 8), nullable=False)
    total_return_pct = Column(Numeric(10, 4), nullable=False)
    annual_return_pct = Column(Numeric(10, 4))
    sharpe_ratio = Column(Numeric(10, 4))
    max_drawdown_pct = Column(Numeric(10, 4))
    win_rate_pct = Column(Numeric(10, 4))
    total_trades = Column(Integer, default=0)
    winning_trades = Column(Integer, default=0)
    losing_trades = Column(Integer, default=0)
    trade_details = Column(JSONB)
    equity_curve = Column(JSONB)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    strategy = relationship("Strategy", back_populates="backtest_results")

class SystemLog(Base):
    __tablename__ = "system_logs"
    
    id = Column(Integer, primary_key=True)
    level = Column(String(20), default="INFO")
    module = Column(String(50))
    message = Column(Text, nullable=False)
    details = Column(JSONB)
    created_at = Column(DateTime, default=datetime.utcnow)

class ExchangeConfig(Base):
    __tablename__ = "exchange_configs"
    
    id = Column(Integer, primary_key=True)
    name = Column(String(50), nullable=False)
    exchange_type = Column(String(20), nullable=False)
    market_type = Column(String(20), nullable=False)
    trading_mode = Column(String(20), nullable=False, default="simulation")
    api_key = Column(String(500))
    api_secret = Column(String(500))
    api_passphrase = Column(String(500))
    account_id = Column(String(200))
    additional_config = Column(JSONB, default={})
    is_active = Column(Boolean, default=True)
    last_test_time = Column(DateTime)
    last_test_status = Column(String(50))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class SymbolMonitor(Base):
    """监控标的配置 - 支持一只股票多个策略叠加"""
    __tablename__ = "symbol_monitors"
    
    id = Column(Integer, primary_key=True)
    symbol_id = Column(Integer, ForeignKey("symbols.id"), nullable=False)
    strategy_id = Column(Integer, ForeignKey("strategies.id"), nullable=False)
    config_id = Column(Integer, ForeignKey("trading_configs.id"), nullable=False)
    is_active = Column(Boolean, default=True)
    priority = Column(Integer, default=0)  # 策略优先级
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # 关系
    symbol = relationship("Symbol", backref="monitors")
    strategy = relationship("Strategy", backref="symbol_monitors")
    config = relationship("TradingConfig", backref="symbol_monitors")
    
    __table_args__ = (
        UniqueConstraint('symbol_id', 'strategy_id', name='uq_symbol_strategy'),
    )

class NotificationConfig(Base):
    """通知配置 - 支持多种通知渠道"""
    __tablename__ = "notification_configs"
    
    id = Column(Integer, primary_key=True)
    name = Column(String(100), nullable=False)
    channel_type = Column(String(50), nullable=False)
    config_data = Column(JSONB, default={})
    is_active = Column(Boolean, default=True)
    retry_count = Column(Integer, default=3)
    retry_interval = Column(Integer, default=60)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class DataSourceConfig(Base):
    """数据源配置 - 支持多市场数据源"""
    __tablename__ = "data_source_configs"
    
    id = Column(Integer, primary_key=True)
    market_type = Column(String(20), nullable=False)
    source_name = Column(String(50), nullable=False)
    config_data = Column(JSONB, default={})
    is_active = Column(Boolean, default=True)
    priority = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class AIConfigModel(Base):
    """AI 配置 - 支持多个 AI 服务商"""
    __tablename__ = "ai_configs"
    
    id = Column(Integer, primary_key=True)
    provider = Column(String(50), nullable=False)  # openai, anthropic, azure, bailian, etc.
    name = Column(String(100), nullable=False)
    config_data = Column(JSONB, default={})  # 存储 API Key, Base URL 等
    is_active = Column(Boolean, default=True)
    is_default = Column(Boolean, default=False)  # 是否为默认服务商
    priority = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
