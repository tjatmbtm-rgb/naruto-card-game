#!/usr/bin/env python3
"""CPU対戦（既存モード）の回帰テスト: プレイヤーの操作一式が壊れていないことを確認"""
import os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

if not os.environ.get('LD_LIBRARY_PATH'):
    os.environ['LD_LIBRARY_PATH'] = '/workspace/work/deb/sysroot/usr/lib/x86_64-linux-gnu:/workspace/work/deb/sysroot/lib/x86_64-linux-gnu'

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
                ctx = b.new_context(viewport={'width': 1440, 'height': 900})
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
                # 召喚
                ch = next(c for c in s['hand'] if c['id'] not in ('bunta', 'exnaruto'))
                pg.locator('#myHand .hand-card[data-uid="%d"]' % ch['uid']).click()
                pg.locator('#contextPanel .act-btn', has_text='登場させる').click()
                s = wait(pg, lambda s: s['phase'] == 'main' and not s['busy'] and len(s['field']) == 1, 'summon')
                # サポートセット
                sup = next(c for c in s['hand'] if c['id'] in ('hinata', 'shikamaru', 'choji', 'jiraiya', 'naruto', 'kakashi', 'ino') and c['uid'] != ch['uid'])
                pg.locator('#myHand .hand-card[data-uid="%d"]' % sup['uid']).click()
                pg.locator('#contextPanel .act-btn', has_text='サポートにセット').click()
                s = wait(pg, lambda s: s['phase'] == 'main' and not s['busy'] and len(s['sup']) == 1, 'support')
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
                    pg.locator('#contextPanel [data-target]').first.click()
                s = wait(pg, lambda s: s['phase'] == 'main' and not s['busy'] and s['T'] >= 3, 'attack resolved', timeout=30000)
                # ホームへ戻る→CPU再戦
                pg.on('dialog', lambda d: d.accept())
                pg.click('#btnHome')
                pg.wait_for_timeout(400)
                pg.screenshot(path=os.path.join(ROOT, 'tests', 'screenshots', '10_home_desktop.png'))
                # モバイル幅のホーム画面確認
                ctx2 = b.new_context(viewport={'width': 390, 'height': 844})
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
