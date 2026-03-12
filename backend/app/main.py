"""
量化交易系统 - FastAPI 后端入口
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from loguru import logger
import sys

from app.database import engine, get_db
from app.models import Base
from app.api import strategies, trading, backtest, market_data, positions, account, exchanges, monitor, logs, notifications, data_sources, ai_config, settings, news

# 配置日志
logger.remove()
logger.add(
    sys.stdout,
    format="<green>{time:YYYY-MM-DD HH:mm:ss}</green> | <level>{level: <8}</level> | <cyan>{name}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan> - <level>{message}</level>",
    level="INFO"
)
logger.add(
    "logs/quant_system_{time}.log",
    rotation="500 MB",
    retention="10 days",
    level="DEBUG"
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用生命周期管理"""
    # 启动时初始化数据库
    logger.info("正在初始化数据库...")
    Base.metadata.create_all(bind=engine)
    logger.info("数据库初始化完成")
    
    yield
    
    # 关闭时清理资源
    logger.info("正在关闭应用...")
    engine.dispose()

app = FastAPI(
    title="量化交易系统",
    description="支持 A 股、美股、加密货币的量化交易平台",
    version="1.0.0",
    lifespan=lifespan
)

# 配置 CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 生产环境应该限制具体域名
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(strategies.router, prefix="/api/strategies", tags=["策略管理"])
app.include_router(trading.router, prefix="/api/trading", tags=["交易管理"])
app.include_router(backtest.router, prefix="/api/backtest", tags=["回测管理"])
app.include_router(market_data.router, prefix="/api/market", tags=["行情数据"])
app.include_router(positions.router, prefix="/api/positions", tags=["持仓管理"])
app.include_router(account.router, prefix="/api/account", tags=["账户管理"])
app.include_router(exchanges.router, prefix="/api/exchanges", tags=["交易所配置"])
app.include_router(monitor.router, prefix="/api/monitor", tags=["实时监控"])
app.include_router(logs.router, prefix="/api/logs", tags=["日志管理"])
app.include_router(notifications.router, prefix="/api/notifications", tags=["通知管理"])
app.include_router(data_sources.router, prefix="/api/data-sources", tags=["数据源管理"])
app.include_router(ai_config.router, prefix="/api/ai-configs", tags=["AI 配置管理"])
app.include_router(settings.router, prefix="/api", tags=["系统设置"])
app.include_router(news.router, prefix="/api/news", tags=["新闻资讯"])

@app.get("/")
async def root():
    return {
        "message": "量化交易系统 API",
        "version": "1.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
