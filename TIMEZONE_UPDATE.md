# 量化交易系统 - 时区设置更新

## ✅ 完成的修改

### 1. 前端设置页面简化

**文件**: `frontend/src/pages/Settings.jsx`

**修改内容**:
- ✅ 删除了所有交易参数配置（交易模式、初始资金、建仓比例、止损止盈等）
- ✅ 删除了 API 配置部分
- ✅ 删除了快速操作部分
- ✅ **只保留时区选择下拉框**

**时区选项**:
- Asia/Shanghai (UTC+8) - 北京时间 ⭐ 推荐
- Asia/Hong_Kong (UTC+8) - 香港时间
- Asia/Singapore (UTC+8) - 新加坡时间
- Asia/Tokyo (UTC+9) - 日本时间
- Asia/Seoul (UTC+9) - 韩国时间
- Asia/Bangkok (UTC+7) - 泰国时间
- Asia/Jakarta (UTC+7) - 印尼时间
- Europe/London (UTC+0/UTC+1) - 伦敦时间
- Europe/Paris (UTC+1/UTC+2) - 巴黎时间
- Europe/Berlin (UTC+1/UTC+2) - 柏林时间
- America/New_York (UTC-5/UTC-4) - 纽约时间
- America/Los_Angeles (UTC-8/UTC-7) - 洛杉矶时间
- America/Chicago (UTC-6/UTC-5) - 芝加哥时间
- UTC (协调世界时)

### 2. 后端 API 新增

**文件**: `backend/app/api/settings.py` (新建)

**API 接口**:
- `GET /api/settings` - 获取系统设置
- `PUT /api/settings` - 更新系统设置

**请求/响应格式**:
```json
{
  "timezone": "Asia/Shanghai"
}
```

### 3. 主应用更新

**文件**: `backend/app/main.py`

**修改内容**:
- ✅ 导入 settings 路由
- ✅ 注册 `/api/settings` 路由

### 4. 配置文件

**文件**: `backend/settings.json` (新建)

**内容**:
```json
{
  "timezone": "Asia/Shanghai"
}
```

## 📋 使用说明

### 设置时区

1. 打开量化交易系统前端 (http://localhost:3001)
2. 点击左侧菜单"设置"
3. 从下拉框选择时区
4. 点击"保存设置"

### 时区影响范围

设置时区后，以下所有时间将基于所选时区：

- ⏰ **定时任务执行时间**
  - 美股总结报告 (09:00)
  - A 股盘前报告 (09:25)
  - 股票监控检查 (每 5 分钟)

- 📝 **日志时间戳**
  - 所有系统日志
  - 交易日志
  - 错误日志

- 📊 **报告生成时间**
  - 晨报时间戳
  - 交易报告时间
  - 回测报告时间

- 💹 **交易时间判断**
  - 市场开盘/收盘判断
  - 交易时段验证

## 🚀 Docker 部署步骤

### 方式 1: 使用 docker-compose (推荐)

```bash
cd /home/n100/.openclaw/workspace/quant-trading-system

# 1. 重新构建后端镜像（确保新代码被包含）
docker-compose build backend

# 2. 重启所有服务
docker-compose restart

# 或者完全重建容器
docker-compose up -d --force-recreate
```

### 方式 2: 手动重启容器

```bash
# 1. 停止现有容器
docker-compose stop backend frontend

# 2. 重新构建后端
docker-compose build backend

# 3. 启动服务
docker-compose up -d backend frontend
```

### 方式 3: 使用 Docker 命令

```bash
# 1. 查看运行中的容器
docker ps | grep quant

# 2. 重启后端容器
docker restart quant-backend

# 3. 重启前端容器
docker restart quant-frontend
```

## ✅ 验证部署

### 1. 检查容器状态

```bash
docker-compose ps
```

应该看到所有服务状态为 `Up`。

### 2. 测试 API

```bash
# 获取设置
curl http://localhost:8001/api/settings

# 更新设置
curl -X PUT http://localhost:8001/api/settings \
  -H "Content-Type: application/json" \
  -d '{"timezone": "Asia/Shanghai"}'
```

### 3. 查看日志

```bash
# 查看后端日志
docker logs -f quant-backend

# 查看前端日志
docker logs -f quant-frontend
```

### 4. 访问前端

打开浏览器访问：http://localhost:3001

## 📁 修改的文件列表

1. `frontend/src/pages/Settings.jsx` - 重写设置页面
2. `backend/app/api/settings.py` - 新建设置 API
3. `backend/app/main.py` - 注册设置路由
4. `backend/settings.json` - 新建配置文件（Docker 容器内）
5. `settings.json` - 新建配置文件（本地开发）
6. `TIMEZONE_UPDATE.md` - 本文档

## 💡 注意事项

1. **Docker Volume 挂载**: 
   - 后端代码通过 volume 挂载 (`./backend:/app`)
   - `settings.json` 会自动同步到容器内的 `/app/settings.json`

2. **默认推荐**: Asia/Shanghai (UTC+8)

3. **修改时区后**: 
   - 所有定时任务将基于新时区执行
   - 无需重启容器，设置立即生效

4. **日志时间**: 
   - 所有历史日志时间戳不会改变
   - 仅新日志使用新时区

5. **交易时间**: 
   - 市场开盘/收盘时间判断会自动适配时区

## 🔧 故障排查

### 问题 1: 设置页面空白

```bash
# 检查前端容器日志
docker logs quant-frontend

# 检查后端 API 是否可访问
curl http://localhost:8001/api/settings
```

### 问题 2: 保存设置失败

```bash
# 检查后端日志
docker logs quant-backend | grep settings

# 检查 settings.json 权限
docker exec quant-backend ls -la /app/settings.json
```

### 问题 3: 时区不生效

```bash
# 检查容器内时区设置
docker exec quant-backend cat /app/settings.json

# 重启后端容器
docker restart quant-backend
```

## 🔧 后续优化建议

- [ ] 添加时区自动检测（基于浏览器/服务器位置）
- [ ] 添加夏时制自动处理
- [ ] 在日志中显示时区信息
- [ ] 添加时区切换确认提示

---

**更新时间**: 2026-03-12  
**版本**: v1.0.0  
**部署方式**: Docker Compose
