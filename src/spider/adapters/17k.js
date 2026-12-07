const BaseAdapter = require('./baseAdapter');

// 17K小说网榜单适配器
// 两种页面结构：
//  - top/ 首页：ul.BOX li（书名 a、简介 a.book，无作者）
//  - top100 独立页：table tr（书名 a[href*=".17k.com/book/"]、作者 a[href*="user.17k.com"]，有作者无简介）
class SeventeenKAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);

    let result = [];

    // top100 独立页：表格结构（书籍详情链接 + 同行作者）
    const top100 = await page.evaluate(() => {
      const seen = new Set();
      const out = [];
      document.querySelectorAll('a[href*=".17k.com/book/"]').forEach((a) => {
        const href = a.href;
        if (seen.has(href)) return;
        const name = (a.getAttribute('title') || a.innerText || '').trim();
        if (!name || name.length > 30) return;
        seen.add(href);
        let tr = a;
        while (tr && tr.tagName !== 'TR') tr = tr.parentElement;
        let author = '';
        if (tr) {
          const authorA = tr.querySelector('a[href*="user.17k.com"]');
          if (authorA) author = (authorA.getAttribute('title') || authorA.innerText || '').trim();
        }
        out.push({ name, href, author });
      });
      return out.slice(0, 100);
    });
    top100.forEach((b, i) => {
      result.push({ rankNo: i + 1, bookName: b.name, authorName: b.author, intro: '', bookUrl: b.href });
    });

    // top/ 首页：ul.BOX li
    if (!result.length) {
      const container = await page.$('ul.BOX');
      const items = container ? await container.$$('li') : [];
      let rankNo = 0;
      for (const item of items) {
        const num = await item.$('span.num');
        if (!num) continue;
        rankNo++;
        const bookName = await BaseAdapter.textOf(item, 'a');
        const intro = await BaseAdapter.textOf(item, 'a.book');
        const bookUrl = await BaseAdapter.hrefOf(item, 'a');
        if (!bookName) continue;
        result.push({ rankNo, bookName, authorName: '', intro, bookUrl });
      }
    }
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    const authorName = await BaseAdapter.textOf(page, 'h1.author a');
    const intro = await BaseAdapter.textOf(page, '.intro');
    return { authorName, intro };
  }
}

module.exports = SeventeenKAdapter;
