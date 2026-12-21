#!/usr/bin/env python3
"""NARUTOカードゲーム ランダムマッチング対戦 E2Eテスト（Playwright / Chromium）

- ローカルサーバー（server/local_server.py）を起動し、--seed 1510 固定
- プレイヤー1（ナルトデッキ・ホスト）とプレイヤー2（サスケデッキ・ゲスト）の
  2ブラウザコンテキストで実際にマッチング→対戦→応答チェーン→切断まで検証
- スクリーンショットを tests/screenshots/ に保存
"""
import json
import os
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright

if not os.environ.get('LD_LIBRARY_PATH'):
    # 環境内の Playwright Chromium が libnspr4 等を要求するため、既存の sysroot を利用
    os.environ['LD_LIBRARY_PATH'] = '/workspace/work/deb/sysroot/usr/lib/x86_64-linux-gnu:/workspace/work/deb/sysroot/lib/x86_64-linux-gnu'

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'screenshots')
os.makedirs(SHOTS, exist_ok=True)
PORT = int(os.environ.get('NARU_E2E_PORT', '8792'))
BASE = 'http://127.0.0.1:%d' % PORT
SEED = 1510

STATE_JS = r"""() => {
  const s = window.__NC.getState();
  if (!s) return null;
  const pl = p => ({
    dk: p.dk, lp: p.leader.lp, maxLp: p.leader.maxLp, turnNo: p.turnNo,
    hand: p.hand.map(c => ({uid:c.uid, id:c.id})),
    field: p.field.map(c => ({uid:c.uid, id:c.id, rested:c.rested})),
    sup: p.sup.map(c => ({uid:c.uid, id:c.id})),
    trash: p.trash.length, deck: p.deck.length, deckIds: p.deck.map(c => c.id),
    chakra: p.chakra.filter(Boolean).length, usedSummon: !!p.usedSummon,
    leaderUid: p.leader.uid, leaderRested: !!p.leader.rested
  });
  return {
    online: s.online || null, T: s.T, active: s.active, phase: s.phase, busy: !!s.busy,
    firstPlayer: s.firstPlayer, seed: s.seed, over: !!s.over, winner: s.winner,
    disconnect: !!s.disconnect, viewMode: s.view ? s.view.mode : null,
    remoteActive: !!(s.remote && s.remote.active), acting: !!s.acting,
    target: s.targetMode ? {prompt: s.targetMode.prompt, candidates: s.targetMode.candidates.slice()} : null,
    response: s.response ? {items: s.response.items.slice()} : null,
    ui: s.ui ? {main: s.ui.main, sub: s.ui.sub} : null,
    p0: pl(s.players[0]), p1: pl(s.players[1]),
    resultVisible: !document.querySelector('#resultBackdrop').classList.contains('hidden'),
    resultTitle: document.querySelector('#resultTitle').textContent,
    modalVisible: !document.querySelector('#modalBackdrop').classList.contains('hidden'),
    modalTitle: document.querySelector('#modalTitle').textContent
  };
}"""


def start_server(port, seed):
    cmd = [sys.executable, os.path.join(ROOT, 'server', 'local_server.py'), '--port', str(port), '--seed', str(seed)]
    env = dict(os.environ, NARU_QUIET='1')
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env)
    for _ in range(60):
        try:
            urllib.request.urlopen('http://127.0.0.1:%d/healthz' % port, timeout=1).read()
            return p
        except Exception:
            time.sleep(0.1)
    raise RuntimeError('server did not start')


def st(page):
    return page.evaluate(STATE_JS)


def wait_state(page, pred, desc='', timeout=15000, name=''):
    t0 = time.time()
    last = None
    while time.time() - t0 < timeout:
        try:
            s = st(page)
        except Exception as e:
            s = None
            last = str(e)
        if s is not None:
            last = s
            if pred(s):
                return s
        time.sleep(0.1)
    raise AssertionError('wait_state timeout (%s / %s): last=%s' % (name, desc, json.dumps(last, ensure_ascii=False)[:600]))


def click_ctx_action(page, text):
    page.wait_for_selector('#contextPanel .act-btn', timeout=6000)
    btns = page.locator('#contextPanel .act-btn')
    for i in range(btns.count()):
        try:
            label = btns.nth(i).inner_text()
        except Exception:
            continue
        if text in label:
            btns.nth(i).click()
            return
    texts = [btns.nth(i).inner_text() for i in range(btns.count())]
    raise AssertionError('context action not found: %r in %r' % (text, texts))


