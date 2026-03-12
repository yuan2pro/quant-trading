-- 新闻表
CREATE TABLE IF NOT EXISTS news (
    id SERIAL PRIMARY KEY,
    title VARCHAR(500) NOT NULL,
    content TEXT,
    source VARCHAR(100),
    url VARCHAR(500),
    impact VARCHAR(20) DEFAULT 'neutral',  -- positive, negative, neutral
    symbols TEXT[],  -- 相关股票代码数组
    publish_time TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引
CREATE INDEX idx_news_publish_time ON news(publish_time DESC);
CREATE INDEX idx_news_symbols ON news USING GIN(symbols);
CREATE INDEX idx_news_impact ON news(impact);

-- 删除 24 小时前的新闻的函数
CREATE OR REPLACE FUNCTION delete_old_news()
RETURNS void AS $$
BEGIN
    DELETE FROM news
    WHERE publish_time < NOW() - INTERVAL '24 hours';
    
    RAISE NOTICE '已删除 24 小时前的新闻';
END;
$$ LANGUAGE plpgsql;
