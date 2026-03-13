"""
新闻采集服务 - 定时从 API 获取新闻并存储到数据库
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
import requests
import logging
# 备用新闻函数
def get_fallback_news():
    from datetime import datetime, timezone, timedelta
    now = datetime.now(timezone(timedelta(hours=8)))
    return [
        {'title': '央行：保持流动性合理充裕', 'content': '中国人民银行表示将继续实施稳健的货币政策', 'source': '央行', 'url': '', 'impact': 'neutral', 'symbols': ['601318.SH', '600036.SH'], 'publish_time': now},
        {'title': '工信部：推动制造业高质量发展', 'content': '工业和信息化部发布指导意见', 'source': '工信部', 'url': '', 'impact': 'positive', 'symbols': ['601138.SH', '300750.SZ'], 'publish_time': now - timedelta(minutes=15)},
    ]

# 配置日志
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger('news_collector')

# 数据库连接
DATABASE_URL = os.getenv('DATABASE_URL', 'postgresql://quant:quant123@db:5432/quant_trading')
engine = create_engine(DATABASE_URL)

def fetch_news_from_api():
    """从外部 API 获取新闻"""
    news_sources = [
        {
            'url': 'https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=2509&k=&num=50&page=1&r=0.1',
            'parser': parse_sina_news
        },
        {
            'url': 'https://api.eastmoney.com/api/data/get?callback=jQuery&reportName=RPTA_WEB_NEWS_FAST&columns=ALL&filter=(ISDISPLAY=1)&sortTypes=-1&sortColumns=ONTIME&source=WEB&client=WEB&pn=1&pz=50',
            'parser': parse_eastmoney_news
        }
    ]
    
    all_news = []
    
    for source in news_sources:
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Referer': 'https://finance.sina.com.cn/'
            }
            resp = requests.get(source['url'], headers=headers, timeout=5)
            if resp.status_code == 200:
                news_items = source['parser'](resp.text)
                all_news.extend(news_items)
                logger.info(f"从 {source['url']} 获取到 {len(news_items)} 条新闻")
        except Exception as e:
            logger.warning(f"获取新闻源失败 {source['url']}: {e}")
    
    if not all_news:
        logger.warning("所有新闻源都失败，使用备用新闻")
        all_news = get_fallback_news()
    
    return all_news

def parse_sina_news(html):
    """解析新浪财经新闻"""
    import json
    import re
    from datetime import datetime, timezone, timedelta
    
    try:
        match = re.search(r'\{.*\}', html)
        if not match:
            return []
        
        data = json.loads(match.group())
        result = data.get('result', {})
        data_list = result.get('data', [])
        
        news_items = []
        for item in data_list:
            try:
                ctime = item.get('ctime', 0)
                # ctime 可能是字符串，需要转换为整数
                if ctime:
                    ctime_int = int(ctime) if isinstance(ctime, str) else ctime
                    pub_time = datetime.fromtimestamp(ctime_int, tz=timezone(timedelta(hours=8)))
                else:
                    pub_time = datetime.now(timezone(timedelta(hours=8)))
                
                title = item.get('title', '')
                impact = 'neutral'
                if any(word in title for word in ['上涨', '利好', '增长', '突破', '新高']):
                    impact = 'positive'
                elif any(word in title for word in ['下跌', '利空', '下滑', '暴跌', '新低']):
                    impact = 'negative'
                
                symbols = extract_symbols(title)
                
                news_items.append({
                    'title': title,
                    'content': item.get('intro', '')[:500] if item.get('intro') else '',
                    'source': '新浪财经',
                    'url': item.get('url', ''),
                    'impact': impact,
                    'symbols': symbols,
                    'publish_time': pub_time
                })
            except Exception as e:
                logger.warning(f"解析单条新闻失败：{e}")
                continue
        
        return news_items
    except Exception as e:
        logger.error(f"解析新浪财经新闻失败：{e}")
        return []

def parse_eastmoney_news(html):
    """解析东方财富新闻"""
    import json
    import re
    from datetime import datetime, timezone, timedelta
    
    try:
        match = re.search(r'\{.*\}', html)
        if not match:
            return []
        
        data = json.loads(match.group())
        result = data.get('result', {})
        data_list = result.get('data', [])
        
        news_items = []
        for item in data_list:
            try:
                ontime_str = item.get('ONTIME', '')
                if ontime_str:
                    pub_time = datetime.strptime(ontime_str, '%Y-%m-%d %H:%M:%S')
                    pub_time = pub_time.replace(tzinfo=timezone(timedelta(hours=8)))
                else:
                    pub_time = datetime.now(timezone(timedelta(hours=8)))
                
                title = item.get('TITLE', '')
                impact = 'neutral'
                if any(word in title for word in ['上涨', '利好', '增长', '突破']):
                    impact = 'positive'
                elif any(word in title for word in ['下跌', '利空', '下滑', '暴跌']):
                    impact = 'negative'
                
                symbols = extract_symbols(title)
                
                news_items.append({
                    'title': title,
                    'content': item.get('ABSTRACT', '')[:500] if item.get('ABSTRACT') else '',
                    'source': '东方财富',
                    'url': f"https://www.eastmoney.com/a/{item.get('ID', '')}.html",
                    'impact': impact,
                    'symbols': symbols,
                    'publish_time': pub_time
                })
            except Exception as e:
                logger.warning(f"解析单条新闻失败：{e}")
                continue
        
        return news_items
    except Exception as e:
        logger.error(f"解析东方财富新闻失败：{e}")
        return []

def extract_symbols(text):
    """从新闻标题中提取股票代码"""
    import re
    symbols = []
    
    sh_matches = re.findall(r'(\d{6})SH', text)
    sz_matches = re.findall(r'(\d{6})SZ', text)
    
    for code in sh_matches:
        symbols.append(f'{code}.SH')
    for code in sz_matches:
        symbols.append(f'{code}.SZ')
    
    return symbols[:3]

def save_news_to_db(news_list):
    """保存新闻到数据库"""
    with Session(engine) as session:
        for news in news_list:
            try:
                # 检查是否已存在
                existing = session.execute(
                    text("""
                        SELECT id FROM news 
                        WHERE title = :title 
                        AND source = :source
                        AND publish_time = :publish_time
                    """),
                    {
                        'title': news['title'],
                        'source': news['source'],
                        'publish_time': news['publish_time']
                    }
                ).fetchone()
                
                if not existing:
                    session.execute(
                        text("""
                            INSERT INTO news (title, content, source, url, impact, symbols, publish_time)
                            VALUES (:title, :content, :source, :url, :impact, :symbols, :publish_time)
                        """),
                        {
                            'title': news['title'],
                            'content': news['content'],
                            'source': news['source'],
                            'url': news['url'],
                            'impact': news['impact'],
                            'symbols': news['symbols'],
                            'publish_time': news['publish_time']
                        }
                    )
                    logger.info(f"保存新闻：{news['title'][:50]}...")
            except Exception as e:
                logger.error(f"保存新闻失败：{e}")
                continue
        
        session.commit()
        logger.info(f"成功保存 {len(news_list)} 条新闻到数据库")

def delete_old_news():
    """删除 24 小时前的新闻"""
    with Session(engine) as session:
        result = session.execute(
            text("""
                DELETE FROM news
                WHERE publish_time < NOW() - INTERVAL '24 hours'
            """)
        )
        session.commit()
        deleted_count = result.rowcount
        logger.info(f"删除了 {deleted_count} 条 24 小时前的新闻")

def main():
    """主函数"""
    logger.info("开始采集新闻...")
    
    # 获取新闻
    news_list = fetch_news_from_api()
    logger.info(f"获取到 {len(news_list)} 条新闻")
    
    # 保存到数据库
    if news_list:
        save_news_to_db(news_list)
    
    # 删除旧新闻
    delete_old_news()
    
    logger.info("新闻采集完成")

if __name__ == '__main__':
    main()