def select_hand_card(page, uid):
    page.locator('#myHand .hand-card[data-uid="%d"]' % uid).first.click()
    page.wait_for_timeout(120)


def select_field_card(page, uid, zone='field'):
    if zone == 'leader':
        page.locator('#myLeaderSlot .bcard[data-uid="%d"]' % uid).first.click()
    else:
        page.locator('#myField .bcard[data-uid="%d"]' % uid).first.click()
    page.wait_for_timeout(120)


def sync_check(host, guest):
    """ホスト状態とゲスト(ミラー)状態の公開情報が一致しているか"""
    assert host['T'] == guest['T'], ('T mismatch', host['T'], guest['T'])
    assert host['active'] == 1 - guest['active'], ('active mismatch', host['active'], guest['active'])
    assert host['firstPlayer'] == 1 - guest['firstPlayer'], ('firstPlayer mismatch',)
    assert host['seed'] == guest['seed'] == SEED, ('seed mismatch', host['seed'], guest['seed'])
    for hi, gi in ((0, 1), (1, 0)):
        h = host['p%d' % hi]
        g = guest['p%d' % gi]
        assert h['dk'] == g['dk'], ('dk mismatch', hi)
        assert h['lp'] == g['lp'], ('lp mismatch p%d' % hi, h['lp'], g['lp'])
        assert [c['uid'] for c in h['field']] == [c['uid'] for c in g['field']], ('field mismatch', hi, h['field'], g['field'])
        assert [c['uid'] for c in h['sup']] == [c['uid'] for c in g['sup']], ('sup mismatch', hi)
        assert [c['uid'] for c in h['hand']] == [c['uid'] for c in g['hand']], ('hand mismatch', hi)
        assert h['trash'] == g['trash'], ('trash mismatch', hi)
        assert h['deck'] == g['deck'], ('deck mismatch', hi)
        assert h['chakra'] == g['chakra'], ('chakra mismatch', hi)
        assert h['turnNo'] == g['turnNo'], ('turnNo mismatch', hi)


def open_pair(browser, url='', errors=None):
    views = []
    pages = []
    for _ in range(2):
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
        page = ctx.new_page()
        if errors is not None:
            page.on('console', lambda m, e=errors, pg=page: e.append(('console', m.type, m.text)))
            page.on('pageerror', lambda err, e=errors: e.append(('pageerror', str(err))))
        page.goto(BASE + '/' + url, wait_until='networkidle')
        page.evaluate("() => window.__NC.setConfig({ speed: 0.35 })")
        views.append(ctx)
        pages.append(page)
    return views, pages


