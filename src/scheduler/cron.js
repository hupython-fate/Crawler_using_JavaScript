// 定时调度：node-cron 封装
const cron = require('node-cron');

let task = null;
let currentExpr = null;

function start(expr, job) {
  stop();
  if (!cron.validate(expr)) {
    throw new Error(`无效的 cron 表达式: ${expr}`);
  }
  task = cron.schedule(expr, job);
  currentExpr = expr;
}

function stop() {
  if (task) {
    task.stop();
    task = null;
  }
  currentExpr = null;
}

function status() {
  return { running: !!task, expr: currentExpr };
}

module.exports = { start, stop, status };
