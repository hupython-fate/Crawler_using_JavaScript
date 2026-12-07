const BaseAdapter = require('./baseAdapter');

// 长佩文学榜单适配器（走官方 API，字段完整：书名/作者/简介）
// rankType.url 存的是榜单 rid（如 '1' = 畅销榜）
// API：/webapi/novel/rankingGetList?rid=<rid>&page=1
class GongzicpAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto('https://www.gongzicp.com/home/indexRanking', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(1500);

    const rid = rankType.url; // url 字段存 rid
    const list = await page.evaluate(async (rid) => {
      const out = [];
      for (let p = 1; p <= 5; p++) { // 翻页，采前 5 页（约 50 名）
        const r = await fetch(`/webapi/novel/rankingGetList?tid=0&rid=${rid}&date=1&page=${p}`);
        const j = await r.json();
        const items = (j.data && j.data.list) || [];
        if (!items.length) break;
        out.push(...items);
      }
      return out;
    }, rid);

    const result = [];
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it.novel_name) continue; // 跳过非书籍榜（如作者榜）的空项
      result.push({
        rankNo: i + 1,
        bookName: it.novel_name,
        authorName: it.novel_author || '',
        intro: (it.novel_info || '').replace(/weibo@[\s\S]*$/, '').trim(),
        bookUrl: '',
      });
    }
    return result;
  }
}

module.exports = GongzicpAdapter;