def run_all(browser, results, errors):
        # ============ TEST 1: matchmaking cancel ============
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
        pg = ctx.new_page()
        pg.goto(BASE + '/', wait_until='networkidle')
        pg.click('#modeSeg button[data-mode="online"]')
        assert pg.inner_text('#startBtnLabel') == 'ランダム対戦を開始'
        assert pg.locator('#onlineOrderNote').is_visible()
        pg.click('#startBtn')
        pg.wait_for_selector('#matchBackdrop:not(.hidden)', timeout=4000)
        pg.wait_for_timeout(300)
        assert '探しています' in pg.inner_text('#matchTitle')
        pg.click('#matchCancel')
        pg.wait_for_selector('#matchBackdrop.hidden', state='attached', timeout=4000)
        assert pg.evaluate('window.__NC.getMatchState()') == 'idle'
        print('[OK] matchmaking cancel')
        results.append('matchmaking cancel')
        ctx.close()

        # ============ TEST 2: full online match ============
        views, (p1, p2) = open_pair(browser, errors=errors)
        for pg, dk in ((p1, 'N'), (p2, 'S')):
            pg.click('.deck-choice[data-deck="%s"]' % dk)
            pg.click('#modeSeg button[data-mode="online"]')
            pg.click('#startBtn')
        p1.wait_for_selector('#matchBackdrop:not(.hidden)', timeout=4000)
        p1.wait_for_selector('#matchCard.found', timeout=8000)
        p2.wait_for_selector('#matchCard.found', timeout=8000)
        p1.screenshot(path=os.path.join(SHOTS, '01_match_found_p1.png'))
        p2.screenshot(path=os.path.join(SHOTS, '01_match_found_p2.png'))
        p1.wait_for_selector('#game:not(.hidden)', timeout=8000)
        p2.wait_for_selector('#game:not(.hidden)', timeout=8000)
        h = wait_state(p1, lambda s: s['online'] == 'host' and s['T'] >= 1 and s['active'] == 0 and not s['busy'], 'host T1 main', name='p1')
        g = wait_state(p2, lambda s: s['online'] == 'guest' and s['T'] >= 1 and s['viewMode'] == 'wait', 'guest T1 wait', name='p2')
        assert h['seed'] == SEED and g['seed'] == SEED
        assert 'シード %d' % SEED in p1.inner_text('#netBadge')
        assert 'シード %d' % SEED in p2.inner_text('#netBadge')
        assert p1.inner_text('#myRole') == 'あなた｜先攻' and p1.inner_text('#oppRole') == '相手｜後攻'
        assert p2.inner_text('#myRole') == 'あなた｜後攻' and p2.inner_text('#oppRole') == '相手｜先攻'
        sync_check(h, g)
        print('[OK] matched: seed=%d host=%s(first) guest=%s' % (SEED, h['p0']['dk'], h['p1']['dk']))
        results.append('matching + seed/first sync')

        # ---- host T1: summon choji ----
        choji = next(c for c in h['p0']['hand'] if c['id'] == 'choji')
        select_hand_card(p1, choji['uid'])
        click_ctx_action(p1, '登場させる')
        h = wait_state(p1, lambda s: s['phase'] == 'main' and not s['busy'] and len(s['p0']['field']) == 1 and s['p0']['usedSummon'], 'host summoned choji', name='p1')
        g = wait_state(p2, lambda s: len(s['p1']['field']) == 1, 'guest sees host choji', name='p2')
        assert h['p0']['field'][0]['id'] == 'choji' and g['p1']['field'][0]['id'] == 'choji'
        # ---------- host T1: set hinata support ----------
        hinata = next(c for c in h['p0']['hand'] if c['id'] == 'hinata')
        select_hand_card(p1, hinata['uid'])
        click_ctx_action(p1, 'サポートにセット')
        h = wait_state(p1, lambda s: s['phase'] == 'main' and not s['busy'] and len(s['p0']['sup']) == 1, 'host set support', name='p1')
        g = wait_state(p2, lambda s: len(s['p1']['sup']) == 1, 'guest sees host sup', name='p2')
        # guest must NOT see host support card identity (privacy)
        assert g['p1']['sup'][0]['id'] == '_hidden', g['p1']['sup']
        # guest must NOT see host hand identity / deck identity
        assert all(c['id'] == '_hidden' for c in g['p1']['hand']), 'host hand leaked to guest!'
        assert all(x == '_hidden' for x in g['p1']['deckIds'] + g['p0']['deckIds']), 'deck order leaked!'
        sync_check(h, g)
        print('[OK] host summon + set support synced (privacy: hidden works)')
        results.append('host summon/support + hidden-info')

        # ---- host ends T1 ----
        p1.click('#endTurnBtn')
        h = wait_state(p1, lambda s: s['T'] == 2 and s['active'] == 1, 'T2 guest turn (host view)', name='p1')
        g = wait_state(p2, lambda s: s['T'] == 2 and s['viewMode'] == 'main' and not s['busy'], 'T2 guest main view', name='p2')
        assert p2.inner_text('#turnMain') == 'あなたの番', p2.inner_text('#turnMain')
        assert p2.locator('#endTurnBtn').is_enabled()
        sync_check(h, g)
        print('[OK] turn passed to guest: guest UI shows あなたの番')
        results.append('turn switch host->guest')

        # ---- guest T2: summon jugo (guest action via host) ----
        jugo = next(c for c in g['p0']['hand'] if c['id'] == 'jugo')
        select_hand_card(p2, jugo['uid'])
        click_ctx_action(p2, '登場させる')
        h = wait_state(p1, lambda s: s['active'] == 1 and s['phase'] == 'main' and s['remoteActive'] and not s['acting'] and len(s['p1']['field']) == 1, 'host sees guest summon jugo', name='p1')
        g = wait_state(p2, lambda s: s['viewMode'] == 'main' and len(s['p0']['field']) == 1, 'guest sees own jugo', name='p2')
        assert h['p1']['field'][0]['id'] == 'jugo' and g['p0']['field'][0]['id'] == 'jugo'
        # ---- guest T2: set karin support ----
        karin = next(c for c in g['p0']['hand'] if c['id'] == 'karin')
        select_hand_card(p2, karin['uid'])
        click_ctx_action(p2, 'サポートにセット')
        h = wait_state(p1, lambda s: s['active'] == 1 and s['phase'] == 'main' and s['remoteActive'] and not s['acting'] and len(s['p1']['sup']) == 1, 'host sees guest sup karin', name='p1')
        g = wait_state(p2, lambda s: s['viewMode'] == 'main' and len(s['p0']['sup']) == 1, 'guest sup karin', name='p2')
        sync_check(h, g)
        # ---- guest ends T2 ----
        p2.click('#endTurnBtn')
        h = wait_state(p1, lambda s: s['T'] == 3 and s['active'] == 0 and s['phase'] == 'main' and not s['busy'], 'T3 host turn', name='p1')
        g = wait_state(p2, lambda s: s['T'] == 3 and s['viewMode'] == 'wait', 'T3 guest waiting', name='p2')
        sync_check(h, g)
        print('[OK] guest summon/support/endTurn synced')
        results.append('guest actions (summon/support/end)')

        # ---- host T3: leader attacks guest leader -> guest response chain ----
        select_field_card(p1, h['p0']['leaderUid'], zone='leader')
        click_ctx_action(p1, 'リーダーでアタック')
        h = wait_state(p1, lambda s: s['target'] is not None, 'host target prompt', name='p1')
        p1.click('#contextPanel [data-target="%d"]' % h['p1']['leaderUid'])
        g = wait_state(p2, lambda s: s['viewMode'] == 'response' and s['response'] and len(s['response']['items']) == 1, 'guest response window', name='p2')
        assert '応答の番' in p2.inner_text('#contextPanel')
        p1.screenshot(path=os.path.join(SHOTS, '02_chain_guest_turn_wait_p1.png'))
        p2.screenshot(path=os.path.join(SHOTS, '02_response_prompt_p2.png'))
        sup_uid = g['response']['items'][0]
        p2.click('#contextPanel [data-resp="%d"]' % sup_uid)
        # wait chain resolution finished on host, then guest sync
        h = wait_state(p1, lambda s: s['T'] == 3 and s['active'] == 0 and s['phase'] == 'main' and not s['busy']
                       and len(s['p1']['field']) == 2 and s['p1']['lp'] == 18 and len(s['p1']['sup']) == 0, 'resolution after karin chain', timeout=20000, name='p1')
        g = wait_state(p2, lambda s: s['viewMode'] == 'wait' and len(s['p0']['field']) == 2 and s['p0']['lp'] == 18, 'guest after karin chain', timeout=8000, name='p2')
        ids_p1 = sorted(c['id'] for c in h['p1']['field'])
        assert ids_p1 == ['jugo', 'karin'], ids_p1
        assert h['p0']['lp'] == 15
        assert h['p1']['chakra'] == 4  # karin cost 1
        sync_check(h, g)
        p1.wait_for_timeout(300)
        p1.screenshot(path=os.path.join(SHOTS, '03_after_chain_sync_p1.png'))
        p2.screenshot(path=os.path.join(SHOTS, '03_after_chain_sync_p2.png'))
        print('[OK] guest response chain (カリン「早く噛んで！」): guest LP 17->18, attack hit -> LP18, field=[jugo,karin], synced')
        results.append('guest support response chain')

        # ---- host T3: attack with choji (no response available) ----
        choji_uid = next(c['uid'] for c in h['p0']['field'] if c['id'] == 'choji')
        select_field_card(p1, choji_uid)
        click_ctx_action(p1, 'アタック')
        h = wait_state(p1, lambda s: s['target'] is not None, 'host attack target', name='p1')
        p1.click('#contextPanel [data-target="%d"]' % h['p1']['leaderUid'])
        h = wait_state(p1, lambda s: s['phase'] == 'main' and not s['busy'] and s['p1']['lp'] == 17, 'choji hit', timeout=20000, name='p1')
        g = wait_state(p2, lambda s: s['viewMode'] == 'wait' and s['p0']['lp'] == 17, 'guest lp 17', timeout=8000, name='p2')
        sync_check(h, g)
        p1.click('#endTurnBtn')
        h = wait_state(p1, lambda s: s['T'] == 4 and s['active'] == 1, 'T4 guest turn', name='p1')
        g = wait_state(p2, lambda s: s['T'] == 4 and s['viewMode'] == 'main' and not s['busy'], 'T4 guest main', name='p2')
        sync_check(h, g)
        print('[OK] host 2nd attack resolved (guest LP 18->17), turn to guest')
        results.append('attack resolution + turn pass')

        # ---- guest T4: leader attacks host leader -> host local response (hinata -> host local target choice) ----
        select_field_card(p2, g['p0']['leaderUid'], zone='leader')
        click_ctx_action(p2, 'リーダーでアタック')
        g = wait_state(p2, lambda s: s['viewMode'] == 'target' and s['target'] is not None, 'guest target prompt', name='p2')
        assert 'アタック先' in p2.inner_text('#contextPanel')
        p2.screenshot(path=os.path.join(SHOTS, '04_guest_target_prompt_p2.png'))
        # candidates should include host leader and rested host chars (choji)
        cand_uids = g['target']['candidates']
        assert h['p0']['leaderUid'] in cand_uids
        p2.click('#contextPanel [data-target="%d"]' % h['p0']['leaderUid'])
        h = wait_state(p1, lambda s: s['response'] is not None and len(s['response']['items']) == 1, 'host response window', name='p1')
        assert '応答の番' in p1.inner_text('#contextPanel')
        p1.wait_for_timeout(200)
        p1.screenshot(path=os.path.join(SHOTS, '05_host_response_p1.png'))
        p2.screenshot(path=os.path.join(SHOTS, '05_guest_waiting_p2.png'))
        p1.click('#contextPanel [data-resp="%d"]' % h['response']['items'][0])
        # 八卦空掌のKO対象選択（ホスト側のローカルtargetMode）
        h = wait_state(p1, lambda s: s['target'] is not None, 'host hinata target prompt', timeout=10000, name='p1')
        assert '八卦空掌' in h['target']['prompt'], h['target']['prompt']
        jugo_uid = next(c['uid'] for c in h['p1']['field'] if c['id'] == 'jugo')
        assert jugo_uid in h['target']['candidates']
        p1.screenshot(path=os.path.join(SHOTS, '05b_host_hinata_target_p1.png'))
        p1.click('#contextPanel [data-target="%d"]' % jugo_uid)
        h = wait_state(p1, lambda s: s['T'] == 4 and s['active'] == 1 and s['phase'] == 'main' and s['remoteActive'] and not s['acting']
                       and len(s['p1']['field']) == 1 and len(s['p0']['sup']) == 0 and s['p0']['lp'] == 14, 'host hinata chain resolved', timeout=25000, name='p1')
        g = wait_state(p2, lambda s: s['viewMode'] == 'main' and len(s['p0']['field']) == 1 and not s['busy'], 'guest back to main', timeout=8000, name='p2')
        assert [c['id'] for c in h['p1']['field']] == ['karin'], h['p1']['field']   # 重吾が八卦空掌でKOされた
        assert h['p0']['lp'] == 14   # リーダーへのアタックは通った（15->14）
        assert h['p0']['chakra'] == 4
        sync_check(h, g)
        p1.wait_for_timeout(300)
        p1.screenshot(path=os.path.join(SHOTS, '06_synced_board_p1.png'))
        p2.screenshot(path=os.path.join(SHOTS, '06_synced_board_p2.png'))
        print('[OK] guest attack -> host response (ヒナタ「八卦空掌」で重吾KO) -> host target choice -> attack hit LP15->14, synced')
        results.append('guest attack + host response chain + target choice')

        # ---- guest ends T4 -> host T5 ----
        p2.click('#endTurnBtn')
        h = wait_state(p1, lambda s: s['T'] == 5 and s['active'] == 0 and s['phase'] == 'main' and not s['busy'], 'T5 host turn', name='p1')
        g = wait_state(p2, lambda s: s['T'] == 5 and s['viewMode'] == 'wait', 'T5 guest wait', name='p2')
        sync_check(h, g)
        p1.screenshot(path=os.path.join(SHOTS, '07_midgame_synced_p1.png'))
        p2.screenshot(path=os.path.join(SHOTS, '07_midgame_synced_p2.png'))
        print('[OK] guest endTurn -> host T5, synced')
        results.append('guest endTurn')

        # ---- disconnect: close guest -> host gets 不戦勝 ----
        views[1].close()
        h = wait_state(p1, lambda s: s['over'] and s['resultVisible'], 'host disconnect result', timeout=8000, name='p1')
        assert h['resultTitle'] == '不戦勝！', h['resultTitle']
        assert h['disconnect'] and h['winner'] == 0
        p1.wait_for_timeout(200)
        p1.screenshot(path=os.path.join(SHOTS, '08_disconnect_host_forfeit_p1.png'))
        print('[OK] peer disconnect handled: host shows 不戦勝！')
        results.append('disconnect handling')
        views[0].close()

        # ============ TEST 3: timeout handling (timeout=2s) ============
        v3, (q1, q2) = open_pair(browser, url='?timeout=2', errors=errors)
        for pg, dk in ((q1, 'N'), (q2, 'S')):
            pg.click('.deck-choice[data-deck="%s"]' % dk)
            pg.click('#modeSeg button[data-mode="online"]')
            pg.click('#startBtn')
        q1.wait_for_selector('#game:not(.hidden)', timeout=8000)
        q2.wait_for_selector('#game:not(.hidden)', timeout=8000)
        wait_state(q1, lambda s: s['T'] == 1 and s['active'] == 0 and not s['busy'], 'timeout test host T1', name='q1')
        q1.click('#endTurnBtn')
        wait_state(q2, lambda s: s['T'] == 2 and s['viewMode'] == 'main', 'timeout test guest main (idle)', name='q2')
        # guest does nothing -> host watchdog (2s) fires
        q1.wait_for_selector('#modalBackdrop:not(.hidden)', timeout=8000)
        assert '応答がありません' in q1.inner_text('#modalTitle'), q1.inner_text('#modalTitle')
        q1.screenshot(path=os.path.join(SHOTS, '09_timeout_modal_host.png'))
        q1.click('[data-net-forfeit]')
        hq = wait_state(q1, lambda s: s['over'] and s['resultVisible'] and s['winner'] == 0, 'host timeout forfeit result', name='q1')
        assert hq['resultTitle'] == '不戦勝！'
        gq = wait_state(q2, lambda s: s['over'] and s['resultVisible'], 'guest sees timeout result', timeout=8000, name='q2')
        assert gq['resultTitle'] == '敗北…', gq['resultTitle']
        q2.screenshot(path=os.path.join(SHOTS, '09_timeout_result_guest.png'))
        print('[OK] timeout handling: host modal -> 不戦勝, guest notified')
        results.append('timeout handling')
        v3[0].close(); v3[1].close()

        # ============ TEST 4: CPU mode regression ============
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
        c = ctx.new_page()
        cerr = []
        c.on('pageerror', lambda e: cerr.append(str(e)))
        c.goto(BASE + '/', wait_until='networkidle')
        c.evaluate("() => window.__NC.setConfig({ speed: 0.15 })")
        c.click('#startBtn')
        wait_state(c, lambda s: s['T'] == 1 and s['active'] == 0 and not s['busy'], 'cpu T1', name='cpu')
        assert c.evaluate('window.__NC.getState().online') is None
        c.click('#endTurnBtn')
        wait_state(c, lambda s: s['T'] >= 3 and s['active'] == 0 and s['phase'] == 'main' and not s['busy'], 'cpu finished its turn', timeout=25000, name='cpu')
        assert not cerr, cerr
        print('[OK] CPU mode regression: CPU turn ran and returned to player')
        results.append('CPU regression')
        ctx.close()


def main():
    results = []
    srv = start_server(PORT, SEED)
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                run_all(browser, results, errors)
            finally:
                try:
                    browser.close()
                except Exception:
                    pass
        real = [e for e in errors if not (e[0] == 'console' and ('Failed to load resource' in e[2] or 'net::ERR' in e[2] or 'fonts.g' in e[2] or e[1] == 'warning'))]
        print('\nconsole/page errors:', real if real else 'none')
        print('ALL PASSED:', ', '.join(results))
        if real:
            sys.exit(2)
    finally:
        srv.terminate()
        try:
            srv.wait(timeout=3)
        except Exception:
            srv.kill()


if __name__ == '__main__':
    main()
