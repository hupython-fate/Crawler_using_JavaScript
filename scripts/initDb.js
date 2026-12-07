// 初始化数据库：建库建表 + 根据 config/sites.js 播种 site_config
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const sites = require('../config/sites');
require('../config/db'); // 触发 .env 加载，使 process.env 可用

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    multipleStatements: true,
    charset: 'utf8mb4',
  });

  const sql = fs.readFileSync(path.join(__dirname, '../db/init.sql'), 'utf8');
  await conn.query(sql);

  for (const s of sites) {
    await conn.query(
      `INSERT INTO novel_spider.site_config (site_name, need_login, enabled)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE need_login = VALUES(need_login)`,
      [s.label, s.needLogin ? 1 : 0, s.enabled === false ? 0 : 1]
    );
  }

  await conn.end();
  console.log('✅ 数据库初始化完成：novel_spider（novel_rankings / crawl_log / site_config）');
}

main().catch((e) => {
  console.error('❌ 数据库初始化失败：', e.message);
  process.exit(1);
});
