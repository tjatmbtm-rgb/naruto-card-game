#!/usr/bin/env python3
"""選択→戻る→別の手を選ぶ / 確定前キャンセル / 手札枚数表示 / 盤面視認性の検証（Playwright）
- CPU対戦（PC 1440x900 / モバイル 390x844）で
  * 登場・サポートセットの確認バー「← 戻る」
  * アタック対象選択→「← 選び直す／✕ やめる」→別のキャラでアタック
  * EX登場の多段選擇→1つ前の選択へ戻る／EX登場自体をやめる
  * 必須効果の対象選択→「選び直す」→確定（キャンセル不可の説明）
  * カード選択の解除（同カード再タップ・空白・Esc・選択解除ボタン）
  * 自分・相手の「手札 N枚」表示とリアルタイム更新（マリガン/ドロー/召喚後）
- tests/screenshots/ にスクリーンショットを保存
"""
import os, subprocess, sys, time, urllib.request, json
from playwright.sync_api import sync_playwright

if not os.environ.get('LD_LIBRARY_PATH'):
    # この環境では /workspace/.pwlibs に Chromium 用の共有ライブラリがある
    for cand in ('/workspace/.pwlibs', '/workspace/work/deb/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/work/deb/sysroot/lib/x86_64-linux-gnu'):
        if os.path.isdir(cand):
            os.environ['LD_LIBRARY_PATH'] = cand + ((':' + os.environ['LD_LIBRARY_PATH']) if os.environ.get('LD_LIBRARY_PATH') else '')
            break

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'screenshots')
os.makedirs(SHOTS, exist_ok=True)
PORT = int(os.environ.get('NARU_BACK_PORT', '8794'))
BASE = 'http://127.0.0.1:%d' % PORT

STATE_JS = r"""() => {
  const s = window.__NC.getState();
  if (!s) return null;
  const pl = p => ({
    dk: p.dk, lp: p.leader.lp, chakra: p.chakra.filter(Boolean).length,
    hand: p.hand.map(c => ({uid:c.uid, id:c.id})),
    field: p.field.map(c => ({uid:c.uid, id:c.id, rested:c.rested, pm:c.pm, dbl:!!c.dbl, noAtk:c.noAtk})),
    sup: p.sup.map(c => ({uid:c.uid, id:c.id})),
    trash: p.trash.length, deck: p.deck.length,
    leaderUid: p.leader.uid, leaderRested: !!p.leader.rested, turnNo: p.turnNo
  });
  const tm = s.targetMode;
  return {
    T: s.T, active: s.active, phase: s.phase, busy: !!s.busy, online: s.online || null,
    selectedUid: s.selectedUid == null ? null : s.selectedUid,
    target: tm ? {
      prompt: tm.prompt, candidates: tm.candidates.slice(), pendingUid: tm.pendingUid == null ? null : tm.pendingUid,
      optional: !!tm.optional, cancelable: tm.cancelable !== false, mandatory: !!tm.mandatory,
      allowBack: !!tm.allowBack, cancelLabel: tm.cancelLabel || ''
    } : null,
    response: s.response ? { pendingUid: s.response.pendingUid == null ? null : s.response.pendingUid, items: s.response.items.slice() } : null,
    ui: window.__NC.getUI(),
    p0: pl(s.players[0]), p1: pl(s.players[1]),
    choiceBar: !document.querySelector('#choiceBar').classList.contains('hidden'),
    mulliganVisible: !document.querySelector('#mulliganBackdrop').classList.contains('hidden')
  };
}"""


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


def st(page):
    return page.evaluate(STATE_JS)


def wait_for(page, pred, desc, timeout=15000, name=''):
    t0 = time.time(); last = None
    while (time.time() - t0) * 1000 < timeout:
        try:
            last = st(page)
        except Exception as e:
            last = str(e)
        if isinstance(last, dict) and pred(last):
            return last
        time.sleep(0.08)
    raise AssertionError('wait timeout (%s/%s): last=%s' % (name, desc, json.dumps(last, ensure_ascii=False)[:700]))


def shot(page, name, full=False):
    page.screenshot(path=os.path.join(SHOTS, name), full_page=full)


