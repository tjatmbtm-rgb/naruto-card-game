#!/usr/bin/env python3
"""i18n検証（日本語 / English / 简体中文 / 繁體中文）
- 言語タブ（ホーム・バトル・設定）での切り替えと localStorage 保存
- navigator.language 自動判定
- PC 1440x900 / モバイル 390x844 でホーム・バトル・設定・カード詳細・カットインを確認
- 未翻訳の日本語（かな・漢字）混入チェック / 文字化けチェック / 横はみ出しチェック / JSエラー0
- 異なる言語のオンライン対戦（ja ホスト × en ゲスト、en ホスト × zh-TW ゲスト）
- スクリーンショットを tests/screenshots/i18n/ に保存
"""
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright

if not os.environ.get('LD_LIBRARY_PATH'):
    parts = [d for d in ('/workspace/.pwlibs', '/workspace/work/deb/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/work/deb/sysroot/lib/x86_64-linux-gnu') if os.path.isdir(d)]
    if parts:
        os.environ['LD_LIBRARY_PATH'] = ':'.join(parts)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'screenshots', 'i18n')
os.makedirs(SHOTS, exist_ok=True)
PORT = int(os.environ.get('NARU_I18N_PORT', '8795'))
BASE = 'http://127.0.0.1:%d' % PORT
SEED = 1510
LANGS = [('ja', 'ja-JP', '日本語'), ('en', 'en-US', 'English'), ('zh-CN', 'zh-CN', '简体中文'), ('zh-TW', 'zh-TW', '繁體中文')]

KANA_RE = re.compile(r'[\u3040-\u30ff]')
CJK_RE = re.compile(r'[\u4e00-\u9fff]')
ALLOW_RE = re.compile(r'©|岸本|集英社|テレビ東京|ぴえろ|Oswald|DEMO DECK BATTLE|NARUTO')

VISIBLE_TEXT_JS = r"""() => {
  const hidden = el => { for (let n = el; n; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return true; } return false; };
  const parts = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = (n.nodeValue || '').trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || hidden(el)) continue;
    if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
    if (el.closest('.lang-tabs') || el.closest('.copy')) continue;
    parts.push(t);
  }
  return parts.join(' | ');
}"""

OVERFLOW_JS = r"""() => {
  const bad = [];
  const vw = window.innerWidth;
  const sels = '.nav-pill, .lang-tabs, .turn-box, .player-card, .act-btn, .fx-banner, .choice-bar, .modal, .mulligan-card, .detail-panel, .context-panel, .hand-pill, .hand-expand, .board-popup, .hint-card, .hint-btn, .end-turn-btn, .mini-actions button, .dc-info, .deck-choice, .setup-panel, .match-card, .result-card, .cutin-skip, .tips-card, .bp-btn, .cb-btn, .modal-body';
  document.querySelectorAll(sels).forEach(el => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    if (r.right > vw + 2 || r.left < -2) bad.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + '..' + Math.round(r.right));
  });
  return { bad, scrollW: document.documentElement.scrollWidth, vw };
}"""


def start_server(port):
    env = dict(os.environ, NARU_QUIET='1')
    p = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server', 'local_server.py'), '--port', str(port), '--seed', str(SEED)],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)
    for _ in range(60):
        try:
            urllib.request.urlopen('http://127.0.0.1:%d/healthz' % port, timeout=1).read()
            return p
        except Exception:
            time.sleep(0.1)
    raise RuntimeError('server did not start')


def check_text(page, lang, where, errors):
    txt = page.evaluate(VISIBLE_TEXT_JS)
    cleaned = ALLOW_RE.sub('', txt).replace('・', ' ')
    bad = []
    if lang == 'en':
        bad = KANA_RE.findall(cleaned) + CJK_RE.findall(cleaned)
    elif lang in ('zh-CN', 'zh-TW'):
        bad = KANA_RE.findall(cleaned)
        # 日本語特有の語が残っていないか（簡体字/繁体字の文脈で不自然な日本語UI語）
        for w in ['あなた', '相手', 'ターン', 'デッキ', 'チャクラ', 'リーダー', 'サポート', 'アタック', '選択中', '伏せ札', '山札']:
            if w in cleaned:
                bad.append('JPWORD:' + w)
    if bad:
        errors.append('untranslated[%s/%s]: %s ... text=%s' % (lang, where, sorted(set(bad))[:12], txt[:300]))
    # 文字化け（置換文字・豆腐の典型）
    if '\ufffd' in txt or '□□' in txt:
        errors.append('mojibake[%s/%s]: %s' % (lang, where, txt[:200]))
    return txt


