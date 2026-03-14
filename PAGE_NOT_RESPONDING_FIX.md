# 页面无法操作问题排查

## 🐛 问题现象
页面可以正常访问，但按钮点击无反应，无法添加/修改配置。

## 🔍 可能原因

### 1. 浏览器缓存旧版本 JS 文件 ⭐ 最可能

浏览器可能缓存了旧的 JavaScript 文件，导致页面功能异常。

**解决方案**：

#### Chrome/Edge 浏览器
1. 打开开发者工具：`F12` 或 `Ctrl+Shift+I` (Windows) / `Cmd+Option+I` (Mac)
2. 右键点击刷新按钮 → 选择"**清空缓存并硬性重新加载**"
3. 或者：`Ctrl+Shift+R` (Windows) / `Cmd+Shift+R` (Mac)

#### Safari 浏览器
1. 打开开发者工具：`Cmd+Option+I`
2. 右键点击刷新按钮 → 选择"**清空缓存并重新加载**"

#### Firefox 浏览器
1. 打开开发者工具：`F12` 或 `Ctrl+Shift+I`
2. 右键点击刷新按钮 → 选择"**清空缓存并硬性重新加载**"

#### 通用方法
1. 按 `Ctrl+Shift+Delete` (Windows) / `Cmd+Shift+Delete` (Mac)
2. 选择"缓存的图片和文件"
3. 点击"清除数据"
4. 刷新页面

---

### 2. JavaScript 错误

打开浏览器控制台查看是否有错误：

1. 按 `F12` 打开开发者工具
2. 切换到 **Console** 标签
3. 查看是否有红色错误信息
4. 截图发送给开发者

**常见错误**：
- `Uncaught TypeError: ...`
- `Failed to load resource: ...`
- `Network Error: ...`

---

### 3. 网络请求失败

检查 API 请求是否成功：

1. 按 `F12` 打开开发者工具
2. 切换到 **Network** 标签
3. 点击页面上的按钮
4. 查看是否有失败的请求（红色）
5. 检查请求的响应内容

**正常响应**：
- 状态码：200, 201
- 响应数据：JSON 格式

**错误响应**：
- 状态码：400, 404, 500
- 响应数据：错误信息

---

### 4. 端口访问问题

确认访问的是正确的端口：

- **开发环境**: `http://localhost:3001`
- **生产环境**: `http://localhost:3000` (nginx 代理)

从日志看，用户访问的是 `http://192.168.1.2:3001/`，这是正确的。

---

## ✅ 验证步骤

### 步骤 1: 强制刷新浏览器

```bash
# 方法 1: 快捷键
Ctrl + Shift + R  (Windows/Linux)
Cmd + Shift + R   (Mac)

# 方法 2: 开发者工具
F12 → Network → Disable cache → 刷新页面
```

### 步骤 2: 检查 JavaScript 文件版本

打开浏览器控制台，输入：

```javascript
// 检查加载的 JS 文件
document.querySelector('script[src*="index-"]').src
```

应该返回：
```
http://localhost:3001/assets/index-CxbyJScs.js
```

### 步骤 3: 测试 API 连接

在浏览器控制台输入：

```javascript
// 测试数据源 API
fetch('/api/data-sources/')
  .then(r => r.json())
  .then(d => console.log('数据源数量:', d.length))

// 测试 AI 配置 API
fetch('/api/ai-configs/')
  .then(r => r.json())
  .then(d => console.log('AI 配置数量:', d.length))
```

应该看到正常的数据返回。

---

## 🔧 高级排查

### 如果以上方法都无效

#### 1. 清除 Service Worker

有些浏览器使用 Service Worker 缓存：

```javascript
// 在控制台执行
navigator.serviceWorker.getRegistrations().then(registrations => {
  registrations.forEach(reg => reg.unregister())
})
```

#### 2. 使用无痕模式

打开浏览器的无痕/隐私模式访问：
- Chrome: `Ctrl+Shift+N` / `Cmd+Shift+N`
- Firefox: `Ctrl+Shift+P` / `Cmd+Shift+P`

#### 3. 检查浏览器扩展

某些浏览器扩展可能干扰页面功能：
- 禁用所有扩展
- 刷新页面测试
- 逐个启用扩展排查

---

## 📞 需要帮助？

如果以上方法都无法解决问题，请提供以下信息：

1. **浏览器版本**: Chrome/Firefox/Safari/Edge?
2. **操作系统**: Windows/Mac/Linux/iOS/Android?
3. **控制台错误**: F12 → Console 的截图
4. **网络请求**: F12 → Network 的截图
5. **具体现象**: 哪个按钮点击无反应？有什么错误提示？

---

*创建时间：2026-03-14 08:45 (Asia/Shanghai)*
