const BaseAdapter = require('./baseAdapter');

// 纵横中文网榜单适配器
// 各榜单页结构不一（月票榜简洁卡片 / 点击榜详细卡片），但都有 /detail/ 链接（title=书名）
// 统一：书名取 /detail/ 链接的 title，作者/简介进详情页补全
class ZonghengAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);

    const books = await page.evaluate(() => {
      const seen = new Set();
      const out = [];
      document.querySelectorAll('a[href*="/detail/"]').forEach((a) => {
        const href = a.href;
        if (seen.has(href)) return;
        const name = (a.getAttribute('title') || '').trim();
        if (!name || name.length > 30) return;
        seen.add(href);
        out.push({ name, href });
      });
      return out.slice(0, 30);
    });

    return books.map((b, i) => ({ rankNo: i + 1, bookName: b.name, authorName: '', intro: '', bookUrl: b.href }));
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    const authorName = await BaseAdapter.authorFromMeta(page);
    const intro = await BaseAdapter.textOf(page, '[class*="introduction"]');
    return { authorName, intro };
  }
}

module.exports = ZonghengAdapter;
