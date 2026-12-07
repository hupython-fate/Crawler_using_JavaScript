// 爬虫引擎：编排「打开浏览器 → 采集各榜单 → 入库」
const { chromium } = require('playwright');
const session = require('../login/session');
const dao = require('../store/dao');
const logBus = require('../logBus');
const { nowMonth, UA, VIEWPORT, STEALTH_ARGS, stealthInit } = require('../util');
const sites = require('../../config/sites');

function siteConfig(name) {
  const s = sites.find((x) => x.name === name);
  if (!s) throw new Error(`未知站点: ${name}`);
  return s;
}

function loadAdapter(name) {
  // 动态加载适配器模块（无打包，纯 Node require）
  const Adapter = require(`./adapters/${name}`);
  return new Adapter(siteConfig(name));
}

// 采集单个站点的全部（或指定）榜单，返回采集条数
async function crawlSite(name, { rankTypes = null } = {}) {
  const site = siteConfig(name);
  const adapter = loadAdapter(name);
  const types = rankTypes || site.rankTypes;
  const crawlTime = nowMonth();

  let browser = null;
  let context;
  if (site.needLogin) {
    if (!session.hasProfile(name)) {
      const err = new Error(`站点「${site.label}」需要登录，请先在界面完成登录`);
      err.code = 'need_login';
      throw err;
    }
    context = await session.newContext(name, { headless: true });
  } else {
    browser = await chromium.launch({ headless: true, args: STEALTH_ARGS });
    context = await browser.newContext({ userAgent: UA, viewport: VIEWPORT });
    await context.addInitScript(stealthInit);
  }

  const page = await context.newPage();

  let total = 0;
  try {
    for (const rt of types) {
      logBus.log(`[${site.label}] 开始采集「${rt.type}」`);
      const logId = await dao.logStart(site.label, rt.type);
      try {
        const items = await adapter.scrape(page, rt);
        await completeDetails(adapter, page, items);
        const rows = items.map((it) => ({
          siteName: site.label,
          rankType: rt.type,
          rankNo: it.rankNo,
          bookName: it.bookName,
          authorName: it.authorName || '',
          intro: it.intro || '',
          crawlTime,
        }));
        await dao.insertRankings(rows);
        await dao.logEnd(logId, 'success', `采集 ${items.length} 条`);
        logBus.log(`[${site.label}] 「${rt.type}」完成：${items.length} 条`);
        total += items.length;
      } catch (e) {
        const code = e.code === 'need_login' ? 'need_login' : 'failed';
        await dao.logEnd(logId, code, e.message);
        logBus.log(`[${site.label}] 「${rt.type}」失败：${e.message}`);
      }
    }
    await dao.updateLastCrawl(site.label, crawlTime, 'success');
  } finally {
    await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
  }
  return total;
}

// 详情页补全：对缺作者/简介的条目，逐个访问详情页补全（最多 max 个）
async function completeDetails(adapter, page, items, max = 50) {
  if (!items.length) return items;
  let done = 0;
  for (let i = 0; i < items.length && done < max; i++) {
    const it = items[i];
    const needAuthor = !it.authorName;
    const needIntro = !it.intro;
    if ((needAuthor || needIntro) && it.bookUrl) {
      try {
        const detail = await adapter.scrapeDetail(page, it.bookUrl);
        if (detail) {
          if (needAuthor && detail.authorName) it.authorName = detail.authorName;
          if (needIntro && detail.intro) it.intro = detail.intro;
        }
        done++;
      } catch (e) {
        // 补全失败不影响榜单数据，字段留空
      }
    }
  }
  return items;
}

// 采集所有启用站点（遵循 GUI 里的启停状态）
async function crawlAll() {
  logBus.log('===== 开始全量采集 =====');
  const dbRows = await dao.listSites();
  const enabledMap = new Map(dbRows.map((r) => [r.site_name, r.enabled]));
  for (const s of sites) {
    if (enabledMap.get(s.label) === 0) {
      logBus.log(`站点「${s.label}」已停用，跳过`);
      continue;
    }
    try {
      const n = await crawlSite(s.name);
      logBus.log(`站点「${s.label}」采集完成，共 ${n} 条`);
    } catch (e) {
      logBus.log(`站点「${s.label}」采集失败：${e.message}`);
    }
  }
  logBus.log('===== 全量采集结束 =====');
}

module.exports = { crawlSite, crawlAll, siteConfig };
