// npm run e2e:personas: 2人になって最初から使ってみる。見た物・押した数・つまずきを docs/ux_trial/ に書く（直した点は各ファイルの最後に手で足す）
import { release, open, shot, ok } from './lib.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { ROOT } from './lib.mjs';
const DIR = path.join(ROOT, 'docs/ux_trial'); fs.mkdirSync(DIR, { recursive: true });
const R = await release();
async function audit(page) {
  return page.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    const small = Array.from(document.querySelectorAll('main button, main a, main input, main select, nav button, header button')).filter(vis).filter((e) => { const r = e.getBoundingClientRect(); return r.height < 40 && e.type !== 'checkbox'; }).map((e) => (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20));
    const fs0 = Array.from(document.querySelectorAll('main p, main li, main label')).filter(vis).map((e) => parseFloat(getComputedStyle(e).fontSize)); const minFont = fs0.length ? Math.min(...fs0) : 0;
    const top = (document.querySelector('header, .top') || document.body).getBoundingClientRect().height;
    return { small: Array.from(new Set(small)).slice(0, 12), minFont, top, overflow: document.documentElement.scrollWidth > innerWidth + 2 };
  });
}
async function persona(o) {
  const { browser, page, outside, errors } = await open(R.url, { today: o.today, ctx: o.ctx });
  const L = ['# ' + o.title, '', o.who, '', '- 日付（テストの「今日」）: ' + o.today, '- 画面: ' + (o.ctx && o.ctx.viewport ? o.ctx.viewport.width + '×' + o.ctx.viewport.height + '（スマホ）' : '1280×900（パソコン）'), '', '## やってみたこと（自動で操作し、画面の文字を確かめた）', ''];
  let taps = 0; const tap = async (sel, how) => { taps++; if (how === 'tap') await page.locator(sel).first().tap(); else await page.locator(sel).first().click(); await page.waitForTimeout(60); };
  const note = (s) => L.push('1. ' + s); const fail = []; const chk = (c, s) => { if (!c) fail.push(s); return c; };
  try { await o.run({ page, tap, note, chk, shot: (n) => shot(page, n) }); } catch (e) { fail.push('止まった: ' + e.message.split('\n')[0]); }
  const a = await audit(page);
  L.push('', '## 数字で見た所', '', '- 押した回数: ' + taps, '- 上の帯の高さ: ' + Math.round(a.top) + 'px', '- 本文のいちばん小さい文字: ' + a.minFont + 'px', '- 横にはみ出し: ' + (a.overflow ? 'あり' : 'なし'), '- 高さ40px未満の押す所: ' + (a.small.length ? a.small.join('、') : 'なし'), '- 外への通信: ' + outside.length + ' 件', '- 画面のエラー: ' + errors.length + ' 件');
  L.push('', '## 自動の確かめで引っかかった所', '', fail.length ? fail.map((s) => '- ' + s).join('\n') : '- なし');
  await browser.close();
  return { L, fail, a };
}
const P1 = await persona({ file: '01-はじめての長女（パソコン）.md', title: 'はじめての長女（52歳・パソコン）', today: '2026-12-11',
  who: '父が3日前（2026年12月8日）に亡くなった。手続きは初めて。会社を休める日が少なく、何を先にすればよいか分からない。実家は父の名義。母は健在（年金をもらっている）。',
  run: async ({ page, tap, note, chk, shot }) => {
    note('zip を展開して おくやみノート.html を開いた。最初の画面は「3つだけ入れてください」。');
    await page.fill('#ok-name', '父'); await page.fill('#ok-death', '2026-12-08'); await tap('[data-oa=start]');
    chk((await page.locator('main h2').innerText()).includes('質問 1 / 9'), '質問の画面に移らない'); note('「はじめる」→ 質問 1/9。1画面に1問で迷わない。');
    for (const v of ['kosei', 'mushoku', 'kouki', 'age65', 'yes', 'unknown', 'kazoku', 'multi']) await tap('[data-oa=ans][data-v=' + v + ']');
    await page.check('input[value=hoken]'); await tap('[data-oa=ansmulti]'); note('遺言書は「わからない」。生命保険に印。');
    const m = await page.locator('main').innerText(); chk(m.includes('4 日目'), '日数'); note('今日やること: ' + (await page.locator('main .okitem b').allInnerTexts()).join(' ／ '));
    await shot('p1-01-今日やること');
    await tap('[data-tab=okmado]'); const mado = await page.locator('main').innerText(); chk(mado.includes('年金証書'), '年金事務所の持ち物'); note('「窓口と持ち物」で役所と年金事務所の持ち物を見て、印刷した。');
    await tap('[data-oa=print]');
    await tap('[data-tab=tebiki]'); await page.fill('#tb-q', '相続放棄').catch(() => {}); await page.keyboard.press('Enter').catch(() => {}); await page.waitForTimeout(200);
    chk((await page.locator('main').innerText()).includes('相続放棄'), '手引きで相続放棄が見つからない'); note('手引きの「さがす」で「相続放棄」。3か月の期限が分かった。');
    await tap('[data-tab=ok2027]'); chk((await page.locator('main').innerText()).includes('2027年3月31日'), '2027年の締め切り'); note('「近い締め切り」で、実家の登記の期限（相続登記）を知った。');
    await tap('[data-tab=okyaru]'); await tap('[data-oa=toggle][data-id=H01]'); const h1 = await page.locator('[data-row="okItem:H01"]').innerText(); chk(h1.includes('2029年12月8日') || h1.includes('3年'), '相続登記の期限'); note('相続登記をくわしく開いた: ' + h1.split('\n')[1]);
    await page.fill('input[data-okf=owner][data-id=H01]', '長女'); await page.locator('input[data-okf=owner][data-id=H01]').blur(); note('担当に「長女」。');
    await shot('p1-02-やること一覧');
  } });
