// 适配器基类：统一接口 + 公共工具
class BaseAdapter {
  constructor(site) {
    this.site = site; // config/sites.js 中的站点配置
  }

  // 子类实现：在 page 上采集指定榜单，返回 [{ rankNo, bookName, authorName, intro, bookUrl }]
  // eslint-disable-next-line no-unused-vars
  async scrape(page, rankType) {
    throw new Error('scrape() 必须由子类实现');
  }

  // 子类可选实现：访问书籍详情页，补全 { authorName, intro }
  // 默认返回 null（表示不支持补全）
  // eslint-disable-next-line no-unused-vars
  async scrapeDetail(page, url) {
    return null;
  }

  // 清洗文本：去多余空白
  static clean(s) {
    return (s == null ? '' : String(s)).replace(/\s+/g, ' ').trim();
  }

  // 等待选择器出现在 DOM（用 attached 而非 visible，兼容懒加载/隐藏容器）
  async waitFor(page, selector, timeout = 20000) {
    await page.waitForSelector(selector, { state: 'attached', timeout });
  }

  // 从元素提取文本（支持子选择器，带默认值）
  static async textOf(el, selector, def = '') {
    try {
      const node = selector ? await el.$(selector) : el;
      if (!node) return def;
      return BaseAdapter.clean(await node.textContent());
    } catch {
      return def;
    }
  }

  // 从元素提取链接（支持子选择器），用于拿到书籍详情页 URL（解析为绝对地址）
  static async hrefOf(el, selector) {
    try {
      const node = selector ? await el.$(selector) : el;
      if (!node) return '';
      return await node.evaluate((n) => n.href || n.getAttribute('href') || '');
    } catch {
      return '';
    }
  }

  // 从详情页 meta/title 里提取作者名（通用兜底，各适配器可用）
  static async authorFromMeta(page) {
    try {
      const { desc, title } = await page.evaluate(() => ({
        desc: (document.querySelector('meta[name="description"]')?.content) || '',
        title: document.title || '',
      }));
      const full = `${desc} ${title}`;
      const m = full.match(/作者[：:]\s*([^\s，。、<>「」《》]{2,20})/)   // 作者：xxx
        || full.match(/由作者\s*([^\s，。、所]{2,20})\s*所著/)          // 由作者xxx所著
        || full.match(/文\s*[\/／]\s*([^\s，。、]{2,20})/)              // 文/xxx
        || full.match(/《[^》]+》\s*是\s*([^在]{2,20})\s*在/);           // 《书》是xxx在（纵横/塔读）
      return m ? BaseAdapter.clean(m[1]) : '';
    } catch {
      return '';
    }
  }
}

module.exports = BaseAdapter;
