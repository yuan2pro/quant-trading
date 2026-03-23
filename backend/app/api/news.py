"""
News API - Fetch financial news from database.
Provides real-time financial news with fallback to static data.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any

from app.database import get_db

router = APIRouter()


def format_publish_time(publish_time: datetime | None) -> str:
    """
    Format publish time to UTC+8 (Beijing Time).
    
    Args:
        publish_time: Datetime object (UTC or naive)
    
    Returns:
        Formatted time string in HH:MM format (UTC+8)
    """
    if not publish_time:
        return datetime.now(timezone(timedelta(hours=8))).strftime('%H:%M')
    
    # Convert to UTC+8
    if publish_time.tzinfo:
        cst_time = publish_time.astimezone(timezone(timedelta(hours=8)))
    else:
        # Assume UTC if no timezone info
        cst_time = publish_time.replace(tzinfo=timezone.utc).astimezone(timezone(timedelta(hours=8)))
    
    return cst_time.strftime('%H:%M')


def create_news_item(
    id: str,
    time: str,
    title: str,
    source: str,
    impact: str,
    symbols: List[str],
    content: str = '',
    url: str = ''
) -> Dict[str, Any]:
    """Create a standardized news item dictionary."""
    return {
        'id': id,
        'time': time,
        'title': title,
        'source': source,
        'impact': impact,
        'symbols': symbols,
        'content': content,
        'url': url
    }


def get_fallback_news() -> List[Dict[str, Any]]:
    """
    Generate fallback news when database is empty.
    
    Returns:
        List of sample news items
    """
    now = datetime.now(timezone(timedelta(hours=8)))
    
    return [
        create_news_item(
            id='1',
            time=now.strftime('%H:%M'),
            title='央行：保持流动性合理充裕',
            source='央行',
            impact='neutral',
            symbols=['601318.SH', '600036.SH'],
            content='中国人民银行表示将继续实施稳健的货币政策，保持流动性合理充裕'
        ),
        create_news_item(
            id='2',
            time=(now - timedelta(minutes=15)).strftime('%H:%M'),
            title='工信部：推动制造业高质量发展',
            source='工信部',
            impact='positive',
            symbols=['601138.SH', '300750.SZ'],
            content='工业和信息化部发布指导意见，推动制造业高质量发展'
        ),
        create_news_item(
            id='3',
            time=(now - timedelta(minutes=30)).strftime('%H:%M'),
            title='贵州茅台：预计全年业绩稳定增长',
            source='公司公告',
            impact='positive',
            symbols=['600519.SH'],
            content='贵州茅台发布业绩预告，预计全年净利润同比增长 15%-20%'
        ),
        create_news_item(
            id='4',
            time=(now - timedelta(minutes=45)).strftime('%H:%M'),
            title='宁德时代：获得新电池技术专利',
            source='证券时报',
            impact='positive',
            symbols=['300750.SZ'],
            content='宁德时代宣布获得固态电池新技术专利，能量密度提升 30%'
        ),
        create_news_item(
            id='5',
            time=(now - timedelta(minutes=60)).strftime('%H:%M'),
            title='比亚迪：2 月销量同比增长 45%',
            source='公司公告',
            impact='positive',
            symbols=['002594.SZ'],
            content='比亚迪发布 2 月产销快报，新能源汽车销量同比增长 45%'
        )
    ]


@router.get("/")
async def get_news(limit: int = 50, db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    """
    Get real-time financial news from database (24h window).
    
    Args:
        limit: Maximum number of news items to return (default: 50)
        db: Database session
    
    Returns:
        List of news items with time in UTC+8 format
    """
    try:
        from sqlalchemy import text
        
        # Fetch news from last 24 hours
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
        
        # Format news items
        news_list = [
            create_news_item(
                id=str(row.id),
                time=format_publish_time(row.publish_time),
                title=row.title,
                source=row.source,
                impact=row.impact,
                symbols=row.symbols or [],
                content=row.content or '',
                url=row.url or ''
            )
            for row in rows
        ]
        
        # Use fallback if no data
        if not news_list:
            news_list = get_fallback_news()
        
        return news_list[:limit]
        
    except Exception:
        # Return fallback on error
        return get_fallback_news()[:limit]
