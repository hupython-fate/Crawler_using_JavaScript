// REST API 路由
const express = require('express');
const router = express.Router();
const dao = require('../store/dao');
const logBus = require('../logBus');
const { crawlSite, crawlAll, siteConfig } = require('../spider/engine');
const session = require('../login/session');
const sites = require('../../config/sites');
const scheduler = require('../scheduler/cron');

// 内存中登录浏览器上下文：siteName -> { ctx }
const loginContexts = new Map();

// —— 站点列表（合并 config/sites.js 与数据库状态）——
router.get('/sites', async (req, res) => {
  try {
    const dbRows = await dao.listSites();
    const dbMap = new Map(dbRows.map((r) => [r.site_name, r]));
    const list = sites.map((s) => {
      const d = dbMap.get(s.label) || {};
      return {
        name: s.name,
        label: s.label,
        needLogin: s.needLogin,
        rankTypes: s.rankTypes.map((r) => r.type),
        enabled: d.enabled == null ? 1 : d.enabled,
        loggedIn: d.logged_in == null ? 0 : d.logged_in,
        lastCrawlTime: d.last_crawl_time,
        lastStatus: d.last_status,
        loginOpen: loginContexts.has(s.name),
      };
    });
    res.json({ ok: true, data: list });
  } catch (e) {
    res.status(500).json({ ok: false, msg: e.message });
  }
});

// —— 历史数据查询 ——
router.get('/rankings', async (req, res) => {
  try {
    const { site, rankType, from, to, limit } = req.query;
    const rows = await dao.queryRankings({ site, rankType, from, to, limit });
    res.json({ ok: true, data: rows });
  } catch (e) {
    res.status(500).json({ ok: false, msg: e.message });
  }
});

// 筛选用元数据（可选站点、榜单类型）
router.get('/meta', async (req, res) => {
  try {
    const rankTypes = await dao.distinctValues('rank_type');
    const siteNames = await dao.distinctValues('site_name');
    res.json({ ok: true, data: { rankTypes, siteNames } });
  } catch (e) {
    res.status(500).json({ ok: false, msg: e.message });
  }
});

// —— 采集触发（异步执行，立即返回）——
router.post('/crawl', async (req, res) => {
  const { site, rankType } = req.body || {};
  res.json({ ok: true, msg: '采集任务已启动' });
  try {
    if (site) {
      let rt = null;
      if (rankType) {
        const list = siteConfig(site).rankTypes.filter((r) => r.type === rankType);
        if (list.length) rt = list;
      }
      await crawlSite(site, { rankTypes: rt });
    } else {
      await crawlAll();
    }
  } catch (e) {
    logBus.log(`采集异常：${e.message}`);
  }
});

// —— 运行日志轮询 ——
router.get('/logs', (req, res) => {
  const after = Number(req.query.after) || 0;
  res.json({ ok: true, data: logBus.since(after) });
});

// —— 登录（人工辅助）——
router.post('/login/start', async (req, res) => {
  const { site } = req.body || {};
  const cfg = sites.find((s) => s.name === site);
  if (!cfg) return res.status(400).json({ ok: false, msg: '未知站点' });
  if (loginContexts.has(site)) return res.json({ ok: false, msg: '该站点登录窗口已打开' });
  try {
    const { ctx } = await session.openLoginBrowser(site, cfg.rankTypes[0].url, { headless: false });
    loginContexts.set(site, { ctx });
    res.json({ ok: true, msg: `已打开「${cfg.label}」浏览器窗口，请在窗口中完成登录后回来点「完成登录」` });
  } catch (e) {
    res.status(500).json({ ok: false, msg: e.message });
  }
});

router.post('/login/finish', async (req, res) => {
  const { site } = req.body || {};
  const h = loginContexts.get(site);
  if (!h) return res.json({ ok: false, msg: '该站点没有进行中的登录' });
  try {
    await h.ctx.close();
    loginContexts.delete(site);
    const cfg = sites.find((s) => s.name === site);
    await dao.setLoggedIn(cfg.label, true);
    res.json({ ok: true, msg: '登录会话已保存' });
  } catch (e) {
    res.status(500).json({ ok: false, msg: e.message });
  }
});

// —— 定时调度 ——
router.get('/schedule', (req, res) => {
  res.json({ ok: true, data: scheduler.status() });
});

router.post('/schedule', async (req, res) => {
  const { expr } = req.body || {};
  try {
    scheduler.start(expr, () => crawlAll());
    res.json({ ok: true, msg: '定时任务已更新', data: scheduler.status() });
  } catch (e) {
    res.status(400).json({ ok: false, msg: e.message });
  }
});

// —— 站点启停 ——
router.post('/sites/toggle', async (req, res) => {
  const { site, enabled } = req.body || {};
  const cfg = sites.find((s) => s.name === site);
  if (!cfg) return res.status(400).json({ ok: false, msg: '未知站点' });
  try {
    await dao.updateEnabled(cfg.label, enabled ? 1 : 0);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, msg: e.message });
  }
});

module.exports = router;
