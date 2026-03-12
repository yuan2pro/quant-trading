"""
数据源服务 - 统一的数据获取接口
支持多个数据源，自动根据市场类型选择
"""
import logging
from datetime import datetime, timedelta
from typing import List, Dict, Optional, Any
import requests
import time

logger = logging.getLogger(__name__)

class DataSourceBase:
    """数据源基类"""
    
    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.name = self.__class__.__name__
    
    def get_price(self, symbol_code: str) -> Optional[Dict]:
        """获取实时价格"""
        raise NotImplementedError
    
    def get_history(self, symbol_code: str, start_date: str, end_date: str) -> List[Dict]:
        """获取历史数据"""
        raise NotImplementedError
    
    def test_connection(self) -> bool:
        """测试连接"""
        try:
            return self.get_price("TEST") is not None
        except:
            return False


class TushareDataSource(DataSourceBase):
    """Tushare 数据源 - A 股"""
    
    def __init__(self, config: Dict[str, Any]):
        super().__init__(config)
        self.token = config.get('token', '')
        self.base_url = config.get('base_url', 'http://api.tushare.pro')
    
    def _request(self, api_name: str, params: Dict = None) -> Optional[Dict]:
        """发送请求到 Tushare API"""
        try:
            payload = {
                "api_name": api_name,
                "token": self.token,
                "params": params or {}
            }
            resp = requests.post(self.base_url, json=payload, timeout=10)
            resp.raise_for_status()
            result = resp.json()
            
            if result.get('code') != 0:
                logger.error(f"Tushare 错误：{result.get('msg')}")
                return None
            
            return result.get('data')
        except Exception as e:
            logger.error(f"Tushare 请求失败：{e}")
            return None
    
    def get_price(self, symbol_code: str) -> Optional[Dict]:
        """获取实时价格 - 使用日线数据模拟"""
        try:
            # Tushare 实时数据需要付费，这里使用最近的日线数据
            data = self._request('daily', {
                "ts_code": symbol_code,
                "trade_date": datetime.now().strftime('%Y%m%d')
            })
            
            if data and 'items' in data and len(data['items']) > 0:
                item = data['items'][0]
                # Tushare daily 返回：[ts_code, trade_date, open, high, low, close, ...]
                return {
                    'price': float(item[4]),  # close
                    'open': float(item[2]),
                    'high': float(item[3]),
                    'low': float(item[4]),
                    'volume': float(item[9]) if len(item) > 9 else 0,
                    'timestamp': datetime.strptime(item[1], '%Y%m%d').isoformat()
                }
            
            # 如果没有当日数据，获取最近一天的数据
            data = self._request('daily', {
                "ts_code": symbol_code,
                "start_date": (datetime.now() - timedelta(days=10)).strftime('%Y%m%d'),
                "end_date": datetime.now().strftime('%Y%m%d')
            })
            
            if data and 'items' in data and len(data['items']) > 0:
                item = data['items'][0]
                return {
                    'price': float(item[4]),
                    'open': float(item[2]),
                    'high': float(item[3]),
                    'low': float(item[4]),
                    'volume': float(item[9]) if len(item) > 9 else 0,
                    'timestamp': datetime.strptime(item[1], '%Y%m%d').isoformat()
                }
            
            return None
        except Exception as e:
            logger.error(f"获取 Tushare 价格失败：{e}")
            return None
    
    def get_history(self, symbol_code: str, start_date: str, end_date: str) -> List[Dict]:
        """获取历史数据"""
        try:
            data = self._request('daily', {
                "ts_code": symbol_code,
                "start_date": start_date.replace('-', ''),
                "end_date": end_date.replace('-', '')
            })
            
            if not data or 'items' not in data:
                return []
            
            result = []
            for item in data['items']:
                result.append({
                    'timestamp': datetime.strptime(item[1], '%Y%m%d').isoformat(),
                    'open': float(item[2]),
                    'high': float(item[3]),
                    'low': float(item[4]),
                    'close': float(item[5]),
                    'volume': float(item[9]) if len(item) > 9 else 0
                })
            
            return result
        except Exception as e:
            logger.error(f"获取 Tushare 历史数据失败：{e}")
            return []


