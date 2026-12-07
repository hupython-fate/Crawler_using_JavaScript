const BaseAdapter = require('./baseAdapter');

// 飞卢小说网榜单适配器
// 榜单页：https://b.faloo.com/Rank_1.html（标新榜；还有 Rank_2.html 等其它榜）
// 书籍链接：/数字.html，书名在 title 属性；作者/简介在详情页
// 注意：需排除搜索推荐区（祖先含 Search）混入的书籍链接
class FeiluAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4000);

    const list = await page.evaluate(() => {
      const as = Array.from(document.querySelectorAll('a[href]')).filter((a) => {
        const href = a.href || '';
        const t = (a.getAttribute('title') || a.innerText || '').trim();
        if (!/faloo\.com\/\d+\.html/i.test(href)) return false; // 只匹配纯数字.html 书籍链接
        if (t.length < 2 || t.length > 30) return false;
        let el = a;
        while (el) {
          if (/search/i.test(el.className || '')) return false;
          el = el.parentElement;
        }
        return true;
      });
      // 按 href 去重
      const seen = new Set();
      const out = [];
      for (const a of as) {
        if (seen.has(a.href)) continue;
        seen.add(a.href);
        out.push({ name: (a.getAttribute('title') || a.innerText || '').trim(), href: a.href });
      }
      return out;
    });

    const result = [];
    const n = Math.min(list.length, 20);
    for (let i = 0; i < n; i++) {
      result.push({ rankNo: i + 1, bookName: list[i].name, authorName: '', intro: '', bookUrl: list[i].href });
    }
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    let authorName = '';
    const a = await page.$('.authorInfo a[title]');
    if (a) authorName = BaseAdapter.clean((await a.getAttribute('title')) || (await a.textContent()));
    if (!authorName) authorName = await BaseAdapter.textOf(page, '.authorInfo');
    return { authorName, intro: '' };
  }
}

module.exports = FeiluAdapter;
