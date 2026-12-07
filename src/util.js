// 通用工具

// 浏览器指纹（真实 UA + 常见桌面视口）
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const VIEWPORT = { width: 1366, height: 900 };

// 反检测启动参数：去掉 "AutomationControlled" 自动化特征
const STEALTH_ARGS = ['--disable-blink-features=AutomationControlled'];

// 反检测注入脚本：抹掉 navigator.webdriver
function stealthInit() {
  Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
}

// 当前时间截断到「月」，返回 'YYYY-MM-01 00:00:00'
// 同一个月内同一站点同一榜单的多次采集，后一次覆盖前一次（靠唯一键去重）
function nowMonth() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-01 00:00:00`;
}

module.exports = { nowMonth, UA, VIEWPORT, STEALTH_ARGS, stealthInit };
