# MyExpress 截图服务

一个基于 Playwright 的高性能网页截图服务，支持长页面滚动加载、批量截图等功能。

## ✨ 功能特点

- 🚀 **高性能截图** - 基于 Playwright 引擎，支持现代浏览器
- 📜 **长页面支持** - 自动滚动加载，完整截取懒加载内容
- 📦 **批量处理** - 支持多个网址同时截图
- 🔧 **灵活配置** - 支持多种输出格式、视口大小等
- 🌐 **RESTful API** - 完整的 HTTP API 接口
- 🛡️ **生产就绪** - PM2 支持、Nginx 配置、系统服务等

## 🚀 快速开始

### 本地开发

```bash
# 克隆项目
git clone https://github.com/your-username/MyExpress.git
cd MyExpress

# 安装依赖
npm install

# 安装浏览器
npm run install-browsers

# 启动开发服务器
npm run dev

# 测试截图功能
npm run demo
```

### 生产部署

```bash
# 完整部署（推荐）
npm run deploy

# 或手动步骤
npm run setup
npm run pm2:start
```

## 📚 API 文档

### 基础接口

- `GET /health` - 健康检查
- `GET /api/docs` - API 文档
- `GET /api/screenshots` - 获取截图列表

### 截图接口

#### 1. 普通截图
```bash
POST /api/screenshot
Content-Type: application/json

{
  "url": "https://www.example.com",
  "viewport": { "width": 1920, "height": 1080 },
  "fullPage": true,
  "format": "png",
  "enableScrollLoading": true,
  "scrollDelay": 1000
}
```

#### 2. 长页面截图（推荐）
```bash
POST /api/screenshot/long
Content-Type: application/json

{
  "url": "https://github.com",
  "viewport": { "width": 1920, "height": 1080 },
  "format": "png",
  "scrollDelay": 1500
}
```

#### 3. 批量截图
```bash
POST /api/screenshots/batch
Content-Type: application/json

{
  "urls": [
    { "url": "https://www.example1.com", "name": "example1.png" },
    { "url": "https://www.example2.com", "name": "example2.png" }
  ],
  "globalOptions": {
    "viewport": { "width": 1366, "height": 768 },
    "enableScrollLoading": true
  }
}
```

## 🔧 配置选项

### 截图参数

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `url` | string | - | 要截图的网址（必需）|
| `viewport` | object | `{width: 1920, height: 1080}` | 视口大小 |
| `fullPage` | boolean | `true` | 是否截取全页面 |
| `format` | string | `png` | 图片格式（png/jpeg）|
| `quality` | number | `90` | JPEG 质量（1-100）|
| `timeout` | number | `30000` | 超时时间（毫秒）|
| `enableScrollLoading` | boolean | `false` | 是否启用滚动加载 |
| `scrollDelay` | number | `1000` | 滚动间隔时间（毫秒）|

### 环境变量

复制 `config.env` 文件并根据需要修改：

```bash
cp config.env .env
```

主要配置项：
- `NODE_ENV` - 运行环境
- `PORT` - 服务端口
- `SCREENSHOT_TIMEOUT` - 截图超时时间
- `SCROLL_DELAY` - 滚动延迟时间

## 🚀 部署指南

### 1. PM2 部署

```bash
# 启动服务
npm run pm2:start

# 查看状态
npm run pm2:status

# 查看日志
npm run pm2:logs

# 重启服务
npm run pm2:restart
```

### 2. 自动部署脚本

```bash
# 完整部署流程
./deploy.sh deploy

# 其他操作
./deploy.sh start      # 启动服务
./deploy.sh stop       # 停止服务
./deploy.sh restart    # 重启服务
./deploy.sh status     # 查看状态
./deploy.sh logs       # 查看日志
./deploy.sh backup     # 备份当前版本
./deploy.sh cleanup    # 清理日志
```

### 3. 系统服务

```bash
# 安装系统服务
sudo cp myexpress.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable myexpress
sudo systemctl start myexpress
```

### 4. Nginx 配置

```bash
# 安装 Nginx 配置
sudo cp nginx.conf /etc/nginx/sites-available/myexpress
sudo ln -s /etc/nginx/sites-available/myexpress /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## 📊 监控和维护

### 日志管理

```bash
# 查看实时日志
npm run logs:view

# 查看错误日志
npm run logs:error

# 清理日志
npm run logs:clear
```

### 清理任务

```bash
# 清理截图文件（1天前）
npm run cleanup:screenshots

# 清理日志文件（7天前）
npm run cleanup:logs

# 清理所有
npm run cleanup:all
```

### 健康检查

```bash
# 检查服务健康状态
npm run health

# 测试截图 API
npm run test:api
```

## 🛠️ 开发

### 项目结构

```
MyExpress/
├── index.js              # 核心截图功能
├── server.js             # Express 服务器
├── demo.js               # 演示脚本
├── ecosystem.config.js   # PM2 配置
├── deploy.sh             # 部署脚本
├── nginx.conf            # Nginx 配置
├── myexpress.service     # systemd 服务配置
├── config.env            # 环境变量配置
├── package.json          # 项目配置
├── public/               # 静态文件
├── screenshots/          # 截图输出目录
└── README.md             # 项目文档
```

### 核心功能

1. **`captureWebsiteScreenshot()`** - 基础截图功能
2. **`captureLongPageScreenshot()`** - 长页面截图（自动滚动）
3. **`batchCaptureScreenshots()`** - 批量截图功能

### 滚动加载原理

```javascript
// 自动检测页面高度变化
let previousHeight = await page.evaluate('document.body.scrollHeight');
await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
let currentHeight = await page.evaluate('document.body.scrollHeight');

// 高度不变时停止滚动
if (currentHeight === previousHeight) break;
```

## 🔒 安全建议

1. **使用 HTTPS** - 生产环境必须启用 SSL
2. **限制访问** - 可选择添加 Basic Auth
3. **防火墙配置** - 只开放必要端口
4. **定期更新** - 保持依赖包最新
5. **监控日志** - 定期检查异常访问

## 📝 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📞 支持

如有问题，请创建 [Issue](https://github.com/your-username/MyExpress/issues)。
