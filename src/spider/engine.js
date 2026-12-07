// 爬虫引擎：编排「打开浏览器 → 采集各榜单 → 入库」，带失败重试与断点保护
const { chromium } = require('playwright');
const session = require('../login/session');
const dao = require('../store/dao');
const logBus = require('../logBus');
const { nowMonth, UA, VIEWPORT, STEALTH_ARGS, stealthInit } = require('../util');
const sites = require('../../config/sites');

const MAX_RETRY = 3; // 单榜单重试次数
const SITE_RETRY = 2; // 站点级重试次数（浏览器崩溃等）
const RETRY_DELAY = 3000; // 重试间隔（毫秒）

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// 全局采集锁：防止定时、开机补采、手动触发并发执行
let crawling = false;

function isCrawling() {
  return crawling;
}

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
// 内置单榜单重试 + 站点级重试（重建浏览器）
// skipLock：由 crawlAll 内部调用时传 true，避免重复加锁
async function crawlSite(name, { rankTypes = null, skipLock = false } = {}) {
  if (!skipLock && crawling) {
    logBus.log(`已有采集任务进行中，站点「${name}」本次触发被跳过`);
    return 0;
  }
  if (!skipLock) crawling = true;

  try {
  const site = siteConfig(name);
  const adapter = loadAdapter(name);
  const types = rankTypes || site.rankTypes;
  const crawlTime = nowMonth();

  let total = 0;

  // 站点级重试：浏览器崩溃等整体失败时，重建浏览器重试
  for (let siteAttempt = 1; siteAttempt <= SITE_RETRY; siteAttempt++) {
    let browser = null;
    let context = null;
    try {
      // 启动浏览器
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

      // 逐榜单采集（单榜单重试，失败不中断站点）
      let allSuccess = true;
      for (const rt of types) {
        logBus.log(`[${site.label}] 开始采集「${rt.type}」`);
        let ok = false;
        let lastErr = null;
        for (let attempt = 1; attempt <= MAX_RETRY; attempt++) {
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
            ok = true;
            break;
          } catch (e) {
            lastErr = e;
            await dao.logEnd(logId, 'failed', e.message);
            if (attempt < MAX_RETRY) {
              logBus.log(`[${site.label}] 「${rt.type}」第 ${attempt} 次失败，${RETRY_DELAY / 1000} 秒后重试：${e.message}`);
              await sleep(RETRY_DELAY);
            }
          }
        }
        if (!ok) {
          allSuccess = false;
          logBus.log(`[${site.label}] 「${rt.type}」重试 ${MAX_RETRY} 次仍失败：${lastErr ? lastErr.message : '未知错误'}`);
        }
      }

      await dao.updateLastCrawl(site.label, crawlTime, allSuccess ? 'success' : 'failed');
      return total; // 站点处理完毕（即使部分榜单失败，也返回已采条数）
    } catch (e) {
      // 站点级异常（浏览器崩溃、登录缺失等）
      if (siteAttempt < SITE_RETRY) {
        logBus.log(`[${site.label}] 站点级失败，${RETRY_DELAY / 1000} 秒后整体重试：${e.message}`);
        await sleep(RETRY_DELAY);
      } else {
        logBus.log(`[${site.label}] 站点级重试 ${SITE_RETRY} 次仍失败：${e.message}`);
        throw e;
      }
    } finally {
      if (context) await context.close().catch(() => {});
      if (browser) await browser.close().catch(() => {});
    }
  }
  return total;
  } finally {
    if (!skipLock) crawling = false;
  }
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
  if (crawling) {
    logBus.log('已有采集任务进行中，跳过本次全量采集');
    return;
  }
  crawling = true;
  try {
    logBus.log('===== 开始全量采集 =====');
    const dbRows = await dao.listSites();
    const enabledMap = new Map(dbRows.map((r) => [r.site_name, r.enabled]));
    for (const s of sites) {
      if (enabledMap.get(s.label) === 0) {
        logBus.log(`站点「${s.label}」已停用，跳过`);
        continue;
      }
      try {
        const n = await crawlSite(s.name, { skipLock: true });
        logBus.log(`站点「${s.label}」采集完成，共 ${n} 条`);
      } catch (e) {
        // crawlSite 内部已重试，此处仅记录，继续下一个站点
        logBus.log(`站点「${s.label}」采集失败：${e.message}`);
      }
    }
    logBus.log('===== 全量采集结束 =====');
  } finally {
    crawling = false;
  }
}

module.exports = { crawlSite, crawlAll, siteConfig, isCrawling };
