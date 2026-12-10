// npm run e2e: 配布の zip から開いて、ふつうの人の使い方を一通りする（通信なし・戻る/進む・右クリック・伏せる・ゴミ箱・手引き・印刷・スマホの幅）
import { release, open, shot, step, summary, ok } from './lib.mjs';
const TODAY = '2026-12-11';
const R = await release(); console.log('# 展開先: ' + R.dir);
let { browser, page, outside, errors } = await open(R.url, { today: TODAY });
const txt = (s) => page.locator(s).first().innerText();
await step('zip の中身（html・使い方・LICENSE・練習用）', async () => { for (const w of ['おくやみノート.html', '使い方.txt', 'LICENSE', '練習用の家族（架空）.json']) ok(R.files.some((f) => f.endsWith(w)), w); });
await step('通信の禁止（CSP connect-src none）が入っている', async () => { const c = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'); ok(/connect-src 'none'/.test(c)); });
await step('最初の画面: 3つ入れるだけ・上の札は「2026年12月時点の制度」', async () => {
  ok((await txt('main')).includes('はじめに、3つだけ')); ok((await txt('.yearbadge')).includes('2026年12月時点の制度'), await txt('.yearbadge')); await shot(page, '01-最初の画面');
});
await step('亡くなった日を入れずに「はじめる」→ 分かる言葉で止まる', async () => { await page.click('[data-oa=start]'); ok((await txt('#ok-err')).includes('亡くなった日を入れて')); });
await step('はじめる → 質問（1画面に1問・わからない・あとで答える）', async () => {
  await page.fill('#ok-name', '母'); await page.fill('#ok-death', '2026-12-01'); await page.click('[data-oa=start]');
  ok((await txt('main h2')).includes('質問 1 / 9')); await shot(page, '05-質問（1画面に1問）');
  await page.click('[data-oa=ans][data-v=kokumin]'); ok((await txt('main h2')).includes('質問 2'));
  await page.click('[data-oa=ans][data-v=mushoku]'); await page.click('[data-oa=ans][data-v=kouki]'); await page.click('[data-oa=ans][data-v=unknown]');
  await page.click('[data-oa=qskip]'); await page.click('[data-oa=ans][data-v=none]'); await page.click('[data-oa=ans][data-v=hitori]'); await page.click('[data-oa=ans][data-v=multi]');
  await page.check('input[value=hoken]'); await page.click('[data-oa=ansmulti]');
  ok((await txt('main h2')).includes('今日やること'));
});
await step('今日やること: 11日目・3つ・期限を過ぎた物は赤', async () => {
  const m = await txt('main'); ok(m.includes('11 日目'), m.slice(0, 200)); ok((await page.locator('main .okitem').count()) === 3);
  ok(m.includes('質問に答えると') && m.includes('8 / 9'), '世帯主の質問を飛ばしたので 8/9'); ok(m.includes('相続ノートで（準備中）')); await shot(page, '02-今日やること');
});
await step('済んだ → 戻る → 進む', async () => {
  const first = await page.locator('main .okitem b').first().innerText(); await page.click('main .okitem [data-oa=done]');
  ok(!(await txt('main')).includes(first) || (await page.locator('main .okitem b').first().innerText()) !== first, '済んだ物は今日やることから消える');
  await page.click('#b-undo'); ok((await page.locator('main .okitem b').first().innerText()) === first, '戻る');
  await page.click('#b-redo'); ok((await page.locator('main .okitem b').first().innerText()) !== first, '進む');
});
await step('やること一覧: 期限ごと・関係ない物は隠れる・詳しい版で手順が増える', async () => {
  await page.click('[data-tab=okyaru]'); const m = await txt('main'); ok(m.includes('7日以内') && m.includes('3年以内')); ok(!m.includes('埋葬料（会社の健康保険）'), '後期高齢者医療なので埋葬料は出ない');
  await page.click('[data-oa=toggle][data-id=E01]'); const shortN = await page.locator('[data-row="okItem:E01"] ol li').count();
  await page.click('[data-act=tbmode][data-mode=long]'); const longN = await page.locator('[data-row="okItem:E01"] ol li').count(); ok(longN > shortN, shortN + ' → ' + longN);
  ok((await txt('[data-row="okItem:E01"]')).includes('よくある間違い')); ok((await txt('[data-row="okItem:E01"]')).includes('国の資料'));
  await page.locator('[data-row="okItem:E01"]').scrollIntoViewIfNeeded(); await shot(page, '03-やること一覧（くわしく・詳しい版）');
});
await step('メモの暗証番号は自動で伏せる（最初は全部伏せる）', async () => {
  const t = page.locator('textarea[data-okf=memo][data-id=E01]'); await t.fill('銀行に電話。暗証番号 4821 は聞かれなかった'); await t.blur();
  await page.waitForTimeout(100); ok((await page.locator('textarea[data-okf=memo][data-id=E01]').inputValue()).includes('暗証番号 ＊＊＊＊'));
});
await step('右クリックのメニュー: 担当を決める・関係ない', async () => {
  await page.locator('[data-row="okItem:D06"]').click({ button: 'right', position: { x: 200, y: 20 } }); ok(await page.locator('#ctx').isVisible(), 'メニューが出る');
  await shot(page, '06-右クリックのメニュー'); await page.click('#ctx [data-m-row=owner]'); await page.fill('#dlg-b input[name=owner]', '長女'); await page.click('#dlg-btns button[value=ok]'); await page.waitForTimeout(200);
  ok((await txt('[data-row="okItem:D06"]')).includes('担当: 長女'), '担当: ' + (await txt('[data-row="okItem:D06"]')));
  await page.locator('[data-row="okItem:D05"]').click({ button: 'right', position: { x: 200, y: 20 } }); await page.click('#ctx [data-m-row=na]'); await page.waitForTimeout(100); ok(!(await page.locator('[data-row="okItem:D05"]').count()), '関係ないにすると隠れる');
  await page.keyboard.press('Control+z'); ok(await page.locator('[data-row="okItem:D05"]').count(), 'Ctrl+Z で戻る');
});
await step('自分で足す → 消す → ゴミ箱から戻す', async () => {
  await page.fill('#okx-title', '菩提寺に連絡する'); await page.click('[data-oa=addx]'); ok((await txt('main')).includes('菩提寺に連絡する'));
  const row = page.locator('[data-row^="okExtra:"]'); await row.scrollIntoViewIfNeeded(); await row.locator('[data-ops]').click(); await page.click('#ctx [data-m-row=delete]', { timeout: 5000 }); await page.waitForTimeout(100); ok((await page.locator('[data-row^="okExtra:"]').count()) === 0, '消えた');
  await page.click('[data-tab=settings]'); const tr = await txt('#trash'); ok(tr.includes('菩提寺'), 'ゴミ箱: ' + tr.slice(0, 300)); await page.locator('#trash button', { hasText: '戻す' }).first().click({ timeout: 5000 });
  await page.click('[data-tab=okyaru]'); ok((await page.locator('[data-row^="okExtra:"]').count()) === 1, '戻った');
});
await step('窓口と持ち物: 役所・年金事務所・持ち物・印刷', async () => {
  await page.click('[data-tab=okmado]'); const m = await txt('main'); ok(m.includes('市区町村の役所') && m.includes('年金事務所') && m.includes('持ち物')); ok(m.includes('年金証書'));
  await page.click('[data-oa=print]'); ok((await page.evaluate(() => window.__printed)) === 1); await shot(page, '04-窓口と持ち物', true);
});
await step('書類のそろえ方: ＋で取った数が増え、戻るで戻る', async () => {
  await page.click('[data-tab=okshorui]'); await page.click('[data-oa=doc][data-k=koseki][data-d="1"]'); await page.click('[data-oa=doc][data-k=koseki][data-d="1"]');
  const kd = () => page.locator('.okdoc', { has: page.locator('[data-k=koseki]') }).innerText(); ok((await kd()).includes('2 通'), await kd()); await page.click('#b-undo'); ok((await kd()).includes('1 通')); await shot(page, '07-書類のそろえ方');
});
await step('近い締め切り: 2027年3月31日・2027年12月31日', async () => {
  await page.click('[data-tab=ok2027]'); const m = await txt('main'); ok(m.includes('2027年3月31日') && m.includes('2027年12月31日')); ok(m.includes('あと 110 日')); await shot(page, '08-近い締め切り');
});
await step('手引き: 一本道・簡潔版/詳しい版・前年からの変更点・用語集・この画面の読み方', async () => {
  await page.click('[data-tab=tebiki]'); const m = await txt('main'); for (const w of ['一本道', '窓口ごとの用事と持ち物', 'よくある間違い', '相談先', '前年からの変更点', '用語集']) ok(m.includes(w), w); ok(!m.includes('申告などの進め方'), '税の言葉の前置き');
  await shot(page, '09-手引き');
  await page.click('[data-tab=okyaru]'); const how = page.locator('button', { hasText: 'この画面の読み方' }).first(); ok(await how.count(), 'この画面の読み方のボタン'); await how.click(); await page.waitForTimeout(200); ok((await page.locator('body').innerText()).includes('「やること一覧」の画面'), '読み方'); await shot(page, '13-この画面の読み方'); if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape');
});
await step('免責は画面の下の1か所だけ（いつの制度か・損害の責任）', async () => {
  await page.click('[data-tab=home]'); await page.click('main [data-oa=menseki]'); ok(await page.locator('#menseki').evaluate((d) => d.open));
  const t = await txt('#menseki'); ok(t.includes('2026年（令和8年）12月11日時点の制度') && t.includes('責任を負いません') && t.includes('司法書士') && !t.includes('国税庁の最新'));
  ok((await page.locator('details.menseki, #menseki').count()) === 1); await shot(page, '10-免責');
});
await step('閉じて開き直しても残っている（このパソコンに自動保存）', async () => {
  await page.reload(); ok((await txt('main h2')).includes('今日やること')); ok((await txt('#who')).includes('母さんの手続き'));
});
await step('設定: 亡くなった日を直すと期限も変わる・伏せ方は4つから選べる', async () => {
  await page.click('[data-tab=settings]'); const s = await txt('main'); ok(s.includes('亡くなった方') && !s.includes('医療費をまとめて'), '家族（医療費）の札は出さない'); ok(s.includes('下2桁') && s.includes('下4桁'));
  await page.fill('input[data-okd=death]', '2026-12-05'); await page.locator('input[data-okd=death]').blur(); await page.click('[data-tab=home]'); ok((await txt('main')).includes('7 日目'));
});
await step('外への通信は1つも無い・画面のエラーも無い', async () => { ok(outside.length === 0, outside.join(', ')); ok(errors.length === 0, errors.join(' | ')); });
await browser.close();
// スマホの幅（練習用の家族）
({ browser, page, outside, errors } = await open(R.url, { today: TODAY, ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } }));
await step('スマホ: 練習用の家族で見る・上の帯は画面の3割以下・横にはみ出さない', async () => {
  await page.click('[data-act=demo]'); ok((await page.locator('main h2').first().innerText()).includes('今日やること'));
  const top = await page.evaluate(() => document.querySelector('.top, header').getBoundingClientRect().height); ok(top <= 844 * 0.3, 'top ' + top);
  const w = await page.evaluate(() => document.documentElement.scrollWidth); ok(w <= 392, 'scrollWidth ' + w); await shot(page, '11-スマホ（今日やること）');
});
await step('スマホ: 長押しでメニュー、□を押して済み', async () => {
  await page.click('[data-tab=okyaru]'); const row = page.locator('[data-row="okItem:C01"]'); await row.scrollIntoViewIfNeeded();
  await row.locator('[data-ops]').tap(); ok(await page.locator('#ctx').isVisible(), '操作 ▾'); await page.click('#ctx [data-m-close]');
  await row.locator('[data-oa=done]').tap(); ok((await row.locator('[data-oa=done]').getAttribute('aria-pressed')) === 'true' || (await page.locator('[data-row="okItem:C01"] [data-oa=done]').getAttribute('aria-pressed')) === 'true');
  await shot(page, '12-スマホ（やること一覧）');
});
await step('スマホ: 外への通信なし・エラーなし', async () => { ok(outside.length === 0, outside.join(', ')); ok(errors.length === 0, errors.join(' | ')); });
await browser.close();
process.exit(summary() ? 1 : 0);
