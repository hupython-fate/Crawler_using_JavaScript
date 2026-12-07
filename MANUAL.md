# 用户操作手册

本手册详细说明小说的排行榜采集爬虫的**安装、配置、运行、使用、迁移**全过程。

---

## 一、环境准备

### 1.1 Node.js

- 要求版本 **≥ 18**（本项目在 v26 上验证通过）。
- 下载：https://nodejs.org/ ，选择 LTS 版本安装。
- 验证：
  ```bash
  node -v
  npm -v
  ```

### 1.2 MySQL

- 要求版本 **≥ 8.0**。
- 本项目默认连接 `localhost:3306`，账号 `root` / 密码 `123456`。
- **本机便携版 MySQL 的启动方式**（若你用的是 `C:\mysql` 便携版）：
  - 启动：双击 `C:\mysql\start-mysql.bat`，或运行
    ```
    C:\mysql\bin\mysqld.exe --defaults-file=C:\mysql\my.ini
    ```
  - 停止：双击 `C:\mysql\stop-mysql.bat`
  - 验证是否已启动：
    ```
    C:\mysql\bin\mysqladmin.exe -uroot -p123456 ping
    ```
    （返回 `mysqld is alive` 表示已启动）

### 1.3 浏览器内核（Playwright Chromium）

- 采集动态渲染页面必须用无头浏览器，首次需下载 Chromium：
  ```bash
  npx playwright install chromium
  ```
- 下载约 200MB，耐心等待。

### 1.4 Windows OCR（仅番茄小说需要）

- 番茄小说用字体混淆反爬，本程序用 **Windows 10/11 内置 OCR** 识别截图。
- 无需额外安装，但需系统含**简体中文语言**（`zh-Hans-CN`），一般中文系统已自带。
- 其他 19 家站点不依赖此功能。

---

## 二、安装

```bash
cd 项目目录
npm install
```

安装完成后，`node_modules` 下会有 `playwright`、`express`、`mysql2`、`node-cron`、`fontkit` 等依赖。

---

## 三、配置

### 3.1 数据库连接（可选）

默认配置已可用（`root` / `123456`）。如需修改：

1. 复制 `.env.example` 为 `.env`：
   ```
   cp .env.example .env
   ```
2. 编辑 `.env`：
   ```
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=123456
   DB_NAME=novel_spider
   PORT=3000
   ```

> 也可直接设置系统环境变量（`DB_HOST` 等），优先级高于 `.env` 默认值。

### 3.2 站点开关

`config/sites.js` 里每个站点有 `needLogin`（是否需要登录）、`rankTypes`（榜单列表）。默认全部启用，暂不需要修改。

---

## 四、初始化数据库

```bash
npm run init-db
```

- 自动创建数据库 `novel_spider` 和三张表：
  - `novel_rankings`：榜单采集数据（唯一键：站点+榜单+名次+爬取时间）
  - `crawl_log`：采集任务日志
  - `site_config`：站点启停/登录状态
- 同时根据 `config/sites.js` 播种站点状态。

---

## 五、运行

```bash
npm start
```

启动后控制台输出 `✅ 小说排行榜爬虫已启动：http://localhost:3000`。

浏览器打开 **http://localhost:3000**。

> 端口可通过 `.env` 的 `PORT` 修改。

---

## 六、Web 界面使用

界面有 5 个标签页：

### 6.1 总览

显示每个站点的：启停状态、榜单列表、登录状态、最近采集时间、最近采集结果。

- 「停用/启用」：控制该站点是否参与全量采集。
- 「去登录/完成登录」：针对需要登录的站点（当前 20 家均免登录，此功能备用）。

### 6.2 采集

- 「全量采集」：采集所有启用站点的所有榜单。
- 下拉选择站点/榜单后「采集此站点」：只采集指定站点（或指定榜单）。

### 6.3 定时

