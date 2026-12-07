const BaseAdapter = require('./baseAdapter');

// QQ阅读榜单适配器（阅文系）
// 榜单页：https://book.qq.com/book-rank/male-sell/cycle-1（URL 翻页 cycle-1-2/cycle-1-3）
// 卡片结构：div.book-large.rank-book；书名 h4.title；简介 p.intro；作者 p.other object a
// 翻页：每页约 20 条，采前 MAX_PAGES 页
class QQReaderAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    const MAX_PAGES = 4;
    const result = [];
    let url = rankType.url;
    const visited = new Set();

    for (let p = 0; p < MAX_PAGES; p++) {
      if (visited.has(url)) break;
      visited.add(url);
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await this.waitFor(page, 'div.book-large.rank-book', 30000);
      await page.waitForTimeout(1500);

      const items = await page.$$('div.book-large.rank-book');
      for (let i = 0; i < items.length; i++) {
        const bookName = await BaseAdapter.textOf(items[i], 'h4.title');
        const intro = await BaseAdapter.textOf(items[i], 'p.intro');
        const authorName = await BaseAdapter.textOf(items[i], 'p.other object a');
        const bookUrl = await BaseAdapter.hrefOf(items[i], 'h4.title');
        if (!bookName) continue;
        result.push({ rankNo: result.length + 1, bookName, authorName, intro, bookUrl });
      }

      // 找下一页 URL（cycle-1-(p+2)）
      const nextUrl = await page.evaluate((next) => {
        const links = Array.from(document.querySelectorAll('a[href*="cycle-1-"]')).map((a) => a.href);
        for (const l of links) {
          if (new RegExp('cycle-1-' + next + '($|[/?&])').test(l)) return l;
        }
        return null;
      }, p + 2);
      if (!nextUrl) break;
      url = nextUrl;
    }

    return result;
  }
}

module.exports = QQReaderAdapter;
