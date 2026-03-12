-- 量化交易系统数据库初始化脚本

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 策略表
CREATE TABLE IF NOT EXISTS strategies (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    market_type VARCHAR(20) NOT NULL,  -- A 股，美股，加密货币
    strategy_type VARCHAR(50) NOT NULL,  -- 均线，动量，网格等
    parameters JSONB NOT NULL DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 交易配置表
CREATE TABLE IF NOT EXISTS trading_configs (
    id SERIAL PRIMARY KEY,
    strategy_id INTEGER REFERENCES strategies(id),
    trading_mode VARCHAR(20) NOT NULL DEFAULT 'simulation',  -- simulation 或 live
    initial_capital DECIMAL(20, 8) NOT NULL DEFAULT 100000,
    position_size_pct DECIMAL(5, 2) DEFAULT 10,  -- 单次持仓百分比
    stop_loss_pct DECIMAL(5, 2),  -- 止损百分比
    take_profit_pct DECIMAL(5, 2),  -- 止盈百分比
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 股票/资产表
CREATE TABLE IF NOT EXISTS symbols (
    id SERIAL PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL,
    name VARCHAR(100),
    market_type VARCHAR(20) NOT NULL,  -- A 股，美股，加密货币
    exchange VARCHAR(50),
    currency VARCHAR(10) DEFAULT 'CNY',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol, market_type)
);

-- OHLCV 行情数据表
CREATE TABLE IF NOT EXISTS ohlcv_data (
    id SERIAL PRIMARY KEY,
    symbol_id INTEGER REFERENCES symbols(id),
    timestamp TIMESTAMP NOT NULL,
    open DECIMAL(20, 8) NOT NULL,
    high DECIMAL(20, 8) NOT NULL,
    low DECIMAL(20, 8) NOT NULL,
    close DECIMAL(20, 8) NOT NULL,
    volume DECIMAL(30, 8) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(symbol_id, timestamp)
);

-- 创建索引加速查询
CREATE INDEX IF NOT EXISTS idx_ohlcv_symbol_time ON ohlcv_data(symbol_id, timestamp DESC);

-- 模拟/实盘交易记录表
CREATE TABLE IF NOT EXISTS trades (
    id SERIAL PRIMARY KEY,
    strategy_id INTEGER REFERENCES strategies(id),
    config_id INTEGER REFERENCES trading_configs(id),
    symbol_id INTEGER REFERENCES symbols(id),
    trading_mode VARCHAR(20) NOT NULL,  -- simulation 或 live
    side VARCHAR(10) NOT NULL,  -- buy 或 sell
    quantity DECIMAL(30, 8) NOT NULL,
    price DECIMAL(20, 8) NOT NULL,
    commission DECIMAL(20, 8) DEFAULT 0,
    total_amount DECIMAL(20, 8) NOT NULL,
    pnl DECIMAL(20, 8) DEFAULT 0,  -- 已实现盈亏
    status VARCHAR(20) DEFAULT 'completed',  -- pending, completed, cancelled
    order_time TIMESTAMP NOT NULL,
    fill_time TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 持仓表
CREATE TABLE IF NOT EXISTS positions (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES trading_configs(id),
    symbol_id INTEGER REFERENCES symbols(id),
    trading_mode VARCHAR(20) NOT NULL,
    quantity DECIMAL(30, 8) NOT NULL DEFAULT 0,
    avg_cost DECIMAL(20, 8) NOT NULL DEFAULT 0,
    current_price DECIMAL(20, 8),
    unrealized_pnl DECIMAL(20, 8) DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, symbol_id, trading_mode)
);

-- 账户资金表
CREATE TABLE IF NOT EXISTS accounts (
    id SERIAL PRIMARY KEY,
    config_id INTEGER REFERENCES trading_configs(id),
    trading_mode VARCHAR(20) NOT NULL,
    initial_capital DECIMAL(20, 8) NOT NULL,
    available_cash DECIMAL(20, 8) NOT NULL,
    total_equity DECIMAL(20, 8) NOT NULL,
    unrealized_pnl DECIMAL(20, 8) DEFAULT 0,
    realized_pnl DECIMAL(20, 8) DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(config_id, trading_mode)
);

-- 回测结果表
CREATE TABLE IF NOT EXISTS backtest_results (
    id SERIAL PRIMARY KEY,
    strategy_id INTEGER REFERENCES strategies(id),
    symbol_id INTEGER REFERENCES symbols(id),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    initial_capital DECIMAL(20, 8) NOT NULL,
    final_capital DECIMAL(20, 8) NOT NULL,
    total_return_pct DECIMAL(10, 4) NOT NULL,
    annual_return_pct DECIMAL(10, 4),
    sharpe_ratio DECIMAL(10, 4),
    max_drawdown_pct DECIMAL(10, 4),
    win_rate_pct DECIMAL(10, 4),
    total_trades INTEGER DEFAULT 0,
    winning_trades INTEGER DEFAULT 0,
    losing_trades INTEGER DEFAULT 0,
    trade_details JSONB,  -- 详细交易记录
    equity_curve JSONB,   -- 资金曲线
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 交易所 API 配置表
CREATE TABLE IF NOT EXISTS exchange_configs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,  -- 交易所名称
    exchange_type VARCHAR(20) NOT NULL,  -- okx, binance, ib, eastmoney, huatai, huabao
    market_type VARCHAR(20) NOT NULL,  -- 加密货币，美股，A 股，港股
    trading_mode VARCHAR(20) NOT NULL DEFAULT 'simulation',  -- simulation 或 live
    api_key VARCHAR(500),
    api_secret VARCHAR(500),
    api_passphrase VARCHAR(500),  -- OKX 等需要
    account_id VARCHAR(200),
    additional_config JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    last_test_time TIMESTAMP,
    last_test_status VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 系统日志表
CREATE TABLE IF NOT EXISTS system_logs (
    id SERIAL PRIMARY KEY,
    level VARCHAR(20) DEFAULT 'INFO',
    module VARCHAR(50),
    message TEXT NOT NULL,
    details JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 插入默认数据
INSERT INTO users (username, email) VALUES ('admin', 'admin@quant.local')
ON CONFLICT (username) DO NOTHING;

-- 插入示例策略
INSERT INTO strategies (name, description, market_type, strategy_type, parameters) VALUES
('双均线策略', '基于短期和长期均线交叉的交易策略', 'A 股', 'moving_average', 
 '{"short_period": 5, "long_period": 20, "stop_loss": 0.05, "take_profit": 0.15}'::jsonb),
('动量策略', '基于价格动量的突破策略', '美股', 'momentum', 
 '{"lookback_period": 20, "threshold": 0.03, "hold_period": 5}'::jsonb),
('网格交易', '加密货币网格自动交易', '加密货币', 'grid', 
 '{"grid_levels": 10, "price_range_pct": 0.2, "order_size": 0.01}'::jsonb)
ON CONFLICT DO NOTHING;

-- 插入示例交易配置
INSERT INTO trading_configs (strategy_id, trading_mode, initial_capital, position_size_pct, stop_loss_pct, take_profit_pct)
SELECT 1, 'simulation', 100000, 20, 5, 15
WHERE NOT EXISTS (SELECT 1 FROM trading_configs WHERE strategy_id = 1 AND trading_mode = 'simulation');

INSERT INTO trading_configs (strategy_id, trading_mode, initial_capital, position_size_pct, stop_loss_pct, take_profit_pct)
SELECT 1, 'live', 100000, 20, 5, 15
WHERE NOT EXISTS (SELECT 1 FROM trading_configs WHERE strategy_id = 1 AND trading_mode = 'live');
