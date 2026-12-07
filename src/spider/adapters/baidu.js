const BaseAdapter = require('./baseAdapter');

// 百度小说榜单适配器
// 两种页面：
//  - /rank 首页：.module .items a.item（书名 .detail-title、简介 .detail-intro，无作者，仅前3名预览）
//  - /rankdetail 完整榜：a.rank-novel-item（书名 .detail-title、作者 .detail-info、简介 .detail-intro）
class BaiduAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);

    const result = await page.evaluate(() => {
      const out = [];

      // rankdetail 完整榜
      const items = document.querySelectorAll('a.rank-novel-item');
      if (items.length) {
        items.forEach((it, i) => {
          const title = it.querySelector('.detail-title');
          const intro = it.querySelector('.detail-intro');
          let author = '';
          it.querySelectorAll('.detail-info').forEach((d) => {
            const t = (d.innerText || '').trim();
            if (t.startsWith('作者')) author = t.replace(/^作者[：:]\s*/, '').trim();
          });
          out.push({
            rankNo: i + 1,
            bookName: title ? title.innerText.trim() : '',
            authorName: author,
            intro: intro ? intro.innerText.trim().replace(/^摘要[：:]\s*/, '') : '',
            bookUrl: '',
          });
        });
        return out.filter((x) => x.bookName);
      }

      // /rank 首页预览
      const module = document.querySelector('.module .items');
      if (module) {
        module.querySelectorAll('a.item').forEach((it, i) => {
          const title = it.querySelector('.detail-title');
          const intro = it.querySelector('.detail-intro');
          out.push({
            rankNo: i + 1,
            bookName: title ? title.innerText.trim() : '',
            authorName: '',
            intro: intro ? intro.innerText.trim() : '',
            bookUrl: '',
          });
        });
        return out.filter((x) => x.bookName);
      }
      return out;
    });

    return result;
  }
}

module.exports = BaiduAdapter;
