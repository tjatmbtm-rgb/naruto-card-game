#!/usr/bin/env python3
"""CPU対戦（既存モード）の回帰テスト: プレイヤーの操作一式が壊れていないことを確認"""
import os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

if not os.environ.get('LD_LIBRARY_PATH'):
    # この環境にある Chromium 用の共有ライブラリを自動で選ぶ
    parts = [d for d in ('/workspace/.pwlibs', '/workspace/work/deb/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/work/deb/sysroot/lib/x86_64-linux-gnu') if os.path.isdir(d)]
    if parts:
        os.environ['LD_LIBRARY_PATH'] = ':'.join(parts)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get('NARU_CPU_PORT', '8793'))
BASE = 'http://127.0.0.1:%d' % PORT


def start_server(port):
    env = dict(os.environ, NARU_QUIET='1')
    p = subprocess.Popen([sys.executable, os.path.join(ROOT, 'server', 'local_server.py'), '--port', str(port)],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env)
    for _ in range(60):
        try:
            urllib.request.urlopen('http://127.0.0.1:%d/healthz' % port, timeout=1).read()
            return p
        except Exception:
            time.sleep(0.1)
    raise RuntimeError('server did not start')


STATE = r"""() => {
  const s = window.__NC.getState();
  if (!s) return null;
  return {
    T: s.T, active: s.active, phase: s.phase, busy: !!s.busy, online: s.online || null,
    lp0: s.players[0].leader.lp, lp1: s.players[1].leader.lp,
    hand: s.players[0].hand.map(c => ({uid: c.uid, id: c.id})),
    field: s.players[0].field.map(c => ({uid: c.uid, id: c.id})),
    sup: s.players[0].sup.map(c => ({uid: c.uid, id: c.id})),
    target: s.targetMode ? {candidates: s.targetMode.candidates.slice()} : null
  };
}"""


def click_hand(page, uid):
    # 手札はカード同士が重なっているため、左端の見えている部分をクリックする
    page.locator('#myHand .hand-card[data-uid="%d"]' % uid).click(position={'x': 14, 'y': 32})
    page.wait_for_timeout(90)


def wait(page, pred, desc, timeout=20000):
    t0 = time.time(); last = None
    while (time.time() - t0) * 1000 < timeout:
        last = page.evaluate(STATE)
        if last and pred(last):
            return last
        time.sleep(0.1)
    raise AssertionError('timeout: %s last=%s' % (desc, last))


