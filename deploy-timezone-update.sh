#!/bin/bash
# 量化交易系统 - 时区设置更新部署脚本

set -e

echo "🚀 开始部署量化交易系统时区设置更新..."

# 颜色定义
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# 检查是否在正确的目录
if [ ! -f "docker-compose.yml" ]; then
    echo -e "${RED}错误：请在 quant-trading-system 目录下运行此脚本${NC}"
    exit 1
fi

echo -e "${YELLOW}1. 检查配置文件...${NC}"
if [ ! -f "backend/settings.json" ]; then
    echo "创建 settings.json..."
    echo '{"timezone": "Asia/Shanghai"}' > backend/settings.json
fi
echo -e "${GREEN}✓ 配置文件就绪${NC}"

echo -e "${YELLOW}2. 停止现有服务...${NC}"
docker-compose stop backend frontend
echo -e "${GREEN}✓ 服务已停止${NC}"

echo -e "${YELLOW}3. 重新构建后端镜像...${NC}"
docker-compose build backend
echo -e "${GREEN}✓ 后端镜像构建完成${NC}"

echo -e "${YELLOW}4. 启动服务...${NC}"
docker-compose up -d backend frontend
echo -e "${GREEN}✓ 服务已启动${NC}"

echo -e "${YELLOW}5. 等待服务就绪...${NC}"
sleep 5

echo -e "${YELLOW}6. 检查服务状态...${NC}"
docker-compose ps

echo -e "${YELLOW}7. 测试 API...${NC}"
if curl -s http://localhost:8001/api/settings > /dev/null 2>&1; then
    echo -e "${GREEN}✓ API 响应正常${NC}"
    echo "当前设置:"
    curl -s http://localhost:8001/api/settings | python3 -m json.tool
else
    echo -e "${RED}✗ API 响应失败，请检查日志${NC}"
    echo "查看日志：docker logs quant-backend"
    exit 1
fi

echo ""
echo -e "${GREEN}==================================${NC}"
echo -e "${GREEN}✅ 部署完成！${NC}"
echo -e "${GREEN}==================================${NC}"
echo ""
echo "📋 访问地址:"
echo "  前端：http://localhost:3001"
echo "  后端 API: http://localhost:8001"
echo "  API 文档：http://localhost:8001/docs"
echo ""
echo "💡 下一步:"
echo "  1. 打开浏览器访问 http://localhost:3001"
echo "  2. 点击左侧菜单'设置'"
echo "  3. 选择时区并保存"
echo ""
echo "📖 详细文档：TIMEZONE_UPDATE.md"
echo ""
