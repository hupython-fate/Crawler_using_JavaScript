// 入口：启动 Web 服务 + 定时调度
const express = require('express');
const path = require('path');
const api = require('./routes/api');
const scheduler = require('./scheduler/cron');
const { crawlAll } = require('./spider/engine');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'web')));
app.use('/api', api);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`✅ 小说排行榜爬虫已启动：http://localhost:${PORT}`);
});

// 默认定时：每月 1 号 00:00 全量采集（可在 GUI 中修改）
scheduler.start(process.env.CRON || '0 0 1 * *', () => crawlAll());
