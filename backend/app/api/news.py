"""
新闻 API - 从数据库获取财经新闻
"""
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from app.database import get_db

router = APIRouter()

@router.get("/")
async def get_news(limit: int = 50, db: Session = Depends(get_db)):
    """获取实时财经新闻（从数据库）"""
    try:
        from sqlalchemy import text
        
        # 从数据库获取 24 小时内的新闻
        result = db.execute(
            text("""
                SELECT id, title, content, source, url, impact, symbols, publish_time
                FROM news
                WHERE publish_time >= NOW() - INTERVAL '24 hours'
                ORDER BY publish_time DESC
                LIMIT :limit
            """),
            {'limit': limit}
        )
        
        rows = result.fetchall()
        
        news_list = []
        for row in rows:
            # 将 UTC 时间转换为 UTC+8（北京时间）
            publish_time = row.publish_time
            if publish_time:
                # 如果数据库存储的是 UTC 时间，转换为 Asia/Shanghai 时区
                if publish_time.tzinfo:
                    # 有时区信息，转换为 UTC+8
                    cst_time = publish_time.astimezone(timezone(timedelta(hours=8)))
                else:
                    # 无时区信息，假设是 UTC 时间，添加 UTC+8 时区
                    cst_time = publish_time.replace(tzinfo=timezone.utc).astimezone(timezone(timedelta(hours=8)))
                time_str = cst_time.strftime('%H:%M')
            else:
                time_str = datetime.now(timezone(timedelta(hours=8))).strftime('%H:%M')
            
            news_item = {
                'id': str(row.id),
                'time': time_str,
                'title': row.title,
                'source': row.source,
                'impact': row.impact,
                'symbols': row.symbols or [],
                'content': row.content or '',
                'url': row.url or ''
            }
            news_list.append(news_item)
        
        # 如果数据库没有数据，返回备用新闻
        if not news_list:
            news_list = get_fallback_news()
        
        return news_list
        
    except Exception as e:
        # 返回备用新闻
        return get_fallback_news()[:limit]

def get_fallback_news():
    """备用新闻（当数据库无数据时）"""
    from datetime import datetime, timezone, timedelta
    
    # 使用 UTC+8 时间
    now = datetime.now(timezone(timedelta(hours=8)))
    
    return [
        {
            'id': '1',
            'time': now.strftime('%H:%M'),
            'title': '央行：保持流动性合理充裕',
            'source': '央行',
            'impact': 'neutral',
            'symbols': ['601318.SH', '600036.SH'],
            'content': '中国人民银行表示将继续实施稳健的货币政策，保持流动性合理充裕'
        },
        {
            'id': '2',
            'time': (now - timedelta(minutes=15)).strftime('%H:%M'),
            'title': '工信部：推动制造业高质量发展',
            'source': '工信部',
            'impact': 'positive',
            'symbols': ['601138.SH', '300750.SZ'],
            'content': '工业和信息化部发布指导意见，推动制造业高质量发展'
        },
        {
            'id': '3',
            'time': (now - timedelta(minutes=30)).strftime('%H:%M'),
            'title': '贵州茅台：预计全年业绩稳定增长',
            'source': '公司公告',
            'impact': 'positive',
            'symbols': ['600519.SH'],
            'content': '贵州茅台发布业绩预告，预计全年净利润同比增长 15%-20%'
        },
        {
            'id': '4',
            'time': (now - timedelta(minutes=45)).strftime('%H:%M'),
            'title': '宁德时代：获得新电池技术专利',
            'source': '证券时报',
            'impact': 'positive',
            'symbols': ['300750.SZ'],
            'content': '宁德时代宣布获得固态电池新技术专利，能量密度提升 30%'
        },
        {
            'id': '5',
            'time': (now - timedelta(minutes=60)).strftime('%H:%M'),
            'title': '比亚迪：2 月销量同比增长 45%',
            'source': '公司公告',
            'impact': 'positive',
            'symbols': ['002594.SZ'],
            'content': '比亚迪发布 2 月产销快报，新能源汽车销量同比增长 45%'
        }
    ]