def hand_ui(page):
    return page.evaluate("""() => {
      const t = el => el ? el.textContent.trim() : null;
      const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
      const myBadge = document.querySelector('.hand-num[data-hand="my"]');
      const oppBadge = document.querySelector('.hand-num[data-hand="opp"]');
      const pill = document.querySelector('.hand-pill');
      const oppFan = document.querySelector('#oppHandCount');
      return {
        myBadgeNum: t(myBadge), oppBadgeNum: t(oppBadge),
        myBadgeVisible: vis(myBadge), oppBadgeVisible: vis(oppBadge),
        pillText: t(pill), pillNum: t(document.querySelector('#handCount')), pillVisible: vis(pill),
        oppFanText: t(oppFan), oppFanVisible: vis(oppFan),
        expandCount: t(document.querySelector('#expandHandCount'))
      };
    }""")


def click_ctx_action(page, text):
    page.wait_for_selector('#contextPanel .act-btn', timeout=5000)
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


def click_confirm(page):
    page.wait_for_selector('#choiceBar:not(.hidden) #cbConfirm', timeout=4000)
    page.click('#cbConfirm')
    page.wait_for_timeout(100)


def handle_mulligan_keep(page):
    page.wait_for_selector('#mulliganBackdrop:not(.hidden)', timeout=5000)
    ui = hand_ui(page)
    assert ui['myBadgeNum'] is not None, ui
    status = page.inner_text('#mulliganStatus')
    assert '手札 5枚' in status, status
    assert '5枚' in page.inner_text('#mulliganTitle')
    page.click('#mulliganKeep')
    return wait_for(page, lambda s: s['T'] == 1 and s['active'] == 0 and s['phase'] == 'main' and not s['busy'], 'T1 main')


def open_cpu_game(browser, viewport):
    ctx = browser.new_context(viewport=viewport, locale='ja-JP')
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '/', wait_until='networkidle')
    pg.evaluate("() => window.__NC.setConfig({ speed: 0.12 })")
    pg.click('.deck-choice[data-deck="N"]')
    pg.click('#startBtn')
    s = handle_mulligan_keep(pg)
    return ctx, pg, errs, s


