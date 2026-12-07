const BaseAdapter = require('./baseAdapter');

// 黑岩网榜单适配器
// 两种页面结构：
//  - top/ 首页：ol.list li（书名 a.name，作者 a.author 仅榜首）
//  - top/monthly 等完整榜：表格 tr（书名 a.name，作者 a.author）
class HeiyanAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);

    const result = [];
    const names = await page.$$('a.name');
    for (let i = 0; i < names.length; i++) {
      const bookName = await BaseAdapter.textOf(names[i]);
      const bookUrl = await names[i].evaluate((n) => n.href);
      // 作者：同行（tr 或 li）里的 a.author
      const authorName = await names[i].evaluate((n) => {
        let c = n;
        while (c && c.tagName !== 'TR' && c.tagName !== 'LI') c = c.parentElement;
        const a = c ? c.querySelector('a.author') : null;
        return a ? (a.getAttribute('title') || a.innerText || '').trim() : '';
      });
      if (!bookName) continue;
      result.push({ rankNo: i + 1, bookName, authorName, intro: '', bookUrl });
    }
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    // 简介网页版隐藏（需客户端），只能补作者
    const authorName = await BaseAdapter.authorFromMeta(page);
    return { authorName, intro: '' };
  }
}

module.exports = HeiyanAdapter;
