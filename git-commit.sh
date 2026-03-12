#!/bin/bash
# 量化交易系统 - Git 提交脚本
# 用法：./git-commit.sh "修复内容描述"

if [ -z "$1" ]; then
    echo "❌ 请提供提交信息"
    echo "用法：./git-commit.sh \"修复内容描述\""
    exit 1
fi

cd /home/n100/.openclaw/workspace/quant-trading-system

echo "🔍 检查变更..."
git status --short

echo ""
echo "📝 提交信息：$1"
echo ""

git add -A
git commit -m "$1

---
提交时间：$(date '+%Y-%m-%d %H:%M:%S')
提交者：Quant Bot"

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ 提交成功！"
    echo ""
    git log --oneline -1
else
    echo ""
    echo "❌ 提交失败"
    exit 1
fi
