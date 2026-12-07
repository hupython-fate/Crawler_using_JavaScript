const BaseAdapter = require('./baseAdapter');

// 来看中文网（磨铁文学子品牌）榜单适配器
// 榜单页：https://www.laikan.com/rank（畅销榜/点击榜/打赏榜/推荐榜/新书榜/更新榜/书评榜/财神榜）
// 结构：ul.rank-1 li dl.book-block；书名 a.book-name；作者 span.book-author a
class LaikanAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);

    // 采集第一个榜单（畅销榜）区块
    const container = await page.$('ul.rank-1');
    const lis = container ? await container.$$('li') : [];
    const result = [];
    for (let i = 0; i < lis.length; i++) {
      // 榜首是 a.book-name，其余是 a.book-list-f
      let bookName = await BaseAdapter.textOf(lis[i], 'a.book-name');
      let bookUrl = await BaseAdapter.hrefOf(lis[i], 'a.book-name');
      if (!bookName) {
        bookName = await BaseAdapter.textOf(lis[i], 'a.book-list-f');
        bookUrl = await BaseAdapter.hrefOf(lis[i], 'a.book-list-f');
      }
      const authorName = await BaseAdapter.textOf(lis[i], 'span.book-author a');
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName, intro: '', bookUrl });
    }
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => {
      const text = document.body.innerText;
      // 作者：「xxx 著」
      let author = '';
      const m = text.match(/([一-龥]{2,10})\s*著\s*(?:连载|完结)/);
      if (m) author = m[1];
      // 简介：书名信息下方的简介预览（推荐票之后、免费试读之前）
      let intro = '';
      const m2 = text.match(/推荐票\s*[\d.]*\s*([\s\S]{30,}?)(?:免费试读|加入书架)/);
      if (m2) intro = m2[1].trim().slice(0, 500);
      if (!intro) {
        const d = document.querySelector('meta[name="description"]');
        if (d && d.content) intro = d.content.trim().slice(0, 500);
      }
      return { author, intro };
    });
    return { authorName: r.author, intro: r.intro };
  }
}

module.exports = LaikanAdapter;
