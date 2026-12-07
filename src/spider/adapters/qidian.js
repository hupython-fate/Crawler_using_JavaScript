const BaseAdapter = require('./baseAdapter');

// 起点中文网榜单适配器
// 榜单页：https://www.qidian.com/rank/yuepiao/（月票榜，URL 翻页 page2/page3...）
// 卡片结构：.book-img-text li；书名 h2 a；作者 a.name；简介 .intro
// 翻页：每页约 20 条，采前 MAX_PAGES 页（约 100 名）
class QidianAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    const MAX_PAGES = 4;
    const result = [];
    let url = rankType.url;
    const visited = new Set();

    for (let p = 0; p < MAX_PAGES; p++) {
      if (visited.has(url)) break;
      visited.add(url);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await this.waitFor(page, '.book-img-text li', 30000);
      await page.waitForTimeout(1500);

      const items = await page.$$('.book-img-text li');
      for (let i = 0; i < items.length; i++) {
        const bookName = await BaseAdapter.textOf(items[i], 'h2 a');
        const authorName = await BaseAdapter.textOf(items[i], 'a.name');
        const intro = await BaseAdapter.textOf(items[i], '.intro');
        const bookUrl = await BaseAdapter.hrefOf(items[i], 'h2 a');
        if (!bookName) continue;
        result.push({ rankNo: result.length + 1, bookName, authorName, intro, bookUrl });
      }

      // 找下一页 URL（page(p+2)，因为 p 从 0 起，第一页是 page1）
      const nextUrl = await page.evaluate((next) => {
        const links = Array.from(document.querySelectorAll('a[href*="page"]')).map((a) => a.href);
        for (const l of links) {
          if (new RegExp('page' + next + '([/?&]|$)').test(l)) return l;
        }
        return null;
      }, p + 2);
      if (!nextUrl) break;
      url = nextUrl;
    }

    return result;
  }
}

module.exports = QidianAdapter;
