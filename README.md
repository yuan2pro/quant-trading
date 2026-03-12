# 量化交易系统

支持 A 股、美股、加密货币的量化交易平台，提供策略回测、模拟交易、实盘交易功能。

## 功能特性

- 📊 **仪表盘** - 账户概览、持仓统计、交易统计
- 🎯 **策略管理** - 创建、编辑、删除交易策略
- 📈 **回测分析** - 基于历史数据回测策略表现
- 📋 **交易记录** - 查看所有交易历史
- 💼 **持仓管理** - 实时查看持仓状况
- ⚙️ **系统配置** - 切换模拟/实盘模式，配置参数

## 快速启动

### 前置要求

- Docker
- Docker Compose

### 启动步骤

1. 进入项目目录：
```bash
cd /home/n100/.openclaw/workspace/quant-trading-system
```

2. 启动所有服务：
```bash
docker-compose up -d
```

3. 等待服务启动（约 1-2 分钟）

4. 访问 Web 界面：
- 前端：http://localhost:3001
- 后端 API：http://localhost:8001
- API 文档：http://localhost:8001/docs

### 查看服务状态

```bash
docker-compose ps
```

### 查看日志

```bash
# 查看所有服务日志
docker-compose logs -f

# 查看后端日志
docker-compose logs -f backend

# 查看前端日志
docker-compose logs -f frontend
```

### 停止服务

```bash
docker-compose down
```

## 默认配置

- **数据库**: PostgreSQL (端口 5433)
- **后端 API**: http://localhost:8001
- **前端 Web**: http://localhost:3001

### 默认账户

- 用户名: admin
- 密码: admin123 (如已配置)

## 项目结构

```
quant-trading-system/
├── backend/                 # FastAPI 后端
│   ├── app/
│   │   ├── api/            # API 路由
│   │   ├── models.py       # 数据库模型
│   │   ├── database.py     # 数据库配置
│   │   └── services/       # 业务服务
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/               # React 前端
│   ├── src/
│   │   ├── pages/         # 页面组件
│   │   └── App.jsx        # 主应用
│   ├── package.json
│   └── Dockerfile
├── database/
│   └── init.sql           # 数据库初始化脚本
├── docker-compose.yml
└── README.md
```

## 使用说明

### 1. 创建策略
进入"策略管理"页面，创建新的交易策略，配置市场类型、策略类型和参数。

### 2. 运行回测
进入"回测分析"页面，选择策略和标的，设置回测时间段，运行回测查看策略表现。

### 3. 配置交易
在"系统配置"页面，设置初始资金、仓位比例、止损止盈等参数。

### 4. 切换模式
- **模拟盘**: 所有交易仅为回测验证，不产生真实资金流动
- **实盘**: 交易将真实执行（需配置券商API）

## 技术栈

- **后端**: Python + FastAPI + SQLAlchemy + PostgreSQL
- **前端**: React + Ant Design + Recharts
- **数据源**: 
  - A 股: AKShare
  - 美股: yFinance
  - 加密货币: CCXT

## 注意事项

1. 首次启动需要等待数据库初始化完成
2. 实盘交易需要配置券商 API
3. 建议先在模拟盘模式下测试策略
4. 定期备份数据库数据

## 故障排查

### 服务无法启动
```bash
# 查看详细错误日志
docker-compose logs backend
```

### 数据库连接失败
```bash
# 检查数据库容器状态
docker-compose ps db

# 重启数据库
docker-compose restart db
```

### 前端无法访问
```bash
# 检查前端容器日志
docker-compose logs frontend

# 重启前端
docker-compose restart frontend
```