class YahooFinanceDataSource(DataSourceBase):
    """Yahoo Finance 数据源 - 美股"""
    
    def __init__(self, config: Dict[str, Any]):
        super().__init__(config)
        self.base_url = 'https://query1.finance.yahoo.com/v8/finance/chart'
    
    def get_price(self, symbol_code: str) -> Optional[Dict]:
        """获取实时价格"""
        try:
            url = f"{self.base_url}/{symbol_code}"
            params = {
                'interval': '1d',
                'range': '1d'
            }
            resp = requests.get(url, params=params, timeout=10)
            resp.raise_for_status()
            result = resp.json()
            
            if 'chart' in result and 'result' in result['chart']:
                quote = result['chart']['result'][0]
                meta = quote.get('meta', {})
                
                return {
                    'price': meta.get('regularMarketPrice', 0),
                    'open': meta.get('regularMarketOpen', 0),
                    'high': meta.get('regularMarketDayHigh', 0),
                    'low': meta.get('regularMarketDayLow', 0),
                    'volume': meta.get('regularMarketVolume', 0),
                    'timestamp': datetime.fromtimestamp(meta.get('regularMarketTime', time.time())).isoformat()
                }
            
            return None
        except Exception as e:
            logger.error(f"获取 Yahoo Finance 价格失败：{e}")
            return None
    
    def get_history(self, symbol_code: str, start_date: str, end_date: str) -> List[Dict]:
        """获取历史数据"""
        try:
            url = f"{self.base_url}/{symbol_code}"
            params = {
                'interval': '1d',
                'period1': int(datetime.strptime(start_date, '%Y-%m-%d').timestamp()),
                'period2': int(datetime.strptime(end_date, '%Y-%m-%d').timestamp())
            }
            resp = requests.get(url, params=params, timeout=10)
            resp.raise_for_status()
            result = resp.json()
            
            if 'chart' not in result or 'result' not in result['chart']:
                return []
            
            quote = result['chart']['result'][0]
            timestamps = quote.get('timestamp', [])
            quote_data = quote.get('indicators', {}).get('quote', [{}])[0]
            
            result = []
            for i, ts in enumerate(timestamps):
                if ts is None:
                    continue
                result.append({
                    'timestamp': datetime.fromtimestamp(ts).isoformat(),
                    'open': quote_data.get('open', [])[i] if i < len(quote_data.get('open', [])) else 0,
                    'high': quote_data.get('high', [])[i] if i < len(quote_data.get('high', [])) else 0,
                    'low': quote_data.get('low', [])[i] if i < len(quote_data.get('low', [])) else 0,
                    'close': quote_data.get('close', [])[i] if i < len(quote_data.get('close', [])) else 0,
                    'volume': quote_data.get('volume', [])[i] if i < len(quote_data.get('volume', [])) else 0
                })
            
            return result
        except Exception as e:
            logger.error(f"获取 Yahoo Finance 历史数据失败：{e}")
            return []


class BinanceDataSource(DataSourceBase):
    """Binance 数据源 - 加密货币"""
    
    def __init__(self, config: Dict[str, Any]):
        super().__init__(config)
        self.base_url = 'https://api.binance.com/api/v3'
    
    def get_price(self, symbol_code: str) -> Optional[Dict]:
        """获取实时价格"""
        try:
            # Binance 符号格式：BTCUSDT
            symbol = symbol_code.upper().replace('/', '').replace('_', '')
            url = f"{self.base_url}/ticker/24hr"
            params = {'symbol': symbol}
            
            resp = requests.get(url, params=params, timeout=10)
            resp.raise_for_status()
            result = resp.json()
            
            return {
                'price': float(result.get('lastPrice', 0)),
                'open': float(result.get('openPrice', 0)),
                'high': float(result.get('highPrice', 0)),
                'low': float(result.get('lowPrice', 0)),
                'volume': float(result.get('volume', 0)),
                'change_percent': float(result.get('priceChangePercent', 0)),
                'timestamp': datetime.now().isoformat()
            }
        except Exception as e:
            logger.error(f"获取 Binance 价格失败：{e}")
            return None
    
    def get_history(self, symbol_code: str, start_date: str, end_date: str) -> List[Dict]:
        """获取历史数据 - K 线"""
        try:
            symbol = symbol_code.upper().replace('/', '').replace('_', '')
            url = f"{self.base_url}/klines"
            params = {
                'symbol': symbol,
                'interval': '1d',
                'startTime': int(datetime.strptime(start_date, '%Y-%m-%d').timestamp() * 1000),
                'endTime': int(datetime.strptime(end_date, '%Y-%m-%d').timestamp() * 1000),
                'limit': 1000
            }
            
            resp = requests.get(url, params=params, timeout=10)
            resp.raise_for_status()
            result = resp.json()
            
            data = []
            for item in result:
                # K 线数据：[开盘时间，开盘价，最高价，最低价，收盘价，成交量，...]
                data.append({
                    'timestamp': datetime.fromtimestamp(item[0] / 1000).isoformat(),
                    'open': float(item[1]),
                    'high': float(item[2]),
                    'low': float(item[3]),
                    'close': float(item[4]),
                    'volume': float(item[5])
                })
            
            return data
        except Exception as e:
            logger.error(f"获取 Binance 历史数据失败：{e}")
            return []


def create_data_source(provider: str, config: Dict[str, Any]) -> Optional[DataSourceBase]:
    """工厂方法 - 创建数据源实例"""
    # 标准化 provider 名称
    provider = provider.lower().replace(' ', '_').replace('finance', '')
    
    data_sources = {
        'tushare': TushareDataSource,
        'yahoo': YahooFinanceDataSource,
        'binance': BinanceDataSource,
    }
    
    if provider not in data_sources:
        logger.error(f"不支持的数据源：{provider}")
        return None
    
    return data_sources[provider](config)