def test_desktop_cpu(browser, results):
    ctx, pg, errs, s = open_cpu_game(browser, {'width': 1440, 'height': 900})
    # ---- 手札枚数表示（PC）----
    ui = hand_ui(pg)
    assert ui['myBadgeNum'] == str(len(s['p0']['hand'])) and ui['oppBadgeNum'] == str(len(s['p1']['hand'])), ui
    assert ui['myBadgeVisible'] and ui['oppBadgeVisible'] and ui['pillVisible'], ui
    assert ui['pillText'] == '▤ 手札 %d枚' % len(s['p0']['hand']), ui
    assert ui['oppFanText'] == '手札 %d枚' % len(s['p1']['hand']), ui
    assert ui['oppFanVisible'], ui
    print('[OK] PC hand counts: my=%s枚 / opp=%s枚 (badges + hand pill + opp fan visible)' % (ui['myBadgeNum'], ui['oppBadgeNum']))
    results.append('PC hand counts')

    # ---- 登場: 選択→確認バー→戻る→別のカードを選ぶ→確定 ----
    hand = s['p0']['hand']
    charA = next(c for c in hand if c['id'] not in ('bunta', 'exnaruto'))
    charB = next(c for c in hand if c['uid'] != charA['uid'])
    pg.locator('#myHand .hand-card[data-uid="%d"]' % charA['uid']).click()
    click_ctx_action(pg, '登場させる')
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
    assert pg.locator('#choiceBar').get_attribute('data-mode') == 'action'
    st_stage = st(pg)
    assert st_stage['ui']['staged'] and len(st_stage['p0']['field']) == 0
    assert pg.evaluate('window.__NC.getState().players[0].usedSummon') is False
    shot(pg, 'back_pc_01_summon_confirm.png')
    pg.click('#cbBack'); pg.wait_for_timeout(150)
    st_back = st(pg)
    assert st_back['ui']['staged'] is None and len(st_back['p0']['field']) == 0 and st_back['selectedUid'] == charA['uid'], st_back
    assert pg.evaluate('window.__NC.getState().players[0].usedSummon') is False
    # 別のカードを選ぶ
    pg.locator('#myHand .hand-card[data-uid="%d"]' % charB['uid']).click(); pg.wait_for_timeout(120)
    assert st(pg)['selectedUid'] == charB['uid']
    assert pg.locator('#contextPanel').inner_text().find('選択中') >= 0
    # 元のカードに戻って確定
    pg.locator('#myHand .hand-card[data-uid="%d"]' % charA['uid']).click(); pg.wait_for_timeout(120)
    click_ctx_action(pg, '登場させる')
    click_confirm(pg)
    s = wait_for(pg, lambda x: x['phase'] == 'main' and not x['busy'] and len(x['p0']['field']) == 1, 'summoned A')
    ui2 = hand_ui(pg)
    assert ui2['myBadgeNum'] == str(len(s['p0']['hand'])) == str(len(hand) - 1), ui2
    assert ui2['pillText'] == '▤ 手札 %d枚' % len(s['p0']['hand']), ui2
    shot(pg, 'back_pc_02_after_summon.png')
    print('[OK] PC summon: confirm→back→select another card→confirm; hand count updated to %s枚' % ui2['myBadgeNum'])
    results.append('PC summon back + hand count update')

    # ---- カード選択解除（選択解除ボタン／Esc／空白）----
    some = s['p0']['hand'][0]['uid']
    pg.locator('#myHand .hand-card[data-uid="%d"]' % some).click()
    assert st(pg)['selectedUid'] == some
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
    pg.click('#cbBack'); pg.wait_for_timeout(100)
    assert st(pg)['selectedUid'] is None
    pg.locator('#myHand .hand-card[data-uid="%d"]' % some).click()
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    assert st(pg)['selectedUid'] is None
    # 同じカード再タップ
    pg.locator('#myHand .hand-card[data-uid="%d"]' % some).click(); pg.wait_for_timeout(80)
    pg.locator('#myHand .hand-card[data-uid="%d"]' % some).click(); pg.wait_for_timeout(80)
    assert st(pg)['selectedUid'] is None
    print('[OK] PC card selection deselect (button / Esc / same-card re-tap)')
    results.append('PC deselect')

    # ---- アタック: 対象を選ぶ→戻る→別のキャラでアタック ----
    inj = """() => {
      const s = window.__NC.getState(); const p0 = s.players[0], p1 = s.players[1];
      const take = (p, id) => { for (const z of ['deck','hand','sup','field','trash']) { const i = p[z].findIndex(c => c.id === id); if (i >= 0) return p[z].splice(i,1)[0]; } return null; };
      // 場に2体（チョウジ・ナルト）を用意、相手の伏せ札は無し、LPは15に戻す
      for (const c of p0.field.slice()) { p0.field.splice(p0.field.indexOf(c),1); c.zone='deck'; c.rested=false; c.pm=0; c.dm=0; c.noAtk=-1; c.st=-1; p0.deck.push(c); }
      const a = take(p0, 'choji'), b = take(p0, 'naruto');
      for (const c of [a, b]) { c.zone='field'; c.rested=false; c.st=-1; c.noAtk=-1; c.pm=0; c.dm=0; c.rush=false; p0.field.push(c); }
      p1.field.slice().forEach(c => { p1.field.splice(p1.field.indexOf(c),1); c.zone='trash'; p1.trash.push(c); });
      p1.sup.slice().forEach(c => { p1.sup.splice(p1.sup.indexOf(c),1); c.zone='trash'; p1.trash.push(c); });
      p0.leader.rested = false; p0.leader.noAtk = -1; p0.leader.pm = 0;
      p1.leader.noAtk = -1; p1.leader.lp = 15;
      p0.chakra = [true,true,true,true,true]; p0.turnNo = 2; p0.usedSummon = false;
      s.T = 2; s.active = 0; s.phase = 'main'; s.busy = false; s.acting = false; s.targetMode = null; s.response = null;
      s.chain = []; s.resolving = null; s.banner = null; s.arrows = []; s.glow = null; s.selectedUid = null;
      window.__NC.render();
      return { a: a.uid, b: b.uid, oppLeader: p1.leader.uid, lp: p1.leader.lp };
    }"""
    ids = pg.evaluate(inj)
    pg.wait_for_timeout(200)
    # 1体目: アタック→対象候補を選択→選び直す→やめる
    pg.locator('#myField .bcard[data-uid="%d"]' % ids['a']).click(); pg.wait_for_timeout(100)
    click_ctx_action(pg, 'アタック')
    t = wait_for(pg, lambda x: x['target'] is not None, 'attack target prompt')
    assert ids['oppLeader'] in t['target']['candidates'], t['target']
    pg.locator('#contextPanel [data-target="%d"]' % ids['oppLeader']).click()
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
    assert pg.evaluate('window.__NC.getUI().targetPending') == ids['oppLeader']
    shot(pg, 'back_pc_03_attack_pending.png')
    pg.click('#cbBack'); pg.wait_for_timeout(100)  # 選び直す
    assert pg.evaluate('window.__NC.getUI().targetPending') is None and st(pg)['target'] is not None
    pg.click('#cbCancel'); pg.wait_for_timeout(200)  # やめる
    st_cancel = wait_for(pg, lambda x: x['target'] is None and x['phase'] == 'main' and not x['busy'], 'attack canceled')
    assert st_cancel['p0']['field'][0]['rested'] is False and st_cancel['p0']['field'][1]['rested'] is False
    assert st_cancel['p1']['lp'] == ids['lp'] and st_cancel['selectedUid'] == ids['a'], st_cancel
    # 2体目（別のキャラ）でアタック→確定
    pg.locator('#myField .bcard[data-uid="%d"]' % ids['b']).click(); pg.wait_for_timeout(100)
    click_ctx_action(pg, 'アタック')
    wait_for(pg, lambda x: x['target'] is not None, 'attack target prompt 2')
    pg.locator('#contextPanel [data-target="%d"]' % ids['oppLeader']).click()
    click_confirm(pg)
    st_hit = wait_for(pg, lambda x: x['phase'] == 'main' and not x['busy'] and x['p1']['lp'] < ids['lp'], 'attack resolved', timeout=20000)
    b_state = next(c for c in st_hit['p0']['field'] if c['uid'] == ids['b'])
    a_state = next(c for c in st_hit['p0']['field'] if c['uid'] == ids['a'])
    assert b_state['rested'] is True and a_state['rested'] is False, (a_state, b_state)
    shot(pg, 'back_pc_03b_after_attack.png')
    print('[OK] PC attack: candidate→back→cancel (no state change)→attack with another char (LP %d→%d)' % (ids['lp'], st_hit['p1']['lp']))
    results.append('PC attack back + another char')

    # ---- EX登場: 1体目→2体目→1体目に戻る／EX自体をやめる ----
    inj_ex = """() => {
      const s = window.__NC.getState(); const p0 = s.players[0], p1 = s.players[1];
      const take = (p, id) => { for (const z of ['deck','hand','sup','field','trash']) { const i = p[z].findIndex(c => c.id === id); if (i >= 0) return p[z].splice(i,1)[0]; } return null; };
      // 場をリセットして、パワー10以上の「うずまきナルト」＋「秋道チョウジ」を用意
      for (const c of p0.field.slice()) { p0.field.splice(p0.field.indexOf(c),1); c.zone='deck'; c.rested=false; c.pm=0; c.dm=0; c.noAtk=-1; c.st=-1; p0.deck.push(c); }
      const n = take(p0, 'naruto'), c = take(p0, 'choji');
      for (const x of [n, c]) { x.zone='field'; x.rested=false; x.st=-1; x.noAtk=-1; x.pm=0; x.dm=0; x.rush=false; p0.field.push(x); }
      n.pm = 8; // POW 13
      // 手札にEXナルト・ガマブン太を用意
      const exN = take(p0, 'exnaruto'), bunta = take(p0, 'bunta');
      for (const x of [exN, bunta]) { if (x) { x.zone='hand'; p0.hand.push(x); } }
      p0.trash = p0.trash.filter(x => !['naruto','choji','exnaruto','bunta'].includes(x.id));
      p0.usedSummon = false; p0.chakra = [true,true,true,true,true];
      p1.sup = []; p1.field = []; p1.leader.lp = 15; p1.leader.rested = false; p1.chakra=[true,true,true,true,true];
      s.T = 3; s.active = 0; s.phase = 'main'; s.busy = false; s.acting = false; s.targetMode = null; s.response = null;
      s.chain = []; s.resolving = null; s.banner = null; s.arrows = []; s.glow = null; s.selectedUid = null;
      window.__NC.render();
      return { naruto: n.uid, choji: c.uid, exN: exN ? exN.uid : null, bunta: bunta ? bunta.uid : null, trash: p0.trash.length };
    }"""
    ex = pg.evaluate(inj_ex)
    assert ex['exN'] and ex['bunta'], ex
    pg.wait_for_timeout(150)
    pg.locator('#myHand .hand-card[data-uid="%d"]' % ex['exN']).click(); pg.wait_for_timeout(100)
    click_ctx_action(pg, 'EX登場')
    t1 = wait_for(pg, lambda x: x['target'] is not None and 'パワー10以上' in x['target']['prompt'], 'EX step1')
    assert t1['target']['cancelable'] and not t1['target']['mandatory'], t1['target']
    pg.locator('#contextPanel [data-target="%d"]' % ex['naruto']).click()
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbConfirm', timeout=3000)
    shot(pg, 'back_pc_04_ex_step1_pending.png')
    pg.click('#cbConfirm')
    t2 = wait_for(pg, lambda x: x['target'] is not None and 'キャラ1枚' in x['target']['prompt'], 'EX step2')
    assert t2['target']['allowBack'] and t2['target']['cancelable'], t2['target']
    assert len(t2['p0']['field']) == 2 and t2['p0']['trash'] == ex['trash'] and any(c['uid'] == ex['exN'] for c in t2['p0']['hand'])
    shot(pg, 'back_pc_05_ex_step2.png')
    pg.click('#cbBack'); pg.wait_for_timeout(150)  # 1つ前の選択に戻る
    t1b = wait_for(pg, lambda x: x['target'] is not None and 'パワー10以上' in x['target']['prompt'], 'EX back to step1')
    assert len(t1b['p0']['field']) == 2 and t1b['p0']['trash'] == ex['trash']
    pg.locator('#contextPanel [data-target="%d"]' % ex['naruto']).click(); click_confirm(pg)
    wait_for(pg, lambda x: x['target'] is not None and 'キャラ1枚' in x['target']['prompt'], 'EX step2 again')
    pg.locator('#contextPanel [data-target="%d"]' % ex['choji']).click(); click_confirm(pg)
    # 登場時効果（EXナルト：デッキ/トラッシュからナルトを1枚まで）は任意なので「やめる」でスキップ
    t_opt = wait_for(pg, lambda x: x['target'] is not None and 'EXナルト' in x['target']['prompt'], 'EX naruto on-summon optional', timeout=12000)
    assert t_opt['target']['cancelable'], t_opt['target']
    pg.click('#cbCancel')
    st_ex = wait_for(pg, lambda x: x['phase'] == 'main' and not x['busy'] and x['target'] is None and any(c['id'] == 'exnaruto' for c in x['p0']['field']), 'EX naruto summoned', timeout=20000)
    assert st_ex['p0']['trash'] == ex['trash'] + 2 and not any(c['uid'] == ex['exN'] for c in st_ex['p0']['hand'])
    shot(pg, 'back_pc_05b_ex_summoned.png')
    # 2枚目のEX（ガマブン太）はEX登場自体をやめる
    pg.locator('#myHand .hand-card[data-uid="%d"]' % ex['bunta']).click(); pg.wait_for_timeout(100)
    click_ctx_action(pg, 'EX登場')
    wait_for(pg, lambda x: x['target'] is not None and 'パワー10以上' in x['target']['prompt'], 'EX bunta prompt')
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbCancel', timeout=3000)
    shot(pg, 'back_pc_06_ex_cancel.png')
    pg.click('#cbCancel'); pg.wait_for_timeout(250)
    st_cancel_ex = wait_for(pg, lambda x: x['target'] is None and x['phase'] == 'main' and not x['busy'], 'EX canceled')
    assert any(c['uid'] == ex['bunta'] for c in st_cancel_ex['p0']['hand']) and st_cancel_ex['p0']['trash'] == st_ex['p0']['trash']
    assert st_cancel_ex['selectedUid'] == ex['bunta']
    print('[OK] PC EX: step2→back to step1, no cost paid before final confirm; cancel EX leaves hand/field intact')
    results.append('PC EX multistep back + cancel')

    # ---- 必須効果の対象選択（サポート「倍化の術」）: キャンセル不可・選び直し→確定 ----
    inj_sup = """() => {
      const s = window.__NC.getState(); const p0 = s.players[0], p1 = s.players[1];
      const take = (p, id) => { for (const z of ['deck','hand','sup','field','trash']) { const i = p[z].findIndex(c => c.id === id); if (i >= 0) return p[z].splice(i,1)[0]; } return null; };
      for (const c of p0.field.slice()) { p0.field.splice(p0.field.indexOf(c),1); c.zone='deck'; c.rested=false; c.pm=0; c.dm=0; c.noAtk=-1; c.st=-1; p0.deck.push(c); }
      for (const c of p0.sup.slice()) { p0.sup.splice(p0.sup.indexOf(c),1); c.zone='deck'; p0.deck.push(c); }
      const a = take(p0, 'naruto'), b = take(p0, 'hinata') || take(p0, 'minato'), supC = take(p0, 'choji');
      for (const x of [a, b]) { x.zone='field'; x.rested=false; x.st=-1; x.noAtk=-1; x.pm=0; x.dm=0; x.dbl=false; x.rush=false; p0.field.push(x); }
      supC.zone='sup'; p0.sup.push(supC);
      p0.chakra = [true,true,true,true,true]; p0.usedSummon = false; p0.usedIno = false; p0.usedLeaderMain = false;
      p1.sup = []; p1.field = []; p1.leader.lp = 15; p1.leader.rested = false; p1.chakra=[true,true,true,true,true];
      s.T = 4; s.active = 0; s.phase = 'main'; s.busy = false; s.acting = false; s.targetMode = null; s.response = null;
      s.chain = []; s.resolving = null; s.banner = null; s.arrows = []; s.glow = null; s.selectedUid = null;
      window.__NC.render();
      return { a: a.uid, b: b.uid, supUid: supC.uid, chakra: 5 };
    }"""
    sp = pg.evaluate(inj_sup)
    pg.wait_for_timeout(150)
    pg.locator('.supcard[data-uid="%d"]' % sp['supUid']).click(); pg.wait_for_timeout(100)
    click_ctx_action(pg, '発動')
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
    assert st(pg)['p0']['chakra'] == 5  # 確定前はチャクラ未消費
    pg.click('#cbBack'); pg.wait_for_timeout(120)
    assert st(pg)['p0']['chakra'] == 5 and st(pg)['ui']['staged'] is None
    assert st(pg)['selectedUid'] == sp['supUid']  # 戻った後もカード選択は残り、そのまま選び直せる
    click_ctx_action(pg, '発動')
    click_confirm(pg)
    tm_sup = wait_for(pg, lambda x: x['target'] is not None and '倍化の術' in x['target']['prompt'], 'choji target', timeout=12000)
    assert tm_sup['target']['mandatory'] and not tm_sup['target']['cancelable'], tm_sup['target']
    assert pg.locator('#cbCancel').count() == 0, 'mandatory target must not show cancel'
    shot(pg, 'back_pc_07_support_target.png')
    # 候補を選んで「選び直す」
    pg.locator('#contextPanel [data-target="%d"]' % sp['a']).click()
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
    assert pg.evaluate('window.__NC.getUI().targetPending') == sp['a']
    assert pg.locator('#cbCancel').count() == 0
    pg.click('#cbBack'); pg.wait_for_timeout(100)
    assert pg.evaluate('window.__NC.getUI().targetPending') is None
    pg.locator('#contextPanel [data-target="%d"]' % sp['b']).click()
    click_confirm(pg)
    st_done = wait_for(pg, lambda x: x['phase'] == 'main' and not x['busy'] and x['target'] is None, 'support effect resolved', timeout=20000)
    bstate = next(c for c in st_done['p0']['field'] if c['uid'] == sp['b'])
    assert bstate['dbl'] is True, bstate
    print('[OK] PC mandatory effect target: no cancel, 選び直す→confirm works (target POW x2)')
    results.append('PC mandatory target confirm/reselect')

    assert not errs, errs
    ctx.close()


