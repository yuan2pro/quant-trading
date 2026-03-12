# 量化交易系统 - 完整说明文档

## 📋 系统概述

这是一个完整的自动化量化交易系统，支持 A 股、美股、加密货币的实时监控和自动交易。

**核心理念**：
- 用户配置股票和策略
- 系统自动监控价格
- 根据策略生成交易信号
- 自动执行交易
- 发送通知

## 🏗️ 系统架构

```
┌─────────────────────────────────────────────────┐
│              前端界面 (React)                    │
│  仪表盘 | 标的 | 数据源 | 策略 | 监控 | 交易     │
└─────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────┐
│           API 网关 (FastAPI, Port 8001)          │
│  /api/symbols  /api/strategies  /api/monitor    │
│  /api/data-sources  /api/trading  /api/logs    │
└─────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────┐
│              核心服务层                           │
│  ┌──────────────┐  ┌──────────────┐            │
│  │ 数据采集服务  │  │ 策略引擎服务  │            │
│  │ (Collector)  │  │  (Engine)    │            │
│  └──────────────┘  └──────────────┘            │
│  ┌──────────────┐  ┌──────────────┐            │
│  │ 价格监控服务  │  │ 交易执行服务  │            │
│  │  (Monitor)   │  │ (Executor)   │            │
│  └──────────────┘  └──────────────┘            │
└─────────────────────────────────────────────────┘
                      ↓
┌─────────────────────────────────────────────────┐
│           数据存储层 (PostgreSQL)                │
│  symbols | strategies | trades | positions     │
│  ohlcv_data | system_logs | configs            │
└─────────────────────────────────────────────────┘
```

## 📊 数据流程

### 自动交易流程

```
1. 用户配置
   ├─ 添加股票标的（如 600519.SH 贵州茅台）
   ├─ 配置数据源（Tushare Token）
   ├─ 创建策略（双均线策略）
   └─ 配置监控（股票 + 策略）
   
2. 系统监控（每 30 秒）
   ├─ 从数据源获取实时价格
   ├─ 保存到数据库
   ├─ 策略引擎计算信号
   └─ 生成交易信号
   
3. 自动交易
   ├─ 检查信号（buy/sell）
   ├─ 执行交易（模拟/实盘）
   ├─ 更新持仓
   ├─ 更新账户
   └─ 发送通知（可选）
   
4. 记录日志
   └─ 交易记录 → 数据库
```

### 回测流程

```
1. 用户选择
   ├─ 策略
   ├─ 标的
   └─ 时间范围
   
2. 获取数据
   └─ 从数据源下载历史数据
   
3. 运行回测
   ├─ 模拟交易
   └─ 记录结果
   
4. 生成报告
   ├─ 总收益率
   ├─ 年化收益
   ├─ 夏普比率
   ├─ 最大回撤
   ├─ 胜率
   └─ 权益曲线
```

## 🎯 核心功能

### 1. 股票标的管理
- 添加/删除股票
- 自动匹配数据源代码
- 支持 A 股、美股、加密货币

### 2. 多数据源支持
- **A 股**: Tushare、AkShare
- **美股**: Yahoo Finance
- **加密货币**: Binance、OKX
- 自动根据市场类型选择

### 3. 实时监控
- 每 30 秒采集一次价格
- 自动保存 OHLCV 数据
- 价格预警

### 4. 策略引擎
- **双均线策略**: 金叉买入，死叉卖出
- **动量策略**: 买入强势股
- **网格交易**: 低买高卖
- **均值回归**: 反向交易
- **突破策略**: 突破高点买入

### 5. 自动交易
- 模拟盘/实盘切换
- 自动执行买卖
- 仓位管理
- 止损止盈

### 6. 通知系统
- 交易信号通知
- 订单成交通知
- 支持飞书、邮件、微信

### 7. 回测系统
- 真实历史数据
- 详细回测报告
- 权益曲线展示

## 🚀 部署说明

### 环境要求
- Docker 和 Docker Compose
- Python 3.11+
- 至少 2GB 内存
- 10GB 磁盘空间

### 快速开始

```bash
# 1. 克隆项目
cd /home/n100/.openclaw/workspace/quant-trading-system

# 2. 启动所有服务
docker-compose up -d

# 3. 查看服务状态
docker-compose ps

# 4. 访问系统
# 前端：http://localhost:3001
# API:  http://localhost:8001
# 文档：http://localhost:8001/docs
```

### 服务列表

| 服务 | 容器名 | 端口 | 说明 |
|------|--------|------|------|
| 前端 | quant-frontend | 3001 | React 界面 |
| 后端 | quant-backend | 8001 | FastAPI |
| 数据库 | quant-db | 5433 | PostgreSQL |
| 采集器 | quant-collector | - | 数据采集 |
| 监控 | quant-monitor | - | 价格监控 |

