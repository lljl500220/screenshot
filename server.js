const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const { captureWebsiteScreenshot, batchCaptureScreenshots, captureLongPageScreenshot } = require('./index.js');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"]
    }
  }
}));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 静态文件服务 - 提供截图文件访问
app.use('/screenshots', express.static(path.join(__dirname, 'screenshots')));

// 静态文件服务 - 提供前端页面
app.use(express.static(path.join(__dirname, 'public')));

// 确保 screenshots 目录存在
const screenshotsDir = path.join(__dirname, 'screenshots');
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true });
}

// 健康检查接口
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'Playwright Screenshot Service'
  });
});

// 获取所有截图列表
app.get('/api/screenshots', (req, res) => {
  try {
    const files = fs.readdirSync(screenshotsDir)
      .filter(file => /\.(png|jpg|jpeg)$/i.test(file))
      .map(file => {
        const filePath = path.join(screenshotsDir, file);
        const stats = fs.statSync(filePath);
        return {
          filename: file,
          url: `/screenshots/${file}`,
          size: stats.size,
          created: stats.birthtime,
          modified: stats.mtime
        };
      })
      .sort((a, b) => new Date(b.created) - new Date(a.created));

    res.json({
      success: true,
      count: files.length,
      screenshots: files
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: '获取截图列表失败',
      details: error.message
    });
  }
});

// 单个网址截图接口
app.post('/api/screenshot', async (req, res) => {
  try {
    const { 
      url, 
      filename,
      viewport = { width: 1920, height: 1080 },
      fullPage = true,
      format = 'png',
      quality = 90,
      timeout = 30000,
      enableScrollLoading = false,
      scrollDelay = 1000
    } = req.body;

    // 验证必需参数
    if (!url) {
      return res.status(400).json({
        success: false,
        error: '缺少必需参数: url'
      });
    }

    // 验证 URL 格式
    try {
      new URL(url);
    } catch {
      return res.status(400).json({
        success: false,
        error: '无效的 URL 格式'
      });
    }

    // 生成文件名
    const timestamp = Date.now();
    const extension = format === 'jpeg' ? 'jpg' : format;
    const outputFilename = filename || `screenshot_${timestamp}.${extension}`;
    const outputPath = path.join(screenshotsDir, outputFilename);

    console.log(`收到截图请求: ${url}`);

    // 执行截图
    const imagePath = await captureWebsiteScreenshot(url, {
      outputPath,
      viewport,
      fullPage,
      format,
      quality,
      timeout,
      enableScrollLoading,
      scrollDelay
    });

    const stats = fs.statSync(imagePath);
    
    res.json({
      success: true,
      message: '截图成功',
      data: {
        filename: outputFilename,
        url: `/screenshots/${outputFilename}`,
        fullUrl: `${req.protocol}://${req.get('host')}/screenshots/${outputFilename}`,
        size: stats.size,
        format: format,
        dimensions: viewport,
        created: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('截图失败:', error);
    res.status(500).json({
      success: false,
      error: '截图失败',
      details: error.message
    });
  }
});

// 长页面截图接口（自动启用滚动加载）
app.post('/api/screenshot/long', async (req, res) => {
  try {
    const { 
      url, 
      filename,
      viewport = { width: 1920, height: 1080 },
      format = 'png',
      quality = 90,
      scrollDelay = 1000,
      timeout = 60000 // 长页面需要更长的超时时间
    } = req.body;

    // 验证必需参数
    if (!url) {
      return res.status(400).json({
        success: false,
        error: '缺少必需参数: url'
      });
    }

    // 验证 URL 格式
    try {
      new URL(url);
    } catch {
      return res.status(400).json({
        success: false,
        error: '无效的 URL 格式'
      });
    }

    // 生成文件名
    const timestamp = Date.now();
    const extension = format === 'jpeg' ? 'jpg' : format;
    const outputFilename = filename || `long_screenshot_${timestamp}.${extension}`;
    const outputPath = path.join(screenshotsDir, outputFilename);

    console.log(`收到长页面截图请求: ${url}`);

    // 执行长页面截图
    const imagePath = await captureLongPageScreenshot(url, {
      outputPath,
      viewport,
      format,
      quality,
      scrollDelay,
      timeout
    });

    const stats = fs.statSync(imagePath);
    
    res.json({
      success: true,
      message: '长页面截图成功',
      data: {
        filename: outputFilename,
        url: `/screenshots/${outputFilename}`,
        fullUrl: `${req.protocol}://${req.get('host')}/screenshots/${outputFilename}`,
        size: stats.size,
        format: format,
        dimensions: viewport,
        created: new Date().toISOString(),
        type: 'long_page'
      }
    });

  } catch (error) {
    console.error('长页面截图失败:', error);
    res.status(500).json({
      success: false,
      error: '长页面截图失败',
      details: error.message
    });
  }
});

// 批量截图接口
app.post('/api/screenshots/batch', async (req, res) => {
  try {
    const { 
      urls,
      globalOptions = {}
    } = req.body;

    // 验证必需参数
    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({
        success: false,
        error: '缺少必需参数: urls (数组)'
      });
    }

    // 验证 URLs
    for (const urlConfig of urls) {
      const url = typeof urlConfig === 'string' ? urlConfig : urlConfig.url;
      if (!url) {
        return res.status(400).json({
          success: false,
          error: '每个 URL 配置都必须包含 url 字段'
        });
      }
      
      try {
        new URL(url);
      } catch {
        return res.status(400).json({
          success: false,
          error: `无效的 URL 格式: ${url}`
        });
      }
    }

    console.log(`收到批量截图请求，共 ${urls.length} 个网址`);

    // 设置默认选项
    const options = {
      outputDir: screenshotsDir,
      viewport: { width: 1920, height: 1080 },
      fullPage: true,
      format: 'png',
      quality: 90,
      timeout: 30000,
      ...globalOptions
    };

    // 执行批量截图
    const results = await batchCaptureScreenshots(urls, options);

    // 处理结果
    const screenshots = [];
    const errors = [];

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const urlConfig = urls[i];
      const url = typeof urlConfig === 'string' ? urlConfig : urlConfig.url;
      
      if (result) {
        const filename = path.basename(result);
        const stats = fs.statSync(result);
        
        screenshots.push({
          url: url,
          filename: filename,
          downloadUrl: `/screenshots/${filename}`,
          fullUrl: `${req.protocol}://${req.get('host')}/screenshots/${filename}`,
          size: stats.size,
          created: new Date().toISOString()
        });
      } else {
        errors.push({
          url: url,
          error: '截图失败'
        });
      }
    }

    res.json({
      success: true,
      message: `批量截图完成，成功 ${screenshots.length} 个，失败 ${errors.length} 个`,
      data: {
        total: urls.length,
        successful: screenshots.length,
        failed: errors.length,
        screenshots: screenshots,
        errors: errors
      }
    });

  } catch (error) {
    console.error('批量截图失败:', error);
    res.status(500).json({
      success: false,
      error: '批量截图失败',
      details: error.message
    });
  }
});

// 删除截图接口
app.delete('/api/screenshot/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(screenshotsDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        error: '文件不存在'
      });
    }

    fs.unlinkSync(filePath);
    
    res.json({
      success: true,
      message: '文件删除成功',
      filename: filename
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: '删除文件失败',
      details: error.message
    });
  }
});

