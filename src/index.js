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

// 开机补采：若本月尚未采集过（例如定时触发时电脑关机），开机后自动补采
async function autoRecover() {
  try {
    const dao = require('./store/dao');
    const logBus = require('./logBus');
    const dbRows = await dao.listSites();
    const now = new Date();
    const p = (n) => String(n).padStart(2, '0');
    const monthPrefix = `${now.getFullYear()}-${p(now.getMonth() + 1)}`;
    const hasSuccessThisMonth = dbRows.some(
      (r) => r.last_crawl_time && String(r.last_crawl_time).startsWith(monthPrefix) && r.last_status === 'success'
    );
    if (!hasSuccessThisMonth) {
      logBus.log(`检测到 ${monthPrefix} 本月尚无成功采集（可能定时时电脑关机），自动触发补采`);
      await crawlAll();
    } else {
      logBus.log(`本月 ${monthPrefix} 已有成功采集记录，跳过开机补采`);
    }
  } catch (e) {
    // 补采检查失败不影响服务启动
  }
}

// 启动后延迟 5 秒检查是否需要补采（等 Web 服务就绪）
setTimeout(autoRecover, 5000);
