const BaseAdapter = require('./baseAdapter');

// 刺猬猫榜单适配器（字段完整：书名/作者/简介）
// 榜单页示例：
//   月票榜 https://www.ciweimao.com/rank-index/yp
//   订阅榜 https://www.ciweimao.com/rank-index/buy
//   点击榜 https://www.ciweimao.com/rank-index/no-vip-click
// 结构：ol.rank-book-list li[data-book-id]；书名 h3.tit a；作者 a[href*="/reader/"]；简介 p.desc
class CiweimaoAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.waitFor(page, 'ol.rank-book-list li', 30000);
    await page.waitForTimeout(2000);

    const items = await page.$$('ol.rank-book-list li');
    const result = [];
    for (let i = 0; i < items.length; i++) {
      const bookName = await BaseAdapter.textOf(items[i], 'h3.tit a');
      const authorName = await BaseAdapter.textOf(items[i], 'a[href*="/reader/"]');
      const intro = await BaseAdapter.textOf(items[i], 'p.desc');
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName, intro });
    }
    return result;
  }
}

module.exports = CiweimaoAdapter;
