const BaseAdapter = require('./baseAdapter');

// 豆瓣阅读榜单适配器（字段完整：书名/作者/简介）
// 榜单页：https://read.douban.com/charts（默认第一个榜单「连载榜」）
// 结构：ol.works-list li；书名 div.title；作者 div.author a；简介 div.abstract
class DoubanAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.waitFor(page, 'ol.works-list li', 30000);
    await page.waitForTimeout(2000);

    const container = await page.$('ol.works-list'); // 第一个榜单
    const items = container ? await container.$$('li') : [];
    const result = [];
    for (let i = 0; i < items.length; i++) {
      const bookName = await BaseAdapter.textOf(items[i], 'div.title');
      const authorName = await BaseAdapter.textOf(items[i], 'div.author a');
      const intro = await BaseAdapter.textOf(items[i], 'div.abstract');
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName, intro });
    }
    return result;
  }
}

module.exports = DoubanAdapter;
