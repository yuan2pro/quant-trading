# ✅ Bark 推送配置完成

## 📱 配置信息

**Bark 设备 Key**: `5LvMWfEiLnwhTY6dqjYfkj`

**推送 URL**: `https://api.day.app/5LvMWfEiLnwhTY6dqjYfkj/`

**标题格式**: `💹 量化交易系统`

## ✅ 已配置内容

### 1. 后端支持 ✅
- Bark 推送代码已添加到 `notifications.py`
- 支持完整 URL 配置
- 支持分开配置（server_url + device_key）

### 2. 前端配置 ✅
- 通知页面添加 Bark 选项
- 配置界面支持输入完整 URL
- 提示格式：`https://api.day.app/YOUR_DEVICE_KEY/`

### 3. 数据库配置 ✅
```json
{
  "id": 2,
  "name": "Bark 推送",
  "channel_type": "bark",
  "config_data": {
    "webhook_url": "https://api.day.app/5LvMWfEiLnwhTY6dqjYfkj/"
  },
  "is_active": true
}
```

## 🧪 测试推送

### 方法 1：直接调用 Bark API
```bash
curl -X POST "https://api.day.app/5LvMWfEiLnwhTY6dqjYfkj/" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "💹 量化交易系统",
    "body": "这是一条测试通知",
    "sound": "alarm"
  }'
```

### 方法 2：通过系统 API
```bash
# 访问通知页面测试
http://localhost:3001/notifications

# 点击"测试"按钮
```

## 📝 推送场景

系统会在以下情况发送 Bark 推送：

1. **交易信号** - 策略生成买入/卖出信号
2. **订单成交** - 交易执行完成
3. **价格预警** - 价格突破阈值
4. **系统告警** - 系统异常
5. **日报总结** - 每日交易总结
6. **风险预警** - 仓位/回撤风险

## 🔧 配置位置

**前端**: http://localhost:3001/notifications

**查看配置**:
```bash
curl http://localhost:8001/api/notifications/configs/
```

## 📊 推送格式

**标题**: `💹 量化交易系统`

**内容**: 具体通知内容

**声音**: alarm（提醒音）

**徽章**: 1（未读数）

---

**状态**: ✅ 配置完成
**时间**: 2026-03-12 00:47
**设备 Key**: 5LvMWfEiLnwhTY6dqjYfkj
