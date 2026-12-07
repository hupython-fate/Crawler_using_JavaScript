const BaseAdapter = require('./baseAdapter');

// 晋江文学城榜单适配器
// 榜单页：https://www.jjwxc.net/topten.php?orderstr=score（积分榜）
// 结构：嵌套表格，书籍行 tr（书名 a[href*="onebook.php"] 含《》、作者 a[href*="oneauthor.php"]）
// 简介在详情页，需补全
class JjwxcAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);

    const result = await page.evaluate(() => {
      const out = [];
      const seen = new Set();
      const trs = Array.from(document.querySelectorAll('tr')).filter((tr) => {
        const bookA = tr.querySelector('a[href*="onebook.php"]');
        const authorA = tr.querySelector('a[href*="oneauthor.php"]');
        // 只保留排行榜行：书名和作者在同层 tr，且 td 数量 <= 4（书名/作者/分类/积分）
        return bookA && authorA && tr.children.length <= 4;
      });
      for (const tr of trs) {
        const bookA = tr.querySelector('a[href*="onebook.php"]');
        const authorA = tr.querySelector('a[href*="oneauthor.php"]');
        const bookName = (bookA.innerText || '').trim().replace(/^《/, '').replace(/》$/, '').trim();
        const authorName = (authorA.innerText || '').trim();
        const url = bookA.href;
        if (!bookName || seen.has(url)) continue;
        seen.add(url);
        out.push({ rankNo: out.length + 1, bookName, authorName, intro: '', bookUrl: url });
      }
      return out;
    });
    return result;
  }

  async scrapeDetail(page, url) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    // 晋江详情页简介在 #novelintro 或类似元素
    const authorName = await BaseAdapter.authorFromMeta(page);
    const intro = await BaseAdapter.textOf(page, '#novelintro, [class*="intro"], [class*="abstract"]');
    return { authorName, intro };
  }
}

module.exports = JjwxcAdapter;
