-- 中国网络小说排行榜采集：数据库初始化脚本
CREATE DATABASE IF NOT EXISTS novel_spider DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE novel_spider;

-- 榜单采集主表：只存公开榜单元数据（书名/作者/简介/名次/榜单性质/爬取时间），无正文与章节
CREATE TABLE IF NOT EXISTS novel_rankings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  site_name VARCHAR(64) NOT NULL COMMENT '站点名（中文，如 起点中文网）',
  rank_type VARCHAR(64) NOT NULL COMMENT '榜单性质（月票榜/推荐票榜/人气榜等）',
  rank_no INT NOT NULL COMMENT '排行名次',
  book_name VARCHAR(255) NOT NULL COMMENT '书名',
  author_name VARCHAR(128) NOT NULL DEFAULT '' COMMENT '作者名',
  intro TEXT COMMENT '简介',
  crawl_time DATETIME NOT NULL COMMENT '爬取时间（精确到月，存为当月1号 00:00:00；同月重复采集覆盖）',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_rank (site_name, rank_type, rank_no, crawl_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小说排行榜采集数据';

-- 采集任务日志表
CREATE TABLE IF NOT EXISTS crawl_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  site_name VARCHAR(64) NOT NULL,
  rank_type VARCHAR(64) NOT NULL DEFAULT '',
  status ENUM('running','success','failed','need_login') NOT NULL DEFAULT 'running',
  message TEXT,
  started_at DATETIME DEFAULT NULL,
  finished_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='采集任务日志';

-- 站点配置表（启用状态、登录状态、最近采集情况）
CREATE TABLE IF NOT EXISTS site_config (
  site_name VARCHAR(64) NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  need_login TINYINT(1) NOT NULL DEFAULT 0,
  logged_in TINYINT(1) NOT NULL DEFAULT 0,
  last_crawl_time DATETIME DEFAULT NULL,
  last_status VARCHAR(16) DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (site_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='站点配置';
