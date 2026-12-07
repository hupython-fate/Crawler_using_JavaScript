const BaseAdapter = require('./baseAdapter');

// 红袖读书榜单适配器（阅文系）
// 榜单页示例：
//   风云榜 https://www.hongxiu.com/rank/hxyuepiao
//   热销榜 https://www.hongxiu.com/rank/hotsales
//   新书榜 https://www.hongxiu.com/rank/newsign
// 卡片结构（已实测校准）：
//   榜单项  li[data-rid]
//   书名    h4 a
//   作者    p.author a
//   简介    p.intro
class HongxiuAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.waitFor(page, 'li[data-rid]', 30000);
    await page.waitForTimeout(2000);

    const items = await page.$$('li[data-rid]');
    const result = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const bookName = await BaseAdapter.textOf(item, 'h4 a');
      const authorName = await BaseAdapter.textOf(item, 'p.author a');
      const intro = await BaseAdapter.textOf(item, 'p.intro');
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName, intro });
    }
    return result;
  }
}

module.exports = HongxiuAdapter;
