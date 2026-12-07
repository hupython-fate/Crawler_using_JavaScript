// 登录会话管理：用 Playwright 持久化上下文保存/复用登录态
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const { UA, VIEWPORT, STEALTH_ARGS, stealthInit } = require('../util');

const PROFILE_ROOT = path.join(__dirname, '..', '..', 'data', 'profiles');

function profilePath(siteName) {
  return path.join(PROFILE_ROOT, siteName);
}

// 是否已保存过该站点的登录 profile
function hasProfile(siteName) {
  return fs.existsSync(path.join(profilePath(siteName), 'Default'));
}

// 打开（有头）浏览器让用户手动登录；登录态自动持久化到 profile 目录
async function openLoginBrowser(siteName, loginUrl, { headless = false } = {}) {
  const ctx = await chromium.launchPersistentContext(profilePath(siteName), {
    headless,
    userAgent: UA,
    viewport: VIEWPORT,
    args: STEALTH_ARGS,
  });
  await ctx.addInitScript(stealthInit);
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto(loginUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  return { ctx, page };
}

// 采集用：无头复用已保存登录态
async function newContext(siteName, { headless = true } = {}) {
  const ctx = await chromium.launchPersistentContext(profilePath(siteName), {
    headless,
    userAgent: UA,
    viewport: VIEWPORT,
    args: STEALTH_ARGS,
  });
  await ctx.addInitScript(stealthInit);
  return ctx;
}

module.exports = { profilePath, hasProfile, openLoginBrowser, newContext };
