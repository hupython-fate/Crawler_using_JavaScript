const BaseAdapter = require('./baseAdapter');

// 红薯中文网榜单适配器
// 榜单页：https://www.hongshu.com/rankboy.html（男生排行榜，含多个榜单区块）
// 结构：.list-rank ul li；书名 a[href*="/book/"]（title 属性）；作者/简介在详情页
class HongshuAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await this.waitFor(page, '.list-rank ul li', 30000);
    await page.waitForTimeout(2000);

    const container = await page.$('.list-rank ul'); // 第一个榜单区块
    const items = container ? await container.$$('li') : [];
    const result = [];
    for (let i = 0; i < items.length; i++) {
      const a = await items[i].$('a[href*="/book/"]');
      if (!a) continue;
      const bookName = BaseAdapter.clean((await a.getAttribute('title')) || (await a.textContent()));
      const bookUrl = await a.getAttribute('href');
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName: '', intro: '', bookUrl });
    }
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    // 作者在正文「文/xxx」里（a[class*=author] 会误匹配推荐作者）
    const authorName = await page.evaluate(() => {
      const m = document.body.innerText.match(/文\s*[\/／]\s*([^\s，。、]{2,20})/);
      return m ? m[1].trim() : '';
    });
    let intro = await BaseAdapter.textOf(page, '.intro');
    intro = intro.replace(/^简介[：:]\s*/, '');
    return { authorName, intro };
  }
}

module.exports = HongshuAdapter;