// 清理所有截图接口
app.delete('/api/screenshots', (req, res) => {
  try {
    const files = fs.readdirSync(screenshotsDir)
      .filter(file => /\.(png|jpg|jpeg)$/i.test(file));

    let deletedCount = 0;
    files.forEach(file => {
      try {
        fs.unlinkSync(path.join(screenshotsDir, file));
        deletedCount++;
      } catch (err) {
        console.error(`删除文件 ${file} 失败:`, err);
      }
    });

    res.json({
      success: true,
      message: `清理完成，删除了 ${deletedCount} 个文件`,
      deleted: deletedCount
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: '清理文件失败',
      details: error.message
    });
  }
});

// API 文档接口
app.get('/api/docs', (req, res) => {
  const docs = {
    service: 'Playwright Screenshot Service',
    version: '1.0.0',
    endpoints: {
      'GET /health': {
        description: '健康检查',
        response: '服务状态信息'
      },
      'GET /api/screenshots': {
        description: '获取所有截图列表',
        response: '截图文件列表'
      },
      'POST /api/screenshot': {
        description: '单个网址截图',
        parameters: {
          url: '必需，要截图的网址',
          filename: '可选，输出文件名',
          viewport: '可选，视口大小 {width, height}',
          fullPage: '可选，是否全页面截图',
          format: '可选，图片格式 png/jpeg',
          quality: '可选，JPEG质量 1-100',
          timeout: '可选，超时时间（毫秒）',
          enableScrollLoading: '可选，是否启用滚动加载',
          scrollDelay: '可选，滚动间隔时间（毫秒）'
        }
      },
      'POST /api/screenshot/long': {
        description: '长页面截图（自动启用滚动加载）',
        parameters: {
          url: '必需，要截图的网址',
          filename: '可选，输出文件名',
          viewport: '可选，视口大小 {width, height}',
          format: '可选，图片格式 png/jpeg',
          quality: '可选，JPEG质量 1-100',
          scrollDelay: '可选，滚动间隔时间（毫秒）',
          timeout: '可选，超时时间（毫秒，默认60秒）'
        }
      },
      'POST /api/screenshots/batch': {
        description: '批量截图',
        parameters: {
          urls: '必需，URL配置数组',
          globalOptions: '可选，全局配置选项'
        }
      },
      'DELETE /api/screenshot/:filename': {
        description: '删除指定截图',
        parameters: {
          filename: '要删除的文件名'
        }
      },
      'DELETE /api/screenshots': {
        description: '清理所有截图'
      },
      'GET /screenshots/:filename': {
        description: '访问截图文件',
        note: '直接返回图片文件'
      }
    },
    examples: {
      singleScreenshot: {
        url: 'POST /api/screenshot',
        body: {
          url: 'https://www.example.com',
          viewport: { width: 1920, height: 1080 },
          fullPage: true,
          format: 'png',
          enableScrollLoading: true,
          scrollDelay: 1000
        }
      },
      longPageScreenshot: {
        url: 'POST /api/screenshot/long',
        body: {
          url: 'https://github.com/microsoft/vscode',
          viewport: { width: 1920, height: 1080 },
          format: 'png',
          scrollDelay: 1500
        }
      },
      batchScreenshot: {
        url: 'POST /api/screenshots/batch',
        body: {
          urls: [
            { url: 'https://www.example1.com', name: 'example1.png' },
            { url: 'https://www.example2.com', name: 'example2.png' }
          ],
          globalOptions: {
            viewport: { width: 1366, height: 768 },
            format: 'png',
            enableScrollLoading: true
          }
        }
      }
    }
  };

  res.json(docs);
});

