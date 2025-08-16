const { captureWebsiteScreenshot, batchCaptureScreenshots, captureLongPageScreenshot } = require('./index.js');

// 演示使用
async function main() {
  try {
    console.log('=== Playwright 网页截图工具演示 ===\n');
    
    // 单个网址截图示例（普通模式）
    console.log('1. 普通截图示例:');
    await captureWebsiteScreenshot('https://www.baidu.com', {
      outputPath: 'screenshots/baidu.png',
      viewport: { width: 1920, height: 1080 },
      fullPage: true
    });
    
    // 长页面截图示例（启用滚动加载）
    console.log('\n2. 长页面截图示例（GitHub - 自动处理懒加载）:');
    await captureLongPageScreenshot('https://www.github.com', {
      outputPath: 'screenshots/github_full.png',
      viewport: { width: 1920, height: 1080 },
      scrollDelay: 1500 // 稍慢一点的滚动速度
    });
    
    console.log('\n3. 批量截图示例:');
    
    // 批量截图示例（修复fullPage设置）
    const urls = [
      { url: 'https://www.google.com', name: 'google.png' },
      { url: 'https://www.stackoverflow.com', name: 'stackoverflow.png' }
    ];
    
    await batchCaptureScreenshots(urls, {
      outputDir: 'screenshots',
      viewport: { width: 1920, height: 1080 },
      fullPage: true, // 修复：改为true以截取完整页面
      format: 'png',
      enableScrollLoading: true, // 启用滚动加载
      scrollDelay: 1000
    });
    
    console.log('\n4. 移动设备视图截图示例:');
    await captureWebsiteScreenshot('https://www.stackoverflow.com', {
      outputPath: 'screenshots/stackoverflow_mobile.png',
      viewport: { width: 375, height: 667 }, // 手机尺寸
      fullPage: true,
      enableScrollLoading: true
    });
    
    console.log('\n=== 所有截图任务完成 ===');
    console.log('提示：');
    console.log('- 使用 captureLongPageScreenshot() 来截取有懒加载内容的长页面');
    console.log('- 设置 enableScrollLoading: true 来处理动态加载的内容');
    console.log('- 调整 scrollDelay 来控制滚动速度（较慢的网站需要更长的延迟）');
    
  } catch (error) {
    console.error('程序执行出错:', error);
  }
}

// 执行演示
if (require.main === module) {
  main();
}
