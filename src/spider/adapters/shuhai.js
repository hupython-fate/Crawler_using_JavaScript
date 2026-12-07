const BaseAdapter = require('./baseAdapter');

// 书海小说网（书旗）榜单适配器
// 榜单页：https://www.shuhai.com/top/
// 结构：.book-item；书名 a[href*="/book/"]；作者 a[href*="/zuozhe/"]；简介 .book-intro（部分）
class ShuhaiAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.waitFor(page, '.book-item', 30000);
    await page.waitForTimeout(2000);

    const items = await page.$$('.book-item');
    const result = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const bookName = await BaseAdapter.textOf(item, 'a[href*="/book/"]');
      const authorName = await BaseAdapter.textOf(item, 'a[href*="/zuozhe/"]');
      const intro = BaseAdapter.clean(await BaseAdapter.textOf(item, '.book-intro')).replace(/^简介[：:]\s*/, '');
      const bookUrl = await BaseAdapter.hrefOf(item, 'a[href*="/book/"]');
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName, intro, bookUrl });
    }
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    // 作者在 title 里（书名 - 作者 - 分类 - 站名）
    const authorName = await page.evaluate(() => {
      const m = document.title.match(/ - ([^-]+?) - /);
      return m ? m[1].trim() : '';
    });
    return { authorName, intro: '' };
  }
}

module.exports = ShuhaiAdapter;
