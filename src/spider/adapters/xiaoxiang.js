const BaseAdapter = require('./baseAdapter');

// 潇湘书院榜单适配器（阅文系女生网）
// 榜单页：https://www.xxsy.net/rank（默认第一个榜单「潇湘票榜」）
// 结构：ul.ranking-list li；书名 p a；作者 span.piao；简介在详情页
class XiaoxiangAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.waitFor(page, 'ul.ranking-list li', 30000);
    await page.waitForTimeout(2000);

    const items = await page.$$('ul.ranking-list li');
    const result = [];
    for (let i = 0; i < items.length; i++) {
      const bookName = await BaseAdapter.textOf(items[i], 'p a');
      const authorName = await BaseAdapter.textOf(items[i], 'span.piao');
      const bookUrl = await BaseAdapter.hrefOf(items[i], 'p a');
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName, intro: '', bookUrl });
    }
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    const authorName = await BaseAdapter.textOf(page, '.author-profile .p-name');
    const intro = await BaseAdapter.textOf(page, '#book_intro');
    return { authorName, intro };
  }
}

module.exports = XiaoxiangAdapter;
