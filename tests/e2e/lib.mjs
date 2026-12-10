// e2e の共通部分: release の zip を日本語・空白入りのフォルダに展開し、Playwright（playwright-core + この機械の Chrome）で file:// から開く。
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import cp from 'node:child_process'; import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const OUT = path.join(ROOT, 'tests/e2e-out'); export const SHOTS = path.join(ROOT, 'docs/screenshots');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => fs.existsSync(p));
export function release() {
  cp.execFileSync(process.execPath, [path.join(ROOT, 'core/scripts/release.js')], { cwd: ROOT, stdio: 'inherit' });
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const zip = path.join(ROOT, 'release', 'okuyami-note-v' + pkg.version + '.zip');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'おくやみ ノート テスト '));
  globalThis.SN_TOOL = 'okuyami'; const SN = require(path.join(ROOT, 'core/src/index.js'));
  return SN.zip.unzip(new Uint8Array(fs.readFileSync(zip))).then((files) => {
    for (const [name, data] of Object.entries(files)) { const p = path.join(dir, name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); }
    const html = Object.keys(files).find((n) => n.endsWith('おくやみノート.html'));
    return { dir, url: pathToFileURL(path.join(dir, html)).href, files: Object.keys(files), zip };
  });
}
export async function open(url, opts) {
  opts = opts || {};
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 900 }, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' }, opts.ctx || {}));
  const outside = []; const errors = [];
  await ctx.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); outside.push(u); return r.abort(); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  if (opts.today) await page.clock.setFixedTime(new Date(opts.today + 'T10:00:00+09:00'));
  await page.goto(url);
  return { browser, ctx, page, outside, errors };
}
export async function shot(page, name, full) { fs.mkdirSync(SHOTS, { recursive: true }); await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.classList.remove('show'); }); await page.waitForTimeout(350); await page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: !!full }); }
let n = 0, fails = 0; const log = [];
export async function step(name, fn) { n++; try { await fn(); log.push('ok ' + n + ' ' + name); console.log('ok ' + n + ' - ' + name); } catch (e) { fails++; log.push('not ok ' + n + ' ' + name + ': ' + e.message); console.log('not ok ' + n + ' - ' + name + '\n  ' + String(e.message).split('\n')[0]); } }
export function summary() { console.log('# e2e: ' + (n - fails) + ' / ' + n + ' ok'); fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'result.txt'), log.join('\n') + '\n'); return fails; }
export function ok(c, msg) { if (!c) throw new Error(msg || 'assertion failed'); }
