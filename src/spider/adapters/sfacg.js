const BaseAdapter = require('./baseAdapter');

// SF轻小说榜单适配器
// 榜单页：https://book.sfacg.com/rank/（月度月票榜）
// 结构：li.bd_PHB_list；书名 span a；作者/简介在详情页
class SfacgAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.waitFor(page, 'li.bd_PHB_list', 30000);
    await page.waitForTimeout(2000);

    const items = await page.$$('li.bd_PHB_list');
    const result = [];
    for (let i = 0; i < items.length; i++) {
      const bookName = await BaseAdapter.textOf(items[i], 'span a');
      const bookUrl = await BaseAdapter.hrefOf(items[i], 'span a');
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName: '', intro: '', bookUrl });
    }
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    // 作者在 title 里（… - 作者 - SF轻小说）
    const authorName = await page.evaluate(() => {
      const m = document.title.match(/- ([^-]+?) - SF/);
      return m ? m[1].trim() : '';
    });
    const intro = await BaseAdapter.textOf(page, 'p.introduce');
    return { authorName, intro };
  }
}

module.exports = SfacgAdapter;