- 默认定时 `0 0 1 * *`（每月 1 号 00:00 全量采集）。
- 输入新的 cron 表达式点「应用」。
- 点「停止定时」取消定时。

cron 格式（分 时 日 月 周）举例：
- `0 0 1 * *`：每月 1 号 00:00
- `0 2 * * *`：每天 02:00
- `0 */6 * * *`：每 6 小时

### 6.4 日志

实时显示采集进度（滚动刷新），如「[起点中文网] 开始采集「月票榜」」「「月票榜」完成：80 条」。

### 6.5 历史数据

按**站点 / 榜单 / 月份**筛选查看已采集的数据（表格展示书名/作者/简介/名次/榜单性质/爬取时间）。

---

## 七、数据说明

- **爬取时间精确到「月」**：同一站点同一榜单同一个月内多次采集，后一次覆盖前一次（唯一键去重）。
- 字段：书名、作者、简介、名次、榜单性质、爬取时间。
- **不含任何正文、章节名**，只采集公开榜单元数据。
- 数据通过 MySQL 可视化工具（如 Navicat / DBeaver）连接 `novel_spider` 库查询即可。

### 健壮性与容错

程序内置以下容错机制，保证数据采集顺利：

- **开机补采**：若定时触发时电脑关机，开机后会自动检查「本月是否已成功采集」，未采集则自动全量补采。
- **失败重试**：单榜单失败自动重试 3 次（间隔 3 秒），站点级失败（浏览器崩溃）整体重试 2 次。
- **断点保护**：每个榜单采集完立即入库，采集中途断电/断网不会丢失已完成的数据。
- **并发锁**：定时、开机补采、手动触发不会重复并发执行。

---

## 八、开机自启动（可选）

用 pm2 守护进程并注册 Windows 开机启动：

```bash
npm install -g pm2
npm install -g pm2-windows-startup
pm2 start ecosystem.config.js
pm2 save
pm2-startup install
```

常用命令：
- `pm2 status`：查看进程状态
- `pm2 logs`：查看日志
- `pm2 restart novel-spider`：重启

> 开机自启动会写入 Windows 启动项，如需取消：`pm2-startup uninstall`。

---

## 九、新增站点

1. 在 `src/spider/adapters/` 新增适配器文件，继承 `baseAdapter.js`：
   - 必须实现 `scrape(page, rankType)`：采集榜单，返回 `[{ rankNo, bookName, authorName, intro, bookUrl }]`。
   - 可选实现 `scrapeDetail(page, url)`：进详情页补全作者/简介。
2. 在 `config/sites.js` 登记站点与榜单 URL。
3. 运行 `npm run init-db` 播种站点状态。

---

## 十、常见问题

### Q1：报错 `Can't connect to MySQL server`
MySQL 未启动。参考「1.2 MySQL」启动 mysqld。

### Q2：报错 `Executable doesn't exist ... chrome-headless-shell`
浏览器内核未下载。运行 `npx playwright install chromium`。

### Q3：番茄小说采集结果文字有少量错字
番茄用字体混淆 + OCR 识别，准确率约 70-80%，属预期现象；作者字段因字号小识别不到。

### Q4：采集很慢
全量采集含 136 个榜单 + 详情页补全，需 1~2 小时，属正常。可只采集单站点/单榜单。

### Q5：某站点采集失败
到「日志」页看具体错误；多为该站临时反爬或改版，可稍后重试。

---

## 十一、迁移部署到新机器

1. 拷贝整个项目目录（不含 `node_modules`、`data/profiles`、`.env`）。
2. 新机器安装 Node.js、MySQL、下载浏览器内核。
3. 运行：
   ```bash
   npm install
   npx playwright install chromium
   cp .env.example .env   # 修改数据库连接
   npm run init-db
   npm start
   ```
4. （可选）配置 pm2 开机自启动。

> 数据库连接全部走 `.env`/环境变量，登录态在 `data/profiles/`（不入库、不提交），迁移时无需搬数据文件，重新初始化数据库即可。