## 📝 使用指南

### 第一步：配置数据源

1. 获取 Tushare Token
   - 访问 https://tushare.pro
   - 注册账号
   - 进入个人中心 → 接口 TOKEN
   - 复制 Token

2. 配置数据源
   - 访问系统 → 点击"数据源"
   - 点击"添加数据源"
   - 选择"A 股" → "Tushare"
   - 填写 Token
   - 保存并测试

### 第二步：添加股票标的

1. 点击"标的"菜单
2. 点击"添加标的"
3. 填写信息：
   - 股票代码：`600519.SH`
   - 股票名称：`贵州茅台`
   - 市场类型：A 股
4. 点击"确定"

### 第三步：创建策略

1. 点击"策略"菜单
2. 点击"创建策略"
3. 填写信息：
   - 策略名称：`双均线策略`
   - 市场类型：A 股
   - 策略类型：均线策略
   - 策略参数：
   ```json
   {
     "short_period": 5,
     "long_period": 20,
     "stop_loss_pct": 5,
     "take_profit_pct": 10
   }
   ```

### 第四步：配置监控

1. 点击"监控"菜单
2. 点击"添加股票"
3. 选择：
   - 股票：贵州茅台
   - 策略：双均线策略
   - 交易配置：选择模拟盘
4. 点击"启动监控"

### 第五步：查看交易

1. 系统自动监控（每 30 秒）
2. 生成交易信号时自动执行
3. 点击"交易记录"查看
4. 点击"持仓管理"查看持仓

## 🔧 配置说明

### 环境变量

```bash
# .env 文件
DATABASE_URL=postgresql://quant:quant123@localhost:5433/quant_trading
TRADING_MODE=simulation  # simulation 或 live
MONITOR_INTERVAL=30  # 监控间隔（秒）
```

### 策略参数

**双均线策略**
```json
{
  "short_period": 5,      // 短期均线周期
  "long_period": 20,      // 长期均线周期
  "stop_loss_pct": 5,     // 止损百分比
  "take_profit_pct": 10   // 止盈百分比
}
```

**动量策略**
```json
{
  "lookback_period": 20,   // 回看周期
  "momentum_threshold": 5, // 动量阈值（%）
  "holding_period": 5      // 持仓周期（天）
}
```

**网格交易**
```json
{
  "grid_size": 10,         // 网格数量
  "grid_spacing_pct": 2,   // 网格间距（%）
  "upper_price": 100,      // 网格上限
  "lower_price": 80        // 网格下限
}
```

## 📊 数据库表结构

### 核心表

- **symbols**: 股票标的
- **strategies**: 策略配置
- **trading_configs**: 交易配置
- **symbol_monitors**: 监控配置
- **ohlcv_data**: 价格数据
- **trades**: 交易记录
- **positions**: 持仓
- **accounts**: 账户
- **data_source_configs**: 数据源配置
- **notification_configs**: 通知配置
- **ai_configs**: AI 配置
- **system_logs**: 系统日志

## ⚠️ 注意事项

### 1. 风险控制
- 新策略先模拟盘测试
- 设置最大仓位限制
- 设置单日最大亏损
- 定期备份数据库

### 2. 数据安全
- API Token 加密存储
- 不要提交到代码仓库
- 定期更换密码

### 3. 监控告警
- 配置价格预警
- 配置交易通知
- 定期检查日志

### 4. 数据源限制
- Tushare 有调用限制
- Yahoo Finance 可能限流
- 建议配置多个数据源

## 🐛 故障排查

### 常见问题

**Q: 数据采集无数据**
```bash
# 检查数据源配置
curl http://localhost:8001/api/data-sources/

# 检查 Token 是否有效
python3 test_data_source.py

# 查看采集日志
docker logs quant-collector --tail 50
```

**Q: 监控不启动**
```bash
# 检查监控配置
docker exec quant-db psql -U quant -d quant_trading \
  -c "SELECT * FROM symbol_monitors WHERE is_active=true;"

# 重启监控服务
docker-compose restart price-monitor

# 查看监控日志
docker logs quant-monitor --tail 50
```

**Q: 交易不执行**
```bash
# 检查交易模式
docker exec quant-db psql -U quant -d quant_trading \
  -c "SELECT id, trading_mode FROM trading_configs;"

# 检查持仓
docker exec quant-db psql -U quant -d quant_trading \
  -c "SELECT * FROM positions;"

# 查看交易日志
docker logs quant-backend --tail 50 | grep -E "trade|order"
```

## 📞 技术支持

- 查看文档：/workspace/*.md
- API 文档：http://localhost:8001/docs
- 系统日志：docker logs <service>

---

**版本**: v1.0
**创建时间**: 2026-03-12
**最后更新**: 2026-03-12 00:28
**状态**: 第三步完成 ✅
