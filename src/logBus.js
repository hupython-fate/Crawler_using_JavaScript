// 内存日志总线：保存最近 N 条运行日志，供 GUI 轮询查看
const MAX = 500;
const lines = [];
let seq = 0;

function log(msg) {
  lines.push({ i: seq++, time: new Date().toLocaleString('zh-CN', { hour12: false }), msg });
  if (lines.length > MAX) lines.shift();
  console.log('[spider]', msg);
}

// 返回 index >= i 的日志
function since(i) {
  return lines.filter((l) => l.i >= i);
}

function clear() {
  lines.length = 0;
}

module.exports = { log, since, clear };
