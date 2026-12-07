const BaseAdapter = require('./baseAdapter');

// 塔读文学榜单适配器
// 两种结构：
//  - 人气榜（默认 book/rank）：.booklist 是容器，多个 a（书名 .bookname、作者 .author/.nickname）
//  - 银票榜等（book/rank/list/...）：.booklist 是单个条目，多个（书名 .bookname_name、作者 .booknick、简介 .bookdes）
class TaduAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);

    const result = await page.evaluate(() => {
      const out = [];

      // 详细结构：.booklist 是单个条目，含 .bookname_name
      if (document.querySelector('.booklist .bookname_name')) {
        document.querySelectorAll('.booklist').forEach((bl, i) => {
          const nameEl = bl.querySelector('.bookname_name') || bl.querySelector('.bookname');
          const nickEl = bl.querySelector('.booknick');
          const descEl = bl.querySelector('.bookdes');
          const a = bl.querySelector('a[href*="/book/"]');
          const nick = nickEl ? nickEl.innerText.trim() : '';
          out.push({
            rankNo: i + 1,
            bookName: nameEl ? nameEl.innerText.trim() : '',
            authorName: nick.split('·')[0].trim(),
            intro: descEl ? descEl.innerText.trim() : '',
            bookUrl: a ? a.href : '',
          });
        });
        return out.filter((x) => x.bookName);
      }

      // 紧凑结构：.booklist 是容器，多个 a
      const container = document.querySelector('.booklist');
      if (container) {
        container.querySelectorAll('a[href*="/book/"]').forEach((a, i) => {
          const nameEl = a.querySelector('.bookname');
          const authorEl = a.querySelector('.author') || a.querySelector('.nickname');
          out.push({
            rankNo: i + 1,
            bookName: nameEl ? nameEl.innerText.trim() : '',
            authorName: authorEl ? authorEl.innerText.trim().replace(/^作者[：:]\s*/, '') : '',
            intro: '',
            bookUrl: a.href,
          });
        });
        return out.filter((x) => x.bookName);
      }
      return out;
    });

    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    const authorName = await BaseAdapter.authorFromMeta(page);
    const intro = await BaseAdapter.textOf(page, 'p.intro');
    return { authorName, intro };
  }
}

module.exports = TaduAdapter;
