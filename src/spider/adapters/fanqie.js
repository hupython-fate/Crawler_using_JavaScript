const BaseAdapter = require('./baseAdapter');
const { ocrImage } = require('../../ocr');
const fs = require('fs');
const os = require('os');
const path = require('path');

// 番茄小说榜单适配器（OCR 方案）
// 番茄用自定义字体混淆（PUA 码点 + 变形字形），HTML 是乱码，无法直接解析。
// 方案：截图书籍卡片 → Windows OCR 识别 → 还原书名/简介。
// 说明：作者字号小，OCR 识别困难，暂留空；书名/简介识别率约 95%（个别字可能错）。
class FanqieAdapter extends BaseAdapter {
  async scrape(page, rankType) {
    await page.goto(rankType.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);

    const items = await page.$$('.rank-book-item .book-item-text');
    const result = [];
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fanqie-'));

    for (let i = 0; i < items.length; i++) {
      const imgPath = path.join(tmpDir, `c${i}.png`);
      try {
        await items[i].screenshot({ path: imgPath });
        const lines = ocrImage(imgPath);
        if (!lines.length) continue;
        const bookName = lines[0];
        // 简介 = 剩余行拼接，去掉「在读/最近更新/日期」等尾巴
        const intro = lines.slice(1).join('')
          .replace(/《在读[：:]?.*$/, '')
          .replace(/《最近更新.*$/, '')
          .trim();
        if (!bookName || bookName.length < 2) continue;
        result.push({ rankNo: i + 1, bookName, authorName: '', intro, bookUrl: '' });
      } catch (e) {
        // OCR 失败跳过该卡片
      }
    }

    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
    return result;
  }
}

module.exports = FanqieAdapter;