// 根路径 - 简单的 API 信息
app.get('/', (req, res) => {
  res.json({
    service: 'Playwright Screenshot Service',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      docs: '/api/docs',
      health: '/health',
      screenshot: 'POST /api/screenshot',
      longPageScreenshot: 'POST /api/screenshot/long',
      batchScreenshot: 'POST /api/screenshots/batch',
      listScreenshots: 'GET /api/screenshots'
    },
    message: '欢迎使用网页截图服务！访问 /api/docs 查看详细文档。'
  });
});

// 404 处理
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: '接口不存在',
    availableEndpoints: [
      'GET /',
      'GET /health',
      'GET /api/docs',
      'GET /api/screenshots',
      'POST /api/screenshot',
      'POST /api/screenshot/long',
      'POST /api/screenshots/batch',
      'DELETE /api/screenshot/:filename',
      'DELETE /api/screenshots'
    ]
  });
});

// 错误处理中间件
app.use((error, req, res, next) => {
  console.error('服务器错误:', error);
  res.status(500).json({
    success: false,
    error: '服务器内部错误',
    details: process.env.NODE_ENV === 'development' ? error.message : '请联系管理员'
  });
});

// 启动服务器
app.listen(PORT,'0.0.0.0', () => {
  console.log(`🚀 Playwright 截图服务已启动`);
  console.log(`📍 服务地址: http://localhost:${PORT}`);
  console.log(`📖 API 文档: http://localhost:${PORT}/api/docs`);
  console.log(`💓 健康检查: http://localhost:${PORT}/health`);
  console.log(`📸 普通截图: POST http://localhost:${PORT}/api/screenshot`);
  console.log(`📜 长页面截图: POST http://localhost:${PORT}/api/screenshot/long`);
  console.log(`📦 批量截图: POST http://localhost:${PORT}/api/screenshots/batch`);
  console.log(`🗂  截图文件: http://localhost:${PORT}/screenshots/`);
  console.log('');
  console.log('使用示例:');
  console.log('# 普通截图');
  console.log('curl -X POST http://localhost:3000/api/screenshot \\');
  console.log('  -H "Content-Type: application/json" \\');
  console.log('  -d \'{"url":"https://www.baidu.com","enableScrollLoading":true}\'');
  console.log('');
  console.log('# 长页面截图（自动处理滚动）');
  console.log('curl -X POST http://localhost:3000/api/screenshot/long \\');
  console.log('  -H "Content-Type: application/json" \\');
  console.log('  -d \'{"url":"https://github.com"}\'');
});

module.exports = app;
