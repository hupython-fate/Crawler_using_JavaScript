// 数据访问层：MySQL 读写
const pool = require('../../config/db');

// 批量写入榜单数据（同一小时重复采集时去重覆盖）
async function insertRankings(rows) {
  if (!rows.length) return 0;
  const sql = `INSERT INTO novel_rankings
      (site_name, rank_type, rank_no, book_name, author_name, intro, crawl_time)
    VALUES ? AS new
    ON DUPLICATE KEY UPDATE
      book_name = new.book_name,
      author_name = new.author_name,
      intro = new.intro`;
  const values = rows.map((r) => [
    r.siteName, r.rankType, r.rankNo, r.bookName, r.authorName, r.intro, r.crawlTime,
  ]);
  const [res] = await pool.query(sql, [values]);
  return res.affectedRows;
}

async function logStart(siteName, rankType) {
  const [res] = await pool.query(
    `INSERT INTO crawl_log (site_name, rank_type, status, started_at) VALUES (?, ?, 'running', NOW())`,
    [siteName, rankType]
  );
  return res.insertId;
}

async function logEnd(id, status, message) {
  await pool.query(
    `UPDATE crawl_log SET status = ?, message = ?, finished_at = NOW() WHERE id = ?`,
    [status, message || null, id]
  );
}

async function updateLastCrawl(siteName, crawlTime, status) {
  await pool.query(
    `UPDATE site_config SET last_crawl_time = ?, last_status = ? WHERE site_name = ?`,
    [crawlTime, status, siteName]
  );
}

async function setLoggedIn(siteName, v) {
  await pool.query(`UPDATE site_config SET logged_in = ? WHERE site_name = ?`, [v ? 1 : 0, siteName]);
}

async function updateEnabled(siteName, v) {
  await pool.query(`UPDATE site_config SET enabled = ? WHERE site_name = ?`, [v ? 1 : 0, siteName]);
}

async function listSites() {
  const [rows] = await pool.query(`SELECT * FROM site_config`);
  return rows;
}

async function queryRankings({ site, rankType, from, to, limit = 500 }) {
  let sql = `SELECT * FROM novel_rankings WHERE 1=1`;
  const args = [];
  if (site) { sql += ` AND site_name = ?`; args.push(site); }
  if (rankType) { sql += ` AND rank_type = ?`; args.push(rankType); }
  if (from) { sql += ` AND crawl_time >= ?`; args.push(from); }
  if (to) { sql += ` AND crawl_time <= ?`; args.push(to); }
  sql += ` ORDER BY crawl_time DESC, rank_no ASC LIMIT ?`;
  args.push(Number(limit));
  const [rows] = await pool.query(sql, args);
  return rows;
}

async function listLogs(limit = 200) {
  const [rows] = await pool.query(`SELECT * FROM crawl_log ORDER BY id DESC LIMIT ?`, [Number(limit)]);
  return rows;
}

// 取某列去重值（白名单列名，防注入）
async function distinctValues(col) {
  const allow = { rank_type: 'rank_type', site_name: 'site_name' };
  if (!allow[col]) return [];
  const [rows] = await pool.query(`SELECT DISTINCT ?? FROM novel_rankings ORDER BY 1`, [allow[col]]);
  return rows.map((r) => r[allow[col]]);
}

module.exports = {
  insertRankings,
  logStart,
  logEnd,
  updateLastCrawl,
  setLoggedIn,
  updateEnabled,
  listSites,
  queryRankings,
  listLogs,
  distinctValues,
};