def test_mobile_cpu(browser, results):
    ctx, pg, errs, s = open_cpu_game(browser, {'width': 390, 'height': 844})
    # 手札枚数表示（モバイル）: 自分・相手のプレイヤーカード欄と手札ピルが画面内に視認できる
    ui = hand_ui(pg)
    assert ui['myBadgeVisible'] and ui['oppBadgeVisible'] and ui['pillVisible'], ui
    assert ui['myBadgeNum'] == str(len(s['p0']['hand'])) and ui['oppBadgeNum'] == str(len(s['p1']['hand'])), ui
    assert ui['pillText'] == '▤ 手札 %d枚' % len(s['p0']['hand']), ui
    shot(pg, 'back_mob_00_initial.png')
    print('[OK] Mobile hand counts visible: my=%s枚 / opp=%s枚 (badges + hand pill)' % (ui['myBadgeNum'], ui['oppBadgeNum']))
    results.append('Mobile hand counts')

    # 登場: 選択→確認バー→戻る→別のカード→確定
    hand = s['p0']['hand']
    charA = next(c for c in hand if c['id'] not in ('bunta', 'exnaruto'))
    charB = next(c for c in hand if c['uid'] != charA['uid'])
    pg.locator('#myHand .hand-card[data-uid="%d"]' % charA['uid']).click()
    click_ctx_action(pg, '登場させる')
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
    box = pg.locator('#choiceBar').bounding_box()
    assert box and box['x'] >= 0 and box['x'] + box['width'] <= 391 and box['y'] >= 0 and box['y'] + box['height'] <= 845, box
    shot(pg, 'back_mob_01_summon_confirm.png')
    pg.click('#cbBack'); pg.wait_for_timeout(150)
    assert st(pg)['ui']['staged'] is None and len(st(pg)['p0']['field']) == 0
    pg.locator('#myHand .hand-card[data-uid="%d"]' % charB['uid']).click(); pg.wait_for_timeout(100)
    assert st(pg)['selectedUid'] == charB['uid']
    pg.locator('#myHand .hand-card[data-uid="%d"]' % charA['uid']).click(); pg.wait_for_timeout(100)
    click_ctx_action(pg, '登場させる')
    click_confirm(pg)
    s = wait_for(pg, lambda x: x['phase'] == 'main' and not x['busy'] and len(x['p0']['field']) == 1, 'mobile summoned')
    ui2 = hand_ui(pg)
    assert ui2['myBadgeNum'] == str(len(s['p0']['hand'])) and ui2['pillNum'] == str(len(s['p0']['hand'])) == str(len(hand) - 1), ui2
    pg.evaluate('window.scrollTo(0,0); document.body.scrollTop=0; document.documentElement.scrollTop=0;'); pg.wait_for_timeout(150)
    shot(pg, 'back_mob_02_after_summon.png')
    print('[OK] Mobile summon: confirm bar in viewport→back→another card→confirm; hand count updated to %s枚' % ui2['myBadgeNum'])
    results.append('Mobile summon back + hand count update')

    # モバイル: アタック対象選択→戻る（盤面・バーが見える）
    inj = """() => {
      const s = window.__NC.getState(); const p0 = s.players[0], p1 = s.players[1];
      const take = (p, id) => { for (const z of ['deck','hand','sup','field','trash']) { const i = p[z].findIndex(c => c.id === id); if (i >= 0) return p[z].splice(i,1)[0]; } return null; };
      for (const c of p0.field.slice()) { p0.field.splice(p0.field.indexOf(c),1); c.zone='deck'; c.rested=false; c.pm=0; c.dm=0; c.noAtk=-1; c.st=-1; p0.deck.push(c); }
      const a = take(p0, 'choji'), b = take(p0, 'naruto') || take(p0, 'hinata');
      for (const x of [a, b]) { x.zone='field'; x.rested=false; x.st=-1; x.noAtk=-1; x.pm=0; x.dm=0; x.rush=false; p0.field.push(x); }
      p1.sup = []; p1.field = []; p1.leader.noAtk = -1; p1.leader.lp = 15;
      p0.chakra = [true,true,true,true,true]; p0.turnNo = 2; s.T = 2; s.active = 0; s.phase = 'main'; s.busy = false;
      s.targetMode = null; s.response = null; s.chain = []; s.resolving = null; s.banner = null; s.arrows = []; s.glow = null; s.selectedUid = null;
      window.__NC.render();
      return { a: a.uid, b: b.uid, oppLeader: p1.leader.uid, lp: p1.leader.lp };
    }"""
    ids = pg.evaluate(inj); pg.wait_for_timeout(150)
    pg.locator('#myField .bcard[data-uid="%d"]' % ids['a']).click(); pg.wait_for_timeout(100)
    click_ctx_action(pg, 'アタック')
    wait_for(pg, lambda x: x['target'] is not None, 'mobile attack target')
    # 盤面上の光っている相手リーダーを直接タップして候補選択（モバイルでも盤面を見ながら戻れる）
    pg.evaluate('window.scrollTo(0,0); document.body.scrollTop=0; document.documentElement.scrollTop=0;'); pg.wait_for_timeout(120)
    pg.locator('#oppLeaderSlot .bcard').click()
    pg.wait_for_selector('#choiceBar:not(.hidden) #cbBack', timeout=3000)
    box2 = pg.locator('#choiceBar').bounding_box()
    assert box2 and box2['x'] >= 0 and box2['x'] + box2['width'] <= 391 and box2['y'] + box2['height'] <= 845, box2
    shot(pg, 'back_mob_03_attack_pending.png')
    pg.click('#cbCancel'); pg.wait_for_timeout(200)
    st_c = wait_for(pg, lambda x: x['target'] is None and x['phase'] == 'main' and not x['busy'], 'mobile attack canceled')
    assert st_c['p1']['lp'] == ids['lp'] and st_c['selectedUid'] == ids['a']
    # 別のキャラでアタック確定
    pg.locator('#myField .bcard[data-uid="%d"]' % ids['b']).click(); pg.wait_for_timeout(100)
    click_ctx_action(pg, 'アタック')
    wait_for(pg, lambda x: x['target'] is not None, 'mobile attack target 2')
    pg.evaluate('window.scrollTo(0,0); document.body.scrollTop=0; document.documentElement.scrollTop=0;'); pg.wait_for_timeout(120)
    pg.locator('#oppLeaderSlot .bcard').click(); click_confirm(pg)
    st_hit = wait_for(pg, lambda x: x['phase'] == 'main' and not x['busy'] and x['p1']['lp'] < ids['lp'], 'mobile attack resolved', timeout=20000)
    assert next(c for c in st_hit['p0']['field'] if c['uid'] == ids['b'])['rested'] is True
    pg.evaluate('window.scrollTo(0,0); document.body.scrollTop=0; document.documentElement.scrollTop=0;'); pg.wait_for_timeout(150)
    shot(pg, 'back_mob_04_after_attack.png')
    print('[OK] Mobile attack: target→back/cancel→another char attack resolved (LP %d→%d)' % (ids['lp'], st_hit['p1']['lp']))
    results.append('Mobile attack back + another char')
    assert not errs, errs
    ctx.close()


def main():
    results = []
    srv = start_server(PORT)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            try:
                test_desktop_cpu(b, results)
                test_mobile_cpu(b, results)
            finally:
                b.close()
        print('\nALL PASSED:', ', '.join(results))
    finally:
        srv.terminate()
        try: srv.wait(timeout=3)
        except Exception: srv.kill()


if __name__ == '__main__':
    main()