def check_layout(page, label, errors):
    res = page.evaluate(OVERFLOW_JS)
    if res['bad']:
        errors.append('overflow[%s]: %s' % (label, res['bad'][:6]))
    if res['scrollW'] > res['vw'] + 2:
        errors.append('hscroll[%s]: scrollW=%s vw=%s' % (label, res['scrollW'], res['vw']))


def wait_state(page, pred, timeout=15000):
    page.wait_for_function("(src) => { const f = eval('(' + src + ')'); const s = window.__NC.getState(); return s && f(s); }", arg=pred, timeout=timeout)


def play_into_battle(pg, lang, errors, tag, keep=True):
    pg.click('#startBtn')
    pg.wait_for_selector('#mulliganBackdrop:not(.hidden)', timeout=5000)
    check_text(pg, lang, tag + '/mulligan', errors)
    check_layout(pg, tag + '/mulligan', errors)
    pg.click('#mulliganKeep' if keep else '#mulliganRedraw')
    pg.wait_for_function("() => { const s = window.__NC.getState(); return s && s.T === 1 && s.active === 0 && !s.busy && s.phase === 'main'; }", timeout=20000)


def verify_lang(browser, lang, loc, label, dev, vp, results, errors):
    ctx = browser.new_context(viewport=vp, locale=loc)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append('pageerror[%s/%s]: %s' % (lang, dev, e)))
    pg.on('dialog', lambda d: d.accept())
    pg.goto(BASE + '/', wait_until='networkidle')
    detected = pg.evaluate('window.NCI.lang')
    if detected != lang:
        errors.append('detect[%s/%s]: got %s' % (lang, dev, detected))
    # 期待言語の確認（ホーム）
    if lang == 'ja':
        assert '操作ガイド' in pg.inner_text('#homeGuideBtn'), pg.inner_text('#homeGuideBtn')
    else:
        assert label in pg.inner_text('#homeLangTabs'), pg.inner_text('#homeLangTabs')
        assert pg.locator('#homeLangTabs .lang-tab.active').inner_text().strip() == label
    assert pg.locator('#homeLangTabs .lang-tab').count() == 4
    assert pg.locator('#homeLangTabs [data-lang="%s"]' % lang).is_visible()
    check_text(pg, lang, dev + '/home', errors)
    check_layout(pg, lang + '/' + dev + '/home', errors)
    pg.screenshot(path=os.path.join(SHOTS, 'home_%s_%s.png' % (lang, dev)))

    # バトルへ
    pg.evaluate("() => window.__NC.setConfig({ speed: 0.12 })")
    pg.click('#startBtn')
    pg.wait_for_selector('#mulliganBackdrop:not(.hidden)', timeout=5000)
    check_text(pg, lang, dev + '/mulligan', errors)
    check_layout(pg, lang + '/' + dev + '/mulligan', errors)
    pg.screenshot(path=os.path.join(SHOTS, 'mulligan_%s_%s.png' % (lang, dev)))
    pg.click('#mulliganKeep')
    pg.wait_for_function("() => { const s = window.__NC.getState(); return s && s.T === 1 && s.active === 0 && !s.busy && s.phase === 'main'; }", timeout=20000)
    pg.wait_for_timeout(200)
    # バトル画面の言語タブが見える
    tabs_box = pg.locator('#gameLangTabs').bounding_box()
    if not tabs_box or tabs_box['width'] < 100:
        errors.append('tabs[%s/%s]: not visible %s' % (lang, dev, tabs_box))
    check_text(pg, lang, dev + '/battle', errors)
    check_layout(pg, lang + '/' + dev + '/battle', errors)

    # カード選択 → 詳細パネル + 選択バー
    uid = pg.evaluate("() => window.__NC.getState().players[0].hand[0].uid")
    pg.locator('#myHand .hand-card[data-uid="%d"]' % uid).click(position={'x': 14, 'y': 32})
    pg.wait_for_timeout(200)
    check_text(pg, lang, dev + '/battle-selected', errors)
    check_layout(pg, lang + '/' + dev + '/battle-selected', errors)
    pg.screenshot(path=os.path.join(SHOTS, 'battle_%s_%s.png' % (lang, dev)))
    pg.locator('#detailPanel').screenshot(path=os.path.join(SHOTS, 'detail_%s_%s.png' % (lang, dev)))

    # 設定モーダル（言語タブ入り）
    pg.click('#btnSettings')
    pg.wait_for_selector('#modalBackdrop:not(.hidden)', timeout=3000)
    assert pg.locator('#setLangTabs .lang-tab').count() == 4
    check_text(pg, lang, dev + '/settings', errors)
    check_layout(pg, lang + '/' + dev + '/settings', errors)
    pg.screenshot(path=os.path.join(SHOTS, 'settings_%s_%s.png' % (lang, dev)))
    pg.click('#modalClose')

    # カットイン
    pg.evaluate("() => window.__NC.previewCutin({ cardId: 'jiraiya', chakra: 2, side: 'my' })")
    pg.wait_for_timeout(220)
    check_text(pg, lang, dev + '/cutin', errors)
    check_layout(pg, lang + '/' + dev + '/cutin', errors)
    pg.screenshot(path=os.path.join(SHOTS, 'cutin_%s_%s.png' % (lang, dev)))
    pg.wait_for_timeout(1300)

    # バトル画面の言語タブから即切り替え（ja 以外 → ja にして戻す）
    other = 'en' if lang != 'en' else 'ja'
    pg.click('#gameLangTabs [data-lang="%s"]' % other)
    pg.wait_for_timeout(250)
    if pg.evaluate('window.NCI.lang') != other:
        errors.append('tabswitch[%s/%s]: failed' % (lang, dev))
    # localStorage に保存されているか
    saved = pg.evaluate("() => localStorage.getItem('nc_lang')")
    if saved != other:
        errors.append('persist[%s/%s]: %s' % (lang, dev, saved))
    check_text(pg, other, dev + '/battle-after-tab', errors)
    pg.click('#gameLangTabs [data-lang="%s"]' % lang)
    pg.wait_for_timeout(150)

    # メニュー/ガイド/ルール/ヒントも開いてエラーなし・翻訳済みを確認（PCのみ）
    if dev == 'pc':
        for opener, close_sel in [('#btnMenu', '#modalClose'), ('#btnBook', '#modalClose'), ('#hintBtn', '#modalClose')]:
            pg.click(opener)
            pg.wait_for_selector('#modalBackdrop:not(.hidden)', timeout=3000)
            check_text(pg, lang, dev + '/modal' + opener, errors)
            pg.screenshot(path=os.path.join(SHOTS, 'modal_%s_%s%s.png' % (lang, dev, opener.replace('#', '_'))))
            pg.click(close_sel)
        if lang == 'en':
            pg.click('#btnMenu'); pg.wait_for_selector('#modalBackdrop:not(.hidden)', timeout=2000)
            pg.click('#mnuRules'); pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(SHOTS, 'rules_en_pc.png'))
            pg.click('#modalClose')

    ctx.close()
    results.append('%s verify (%s %s)' % (lang, dev, lang))


