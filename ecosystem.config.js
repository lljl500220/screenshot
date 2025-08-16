module.exports = {
  apps: [{
    name: 'myexpress-screenshot',
    script: 'server.js',
    cwd: '/home/qinzhuan/express',
    instances: 1,
    exec_mode: 'fork',
    
    // 环境变量
    env: {
      NODE_ENV: 'development',
      PORT: 3000
    },
    
    // 生产环境变量
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000,
      MAX_FILE_SIZE: '10485760',
      SCREENSHOT_TIMEOUT: '60000',
      SCROLL_DELAY: '1000'
    },
    
    // 日志配置
    log_file: '/var/log/myexpress/combined.log',
    out_file: '/var/log/myexpress/out.log',
    error_file: '/var/log/myexpress/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    
    // 进程管理
    max_memory_restart: '1G',
    min_uptime: '10s',
    max_restarts: 10,
    restart_delay: 4000,
    
    // 自动重启
    autorestart: true,
    watch: false,
    ignore_watch: [
      'node_modules',
      'screenshots',
      'logs',
      '*.log',
      '.git'
    ],
    
    // 健康检查
    health_check_grace_period: 3000,
    
    // 优雅关闭
    kill_timeout: 5000,
    listen_timeout: 3000,
    
    // 高级配置
    node_args: '--max-old-space-size=1024',
    
    // 错误处理
    exp_backoff_restart_delay: 100,
    
    // 监控
    pmx: true,
    
    // 集群模式配置（如果需要高并发可以启用）
    // instances: 'max',
    // exec_mode: 'cluster'
  }],

  // 部署配置
  deploy: {
    production: {
      user: 'ubuntu',
      host: ['your-server-ip'],
      ref: 'origin/main',
      repo: 'git@github.com:your-username/MyExpress.git',
      path: '/var/www/myexpress',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && npx playwright install && pm2 reload ecosystem.config.js --env production',
      'pre-setup': ''
    }
  }
};
