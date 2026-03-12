# Git 版本控制指南

## 📦 初始化完成

**Git 仓库**: `/home/n100/.openclaw/workspace/quant-trading-system/.git`

**首次提交**: 2026-03-13 00:13
- 提交 ID: `4a76824`
- 分支：`main`
- 文件数：86 个
- 代码行数：21,247 行

---

## 🚀 快速使用

### 每次修复后提交

使用快捷脚本：
```bash
cd /home/n100/.openclaw/workspace/quant-trading-system
./git-commit.sh "修复了 XXX 页面的 YYY 问题"
```

或者手动提交：
```bash
git add -A
git commit -m "🔧 修复：XXX 问题

- 修复了 XXX 页面的 YYY 功能
- 优化了 ZZZ 性能

---
提交时间：2026-03-13"
```

---

## 📝 提交信息规范

### 格式
```
<emoji> <类型>: <简短描述>

<详细描述>

---
提交时间：<日期>
```

### Emoji 含义

| Emoji | 含义 | 使用场景 |
|-------|------|----------|
| 🎉 | 初始化 | 项目初始化、新功能完成 |
| ✨ | 新功能 | 添加新功能 |
| 🔧 | 修复 | Bug 修复、问题修复 |
| 🐛 | Bug | 修复严重 Bug |
| 🎨 | 样式 | 前端样式调整 |
| ⚡ | 性能 | 性能优化 |
| 📝 | 文档 | 文档更新 |
| 🚀 | 部署 | 部署相关 |
| ♻️ | 重构 | 代码重构 |
| 📊 | 数据 | 数据相关 |

### 提交类型

- `feat`: 新功能
- `fix`: Bug 修复
- `docs`: 文档更新
- `style`: 代码格式/样式
- `refactor`: 重构
- `perf`: 性能优化
- `test`: 测试
- `chore`: 构建/工具

---

## 📋 提交示例

### 示例 1: 修复 Bug
```bash
./git-commit.sh "🔧 修复：数据源页面弹框无法填写

- 修改 destroyOnClose 为 false
- 修复 disabled 属性条件判断

---
提交时间：2026-03-13 00:05"
```

### 示例 2: 新功能
```bash
./git-commit.sh "✨ 功能：多数据源备用架构

- 实现 MARKET_DATA_SOURCES 映射
- 支持故障自动转移
- 添加同步日志记录

---
提交时间：2026-03-13 00:07"
```

### 示例 3: 样式优化
```bash
./git-commit.sh "🎨 样式：优化提醒框显示

- Alert 改为 inline-block
- 最大宽度限制 600px
- 监控页面 800px

---
提交时间：2026-03-13 00:11"
```

---

## 🔍 常用命令

### 查看状态
```bash
git status
```

### 查看变更
```bash
git diff
```

### 查看历史
```bash
git log --oneline
git log --graph --oneline --all
```

### 查看某次提交
```bash
git show <commit-id>
```

### 撤销变更
```bash
# 撤销工作区变更
git checkout -- <file>

# 撤销暂存
git reset HEAD <file>
```

---

## 📊 .gitignore 配置

已忽略的文件：
- Python: `__pycache__/`, `*.pyc`, `venv/`
- Node: `node_modules/`, `dist/`
- 日志：`logs/`, `*.log`
- 环境：`.env`
- IDE: `.vscode/`, `.idea/`
- 系统：`.DS_Store`

---

## 🎯 最佳实践

1. **频繁提交** - 每次修复后都提交
2. **小步提交** - 每次提交只做一个改动
3. **清晰描述** - 提交信息要清楚说明改了什么
4. **使用 Emoji** - 让提交历史更直观
5. **及时推送** - 如果配置了远程，及时推送

---

## 📁 项目结构

```
quant-trading-system/
├── .git/                 # Git 仓库
├── .gitignore            # Git 忽略配置
├── git-commit.sh         # 快捷提交脚本
├── backend/              # 后端代码
├── frontend/             # 前端代码
├── database/             # 数据库脚本
├── *.md                  # 文档
└── docker-compose.yml    # Docker 配置
```

---

**更新时间**: 2026-03-13 00:13
**维护者**: Quant Bot