def verify_autodetect(browser, results):
    cases = [('en-US', 'en'), ('en-GB', 'en'), ('zh-TW', 'zh-TW'), ('zh-HK', 'zh-TW'), ('zh-CN', 'zh-CN'), ('zh-SG', 'zh-CN'), ('ja-JP', 'ja'), ('fr-FR', 'ja')]
    for loc, expect in cases:
        ctx = browser.new_context(locale=loc)
        pg = ctx.new_page()
        pg.goto(BASE + '/', wait_until='networkidle')
        got = pg.evaluate('window.NCI.lang')
        assert got == expect, (loc, expect, got)
        ctx.close()
    results.append('navigator.language autodetect (8 locales)')


def verify_persist(browser, results, errors):
    ctx = browser.new_context(locale='ja-JP')
    pg = ctx.new_page()
    pg.goto(BASE + '/', wait_until='networkidle')
    assert pg.evaluate('window.NCI.lang') == 'ja'
    pg.click('#homeLangTabs [data-lang="en"]')
    pg.wait_for_timeout(200)
    assert pg.evaluate('window.NCI.lang') == 'en'
    assert 'Choose a Deck' in pg.inner_text('.setup-panel')
    pg.reload(wait_until='networkidle')
    assert pg.evaluate('window.NCI.lang') == 'en', 'language not persisted after reload'
    assert 'Choose a Deck' in pg.inner_text('.setup-panel')
    # ホームのタブから zh-CN → zh-TW → ja へワンタップ
    for code, probe in [('zh-CN', '选择卡组'), ('zh-TW', '選擇牌組'), ('ja', 'デッキを選ぶ')]:
        pg.click('#homeLangTabs [data-lang="%s"]' % code)
        pg.wait_for_timeout(150)
        assert pg.evaluate('window.NCI.lang') == code
        assert probe in pg.inner_text('.setup-panel'), (code, pg.inner_text('.setup-panel')[:120])
    ctx.close()
    results.append('language tab switching + localStorage persistence')


