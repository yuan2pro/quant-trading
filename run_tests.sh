#!/bin/bash
# 运行单元测试脚本

cd /home/n100/.openclaw/workspace/quant-trading-system/backend

# 安装测试依赖
pip install -r requirements-dev.txt

# 运行测试
pytest tests/ -v --cov=app --cov-report=html

echo "测试完成！覆盖率报告：backend/htmlcov/index.html"
