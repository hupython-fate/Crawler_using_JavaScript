// pm2 进程管理配置：用于进程守护 + 开机自启动
module.exports = {
  apps: [
    {
      name: 'novel-spider',
      script: 'src/index.js',
      cwd: __dirname,
      instances: 1,
      autorestart: true,
      max_restarts: 10,
      env: { NODE_ENV: 'production', PORT: 3000 },
    },
  ],
};