def online_pair(browser, host_loc, host_lang, guest_loc, guest_lang, results, errors):
    """異なる言語の2クライアントでオンライン対戦（マッチング→マリガン→ホストのターン→ゲストのターン）"""
    views = []
    pages = []
    for loc in (host_loc, guest_loc):
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, locale=loc)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append('online-pageerror[%s/%s]: %s' % (host_lang, guest_lang, e)))
        pg.goto(BASE + '/', wait_until='networkidle')
        pg.evaluate("() => window.__NC.setConfig({ speed: 0.25 })")
        views.append(ctx)
        pages.append(pg)
    p1, p2 = pages
    for pg, dk in ((p1, 'N'), (p2, 'S')):
        pg.click('.deck-choice[data-deck="%s"]' % dk)
        pg.click('#modeSeg button[data-mode="online"]')
        pg.click('#startBtn')
    for pg in pages:
        pg.wait_for_selector('#game:not(.hidden)', timeout=8000)
    # マリガン（両者キープ）
    for pg in pages:
        pg.wait_for_selector('#mulliganBackdrop:not(.hidden)', timeout=8000)
    check_text(p1, host_lang, 'online/mulligan-host', errors)
    check_text(p2, guest_lang, 'online/mulligan-guest', errors)
    for pg in pages:
        pg.click('#mulliganKeep')
    p1.wait_for_function("() => { const s = window.__NC.getState(); return s && s.online === 'host' && s.T === 1 && s.active === 0 && !s.busy && s.phase === 'main'; }", timeout=20000)
    p1.wait_for_timeout(300)

    # ホスト（ja）がカードを出し、ゲスト（en等）の画面にホストのバナーが英語で出るか
    hstate = p1.evaluate("() => { const s = window.__NC.getState(); const c = s.players[0].hand.find(c => c.d.type === 'char') || s.players[0].hand[0]; return { uid: c.uid, id: c.id }; }")
    p1.locator('#myHand .hand-card[data-uid="%d"]' % hstate['uid']).click(position={'x': 14, 'y': 32})
    p1.wait_for_timeout(150)
    # ホストのUIはホスト言語
    check_text(p1, host_lang, 'online/host-turn', errors)
    act = p1.locator('#contextPanel .act-btn').first
    act.click()
    p1.wait_for_selector('#choiceBar:not(.hidden) #cbConfirm', timeout=3000)
    p1.click('#cbConfirm')
    p1.wait_for_function("() => { const s = window.__NC.getState(); return s && s.phase === 'main' && !s.busy && s.players[0].field.length === 1; }", timeout=20000)
    p2.wait_for_timeout(500)
    # ゲスト側のバナー・盤面がゲスト言語になっていること
    check_text(p2, guest_lang, 'online/guest-sees-host-summon', errors)
    p1.wait_for_timeout(150)
    p1.screenshot(path=os.path.join(SHOTS, 'cross_host_%s_vs_%s.png' % (host_lang, guest_lang)))
    p2.screenshot(path=os.path.join(SHOTS, 'cross_guest_%s_vs_%s_hostturn.png' % (guest_lang, host_lang)))
    # ホストがターン終了 → ゲストのターン（ゲストのUIがゲスト言語）
    p1.click('#endTurnBtn')
    p2.wait_for_function("() => { const s = window.__NC.getState(); return s && s.online === 'guest' && s.view && s.view.mode === 'main' && !s.busy && s.active === 0; }", timeout=20000)
    p2.wait_for_timeout(250)
    check_text(p2, guest_lang, 'online/guest-turn', errors)
    # ゲストがカードを選択 → 操作ボタンがゲスト言語
    g = p2.evaluate("() => { const s = window.__NC.getState(); const c = s.players[0].hand.find(c => c.d.type === 'char') || s.players[0].hand[0]; return { uid: c.uid, id: c.id }; }")
    p2.locator('#myHand .hand-card[data-uid="%d"]' % g['uid']).click(position={'x': 14, 'y': 32})
    p2.wait_for_timeout(250)
    btns = p2.locator('#contextPanel .act-btn')
    labels = [btns.nth(i).inner_text() for i in range(btns.count())]
    if not labels:
        errors.append('online-guest-actions[%s]: none' % guest_lang)
    else:
        expect_word = {'en': 'Summon', 'zh-CN': '登场', 'zh-TW': '登場', 'ja': '登場'}[guest_lang]
        if not any(expect_word in lab for lab in labels):
            errors.append('online-guest-action-lang[%s]: %s' % (guest_lang, labels))
    p2.screenshot(path=os.path.join(SHOTS, 'cross_guest_%s_turn.png' % guest_lang))
    # ゲストが登場させる（idベースの言語非依存コマンド）
    if labels:
        idx = next((i for i, lab in enumerate(labels) if ('Summon' in lab or '登场' in lab or '登場' in lab)), 0)
        btns.nth(idx).click()
        p2.wait_for_selector('#choiceBar:not(.hidden) #cbConfirm', timeout=3000)
        p2.click('#cbConfirm')
        p2.wait_for_function("() => { const s = window.__NC.getState(); return s && s.view && s.view.mode === 'main' && !s.busy && s.players[0].field.length === 1; }", timeout=20000)
        p1.wait_for_timeout(350)
        check_text(p1, host_lang, 'online/host-sees-guest-summon', errors)
        p1.screenshot(path=os.path.join(SHOTS, 'cross_host_%s_after_guest_summon.png' % host_lang))
    for c in views:
        c.close()
    results.append('cross-language online %s(host) x %s(guest)' % (host_lang, guest_lang))


def main():
    results, errors = [], []
    srv = start_server(PORT)
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            try:
                verify_autodetect(b, results)
                verify_persist(b, results, errors)
                for lang, loc, label in LANGS:
                    verify_lang(b, lang, loc, label, 'pc', {'width': 1440, 'height': 900}, results, errors)
                    verify_lang(b, lang, loc, label, 'mob', {'width': 390, 'height': 844}, results, errors)
                online_pair(b, 'ja-JP', 'ja', 'en-US', 'en', results, errors)
                online_pair(b, 'en-US', 'en', 'zh-TW', 'zh-TW', results, errors)
            finally:
                b.close()
        print('[OK]', ' / '.join(results))
        if errors:
            print('\nERRORS (%d):' % len(errors))
            for e in errors[:40]:
                print(' -', e)
            sys.exit(2)
        print('ALL i18n CHECKS PASSED (no untranslated text / no overflow / no JS errors)')
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=3)
        except Exception:
            srv.kill()


if __name__ == '__main__':
    main()