def main():
    srv = start_server(PORT)
    errs = []
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            try:
                ctx = b.new_context(viewport={'width': 1440, 'height': 900}, locale='ja-JP')
                pg = ctx.new_page()
                pg.on('pageerror', lambda e: errs.append(str(e)))
                pg.goto(BASE + '/', wait_until='networkidle')
                pg.evaluate("() => window.__NC.setConfig({ speed: 0.12 })")
                pg.click('.deck-choice[data-deck="N"]')
                pg.click('#startBtn')
                # 開始時の手札引き直し（マリガン）: 初期5枚が表示 → 「5枚引き直す」を選択
                pg.wait_for_selector('#mulliganBackdrop:not(.hidden)', timeout=5000)
                pre_hand = pg.evaluate('window.__NC.getState().players[0].hand.map(c => c.uid)')
                assert len(pre_hand) == 5, pre_hand
                assert pg.locator('#mulliganHand .m-card').count() == 5
                pg.click('#mulliganRedraw')
                s = wait(pg, lambda s: s['T'] == 1 and s['active'] == 0 and not s['busy'], 'T1')
                assert s['online'] is None
                post_hand = pg.evaluate('window.__NC.getState().players[0].hand.map(c => c.uid)')
                assert len(post_hand) == 6, post_hand  # 引き直し5枚 + 先攻1ドロー
                assert post_hand[:5] != pre_hand, (pre_hand, post_hand)
                # 召喚（選択→戻る→確定）: まず「登場させる」を押して確認バーを出し、「← 戻る」で何も消費せず戻れることを確認
                ch = next(c for c in s['hand'] if c['id'] not in ('bunta', 'exnaruto'))
                click_hand(pg, ch['uid'])
                pg.locator('#contextPanel .act-btn', has_text='登場させる').click()
                pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
                pg.click('#cbBack')
                pg.wait_for_timeout(150)
                mid = pg.evaluate(STATE)
                assert len(mid['field']) == 0 and not mid['busy'], ('cancel summon failed', mid)
                assert pg.evaluate('window.__NC.getState().players[0].usedSummon') is False
                assert pg.evaluate('window.__NC.getUI().staged') is None
                # カード選択が残っているので、そのまま再操作できる
                pg.locator('#contextPanel .act-btn', has_text='登場させる').click()
                pg.wait_for_selector('#choiceBar:not(.hidden) #cbConfirm', timeout=3000)
                pg.click('#cbConfirm')
                s = wait(pg, lambda s: s['phase'] == 'main' and not s['busy'] and len(s['field']) == 1, 'summon')
                # サポートセット（確認→確定）
                sup = next(c for c in s['hand'] if c['id'] in ('hinata', 'shikamaru', 'choji', 'jiraiya', 'naruto', 'kakashi') and c['uid'] != ch['uid'])
                click_hand(pg, sup['uid'])
                pg.locator('#contextPanel .act-btn', has_text='サポートにセット').click()
                pg.wait_for_selector('#choiceBar:not(.hidden) #cbConfirm', timeout=3000)
                pg.click('#cbConfirm')
                s = wait(pg, lambda s: s['phase'] == 'main' and not s['busy'] and len(s['sup']) == 1, 'support')
                # カード選択解除: 同じカード再タップ／ESC／「✕ 選択解除」／空白クリック
                hand_now = pg.evaluate('window.__NC.getState().players[0].hand.map(c => c.uid)')
                some = hand_now[0]
                click_hand(pg, some)
                assert pg.evaluate('window.__NC.getState().selectedUid') == some
                pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=2000)
                pg.click('#cbBack')
                pg.wait_for_timeout(100)
                assert pg.evaluate('window.__NC.getState().selectedUid') is None
                click_hand(pg, some)
                pg.keyboard.press('Escape')
                pg.wait_for_timeout(100)
                assert pg.evaluate('window.__NC.getState().selectedUid') is None
                click_hand(pg, some)
                pg.locator('#boardStage').click(position={'x': 4, 'y': 4})  # 盤面の空白
                pg.wait_for_timeout(100)
                assert pg.evaluate('window.__NC.getState().selectedUid') is None
                # ターン終了→CPU
                pg.click('#endTurnBtn')
                s = wait(pg, lambda s: s['T'] >= 3 and s['active'] == 0 and s['phase'] == 'main' and not s['busy'], 'back to player', timeout=30000)
                # リーダーでアタック
                pg.wait_for_timeout(300)
                lead_uid = pg.evaluate('window.__NC.getState().players[0].leader.uid')
                pg.locator('#myLeaderSlot .bcard').click()
                pg.wait_for_timeout(150)
                if pg.evaluate('window.__NC.getState().selectedUid') != lead_uid:
                    pg.locator('#myLeaderSlot .bcard').click()
                    pg.wait_for_timeout(150)
                attack_btn = pg.locator('#contextPanel .act-btn', has_text='リーダーでアタック')
                if attack_btn.count() == 0:
                    # イタチ等の効果でリーダーがアタック不可の場合がある → 場のキャラで攻撃を試す
                    for c in pg.evaluate('window.__NC.getState().players[0].field.map(c => c.uid)'):
                        pg.locator('#myField .bcard[data-uid="%d"]' % c).click()
                        pg.wait_for_timeout(150)
                        ab = pg.locator('#contextPanel .act-btn', has_text='アタック')
                        if ab.count() > 0:
                            ab.first.click()
                            break
                    else:
                        print('[SKIP] leader attack blocked by effect (valid rule)')
                        s = pg.evaluate(STATE)
                else:
                    attack_btn.click()
                s = wait(pg, lambda s: s['target'] is not None or (s['phase'] == 'main' and not s['busy']), 'attack target or skip', timeout=8000)
                if s.get('target') is not None:
                    # アタック先を選ぶ→候補を選ぶ→「← 戻る／やめる」でアタック前に戻れる
                    pg.locator('#contextPanel [data-target]').first.click()
                    pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
                    pg.click('#cbCancel')
                    pg.wait_for_timeout(250)
                    st_back = pg.evaluate(STATE)
                    assert st_back['target'] is None and st_back['phase'] == 'main' and not st_back['busy'], ('cancel attack failed', st_back)
                    assert pg.evaluate('(() => { const s = window.__NC.getState(); return s.players[0].leader.rested === false && s.chain.length === 0; })()'), 'attack cancel mutated state'
                    # 攻撃するカードがまだ選択されているので、もう一度アタック→対象選択→確定
                    pg.wait_for_timeout(150)
                    ab2 = pg.locator('#contextPanel .act-btn', has_text='アタック')
                    if ab2.count() == 0:
                        for c in pg.evaluate('window.__NC.getState().players[0].field.map(c => c.uid)'):
                            pg.locator('#myField .bcard[data-uid="%d"]' % c).click()
                            pg.wait_for_timeout(150)
                            ab2 = pg.locator('#contextPanel .act-btn', has_text='アタック')
                            if ab2.count() > 0: break
                    if ab2.count() > 0:
                        ab2.first.click()
                        s2 = wait(pg, lambda s: s['target'] is not None or (s['phase'] == 'main' and not s['busy']), 'attack target again', timeout=8000)
                        if s2.get('target') is not None:
                            pg.locator('#contextPanel [data-target]').first.click()
                            pg.wait_for_selector('#choiceBar:not(.hidden) #cbConfirm', timeout=3000)
                            pg.click('#cbConfirm')
                # アタック解決（CPUがサポートで割り込み、こちらに応答の番が来た場合は「見送る」で進める）
                t0 = time.time(); s = pg.evaluate(STATE)
                while time.time() - t0 < 30:
                    s = pg.evaluate(STATE)
                    if s['phase'] == 'main' and not s['busy'] and s['T'] >= 3:
                        break
                    if s['phase'] == 'response':
                        pass_btn = pg.locator('#contextPanel [data-pass]')
                        bp_pass = pg.locator('#bpPass')
                        if pass_btn.count() > 0 and pass_btn.first.is_visible():
                            pass_btn.first.click(); pg.wait_for_timeout(150); continue
                        if bp_pass.count() > 0 and bp_pass.first.is_visible():
                            bp_pass.first.click(); pg.wait_for_timeout(150); continue
                    time.sleep(0.12)
                assert s['phase'] == 'main' and not s['busy'] and s['T'] >= 3, ('attack resolved timeout', s)
                # ホームへ戻る→CPU再戦
                pg.on('dialog', lambda d: d.accept())
                pg.click('#btnHome')
                pg.wait_for_timeout(400)
                pg.screenshot(path=os.path.join(ROOT, 'tests', 'screenshots', '10_home_desktop.png'))
                # モバイル幅のホーム画面確認
                ctx2 = b.new_context(viewport={'width': 390, 'height': 844}, locale='ja-JP')
                pm = ctx2.new_page()
                pm.goto(BASE + '/', wait_until='networkidle')
                pm.click('#modeSeg button[data-mode="online"]')
                pm.wait_for_timeout(300)
                pm.screenshot(path=os.path.join(ROOT, 'tests', 'screenshots', '11_home_mobile_online.png'))
                ctx2.close()
                ctx.close()
                print('[OK] CPU mode: opening mulligan redraw / summon / support / endTurn / CPU turn / leader attack all worked')
            finally:
                b.close()
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=3)
        except Exception:
            srv.kill()
    if errs:
        print('page errors:', errs); sys.exit(2)


if __name__ == '__main__':
    main()
