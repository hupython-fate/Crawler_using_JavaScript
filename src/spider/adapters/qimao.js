const BaseAdapter = require('./baseAdapter');

// 七猫小说榜单适配器（免费系）
// 榜单页示例：
//   大热榜(男频) https://www.qimao.com/paihang/boy/hot/date
//   大热榜(女频) https://www.qimao.com/paihang/girl/hot/date
//   新书榜(男频) https://www.qimao.com/paihang/boy/new/date
//   完结榜(男频) https://www.qimao.com/paihang/boy/over/date
// 卡片结构（已实测校准）：
//   榜单项  .rank-list li.rank-list-item
//   书名    a.s-book-title
//   简介    span.s-book-intro
//   作者    .s-book-info a（第一个 a 为作者）
class QimaoAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    const MAX_PAGES = 4;
    const result = [];
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.waitFor(page, '.rank-list li.rank-list-item', 30000);
    await page.waitForTimeout(1500);

    for (let p = 0; p < MAX_PAGES; p++) {
      const items = await page.$$('.rank-list li.rank-list-item');
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const bookName = await BaseAdapter.textOf(item, 'a.s-book-title');
        const authorName = await BaseAdapter.textOf(item, '.s-book-info a');
        const intro = await BaseAdapter.textOf(item, 'span.s-book-intro');
        const bookUrl = await BaseAdapter.hrefOf(item, 'a.s-book-title');
        if (!bookName) continue;
        result.push({ rankNo: result.length + 1, bookName, authorName, intro, bookUrl });
      }
      // 点击下一页（若存在且未禁用）
      const nextBtn = await page.$('.next-btn');
      if (!nextBtn) break;
      const cls = (await nextBtn.getAttribute('class')) || '';
      if (/disabled|disable/i.test(cls)) break;
      await nextBtn.click();
      await page.waitForTimeout(2000);
    }
    return result;
  }
}

module.exports = QimaoAdapter;