const P2 = await persona({ file: '02-スマホの母（78歳）.md', title: 'スマホで使う母（78歳・配偶者）', today: '2026-12-11', ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  who: '夫が2026年11月20日に亡くなって3週間。葬儀と死亡届は葬儀社と息子が済ませた。字が小さいと読めない。年金のことが心配。スマホしか持っていない。',
  run: async ({ page, tap, note, chk, shot }) => {
    await tap('#b-big', 'tap'); note('最初に「文字を大きく」を押した。');
    await page.fill('#ok-name', '夫'); await page.fill('#ok-death', '2026-11-20'); await tap('[data-oa=start]', 'tap');
    await tap('[data-oa=ans][data-v=kosei]', 'tap'); for (let i = 0; i < 8; i++) await tap('[data-oa=ans][data-v=unknown]', 'tap');
    note('年金は「厚生年金」と分かったので選び、あとの8問は「わからない」で進めた。');
    const m = await page.locator('main').innerText(); chk(m.includes('22 日目'), '日数');
    chk(await page.locator('#ok-early').count(), '「最初の数日の物は済んだ」が出ない'); await shot('p2-01-今日やること（大きな文字）');
    await tap('[data-oa=earlydone]', 'tap'); note('「すぐ・7日以内の物は済んだ」を押した。死亡届・葬儀が済みになった。');
    const items = await page.locator('main .okitem b').allInnerTexts(); note('今日やること: ' + items.join(' ／ ')); chk(items.some((t) => /年金/.test(t)), '年金の手続きが今日やることに出ない');
    await tap('main [data-oa=more]', 'tap'); await page.waitForTimeout(150); const op = await page.locator('main').innerText(); chk(op.includes('持ち物'), 'くわしくで持ち物が出ない'); note('「くわしく」で持ち物と手順を見た。');
    await shot('p2-02-くわしく');
  } });
const write = (file, r, fixes) => fs.writeFileSync(path.join(DIR, file), r.L.join('\n') + '\n\n## 見つけたこと と 直したこと\n\n' + fixes + '\n');
const F1 = fs.existsSync(path.join(DIR, 'fixes-01.md')) ? fs.readFileSync(path.join(DIR, 'fixes-01.md'), 'utf8') : '（まだ）';
const F2 = fs.existsSync(path.join(DIR, 'fixes-02.md')) ? fs.readFileSync(path.join(DIR, 'fixes-02.md'), 'utf8') : '（まだ）';
write('01-はじめての長女（パソコン）.md', P1, F1); write('02-スマホの母（78歳）.md', P2, F2);
console.log('P1', P1.fail, P1.a); console.log('P2', P2.fail, P2.a);
