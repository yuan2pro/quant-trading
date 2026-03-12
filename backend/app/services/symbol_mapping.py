"""
股票代码映射表
不同数据源的代码格式不同，需要映射转换
"""

# 股票代码映射
# 格式：{本地代码：{数据源代码}}
SYMBOL_MAPPINGS = {
    # A 股 - Tushare
    "600519.SH": {
        "tushare": "600519.SH",
        "akshare": "600519",
        "eastmoney": "SH600519"
    },
    "000858.SZ": {
        "tushare": "000858.SZ",
        "akshare": "000858",
        "eastmoney": "SZ000858"
    },
    
    # 美股 - Yahoo Finance
    "AAPL": {
        "yahoo": "AAPL",
        "alpha_vantage": "AAPL"
    },
    "NVDA": {
        "yahoo": "NVDA",
        "alpha_vantage": "NVDA"
    },
    "TSLA": {
        "yahoo": "TSLA",
        "alpha_vantage": "TSLA"
    },
    
    # 加密货币 - Binance
    "BTCUSDT": {
        "binance": "BTCUSDT",
        "okx": "BTC-USDT",
        "coingecko": "bitcoin"
    },
    "ETHUSDT": {
        "binance": "ETHUSDT",
        "okx": "ETH-USDT",
        "coingecko": "ethereum"
    }
}

def get_symbol_code(symbol_id: int, symbol_str: str, market_type: str, data_source: str) -> str:
    """
    获取数据源代码
    
    Args:
        symbol_id: 数据库中的标的 ID
        symbol_str: 标的代码字符串（如 600519.SH）
        market_type: 市场类型（A 股/美股/加密货币）
        data_source: 数据源名称（tushare/yahoo/binance 等）
    
    Returns:
        数据源代码字符串
    """
    # 先查映射表
    if symbol_str in SYMBOL_MAPPINGS:
        mapping = SYMBOL_MAPPINGS[symbol_str]
        if data_source in mapping:
            return mapping[data_source]
    
    # 如果没有映射，根据市场类型和数据源做格式转换
    if market_type == "A 股":
        if data_source == "tushare":
            # Tushare 需要.SZ 或.SH 后缀
            if not symbol_str.endswith('.SZ') and not symbol_str.endswith('.SH'):
                if symbol_str.startswith('6'):
                    return f"{symbol_str}.SH"
                else:
                    return f"{symbol_str}.SZ"
            return symbol_str
        elif data_source == "akshare":
            # AKShare 不需要后缀
            return symbol_str.replace('.SZ', '').replace('.SH', '')
    
    elif market_type == "美股":
        # 美股代码通常直接使用
        return symbol_str.upper()
    
    elif market_type == "加密货币":
        # 加密货币需要 USDT 后缀
        if not symbol_str.endswith('USDT'):
            return f"{symbol_str}USDT"
        return symbol_str.upper()
    
    # 默认返回原代码
    return symbol_str


def get_market_prefix(symbol_code: str) -> str:
    """根据股票代码获取市场前缀"""
    if symbol_code.startswith('6'):
        return "SH"
    elif symbol_code.startswith('0') or symbol_code.startswith('3'):
        return "SZ"
    return ""


# 市场交易时间配置
MARKET_HOURS = {
    "A 股": {
        "open": "09:30",
        "close": "15:00",
        "break_start": "11:30",
        "break_end": "13:00",
        "timezone": "Asia/Shanghai"
    },
    "美股": {
        "open": "09:30",
        "close": "16:00",
        "timezone": "America/New_York"
    },
    "加密货币": {
        "open": "00:00",
        "close": "23:59",
        "timezone": "UTC"  # 7x24 小时交易
    }
}


def is_market_open(market_type: str) -> bool:
    """
    判断市场是否开盘
    
    Args:
        market_type: 市场类型
    
    Returns:
        是否开盘
    """
    from datetime import datetime
    import pytz
    
    if market_type not in MARKET_HOURS:
        return False
    
    hours = MARKET_HOURS[market_type]
    tz = pytz.timezone(hours['timezone'])
    now = datetime.now(tz)
    
    # 加密货币 7x24 小时交易
    if market_type == "加密货币":
        return True
    
    # 周末休市
    if now.weekday() >= 5:
        return False
    
    current_time = now.strftime('%H:%M')
    
    # A 股有午休
    if market_type == "A 股":
        if current_time < hours['open'] or current_time >= hours['close']:
            return False
        if hours['break_start'] <= current_time < hours['break_end']:
            return False
        return True
    else:
        return hours['open'] <= current_time < hours['close']
