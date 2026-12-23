/* ============================================================
   NARUTO カードゲーム 体験ファンGAME — main app
   UI / ゲームエンジン / CPU / 演出
   ============================================================ */
(function () {
  'use strict';

  const NC = window.NC;
  const I = window.NCI;
  const T = (k, p, o) => I.t(k, p, o);
  const M = (k, p) => I.m(k, p);
  const F = (v, o) => I.fmt(v, o || (S && S.online ? { flip: S.online === 'guest', online: true } : {}));
  const WM = pi => ({ W: pi });
  const CM = c => (c && c.d ? { C: c.d.id, ex: c.d.exName ? 1 : 0 } : { C: c });
  const SM = c => ({ S: (c && c.d ? c.d.id : c) });
  const FQ = (v) => I.fmt(v);
  const { CARDS, DECKS, IMG, SFX, SUPPORT_IMG } = NC;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = n => String(n).padStart(2, '0');
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------------- config ---------------- */
  const config = { deck: 'N', order: 'first', mode: 'cpu', cam: 'front', sound: true, bgm: true, bgmVol: 70, speed: 1, cutin: true };
  let pace = { paused: false, fast: false };
  let S = null;          // game state
  let uidSeq = 0;
  let currentActions = [];
  let toastTimer = null;
  let promptSeq = 0;
  let cutinSeq = 0, cutinTimer = null, lastGuestCutinSeq = 0;
  let guestMulliganId = null, guestMulliganSent = false;
  let popupPickUid = null, rippleSeq = 0;
  /* 選択・確定前に戻るためのUI状態（ローカル操作のみ。確定するまでゲーム状態やオンライン対戦には送らない） */
  let stagedAction = null; // { uid, label, small, cls, run } 実行前の確認待ちアクション
  const BACK_SENTINEL = '__NC_BACK__'; // 対象選択の「1つ前の選択に戻る」
  function clearStagedAction() { stagedAction = null; }
  function clearAllChoiceUI() {
    stagedAction = null;
    if (S) {
      if (S.targetMode) S.targetMode.pendingUid = null;
      if (S.response) S.response.pendingUid = null;
    }
  }
  const NCNet = window.NCNet || null;
  const QS = new URLSearchParams(location.search);
  const NET_TIMEOUT_MS = Math.max(1, (+QS.get('timeout') || 75)) * 1000; // 相手の応答待ちタイムアウト（?timeout=秒 でテスト用に短縮可）
  const HIDDEN_DEF = {
    id: '_hidden', no: '', deck: 'N', type: 'char', name: '非公開カード', kana: '',
    img: 'back_black.webp', dmg: 0, pow: 0, hp: 0, tags: [],
    lines: [{ k: '情報', t: '非公開のカードです。' }]
  };

  /* ---------------- pace-aware wait ---------------- */
  async function wait(ms) {
    if (ms <= 0) return;
    const st = S;
    let remain = pace.fast ? ms * 0.28 : ms;
    if (S && S.config && S.config.speed && !pace.fast) remain *= S.config.speed;
    while (remain > 0) {
      if (S !== st) return new Promise(() => {}); // ゲームが切り替わったら旧ゲームの進行を止める
      if (st && st.over) return;
      if (pace.paused) { await sleep(70); continue; }
      const step = Math.min(remain, 40);
      await sleep(step);
      remain -= step;
    }
  }

  /* ============================================================
     HELPERS
     ============================================================ */
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // オンライン対戦用: シード同期シャッフル（両者が同じシードから同じ山札順を導ける）
  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffleSeeded(a, rand) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function deckSeedFor(seed, pi) {
    const salt = pi === 0 ? 0x1A2B3C4D : 0x5E6F7A8B;
    return mulberry32(((seed >>> 0) ^ salt) >>> 0);
  }

  function mk(id, owner, zone) {
    const d = CARDS[id];
    return {
      uid: ++uidSeq, id, d, owner, zone: zone || 'deck',
      rested: false, st: -1, pm: 0, dm: 0, rush: false, dbl: false, imm: false, noAtk: -1, neg: false,
      lp: d.type === 'leader' ? d.life : undefined, maxLp: d.type === 'leader' ? d.life : undefined
    };
  }
  function resetCard(c) { c.rested = false; c.pm = 0; c.dm = 0; c.rush = false; c.dbl = false; c.imm = false; c.noAtk = -1; c.neg = false; c.st = -1; }
  const powOf = c => { const v = c.d.pow + c.pm; return c.dbl ? v * 2 : v; };
  const dmgOf = c => c.d.dmg + c.dm;
  const hpOf = c => c.d.hp;
  const isEX = c => c.d.type === 'ex';
  const isLeader = c => c.d.type === 'leader';
  const cname = c => I.cardName(c.d || c);
  const cardImg = c => IMG + c.d.img;
  const pn = p => I.whoWord(p.i, { online: !!(S && S.online) });
  const wh = pi => I.whoWord(pi, { online: !!(S && S.online) });
  const turnMain = pi => ({ k: pi === 0 ? 'status.yourTurn' : 'status.oppTurn', a: pi === 0 ? 'status.oppTurn' : 'status.yourTurn', p: null });
  const pairMsg = (k, a) => ({ k, a, p: null });
  const isHumanControlled = pi => !!(S && (S.online === 'host' || (S.players[pi] && S.players[pi].human)));
  const chakraAvail = p => p.chakra.filter(Boolean).length;
  function spendChakra(p, n) { for (let i = p.chakra.length - 1; i >= 0 && n > 0; i--) { if (p.chakra[i]) { p.chakra[i] = false; n--; } } }
  function flipChakra(p) { p.chakra = p.chakra.map(() => true); }
  const allFieldChars = () => [...S.players[0].field, ...S.players[1].field];
  const allCards = () => { const out = []; for (const p of S.players) { out.push(p.leader, ...p.field, ...p.sup, ...p.hand, ...p.trash, ...p.deck); } return out; };
  const findCard = uid => { if (!S) return null; return allCards().find(c => c.uid === uid) || null; };
  const protectedFrom = (c, pi) => c.imm && c.owner !== pi;

  function log(text, cls) {
    if (!S) return;
    S.log.push({ t: text, cls: cls || '' });
    if (S.log.length > 300) S.log.shift();
  }
  function toast(msg, priv, opts) {
    const el = $('#toast'); if (!el) return;
    el.textContent = F(msg, opts); el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1500);
    if (S && S.online === 'host' && !priv) S.toastState = { seq: (S.toastState ? S.toastState.seq : 0) + 1, text: msg };
  }

  function scoreFor(pi, c) {
    if (isLeader(c)) return 20;
    return powOf(c) + hpOf(c) / 2 + (isEX(c) ? 6 : 0) + (c.rested ? 0 : 1);
  }
  function sumScore(p) { return p.field.reduce((a, c) => a + scoreFor(p.i, c), 0) + (isLeader(p.leader) ? 20 : 0); }
  function cpuPickEnemy(pi, cs) {
    const enemies = cs.filter(c => c.owner !== pi);
    const pool = enemies.length ? enemies : cs;
    return pool.slice().sort((a, b) => scoreFor(pi, b) - scoreFor(pi, a))[0] || null;
  }
  function cpuPickOwn(pi, cs) {
    const own = cs.filter(c => c.owner === pi);
    const pool = own.length ? own : cs;
    return pool.slice().sort((a, b) => scoreFor(pi, b) - scoreFor(pi, a))[0] || null;
  }

  /* ============================================================
     GAME SETUP
     ============================================================ */
  function newPlayer(i, dk, human, isSecond, rand) {
    const p = {
      i, dk, human, name: human ? I.t('player.you') : I.t('player.cpu'),
      leader: null, deck: [], hand: [], field: [], sup: [], trash: [],
      chakra: [true, true, true, true, true], turnNo: 0,
      usedSummon: false, usedIno: false, usedLeaderMain: false, lock: -1
    };
    p.leader = mk(DECKS[dk].leader, i, 'leader');
    p.leader.lp = 15 + (isSecond ? 2 : 0);
    p.leader.maxLp = p.leader.lp;
    for (const id of DECKS[dk].list) for (let k = 0; k < 3; k++) p.deck.push(mk(id, i, 'deck'));
    if (rand) shuffleSeeded(p.deck, rand); else shuffle(p.deck);
    return p;
  }

  function baseState(p0, p1, extra) {
    return Object.assign({
      config: { speed: config.speed },
      players: [p0, p1], active: 0, T: 0, phase: 'main', over: false, winner: null,
      chain: [], resolving: null, response: null, targetMode: null, busy: true,
      selectedUid: null, banner: null, arrows: [], glow: null, hitUid: null, log: [], ripples: [],
      firstPlayer: 0, stats: { summons: 0, attacks: 0, supports: 0 },
      ui: { main: M('status.yourTurn'), sub: M('status.main'), cls: '' }, pause: false,
      online: null, seed: null
    }, extra || {});
  }

  function dealHands(p0, p1) {
    for (let k = 0; k < 5; k++) { const c = p0.deck.shift(); c.zone = 'hand'; p0.hand.push(c); }
    for (let k = 0; k < 5; k++) { const c = p1.deck.shift(); c.zone = 'hand'; p1.hand.push(c); }
  }

  /* ---------------- opening mulligan（開始時の手札引き直し） ---------------- */
  function performMulligan(p) {
    // 手札5枚を山札に戻してシャッフルし、新しく5枚ドローする
    while (p.hand.length) { const c = p.hand.pop(); c.zone = 'deck'; p.deck.push(c); }
    shuffle(p.deck);
    for (let k = 0; k < 5; k++) {
      const c = p.deck.shift(); if (!c) break;
      c.zone = 'hand'; p.hand.push(c);
    }
  }
  function shouldCpuMulligan(p) {
    // CPUの自然な基準：登場できるEX以外のキャラが少ない／低パワーばかりなら引き直す
    const chars = p.hand.filter(c => c.d.type === 'char');
    if (chars.length <= 1) return true;
    if (!chars.some(c => c.d.pow >= 6)) return true;
    return false;
  }
  function promptMulligan(pi) {
    return new Promise(resolve => {
      if (!S || !S.mulligan) { resolve(false); return; }
      S.mulligan.waiting = pi;
      S.mulligan.resolve = resolve;
      render();
    });
  }
  function chooseMulligan(redraw) {
    if (!S) return;
    if (S.online === 'guest') {
      if (!S.view || S.view.mode !== 'mulligan' || !S.view.mulligan || !S.view.mulligan.pending) return;
      if (guestMulliganSent) return;
      SFX.click();
      guestMulliganSent = true;
      render();
      sendToHost({ t: 'mulligan', id: S.view.mulligan.id, keep: !redraw });
      return;
    }
    if (!S.mulligan) return;
    if (S.mulligan.waiting !== 0 || S.mulligan.decided[0]) return;
    SFX.click();
    S.mulligan.decided[0] = true; S.mulligan.redraw[0] = !!redraw; S.mulligan.waiting = null;
    render();
    const res = S.mulligan.resolve; S.mulligan.resolve = null;
    if (res) res(!!redraw);
  }
  function abortMulliganPrompts() {
    if (!S) return;
    if (S.mulligan && S.mulligan.resolve) { const r = S.mulligan.resolve; S.mulligan.resolve = null; r(false); }
    if (S.remotePrompt && S.remotePrompt.kind === 'mulligan') { const rp = S.remotePrompt; S.remotePrompt = null; rp.resolve(true); }
  }
  function renderMulligan() {
    const bd = $('#mulliganBackdrop'); if (!bd) return;
    let show = false, decided = false, online = false, starting = false;
    if (S && !S.over) {
      if (S.online === 'guest') {
        online = true;
        show = !!(S.view && S.view.mode === 'mulligan');
        if (show) {
          const m = S.view.mulligan || {};
          if (m.id != null && m.id !== guestMulliganId) { guestMulliganId = m.id; guestMulliganSent = false; }
          starting = !!m.starting;
          decided = !!(guestMulliganSent || m.id == null);
        }
      } else if (S.phase === 'mulligan' && S.mulligan) {
        online = !!S.online;
        show = true;
        starting = !!S.mulligan.starting;
        decided = !!S.mulligan.decided[0];
      }
    }
    bd.classList.toggle('hidden', !show);
    if (!show) return;
    const hand = (S.players[0] && S.players[0].hand) || [];
    const hEl = $('#mulliganHand');
    if (hEl) hEl.innerHTML = hand.map(c => `<div class="m-card"><img src="${cardImg(c)}" alt="${esc(cname(c))}" draggable="false"><span>${esc(cname(c))}</span></div>`).join('');
    const tr = $('#mulliganTitle'); if (tr) tr.textContent = T(online ? 'mulligan.titleOnline' : 'mulligan.title', { n: hand.length });
    const tx = $('#mulliganText');
    if (tx) tx.textContent = (decided && starting) ? T('mulligan.checking') : (decided ? T('mulligan.chosen') : T('mulligan.text'));
    const rb = $('#mulliganRedraw'), kb = $('#mulliganKeep');
    if (rb) rb.disabled = decided;
    if (kb) kb.disabled = decided;
    const st = $('#mulliganStatus');
    if (st) st.textContent = decided ? (starting ? T('mulligan.starting') : T('mulligan.sent')) : T('mulligan.handStatus', { n: hand.length });
  }
  async function beginMulliganOffline() {
    const st = S;
    const p0 = S.players[0], p1 = S.players[1];
    const cpuRedraw = shouldCpuMulligan(p1);
    S.mulligan.decided[1] = true; S.mulligan.redraw[1] = cpuRedraw;
    const humanRedraw = await promptMulligan(0);
    if (S !== st || !S || S.over) return;
    if (humanRedraw) { performMulligan(p0); log(T('log.redraw', { who: wh(0) })); }
    else log(T('log.keep', { who: wh(0) }));
    if (cpuRedraw) { performMulligan(p1); log(T('log.redraw', { who: wh(1) })); }
    else log(T('log.keep', { who: wh(1) }));
    S.mulligan.starting = true;
    render();
    await wait(350);
    if (S !== st || !S || S.over) return;
    beginTurn(st.firstPlayer);
  }
  async function startOnlineMulligan() {
    const st = S;
    const guestP = remotePromptMulligan(1);
    const hostP = promptMulligan(0);
    const [hostRedraw, guestRedraw] = await Promise.all([hostP, guestP]);
    if (S !== st || !S || S.over) return;
    const p0 = S.players[0], p1 = S.players[1];
    if (hostRedraw) { performMulligan(p0); log(T('log.redraw', { who: wh(0) })); }
    else log(T('log.keep', { who: wh(0) }));
    if (guestRedraw) { performMulligan(p1); log(T('log.redraw', { who: wh(1) })); }
    else log(T('log.keep', { who: wh(1) }));
    S.mulligan.decided[0] = true; S.mulligan.decided[1] = true; S.mulligan.starting = true;
    S.remotePrompt = null;
    stopOppWatchdog();
    setStatus(turnMain(st.firstPlayer), M('status.main'), '');
    render(); broadcastNow();
    await wait(350);
    if (S !== st || !S || S.over) return;
    beginTurn(st.firstPlayer);
  }

  function showGameScreen() {
    $('#resultBackdrop').classList.add('hidden');
    $('#expandBackdrop').classList.add('hidden');
    if ($('#matchBackdrop')) $('#matchBackdrop').classList.add('hidden');
    $('#home').classList.add('hidden');
    $('#game').classList.remove('hidden');
    window.scrollTo(0, 0); document.body.scrollTop = 0; document.documentElement.scrollTop = 0;
    setPauseUI(); setFastUI();
    // 対戦画面にいる間だけBGMをフェードインでループ再生（設定OFFなら鳴らさない）
    if (NC.BGM && NC.BGM.start) NC.BGM.start();
  }

  function startGame() {
    clearAllChoiceUI();
    const humanFirst = config.order === 'first' ? true : config.order === 'second' ? false : Math.random() < 0.5;
    const p0 = newPlayer(0, config.deck, true, !humanFirst);
    const p1 = newPlayer(1, config.deck === 'N' ? 'S' : 'N', false, humanFirst);
    S = baseState(p0, p1, { firstPlayer: humanFirst ? 0 : 1 });
    pace = { paused: false, fast: false };
    popupPickUid = null; hideCutin();
    dealHands(p0, p1);
    showGameScreen();
    updateNetBadge();
    log(T('log.startCpu', { d0: I.deck(p0.dk, 'name'), d1: I.deck(p1.dk, 'name'), first: T(humanFirst ? 'log.firstYou' : 'log.firstCpu') }));
    S.phase = 'mulligan'; S.busy = true;
    S.mulligan = { decided: [false, false], redraw: [false, false], waiting: null, resolve: null };
    setStatus(M('status.mulligan'), M('status.mulliganSub'), '');
    render();
    beginMulliganOffline();
  }

  /* ---------------- ONLINE (host authoritative) ---------------- */
  let netSession = { role: null, seed: 0, opponentDeck: null };
  let lastGuestToastSeq = 0;
  let bcastTimer = null, bcastAgain = false;

  function startOnlineGame(msg) {
    clearAllChoiceUI();
    netSession.role = msg.role;
    netSession.seed = msg.seed;
    netSession.opponentDeck = msg.opponentDeck;
    const seed = msg.seed >>> 0;
    const hostFirst = (seed % 2) === 0;
    lastGuestCutinSeq = 0; popupPickUid = null; hideCutin();
    if (msg.role !== 'host') {
      // ゲスト: ホストから最初の state スナップショットが届いたら画面を構築する
      return;
    }
    const p0 = newPlayer(0, config.deck, true, !hostFirst, deckSeedFor(seed, 0));
    const p1 = newPlayer(1, msg.opponentDeck, false, hostFirst, deckSeedFor(seed, 1));
    S = baseState(p0, p1, { online: 'host', seed, firstPlayer: hostFirst ? 0 : 1 });
    S.remote = null; S.remotePrompt = null; S.acting = false;
    pace = { paused: false, fast: false };
    dealHands(p0, p1);
    showGameScreen();
    updateNetBadge();
    log(T('log.startOnline', { d0: I.deck(p0.dk, 'name'), d1: I.deck(p1.dk, 'name'), first: T(hostFirst ? 'log.firstYou' : 'log.firstOpp'), seed }));
    S.phase = 'mulligan'; S.busy = true;
    S.mulligan = { decided: [false, false], redraw: [false, false], waiting: null, resolve: null };
    setStatus(M('status.mulligan'), hostFirst ? pairMsg('status.yourTurn', 'status.oppTurn') : pairMsg('status.oppTurn', 'status.yourTurn'), '');
    render();
    startOnlineMulligan();
  }

  function drawCards(p, n, silent) {
    for (let k = 0; k < n; k++) {
      if (!p.deck.length) { if (!silent) { loseGame(p, T('log.deckEmpty')); return; } else continue; }
      const c = p.deck.shift(); c.zone = 'hand'; p.hand.push(c);
      if (!silent) { log(T('log.drawOne', { who: pn(p), deck: p.deck.length })); SFX.draw(); }
    }
  }

  function checkWin() {
    if (!S || S.over) return true;
    for (const p of S.players) {
      if (p.leader.lp <= 0) { loseGame(p, T('log.lpZero')); return true; }
    }
    return S.over;
  }
  function loseGame(loser, reason) {
    if (!S || S.over) return;
    S.over = true; S.winner = 1 - loser.i; S.phase = 'over';
    log(T('log.loseWin', { loser: pn(loser), reason, winner: pn(S.players[S.winner]) }), 'big');
    SFX[S.winner === 0 ? 'win' : 'lose']();
    render();
    const st = S;
    setTimeout(() => { if (S === st && S.over) showResult(); }, 950);
  }

  /* ============================================================
     TURN FLOW
     ============================================================ */
  async function beginTurn(pi) {
    if (S.over) return;
    clearAllChoiceUI();
    const p = S.players[pi];
    S.mulligan = null;
    S.active = pi; S.T++; p.turnNo++;
    p.leader.rested = false;
    p.field.forEach(c => { c.rested = false; });
    p.usedSummon = false; p.usedIno = false; p.usedLeaderMain = false;
    S.acting = false;
    S.phase = 'main'; S.targetMode = null; S.response = null; S.chain = []; S.arrows = []; S.resolving = null; S.banner = null;
    S.glow = null; S.hitUid = null;
    setStatus(turnMain(p.i), M('status.main'), '');
    log(T('log.turnStart', { n: S.T, who: pn(p) }));
    SFX.turn();
    drawCards(p, S.T === 1 ? 1 : 2);
    if (checkWin()) return;
    S.selectedUid = null;
    render();
    await wait(550);
    if (S.over) return;
    if (S.online === 'host') {
      if (pi === 0) { S.busy = false; render(); }
      else { await runRemoteTurn(pi); }
    } else if (p.human) { S.busy = false; render(); }
    else { await cpuTurn(); }
  }

  /* ---------------- remote (guest) turn on host ---------------- */
  async function runRemoteTurn(pi) {
    if (S.over) return;
    S.phase = 'main';
    S.acting = false; // 直前のターン終了処理（runMainAction）のロックを解放
    S.remote = { pi, done: null, active: true };
    setStatus(turnMain(pi), M('status.main'), '');
    render();
    broadcastNow();
    startOppWatchdog('guest_turn');
    await new Promise(res => { if (S.remote) S.remote.done = res; else res(); });
    stopOppWatchdog();
    S.remote = null;
    render();
  }

  async function endTurn() {
    if (!S || S.over) return;
    clearAllChoiceUI();
    S.busy = true; S.targetMode = null; S.response = null; S.chain = []; S.arrows = []; S.resolving = null; S.banner = null;
    S.selectedUid = null; S.glow = null;
    for (const p of S.players) {
      for (const c of [p.leader, ...p.field]) { c.pm = 0; c.dm = 0; c.rush = false; c.dbl = false; c.imm = false; }
    }
    log(T('log.endPhase'));
    setStatus(turnMain(S.active), M('status.end'), '');
    render();
    await wait(380);
    if (S.over) return;
    await beginTurn(1 - S.active);
  }
  function setStatus(main, sub, cls) { if (S) S.ui = { main, sub, cls: cls || '' }; }
  /* ============================================================
     CORE ACTIONS (shared by human & CPU)
     ============================================================ */
  function takeCard(p, card) {
    for (const z of ['hand', 'field', 'sup', 'trash', 'deck']) {
      const a = p[z], i = a.indexOf(card);
      if (i >= 0) { a.splice(i, 1); card.zone = 'limbo'; return z; }
    }
    return null;
  }

  function revealTop(card) {
    toast(M('toast.reveal', { card: CM(card) }));
  }

  async function doSummon(pi, card, reason) {
    const p = S.players[pi];
    if (p.field.length >= 5) { takeCard(p, card); card.zone = 'trash'; p.trash.push(card); log(T('log.fieldFullSummon', { card: cname(card) })); render(); return; }
    if (card.zone !== 'limbo') takeCard(p, card);
    resetCard(card); if (reason && reason.negate) card.neg = true; card.zone = 'field'; card.st = S.T;
    p.field.push(card);
    S.stats.summons++;
    S.glow = { uid: card.uid, color: 'blue' };
    const rl = reason && reason.label ? FQ(reason.label) : T('log.summonReasonDefault');
    log(T('log.summon', { who: pn(p), card: cname(card), reason: rl }));
    SFX.summon();
    S.banner = { badge: '', badgeClass: '', kicker: M('banner.summonKicker'), title: M('banner.summonTitle', { who: WM(p.i), card: CM(card) }), desc: (reason && reason.text) || M('banner.summonDesc'), thumbId: card.id, chain: null, kind: 'summon', cutin: false };
    render();
    pulseTarget(card.uid, 'blue');
    await wait(650);
    if (!card.neg && !S.over) await onSummon(p, card);
    if (!S.resolving && !S.response) S.banner = null;
    S.glow = null;
    render();
  }

  function koCard(c) {
    if (!c || c.zone !== 'field') return;
    const p = S.players[c.owner], i = p.field.indexOf(c);
    if (i >= 0) p.field.splice(i, 1);
    cardToTrash(p, c);
    S.hitUid = c.uid; SFX.ko();
    log(T('log.ko', { who: pn(p), card: cname(c) }));
  }
  function cardToTrash(p, c) { resetCard(c); c.zone = 'trash'; p.trash.push(c); }
  function bounceCard(c) {
    if (!c || c.zone !== 'field') return;
    const p = S.players[c.owner], i = p.field.indexOf(c);
    if (i >= 0) p.field.splice(i, 1);
    resetCard(c); c.zone = 'hand'; p.hand.push(c);
  }

  async function onSummon(p, card) {
    const pi = p.i;
    if (card.id === 'bunta') {
      const cands = p.trash.filter(c => c.d.type === 'char' && !isEX(c) && ['うずまきナルト', '自来也', '波風ミナト'].includes(c.d.name));
      if (!cands.length) log(T('log.noTargetTrash'));
      else if (p.field.length >= 5) log(T('log.fieldFullTrash'));
      else {
        const pick = await chooseTarget(p, M('prompt.bunta'), cands, { optional: false, cpuPick: cs => cs.slice().sort((a, b) => powOf(b) - powOf(a))[0] });
        if (pick) { p.trash.splice(p.trash.indexOf(pick), 1); await doSummon(pi, pick, { label: M('log.summonReasonBunta'), text: M('log.summonReasonTrash') }); }
        else log(T('log.noTargetTrash'));
      }
    }
    if (card.id === 'manda') {
      if (!p.deck.length) { log(T('log.deckEmptyReveal')); return; }
      const top = p.deck[0];
      log(T('log.mandaReveal', { who: pn(p), card: cname(top) })); revealTop(top);
      if (top.d.type === 'char') { p.deck.shift(); await doSummon(pi, top, { label: M('log.summonReasonManda'), text: M('log.summonReasonDeckTop') }); }
      else log(T('log.notExChar'));
    }
    if (card.id === 'exnaruto') {
      const fromDeck = p.deck.filter(c => c.d.type === 'char' && c.d.name === 'うずまきナルト');
      const fromTrash = p.trash.filter(c => c.d.type === 'char' && c.d.name === 'うずまきナルト');
      let pick = null;
      if (p.human) {
        const opts = []; if (fromDeck.length) opts.push(fromDeck[0]); if (fromTrash.length) opts.push(fromTrash[0]);
        if (opts.length) pick = await chooseTarget(p, M('prompt.exNaruto'), opts, { optional: true, label: c => (c.zone === 'deck' ? M('prompt.exNarutoFromDeck', { card: CM(c) }) : M('prompt.exNarutoFromTrash', { card: CM(c) })) });
      } else { pick = fromTrash[0] || fromDeck[0] || null; }
      if (pick) {
        const z = p.deck.includes(pick) ? 'deck' : 'trash';
        p[z].splice(p[z].indexOf(pick), 1); if (z === 'deck') shuffle(p.deck);
        await doSummon(pi, pick, { label: M('log.summonReasonExNaruto'), text: M('log.summonReasonNegated'), negate: true });
      } else log(T('log.exNarutoNoTarget'));
    }
    if (card.id === 'exsasuke') {
      const opp = S.players[1 - pi];
      const cands = [opp.leader, ...opp.field];
      const pick = await chooseTarget(p, M('prompt.exSasuke'), cands, { optional: false, cpuPick: cs => cpuPickExSasukeTarget(pi, cs) });
      if (pick) {
        pick.noAtk = (S.active === pick.owner) ? S.T + 2 : S.T + 1;
        log(T('log.exSasukeNoAtk', { card: cname(pick) })); toast(M('toast.noAtk', { card: CM(pick) }));
      }
      render(); await wait(400);
    }
    if (card.id === 'itachi') {
      const list = [S.players[0].leader, S.players[1].leader, ...allFieldChars()];
      const pick = await chooseTarget(p, M('prompt.itachi'), list, { optional: false, cpuPick: cs => cs.slice().sort((a, b) => (b.owner === 0 ? 1 : 0) - (a.owner === 0 ? 1 : 0) || scoreFor(1 - pi, b) - scoreFor(1 - pi, a))[0] });
      if (!p.deck.length) { log(T('log.deckEmptyReveal')); return; }
      const top = p.deck[0];
      log(T('log.itachiReveal', { who: pn(p), card: cname(top) })); revealTop(top);
      if (pick && top.d.tags && top.d.tags.includes('うちは一族')) {
        pick.noAtk = (S.active === pick.owner) ? S.T + 2 : S.T + 1;
        log(T('log.itachiNoAtk', { card: cname(pick) })); toast(M('toast.itachiNoAtk', { card: CM(pick) }));
      } else log(T('log.itachiNotUchiha'));
      render(); await wait(400);
    }
    checkWin();
  }

  /* ---------------- support timing ---------------- */
  function supportHasValidTarget(pi, card, atkItem) {
    const tgt = atkItem && atkItem.target;
    if (card.id === 'hinata') return allFieldChars().some(c => !isEX(c) && !protectedFrom(c, pi));
    if (card.id === 'jiraiya' || card.id === 'orochimaru') return allFieldChars().some(c => c.rested && !protectedFrom(c, pi));
    if (card.id === 'sakura') return allFieldChars().some(c => !protectedFrom(c, pi));
    if (card.id === 'choji') return allFieldChars().some(c => !protectedFrom(c, pi));
    return true;
  }
  function canActivateSupport(pi, card, ctx) {
    if (!card.d.sup) return false;
    const p = S.players[pi], sup = card.d.sup;
    if (chakraAvail(p) < sup.c) return false;
    if (sup.self && p.field.length >= 5) return false; // 場がいっぱいなら「このカードを登場させ」る忍術は使えない
    if (sup.t === 'onSupport') return !!(ctx && ctx.type === 'support' && ctx.item.player !== pi);
    if (sup.t === 'oppAttack') return !!(ctx && ctx.type === 'attack' && ctx.item.player !== pi && supportHasValidTarget(pi, card, ctx.item));
    if (sup.t === 'quick') {
      if (ctx && ctx.type === 'attack' && ctx.item.player !== pi) return supportHasValidTarget(pi, card, ctx.item);
      return S.active === pi && S.phase === 'main' && !ctx && supportHasValidTarget(pi, card, null);
    }
    if (sup.t === 'myMain') return S.active === pi && S.phase === 'main' && !ctx && allFieldChars().some(c => !protectedFrom(c, pi));
    return false;
  }
  function usableResponses(pi, lastItem) {
    const p = S.players[pi], out = [];
    if (!lastItem) return out;
    for (const card of p.sup) {
      const sup = card.d.sup; if (!sup) continue;
      if (chakraAvail(p) < sup.c) continue;
      if (sup.self && p.field.length >= 5) continue;
      if (lastItem.kind === 'attack') {
        if (lastItem.player === pi || lastItem.stopped) continue;
        if (sup.t === 'oppAttack' || sup.t === 'quick') { if (supportHasValidTarget(pi, card, lastItem)) out.push(card); }
      } else if (lastItem.kind === 'support') {
        if (lastItem.player === pi) continue;
        if (sup.t === 'onSupport') out.push(card);
      }
    }
    return out;
  }

  function supportDesc(card) {
    return M('supdesc.' + card.id);
  }
  function supportDescText(card) {
    return FQ(supportDesc(card));
  }

  function mkSupportItem(pi, card, ctx, n) {
    const sup = card.d.sup;
    return {
      n, kind: 'support', player: pi, card, ctx: ctx || null,
      title: M('item.supportTitle', { who: WM(pi), card: CM(card), sup: SM(card) }), short: SM(card), desc: supportDesc(card),
      thumbId: card.id, negated: false, stopped: false
    };
  }

  /* ---------------- chain resolution ---------------- */
  function findPrevItem(idx) {
    for (let k = idx - 1; k >= 0; k--) { if (!S.chain[k].negated) return S.chain[k]; }
    return null;
  }

  function showChainBanner() {
    if (!S.chain.length) { S.banner = null; return; }
    const cur = S.resolving ? S.resolving.item : S.chain[S.chain.length - 1];
    const chainPills = S.chain.slice().reverse().map(it => ({
      n: it.n, label: it.short, active: cur === it, negated: !!it.negated,
      done: !!(S.resolving && it.n > cur.n), kind: it.kind
    }));
    let kicker = M('fx.processing');
    let desc = cur.desc;
    let cutin = false, resolving = false;
    if (S.resolving) { kicker = M('banner.resolving', { i: S.resolving.index, total: S.resolving.total }); resolving = true; }
    else if (S.response || (S.remotePrompt && S.remotePrompt.kind === 'response')) {
      const rp = S.response ? S.response.player : 1;
      kicker = M('banner.whoCutin', { who: WM(rp) });
      cutin = true;
      if (cur.kind === 'attack') {
        const base = isLeader(cur.target)
          ? M('banner.attackDescLeader', { who: WM(cur.target.owner) })
          : M('banner.attackDescChar', { who: WM(cur.target.owner), card: CM(cur.target) });
        desc = M('banner.combined', { base, hint: rp === 0 ? M('banner.hintRespond') : M('banner.hintWaiting') });
      } else {
        const base = M('banner.supportDesc', { who: WM(cur.player), sup: cur.short });
        desc = M('banner.combined', { base, hint: rp === 0 ? M('banner.hintNegate') : M('banner.hintWaiting') });
      }
    } else {
      const last = S.chain[S.chain.length - 1];
      kicker = M(last.kind === 'attack' ? 'banner.whoAttack' : 'banner.whoCutin', { who: WM(last.player) });
      cutin = true;
    }
    S.banner = {
      badge: cur.n, badgeClass: cur.kind === 'attack' ? 'attack' : '', kicker, title: cur.title, desc,
      thumbId: cur.thumbId || (cur.card && cur.card.id), chain: chainPills,
      kind: cur.kind, cutin, resolving,
      responding: (!!S.response || !!(S.remotePrompt && S.remotePrompt.kind === 'response')) && !S.resolving
    };
  }

  async function chainSupport(pi, card, rootItem) {
    const p = S.players[pi], sup = card.d.sup;
    spendChakra(p, sup.c);
    takeCard(p, card);
    S.stats.supports++;
    const item = mkSupportItem(pi, card, rootItem || null, S.chain.length + 1);
    S.chain.push(item);
    S.phase = 'attack';
    SFX.support(); toast(`${sup.n}！`);
    log(T('log.chainSupport', { who: pn(p), sup: FQ(sup ? SM(card) : SM(card)), card: cname(card), c: sup.c }));
    // カットイン演出＋盤面の波紋
    emitCutin(cutinDataForSupport(pi, card));
    showChainBanner(); render();
    const rippleUid = (rootItem && rootItem.kind === 'attack' && rootItem.target) ? rootItem.target.uid
      : ((rootItem && rootItem.card && rootItem.card.zone === 'field') ? rootItem.card.uid : p.leader.uid);
    pulseTarget(rippleUid, pi === 0 ? 'blue' : 'purple');
    await wait(650);
    return item;
  }

  async function resolveChain() {
    S.phase = 'resolving';
    const chain = S.chain.slice();
    const total = chain.length;
    for (let k = chain.length - 1; k >= 0; k--) {
      if (S.over) break;
      const item = chain[k];
      S.resolving = { index: total - k, total, item };
      setStatus(M('status.resolving'), M('status.auto'), 'resolving');
      showChainBanner(); render();
      await wait(1150);
      if (S.over) break;
      if (item.negated) {
        log(T('log.negated', { short: FQ(item.short) }));
        toast(M('toast.negated', { short: item.short }));
        if (item.kind === 'support' && item.card && item.card.zone === 'limbo') { item.card.zone = 'trash'; S.players[item.card.owner].trash.push(item.card); }
        await wait(450); continue;
      }
      if (item.kind === 'support') await resolveSupportEffect(item, k);
      else if (item.kind === 'attack') await resolveAttackHit(item);
      if (S.over) break;
      await wait(380);
    }
    // 決着などで途中終了した場合も、チェーン中のサポートカードを宙に浮かせない
    for (const it of chain) {
      if (it && it.kind === 'support' && it.card && it.card.zone === 'limbo') { it.card.zone = 'trash'; S.players[it.card.owner].trash.push(it.card); }
    }
    checkWin();
  }

  async function resolveAttackHit(item) {
    const attacker = item.attacker, target = item.target;
    const def = S.players[1 - attacker.owner];
    S.arrows = [];
    if (item.stopped) { log(T('log.attackStopped')); toast(M('toast.attackStopped')); render(); await wait(350); return; }
    const attackerAlive = isLeader(attacker) ? attacker.zone === 'leader' : attacker.zone === 'field';
    if (!attackerAlive) { log(T('log.attackerGone')); render(); await wait(300); return; }
    if (isLeader(target)) {
      const dmg = dmgOf(attacker);
      def.leader.lp = Math.max(0, def.leader.lp - dmg);
      SFX.hit(); S.hitUid = def.leader.uid; S.glow = { uid: def.leader.uid, color: 'purple' }; pulseTarget(def.leader.uid, 'red');
      log(T('log.leaderDamage', { who: pn(def), dmg, lp: def.leader.lp }), 'big');
      toast(M('toast.leaderDmg', { dmg }));
      render(); await wait(700);
      S.hitUid = null; S.glow = null;
    } else {
      if (target.zone !== 'field') { log(T('log.targetGone')); render(); await wait(250); return; }
      if (powOf(attacker) >= hpOf(target)) {
        log(T('log.powOverHp', { pow: powOf(attacker), hp: hpOf(target) }));
        pulseTarget(target.uid, 'red');
        koCard(target); render(); await wait(500);
      } else {
        log(T('log.powBelowHp', { pow: powOf(attacker), hp: hpOf(target) }));
        toast(M('toast.notEnough', { pow: powOf(attacker), hp: hpOf(target) }));
        render(); await wait(400);
      }
    }
    checkWin();
  }

  async function resolveSupportEffect(item, idx) {
    const pi = item.player, p = S.players[pi], card = item.card, sup = card.d.sup;
    const ctx = item.ctx;
    let summoned = false;
    const summonSelf = async () => { await doSummon(pi, card, { label: SM(card), text: M('log.summonReasonSupport') }); summoned = true; };
    const fromUid = 'fxThumb';
    const arrowTo = (target, n) => { S.arrows = [{ fromUid, toUid: target.uid, nFrom: String(item.n), nTo: '' }]; S.glow = { uid: target.uid, color: 'purple' }; pulseTarget(target.uid, 'purple'); };

    switch (card.id) {
      case 'shikamaru':
        if (ctx) { ctx.stopped = true; log(T('log.attackStoppedShikamaru')); toast(M('toast.attackStoppedShikamaru')); }
        await summonSelf(); break;
      case 'choji': {
        const cands = allFieldChars().filter(c => !protectedFrom(c, pi));
        const pick = await chooseTarget(p, M('prompt.choji'), cands, { optional: false, cpuPick: cs => cpuPickOwn(pi, cs) });
        if (pick) { pick.dbl = true; log(T('log.chojiDbl', { card: cname(pick), pow: powOf(pick) })); toast(M('toast.chojiDbl', { card: CM(pick) })); }
        await summonSelf(); break;
      }
      case 'suigetsu': {
        const cands = allFieldChars();
        const pick = await chooseTarget(p, M('prompt.suigetsu'), cands, { optional: false, cpuPick: cs => cpuPickOwn(pi, cs) });
        if (pick) { pick.imm = true; log(T('log.suigetsuImm', { card: cname(pick) })); toast(M('toast.suigetsuImm', { card: CM(pick) })); }
        await summonSelf(); break;
      }
      case 'karin':
        p.leader.lp = Math.min(p.leader.maxLp + 10, p.leader.lp + 2); SFX.heal();
        log(T('log.lifePlus2', { who: pn(p), lp: p.leader.lp })); toast(M('toast.lifePlus2'));
        await summonSelf(); break;
      case 'naruto': case 'sasuke': {
        const cands = allFieldChars().filter(c => !protectedFrom(c, pi));
        log(T('log.koAll', { n: cands.length })); toast(M('toast.supBang', { sup: SM(card) })); SFX.attack();
        for (const c of cands) koCard(c);
        render(); await wait(650); break;
      }
      case 'hinata': {
        const cands = allFieldChars().filter(c => !isEX(c) && !protectedFrom(c, pi));
        const pick = await chooseTarget(p, M('prompt.hinata'), cands, { optional: false, cpuPick: cs => cpuPickEnemy(pi, cs) });
        if (pick) { arrowTo(pick, item.n); render(); await wait(350); koCard(pick); render(); await wait(450); }
        break;
      }
      case 'jiraiya': case 'orochimaru': {
        for (let i = 0; i < 2; i++) {
          const cands = allFieldChars().filter(c => c.rested && !protectedFrom(c, pi) && c.zone === 'field');
          const pick = await chooseTarget(p, M('prompt.jiraiyaOro', { sup: SM(card), i: i + 1 }), cands, { optional: true, cpuPick: cs => cpuPickEnemy(pi, cs) });
          if (!pick) break;
          arrowTo(pick, item.n); render(); await wait(300);
          koCard(pick); render(); await wait(350);
        }
        break;
      }
      case 'kakashi': {
        const prev = findPrevItem(idx);
        if (prev) { prev.negated = true; log(T('log.kakashiNull', { short: FQ(prev.short) })); toast(M('toast.kakashiNull', { short: prev.short })); }
        p.leader.lp = Math.max(0, p.leader.lp - 1); SFX.hit();
        log(T('log.lifeMinus1', { who: pn(p), lp: p.leader.lp })); render(); await wait(550);
        break;
      }
      case 'shisui': {
        const prev = findPrevItem(idx);
        if (prev) { prev.negated = true; log(T('log.kakashiNull', { short: FQ(prev.short) })); toast(M('toast.shisuiNull', { short: prev.short })); }
        p.lock = (S.active === pi) ? S.T + 2 : S.T + 1;
        log(T('log.shisuiLock', { who: pn(p) })); render(); await wait(550);
        break;
      }
      case 'sakura': {
        const cands = allFieldChars().filter(c => !protectedFrom(c, pi));
        const pick = await chooseTarget(p, M('prompt.sakura'), cands, { optional: false, cpuPick: cs => cpuPickEnemy(pi, cs) });
        if (pick) {
          arrowTo(pick, item.n); S.glow = { uid: pick.uid, color: 'purple' }; render(); await wait(450);
          bounceCard(pick); log(T('log.bounce', { card: cname(pick) })); toast(M('toast.sakuraBounce', { card: CM(pick) })); SFX.support();
          render(); await wait(450);
        }
        break;
      }
    }
    S.arrows = []; S.glow = null;
    if (!summoned && card.zone === 'limbo') { card.zone = 'trash'; p.trash.push(card); }
    checkWin();
    render();
  }

  /* ---------------- attack ---------------- */
  async function declareAttack(pi, attacker, target) {
    if (S.over) return;
    const p = S.players[pi], opp = S.players[1 - pi];
    attacker.rested = true;
    S.stats.attacks++;
    S.arrows = [{ fromUid: attacker.uid, toUid: target.uid, nFrom: '', nTo: '1' }];
    S.glow = { uid: target.uid, color: 'purple' };
    const item = {
      n: 1, kind: 'attack', player: pi, card: attacker, attacker, target,
      title: M('item.attackTitle', { who: WM(pi), card: CM(attacker) }), short: M('item.attackShort', { card: CM(attacker) }),
      desc: isLeader(target) ? M('item.attackDescLeader', { who: WM(opp.i) }) : M('item.attackDescChar', { card: CM(target) }), stopped: false, negated: false, thumbId: attacker.id
    };
    S.chain = [item]; S.phase = 'attack';
    SFX.attack();
    log(T('log.attackDeclare', { who: pn(p), card: cname(attacker), target: isLeader(target) ? T('noun.leader') : cname(target) }));
    emitCutin(cutinDataForAttack(pi, attacker, target));
    showChainBanner(); render();
    pulseTarget(target.uid, 'purple');
    await wait(750);
    if (S.over) return;

    if (attacker.id === 'jugo' && !attacker.neg && attacker.zone === 'field') await jugoTrigger(p);
    if (checkWin()) return;

    let responder = 1 - pi, lastItem = item;
    for (let r = 0; r < 24; r++) {
      if (S.over) break;
      const usable = usableResponses(responder, lastItem);
      if (!usable.length) break;
      const rp = S.players[responder];
      let choice = null;
      if (isHumanControlled(responder)) {
        choice = await promptResponse(responder, usable, lastItem);
        if (S.over) break;
      } else {
        await wait(450);
        choice = cpuPickResponse(responder, usable, lastItem);
        if (choice) { SFX.click(); await wait(300); }
      }
      if (!choice) break;
      lastItem = await chainSupport(responder, choice, item);
      responder = 1 - responder;
    }
    await resolveChain();
    S.chain = []; S.arrows = []; S.resolving = null; S.banner = null; S.glow = null; S.response = null;
    if (!S.over) {
      S.phase = 'main';
      if (S.active === 1) setStatus(turnMain(1), S.online ? M('status.main') : M('status.auto'), S.online ? '' : 'cpu');
    }
    render();
  }

  async function jugoTrigger(p) {
    if (!p.deck.length) { log(T('log.deckEmptyReveal')); return; }
    const top = p.deck[0];
    log(T('log.jugoReveal', { who: pn(p), card: cname(top) })); revealTop(top);
    if (top.d.type === 'char' && (top.d.name === 'うちはサスケ' || (top.d.tags && top.d.tags.includes('鷹')))) {
      p.deck.shift();
      await doSummon(p.i, top, { label: M('log.summonReasonJugo'), text: M('log.summonReasonDeckTop') });
    } else log(T('log.jugoFail'));
  }

  function promptResponse(pi, usable, lastItem) {
    if (S.online === 'host' && pi === 1) return remotePromptResponse(pi, usable, lastItem);
    return new Promise(resolve => {
      hideCutin();
      S.response = {
        player: pi, items: usable.map(c => c.uid), lastItem, pendingUid: null,
        resolve: card => { S.response = null; render(); resolve(card || null); }
      };
      S.phase = 'response';
      setStatus(M('status.respondMain'), M('status.response'), 'response');
      S.glow = null;
      showChainBanner(); render();
    });
  }

  /* ---------------- remote prompts (host -> guest) ---------------- */
  function remotePromptResponse(pi, usable, lastItem) {
    return new Promise(resolve => {
      hideCutin();
      const id = ++promptSeq;
      S.remotePrompt = {
        id, kind: 'response', lastItem, items: usable.map(c => c.uid),
        resolve: card => { S.remotePrompt = null; stopOppWatchdog(); render(); resolve(card || null); }
      };
      S.phase = 'response';
      setStatus(pairMsg('status.oppRespWait', 'status.respondMain'), M('status.response'), 'response');
      S.glow = null;
      showChainBanner();
      render(); broadcastNow();
      startOppWatchdog('guest_response');
    });
  }
  /* オンライン: ゲストの開始時引き直し（keep=true: そのまま / false: 5枚引き直す） */
  function remotePromptMulligan(pi) {
    return new Promise(resolve => {
      const id = ++promptSeq;
      S.remotePrompt = {
        id, kind: 'mulligan',
        // keep=true（そのまま）→ false（引き直さない）／keep=false（引き直す）→ true を返す
        resolve: keep => { S.remotePrompt = null; stopOppWatchdog(); render(); resolve(!keep); }
      };
      startOppWatchdog('guest_mulligan');
      render(); broadcastNow();
    });
  }
  function cpuPickExSasukeTarget(pi, cs) {
    const opp = cs.filter(c => c.owner !== pi);
    const pool = opp.length ? opp : cs;
    const val = c => (c.noAtk >= S.T + 1 ? -100 : 0) + dmgOf(c) * 8 + powOf(c) + (isLeader(c) ? 2 : 0);
    return pool.slice().sort((a, b) => val(b) - val(a))[0] || null;
  }
  function remoteChooseTarget(p, prompt, candidates, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      const id = ++promptSeq;
      const cancelable = opts.cancelable != null ? opts.cancelable : (opts.optional !== false);
      const cancelLabel = opts.cancelLabel || (opts.optional === false ? M('cancel.cannot') : M('cancel.none'));
      const backLabel = opts.backLabel || M('back.label');
      S.remotePrompt = {
        id, kind: 'target', prompt, promptText: FQ(prompt), optional: opts.optional !== false,
        cancelable, mandatory: !cancelable,
        cancelLabel, cancelLabelText: FQ(cancelLabel),
        allowBack: !!opts.allowBack, backLabel, backLabelText: FQ(backLabel),
        promptStage: opts.promptStage || '',
        candidates: candidates.map(c => c.uid),
        candInfo: candidates.map(c => ({
          uid: c.uid,
          label: opts.label ? opts.label(c) : (isLeader(c) ? M('card.leaderLabel', { card: CM(c) }) : CM(c)),
          small: isLeader(c) ? M('target.smallLeader', { lp: Math.max(0, c.lp) }) : M('target.smallChar', { dmg: dmgOf(c), pow: powOf(c), hp: hpOf(c) })
        })),
        resolve: card => { S.remotePrompt = null; stopOppWatchdog(); render(); resolve(card || null); }
      };
      render(); broadcastNow();
      startOppWatchdog('guest_target');
    });
  }

  /* ---------------- EX ---------------- */
  function exSacrificeCandidates(p, ex) {
    // 登場条件は「自分のキャラ1枚」「パワー10以上のキャラ1枚」などで、EX以外の限定はない（EXキャラもキャラとして数える）
    if (ex.id === 'bunta' || ex.id === 'exnaruto') return p.field.filter(c => powOf(c) >= 10);
    if (ex.id === 'exsasuke') return p.field.filter(c => c.d.tags && c.d.tags.includes('鷹'));
    if (ex.id === 'manda') return p.field.slice();
    return [];
  }
  function canEX(p, ex) {
    const a = exSacrificeCandidates(p, ex);
    if (ex.id === 'bunta' || ex.id === 'manda') return { ok: a.length >= 1 };
    if (ex.id === 'exnaruto' || ex.id === 'exsasuke') {
      return { ok: a.length >= 1 && p.field.some(c => !a.includes(c)) };
    }
    return { ok: false };
  }
  function flagEX(p, ex) {
    const a = exSacrificeCandidates(p, ex);
    if (ex.id === 'bunta' || ex.id === 'manda') return a.length >= 1;
    if (ex.id === 'exnaruto' || ex.id === 'exsasuke') return a.length >= 1 && p.field.some(c => !a.includes(c));
    return false;
  }

  async function payEX(p, ex, picks) {
    for (const c of picks) { const i = p.field.indexOf(c); if (i >= 0) p.field.splice(i, 1); cardToTrash(p, c); log(T('log.payEX', { who: pn(p), card: cname(c) })); }
    takeCard(p, ex);
    SFX.resolve();
    await doSummon(p.i, ex, { label: M('log.summonReasonEx'), text: { EXC: ex.d.id } });
  }

  async function exAction(pi, ex) {
    const p = S.players[pi];
    // EX登場は「選択→確定」を1段ずつ確認でき、確定（全コスト選択完了）までは何も消費しない。
    // 2段目からは1段目へ戻って選び直せる／途中でEX登場自体をやめられる。
    const steps = [];
    if (ex.id === 'bunta' || ex.id === 'exnaruto') {
      steps.push({ prompt: M('prompt.exStepPow10', { cond: { EXC: ex.d.id } }), cands: () => exSacrificeCandidates(p, ex) });
    }
    if (ex.id === 'exsasuke') {
      steps.push({ prompt: M('prompt.exStepTaka'), cands: () => exSacrificeCandidates(p, ex) });
    }
    if (ex.id === 'exnaruto' || ex.id === 'exsasuke' || ex.id === 'manda') {
      steps.push({ prompt: M('prompt.exStepChar', { cond: { EXC: ex.d.id } }), cands: prev => p.field.filter(c => !prev.includes(c)) });
    }
    const picks = [];
    let si = 0;
    while (si < steps.length) {
      if (S.over) return;
      const st = steps[si];
      const cands = st.cands(picks);
      if (!cands.length) {
        if (pi === 0) S.selectedUid = ex.uid;
        toast(M('toast.exNoCost'));
        return;
      }
      const pick = await chooseTarget(p, st.prompt, cands, {
        optional: true, cancelable: true, cancelLabel: M('cancel.ex'),
        allowBack: si > 0, backLabel: M('back.labelReselect'),
        promptStage: steps.length > 1 ? `${si + 1}/${steps.length}` : '',
        cpuPick: cs => cs.slice().sort((x, y) => scoreFor(pi, x) - scoreFor(pi, y))[0]
      });
      if (pick === BACK_SENTINEL) {
        if (si > 0) { si--; picks.pop(); }
        continue;
      }
      if (!pick) {
        // まだコストを払っていないので、そのままEX登場をやめて元の選択状態へ戻せる
        if (pi === 0) S.selectedUid = ex.uid;
        toast(M('toast.exCancel'));
        return;
      }
      picks.push(pick);
      si++;
    }
    await payEX(p, ex, picks);
  }

  /* ============================================================
     HUMAN ACTIONS
     ============================================================ */
  function canAttack(c) {
    if (!S || S.over || S.phase !== 'main' || S.active !== c.owner) return false;
    const p = S.players[c.owner];
    if (p.turnNo < 2 || c.rested || c.noAtk >= S.T) return false;
    if (isLeader(c)) return c.zone === 'leader';
    if (c.zone !== 'field') return false;
    if (c.st === S.T && !hasRush(c)) return false;
    return true;
  }
  function hasRush(c) {
    if (c.d.rush || c.rush) return true;
    if (c.id === 'minato' && S.active === c.owner && powOf(c) >= 10) return true;
    return false;
  }
  function canRecover(p) { return p.turnNo >= 2 && !p.leader.rested && S.T > p.lock && chakraAvail(p) < 5; }
  function inoReady(p) { return !p.usedIno && ['ino', 'shikamaru', 'choji'].every(id => p.field.some(c => c.id === id)); }

  /* ゲスト（オンライン閲覧側）: ホストから配信された操作候補からアクションを作る */
  function getGuestActions(c) {
    if (!c || !S || !S.view || S.view.mode !== 'main' || !S.view.offer) return [];
    const acts = (S.view.offer.actions || []).filter(a => a.uid === c.uid);
    const local = getActionsFor(0, c);
    return acts.map(a => {
      const la = local.find(x => x.id === a.id);
      return {
        id: a.id,
        label: la ? la.label : FQ(a.label || ''),
        small: la ? la.small : FQ(a.small || ''),
        cls: a.cls || '', direct: !!a.direct,
        run: () => sendGuestAction(c.uid, a.id)
      };
    });
  }
  function getActions(c) {
    if (S && S.online === 'guest') return getGuestActions(c);
    return getActionsFor(0, c);
  }

  function getActionsFor(pi, c) {
    const out = [];
    if (!c || !S || S.over) return out;
    if (S.active !== pi || S.phase !== 'main') return out;
    if (pi === 0) { if (S.busy) return out; }
    else if (S.online === 'host') { if (!(S.remote && S.remote.active) || S.acting) return out; }
    else return out; // CPU は getActionsFor を使わない
    const p = S.players[pi];
    const supLabel = c.d.sup ? I.supName(c.d) : '';
    const timing = c.d.sup ? I.timing(c.d.sup.t) : '';
    const cond = c.d.type === 'ex' ? I.exCond(c.d) : '';
    if (c.zone === 'hand') {
      if (c.d.type === 'char' && !p.usedSummon && p.field.length < 5) out.push({ id: 'summon', label: T('act.summon'), small: T('act.summonSmall', { dmg: c.d.dmg, pow: c.d.pow, hp: c.d.hp }), cls: '', run: () => summonAction(pi, c) });
      if (c.d.sup && p.sup.length < 5) out.push({ id: 'support', label: T('act.setSupport', { sup: supLabel }), small: T('act.setSupportSmall', { c: c.d.sup.c, timing }), cls: 'blue', run: () => setSupportAction(pi, c) });
      if (c.d.type === 'ex' && canEX(p, c).ok) out.push({ id: 'ex', label: T('act.ex', { cond }), small: T('act.exSmall'), cls: 'blue', direct: true, run: () => exMainAction(pi, c) });
    }
    if (c.zone === 'sup' && c.owner === pi) {
      if (canActivateSupport(pi, c, null)) out.push({ id: 'activate', label: T('act.activate', { sup: supLabel, c: c.d.sup.c }), small: I.fmt(supportDesc(c)), cls: '', run: () => activateSupportAction(pi, c) });
    }
    if (c.zone === 'field' && c.owner === pi) {
      if (canAttack(c)) out.push({ id: 'attack', label: T('act.attack'), small: T('act.attackSmall', { pow: powOf(c), dmg: dmgOf(c) }), cls: '', direct: true, run: () => attackAction(pi, c) });
      if (c.id === 'ino' && inoReady(p)) out.push({ id: 'ino', label: T('act.ino'), small: T('act.turnOnce'), cls: 'blue', run: () => inoAction(pi) });
    }
    if (c.zone === 'leader' && c.owner === pi) {
      if (canAttack(c)) out.push({ id: 'leaderAttack', label: T('act.leaderAttack'), small: T('act.leaderAttackSmall', { dmg: dmgOf(c), pow: powOf(c) }), cls: '', direct: true, run: () => attackAction(pi, c) });
      if (p.dk === 'N' && chakraAvail(p) >= 1 && p.field.length > 0) out.push({ id: 'leaderBuff', label: T('act.leaderBuff'), small: T('act.thisTurn'), cls: 'blue', direct: true, run: () => leaderBuffAction(pi) });
      if (p.dk === 'S' && !p.usedLeaderMain && p.deck.length && p.hand.length) out.push({ id: 'sasukeDraw', label: T('act.sasukeDraw'), small: T('act.turnOnce'), cls: 'blue', direct: true, run: () => sasukeDrawAction(pi) });
      if (canRecover(p)) out.push({ id: 'recover', label: T('act.recover'), small: T('act.fromTurn2'), cls: 'blue', run: () => recoverAction(pi) });
    }
    return out;
  }

  async function runMainAction(pi, fn) {
    if (!S || S.over) return;
    if (S.online === 'guest') return;
    if (S.active !== pi || S.phase !== 'main') return;
    if (pi === 0) { if (S.busy) return; S.busy = true; }
    else { if (S.online !== 'host' || !(S.remote && S.remote.active) || S.acting) return; }
    clearStagedAction();
    S.acting = true;
    S.targetMode = null; S.banner = null; S.selectedUid = null;
    render();
    try { await fn(); } catch (e) { console.error(e); log(T('log.error', { msg: e && e.message })); }
    S.acting = false;
    if (S && !S.over && S.active === pi && S.phase === 'main') {
      if (pi === 0) { S.busy = false; setStatus(turnMain(0), M('status.main'), ''); }
      else setStatus(turnMain(1), M('status.main'), '');
    }
    render();
    if (S && S.online === 'host') broadcastNow();
  }

  async function runHuman(fn) {
    if (!S || S.busy || S.over) return;
    if (S.active !== 0 || S.phase !== 'main') { SFX.error(); return; }
    return runMainAction(0, fn);
  }

  function summonAction(pi, card) {
    return runMainAction(pi, async () => {
      const p = S.players[pi];
      p.usedSummon = true; S.selectedUid = null;
      takeCard(p, card);
      await doSummon(pi, card, { label: M('log.summonReasonDefault'), text: M('log.summonReasonEntry') });
    });
  }
  function setSupportAction(pi, card) {
    return runMainAction(pi, async () => {
      const p = S.players[pi];
      takeCard(p, card); card.zone = 'sup'; p.sup.push(card);
      SFX.click(); toast(M('toast.setSupport', { sup: SM(card) }), S.online === 'host' && pi === 0);
      log(T('log.setSupport', { who: pn(p), card: cname(card), sup: I.supName(card.d) }));
      S.selectedUid = card.uid; render();
      await wait(200);
    });
  }
  function exMainAction(pi, ex) { return runMainAction(pi, async () => { await exAction(pi, ex); }); }
  function inoAction(pi) {
    return runMainAction(pi, async () => {
      applyIno(S.players[pi]); render(); await wait(300);
    });
  }
  function applyIno(p) {
    p.usedIno = true;
    p.field.filter(c => ['ino', 'shikamaru', 'choji'].includes(c.id)).forEach(c => { c.rush = true; c.pm += 5; c.dm += 1; });
    SFX.support(); toast(M('toast.ino'));
    log(T('log.inoEffect', { who: pn(p) }));
  }
  function recoverAction(pi) {
    return runMainAction(pi, async () => {
      const p = S.players[pi];
      p.leader.rested = true; flipChakra(p); SFX.heal(); toast(M('toast.chakraFull'));
      log(T('log.recover', { who: pn(p) }));
      render(); await wait(450);
    });
  }
  function sasukeDrawAction(pi) {
    return runMainAction(pi, async () => {
      const p = S.players[pi];
      if (!p.deck.length || !p.hand.length) return;
      const drawn = p.deck[0];
      p.usedLeaderMain = true;
      drawCards(p, 1);
      if (S.over) return;
      const card = await chooseTarget(p, M('prompt.sasukeDraw'), p.hand, {
        optional: true, cancelable: true, cancelLabel: M('cancel.draw'),
        cpuPick: cs => cs.slice().sort((a, b) => (a.d.pow + (a.d.sup ? 3 : 0)) - (b.d.pow + (b.d.sup ? 3 : 0)))[0]
      });
      if (!card) {
        // やめた場合はドローと起動を元に戻す（チャクラ・手札・山札の順番は元のまま）
        const di = p.hand.indexOf(drawn);
        if (di >= 0) p.hand.splice(di, 1);
        p.deck.unshift(drawn); p.usedLeaderMain = false;
        log(T('log.drawCancel', { who: pn(p) }));
        if (pi === 0) S.selectedUid = p.leader.uid;
        render(); await wait(200);
        return;
      }
      p.hand.splice(p.hand.indexOf(card), 1); card.zone = 'deck'; p.deck.unshift(card);
      log(T('log.sasukeDraw', { who: pn(p), card: cname(card) })); toast(M('toast.deckTop'));
      render(); await wait(250);
    });
  }
  function leaderBuffAction(pi) {
    return runMainAction(pi, async () => {
      const p = S.players[pi];
      if (chakraAvail(p) < 1) return;
      const pick = await chooseTarget(p, M('prompt.leaderBuff'), allFieldChars(), {
        optional: true, cancelable: true, cancelLabel: M('cancel.leaderBuff'),
        cpuPick: cs => cpuPickOwn(pi, cs)
      });
      if (pick) { spendChakra(p, 1); pick.pm += 3; SFX.support(); log(T('log.leaderBuff', { who: pn(p), card: cname(pick), pow: powOf(pick) })); toast(M('toast.leaderBuff', { card: CM(pick) })); }
      else if (pi === 0) S.selectedUid = p.leader.uid;
      render();
    });
  }
  function activateSupportAction(pi, card) {
    return runMainAction(pi, async () => { await activateSupportFromMain(pi, card); });
  }
  function attackAction(pi, card) {
    return runMainAction(pi, async () => {
      const opp = S.players[1 - pi];
      const cands = [opp.leader, ...opp.field.filter(c => c.rested)];
      const pick = await chooseTarget(S.players[pi], M('prompt.attackTarget', { card: CM(card) }), cands, {
        optional: true, cancelable: true, cancelLabel: M('cancel.attack'),
        cpuPick: cs => cs[0]
      });
      if (!pick) {
        if (pi === 0) S.selectedUid = card.uid;
        toast(M('toast.attackCancel'));
        return;
      }
      S.selectedUid = null;
      await declareAttack(pi, card, pick);
    });
  }

  async function activateSupportFromMain(pi, card) {
    const p = S.players[pi], sup = card.d.sup;
    spendChakra(p, sup.c);
    takeCard(p, card);
    S.stats.supports++;
    const item = mkSupportItem(pi, card, null, 1);
    S.chain = [item];
    S.resolving = { index: 1, total: 1, item };
    S.phase = 'resolving';
    setStatus(M('status.resolving'), M('status.auto'), 'resolving');
    SFX.support(); toast(M('toast.supOne', { sup: SM(card) }));
    log(T('log.supportActivate', { who: pn(p), sup: I.supName(card.d), card: cname(card), c: sup.c }));
    emitCutin(cutinDataForSupport(pi, card));
    showChainBanner(); render();
    pulseTarget(p.leader.uid, pi === 0 ? 'blue' : 'purple');
    await wait(650);
    // 相手は「サポートの発動時」でチェーンして無効化できる
    let lastItem = item, responder = 1 - pi;
    for (let r = 0; r < 24; r++) {
      if (S.over) break;
      const usable = usableResponses(responder, lastItem);
      if (!usable.length) break;
      let choice = null;
      if (isHumanControlled(responder)) {
        choice = await promptResponse(responder, usable, lastItem);
      } else {
        await wait(400);
        choice = cpuPickResponse(responder, usable, lastItem);
        if (choice) { SFX.click(); await wait(250); }
      }
      if (!choice) break;
      lastItem = await chainSupport(responder, choice, item);
      responder = 1 - responder;
    }
    if (!S.over) await resolveChain();
    S.chain = []; S.resolving = null; S.banner = null; S.arrows = []; S.glow = null; S.response = null;
    if (!S.over) {
      S.phase = 'main';
      if (pi === 0) setStatus(turnMain(0), M('status.main'), '');
      else setStatus(turnMain(1), S.online ? M('status.main') : M('status.auto'), S.online ? '' : 'cpu');
    }
    render();
  }

  /* ============================================================
     TARGET CHOICE
     ============================================================ */
  function chooseTarget(p, prompt, candidates, opts) {
    opts = opts || {};
    if (!candidates.length) return Promise.resolve(null);
    if (S.online === 'host' && p.i === 1) return remoteChooseTarget(p, prompt, candidates, opts);
    return new Promise(resolve => {
      if (p.human) {
        const cancelable = opts.cancelable != null ? opts.cancelable : (opts.optional !== false);
        const cancelLabel = opts.cancelLabel || (opts.optional === false ? M('cancel.cannot') : M('cancel.none'));
        const backLabel = opts.backLabel || M('back.label');
        S.targetMode = {
          prompt: FQ(prompt), promptMsg: prompt, candidates: candidates.map(c => c.uid), optional: opts.optional !== false,
          cancelable, mandatory: !cancelable,
          cancelLabel: FQ(cancelLabel), cancelLabelMsg: cancelLabel,
          allowBack: !!opts.allowBack, backLabel: FQ(backLabel), backLabelMsg: backLabel,
          promptStage: opts.promptStage || '',
          label: opts.label || null, pendingUid: null,
          resolve: c => {
            if (S.targetMode) { S.targetMode = null; render(); }
            resolve(c || null);
          }
        };
        render();
      } else {
        const pick = opts.cpuPick ? opts.cpuPick(candidates) : candidates[0];
        resolve(pick || null);
      }
    });
  }

  /* ---- 選択→確認→確定（戻る／やめる／選び直す）の共通操作 ---- */
  function pickTargetCandidate(uid) {
    if (!S || !S.targetMode) return;
    if (!S.targetMode.candidates.includes(uid)) { SFX.error(); toast(M('toast.selectGlow')); return; }
    S.targetMode.pendingUid = (S.targetMode.pendingUid === uid) ? null : uid;
    SFX.select();
    render();
  }
  function confirmTargetPick() {
    if (!S || !S.targetMode) return;
    const tm = S.targetMode, uid = tm.pendingUid;
    if (!uid) { SFX.error(); toast(M('toast.pickFirst')); return; }
    const c = findCard(uid); if (!c) return;
    SFX.click();
    tm.resolve(c);
  }
  function clearTargetPick() {
    if (!S || !S.targetMode) return;
    S.targetMode.pendingUid = null; SFX.click(); render();
  }
  function prevTargetPick() {
    if (!S || !S.targetMode) return;
    if (!S.targetMode.allowBack) return;
    SFX.click();
    S.targetMode.resolve(BACK_SENTINEL);
  }
  function cancelTargetPick() {
    if (!S || !S.targetMode) return;
    const tm = S.targetMode;
    if (!tm.cancelable) { SFX.error(); toast(M('toast.mandatory')); return; }
    SFX.click();
    tm.resolve(null);
  }
  function backTargetOrCancel() {
    if (!S || !S.targetMode) return;
    const tm = S.targetMode;
    if (tm.pendingUid) { clearTargetPick(); return; }
    if (tm.allowBack) { prevTargetPick(); return; }
    if (tm.cancelable) { cancelTargetPick(); return; }
    SFX.error(); toast(M('toast.mandatoryReselect'));
  }

  function armResponse(uid) {
    if (!S || !S.response) return;
    if (!S.response.items.includes(uid)) { SFX.error(); toast(M('toast.selectGlowSupport')); return; }
    S.response.pendingUid = (S.response.pendingUid === uid) ? null : uid;
    if (S.response.pendingUid) S.selectedUid = uid;
    SFX.select();
    render();
  }
  function confirmResponsePick(uid) {
    if (!S || !S.response) return;
    const resp = S.response;
    const targetUid = uid != null ? uid : resp.pendingUid;
    if (!targetUid) { SFX.error(); toast(M('toast.pickFirstSupport')); return; }
    if (!resp.items.includes(targetUid)) return;
    const c = findCard(targetUid); if (!c) return;
    SFX.click();
    resp.resolve(c);
  }
  function clearResponsePick() {
    if (!S || !S.response) return;
    S.response.pendingUid = null; SFX.click(); render();
  }

  function stageAction(a) {
    if (!a || !S || S.over) return;
    if (S.online === 'guest') {
      if (!S.view || S.view.mode !== 'main' || S.busy || S.active !== 0) return;
    } else if (S.active !== 0 || S.phase !== 'main' || S.busy) {
      return;
    }
    stagedAction = { uid: a.uid || (S.selectedUid || null), label: a.label, small: a.small || '', cls: a.cls || '', run: a.run, direct: !!a.direct };
    SFX.select();
    render();
  }
  function cancelStagedAction() {
    if (!stagedAction) return;
    stagedAction = null; SFX.click(); render();
  }
  function confirmStagedAction() {
    if (!stagedAction) return;
    const a = stagedAction;
    if (S) {
      if (S.over) { stagedAction = null; render(); return; }
      if (S.online === 'guest') {
        if (!S.view || S.view.mode !== 'main' || S.busy) { stagedAction = null; render(); return; }
      } else if (S.active !== 0 || S.phase !== 'main' || S.busy) {
        stagedAction = null; render(); return;
      }
    }
    stagedAction = null;
    SFX.click();
    render();
    try { Promise.resolve(a.run()); } catch (e) { console.error(e); }
  }
  function handleActionClick(a) {
    if (!a || !S) return;
    if (a.direct) {
      // 対象選択・コスト選択に入る操作：選択画面自体に「← 戻る／やめる」があるので直接開く
      clearStagedAction();
      SFX.click();
      a.run();
    } else {
      stageAction(a);
    }
  }
  function deselectCard() {
    if (!S) return;
    if (stagedAction) { stagedAction = null; render(); return; }
    if (S.selectedUid == null) return;
    S.selectedUid = null; SFX.click(); render();
  }

  function handleCardClick(uid) {
    if (!S) return;
    if (S.targetMode) { pickTargetCandidate(uid); return; }
    if (S.response) {
      if (S.response.player === 0) armResponse(uid);
      else { SFX.error(); toast(M('toast.selectGlowSupport')); }
      return;
    }
    if (stagedAction) stagedAction = null; // 別のカードを選ぶと確認待ちは取り消し
    if (S.busy && !(S.over)) { /* inspecting allowed */ }
    S.selectedUid = (S.selectedUid === uid) ? null : uid;
    SFX.select();
    render();
    const cp = $('#contextPanel'); if (cp) cp.scrollTop = 0;
  }

  /* ============================================================
     ONLINE SYNC (host <-> guest)
     ============================================================ */
  function flipWords(s) {
    if (typeof s !== 'string') return s;
    return s.replace(/あなた|相手/g, m => (m === 'あなた' ? '相手' : 'あなた'));
  }
  function flipBanner(b) {
    return b || null;
  }
  function serCardForGuest(c) {
    // 非公開情報（ホストの手札・伏せ札、両者の山札順）はゲストへ送らない
    const hide = c.zone === 'deck' || (c.owner === 0 && (c.zone === 'hand' || c.zone === 'sup'));
    return {
      uid: c.uid, id: hide ? null : c.id, owner: c.owner, zone: c.zone,
      rested: c.rested, st: c.st, pm: c.pm, dm: c.dm, rush: c.rush, dbl: c.dbl, imm: c.imm,
      noAtk: c.noAtk, neg: c.neg, lp: c.lp, maxLp: c.maxLp, h: hide ? 1 : 0
    };
  }
  function serPlayerForGuest(p) {
    return {
      i: p.i, dk: p.dk, human: p.human, name: p.name,
      leader: serCardForGuest(p.leader), deck: p.deck.map(serCardForGuest), hand: p.hand.map(serCardForGuest),
      field: p.field.map(serCardForGuest), sup: p.sup.map(serCardForGuest), trash: p.trash.map(serCardForGuest),
      chakra: p.chakra.slice(), turnNo: p.turnNo, usedSummon: p.usedSummon, usedIno: p.usedIno,
      usedLeaderMain: p.usedLeaderMain, lock: p.lock
    };
  }
  function responseViewFor(lastItem, items) {
    let desc = null, source = null;
    if (lastItem && lastItem.kind === 'attack') {
      const tgt = lastItem.target;
      source = M('resp.sourceAttack', { card: CM(lastItem.attacker) });
      if (isLeader(tgt)) {
        desc = M('resp.descAttackLeader', { attackerWho: WM(lastItem.player), card: CM(lastItem.attacker), targetWho: WM(tgt.owner), dmg: dmgOf(lastItem.attacker) });
      } else {
        desc = M('resp.descAttackChar', { attackerWho: WM(lastItem.player), card: CM(lastItem.attacker), targetWho: WM(tgt.owner), target: CM(tgt), pow: powOf(lastItem.attacker) });
      }
    } else if (lastItem) {
      source = lastItem.card && lastItem.card.d ? CM(lastItem.card) : lastItem.short;
      desc = M('resp.descSupport', { short: lastItem.short });
    }
    const choices = [];
    for (const uid of items || []) {
      const c = findCard(uid); if (!c || !c.d.sup) continue;
      choices.push({ uid, label: M('resp.choiceLabel', { sup: SM(c), card: CM(c) }), small: M('resp.choiceSmall', { c: c.d.sup.c, timing: { TT: c.d.sup.t }, desc: supportDesc(c) }) });
    }
    return { title: M('resp.title'), desc, source, choices };
  }
  function buildResultView(viewer) {
    const win = S.winner === viewer;
    const me = S.players[viewer];
    const winMsg = me.dk === 'N' ? M('result.winNaruto') : M('result.winSasuke');
    let title, sub;
    if (S.disconnect) {
      title = win ? M('result.forfeitWin') : M('result.lose');
      sub = win ? M('result.peerLeftWin') : M('result.peerLeftLose');
    } else {
      title = win ? M('result.win') : M('result.lose');
      sub = M('result.sub', { turns: S.T, msg: win ? winMsg : M('result.tryAgain') });
    }
    const stats = [
      { n: S.T, label: M('result.stats.turns') },
      { n: S.stats.attacks, label: M('result.stats.attacks') },
      { n: S.stats.supports, label: M('result.stats.supports') },
      { n: Math.max(0, me.leader.lp), label: M('result.stats.life') }
    ];
    return { win, title, sub, stats };
  }

  function buildGuestPayload() {
    const snap = {
      seed: S.seed, active: S.active, T: S.T, phase: S.phase, over: !!S.over, winner: S.winner,
      firstPlayer: S.firstPlayer, stats: S.stats,
      arrows: S.arrows, glow: S.glow, hitUid: S.hitUid,
      players: S.players.map(serPlayerForGuest),
      result: S.resultShown ? buildResultView(1) : null
    };
    const v = {
      mode: 'wait', busy: true,
      ui: { main: S.ui.main, sub: S.ui.sub, cls: S.ui.cls || '' },
      banner: S.banner,
      arrows: S.arrows, glow: S.glow, hitUid: S.hitUid,
      cutin: flipCutin(S.lastCutin)
    };
    if (S.toastState) v.toast = S.toastState;
    if (S.over) {
      v.mode = 'over';
      v.ui = { main: M('status.ended'), sub: '', cls: '' };
      v.banner = null;
    } else if (S.phase === 'mulligan') {
      v.mode = 'mulligan';
      v.busy = true;
      v.mulligan = {
        id: S.remotePrompt && S.remotePrompt.kind === 'mulligan' ? S.remotePrompt.id : null,
        pending: !!(S.remotePrompt && S.remotePrompt.kind === 'mulligan'),
        starting: !!(S.mulligan && S.mulligan.starting)
      };
      v.banner = null;
    } else if (S.remotePrompt) {
      if (S.remotePrompt.kind === 'target') {
        v.mode = 'target';
        v.target = {
          id: S.remotePrompt.id, prompt: S.remotePrompt.prompt, optional: S.remotePrompt.optional,
          cancelable: S.remotePrompt.cancelable !== false, mandatory: S.remotePrompt.mandatory === true,
          cancelLabel: S.remotePrompt.cancelLabel || M('cancel.none'),
          allowBack: !!S.remotePrompt.allowBack, backLabel: S.remotePrompt.backLabel || M('back.label'),
          promptStage: S.remotePrompt.promptStage || '',
          candidates: S.remotePrompt.candInfo
        };
      } else if (S.remotePrompt.kind === 'response') {
        v.mode = 'response';
        v.response = Object.assign({ id: S.remotePrompt.id }, responseViewFor(S.remotePrompt.lastItem, S.remotePrompt.items));
      }
    } else if (S.remote && S.remote.active && S.active === 1 && S.phase === 'main' && !S.acting) {
      v.mode = 'main'; v.busy = false;
      const p1 = S.players[1];
      const actions = [];
      for (const c of [...p1.hand, ...p1.sup, ...p1.field, p1.leader]) {
        for (const a of getActionsFor(1, c)) actions.push({ uid: c.uid, id: a.id, cls: a.cls || '', direct: !!a.direct });
      }
      v.offer = { actions };
    } else if (S.resolving || S.phase === 'resolving') {
      v.mode = 'resolving';
      const rev = S.chain.slice().reverse();
      v.resolving = {
        index: S.resolving ? S.resolving.index : 0,
        total: S.resolving ? S.resolving.total : rev.length,
        items: rev.map((it, i) => ({
          n: it.n, short: it.short, negated: !!it.negated,
          done: S.resolving ? i < S.resolving.index - 1 : false,
          now: S.resolving ? i === S.resolving.index - 1 : false
        }))
      };
    } else if (S.acting) { v.mode = 'wait'; v.waitText = 'oppActing'; }
    else if (S.active === 0) { v.mode = 'wait'; v.waitText = 'oppTurn'; }
    return { t: 'state', snap, view: v };
  }

  function broadcastNow() {
    if (!S || S.online !== 'host' || !NCNet) return;
    if (bcastTimer) { clearTimeout(bcastTimer); bcastTimer = null; }
    bcastAgain = false;
    try { NCNet.send(buildGuestPayload()); } catch (e) { console.error('[broadcast]', e); }
  }
  function scheduleBroadcast() {
    if (!S || S.online !== 'host' || !NCNet) return;
    if (bcastTimer) { bcastAgain = true; return; }
    broadcastNow();
    bcastTimer = setTimeout(() => { bcastTimer = null; if (bcastAgain) { bcastAgain = false; broadcastNow(); } }, 60);
  }
  function sendToHost(obj) { if (NCNet && S && S.online === 'guest') NCNet.send(obj); }

  function sendGuestAction(uid, id) {
    if (!S || S.online !== 'guest' || !S.view || S.view.mode !== 'main') return;
    SFX.click();
    S.busy = true;
    render();
    sendToHost({ t: 'act', uid, id });
  }

  function applyGuestSnapshot(msg) {
    const snap = msg.snap, v = msg.view;
    if (!snap || !v) return;
    const prevSel = S ? S.selectedUid : null;
    const prevTargetPending = (S && S.targetMode) ? { id: S.targetMode.viewId, uid: S.targetMode.pendingUid } : null;
    const prevRespPending = (S && S.response) ? { id: S.response.viewId, uid: S.response.pendingUid } : null;
    const prevSig = S ? { arrows: JSON.stringify(S.arrows || []), hit: S.hitUid } : null;
    const mkP = (ps, idx) => {
      const buildC = c => {
        const def = c.id != null && CARDS[c.id] ? CARDS[c.id] : HIDDEN_DEF;
        return {
          uid: c.uid, id: c.id != null ? c.id : '_hidden', d: def, owner: idx, zone: c.zone,
          rested: !!c.rested, st: c.st, pm: c.pm || 0, dm: c.dm || 0, rush: !!c.rush, dbl: !!c.dbl,
          imm: !!c.imm, noAtk: c.noAtk, neg: !!c.neg, lp: c.lp, maxLp: c.maxLp, hidden: !!c.h
        };
      };
      return {
        i: idx, dk: ps.dk, human: idx === 0, name: idx === 0 ? I.t('player.you') : I.t('player.opp'),
        leader: buildC(ps.leader), deck: ps.deck.map(buildC), hand: ps.hand.map(buildC), field: ps.field.map(buildC),
        sup: ps.sup.map(buildC), trash: ps.trash.map(buildC), chakra: ps.chakra.slice(),
        turnNo: ps.turnNo, usedSummon: !!ps.usedSummon, usedIno: !!ps.usedIno, usedLeaderMain: !!ps.usedLeaderMain, lock: ps.lock
      };
    };
    const p0 = mkP(snap.players[1], 0); // ホスト側 player[1]（自分）を players[0] へ
    const p1 = mkP(snap.players[0], 1);
    const myActive = 1 - snap.active;
    const phase = v.mode === 'main' ? 'main' : (v.mode === 'resolving' ? 'resolving' : (v.mode === 'response' ? 'response' : (v.mode === 'mulligan' ? 'mulligan' : 'attack')));
    const newS = {
      config: { speed: config.speed }, online: 'guest', seed: snap.seed,
      players: [p0, p1], active: myActive, T: snap.T, phase,
      over: !!snap.over, winner: snap.winner == null ? null : 1 - snap.winner,
      firstPlayer: snap.firstPlayer == null ? 0 : 1 - snap.firstPlayer,
      stats: snap.stats || { summons: 0, attacks: 0, supports: 0 },
      chain: [],
      resolving: (v.mode === 'resolving' && v.resolving) ? { index: v.resolving.index, total: v.resolving.total, item: { card: null }, viewItems: v.resolving.items } : null,
      response: null, targetMode: null,
      busy: !!v.busy, selectedUid: prevSel,
      banner: v.banner || null,
      arrows: v.arrows || [], glow: v.glow || null, hitUid: v.hitUid || null,
      ui: v.ui || { main: M('status.yourTurn'), sub: M('status.main'), cls: '' },
      log: [], view: v, resultShown: S ? !!S.resultShown : false, ripples: []
    };
    if (v.mode === 'target' && v.target) {
      const labels = {};
      for (const c of v.target.candidates || []) labels[c.uid] = { label: FQ(c.label), small: FQ(c.small) };
      const candUids = (v.target.candidates || []).map(c => c.uid);
      const keepPending = (prevTargetPending && prevTargetPending.id === v.target.id && candUids.includes(prevTargetPending.uid)) ? prevTargetPending.uid : null;
      const cancelable = v.target.cancelable != null ? !!v.target.cancelable : !!v.target.optional;
      newS.targetMode = {
        viewId: v.target.id, prompt: FQ(v.target.prompt), promptMsg: v.target.prompt, candidates: candUids, optional: !!v.target.optional,
        cancelable, mandatory: v.target.mandatory != null ? !!v.target.mandatory : !cancelable,
        cancelLabel: FQ(v.target.cancelLabel || (v.target.optional ? M('cancel.none') : M('cancel.cannot'))),
        allowBack: !!v.target.allowBack, backLabel: FQ(v.target.backLabel || M('back.label')),
        promptStage: v.target.promptStage || '',
        labels, pendingUid: keepPending,
        resolve: c => {
          if (!S || !S.targetMode) return;
          S.targetMode = null; S.busy = true; render();
          if (c === BACK_SENTINEL) sendToHost({ t: 'target', id: v.target.id, back: true });
          else sendToHost({ t: 'target', id: v.target.id, uid: c ? c.uid : null });
        }
      };
    }
    if (v.mode === 'response' && v.response) {
      const items = (v.response.choices || []).map(c => c.uid);
      const keepPending = (prevRespPending && prevRespPending.id === v.response.id && items.includes(prevRespPending.uid)) ? prevRespPending.uid : null;
      newS.response = {
        viewId: v.response.id, player: 0, items, lastItem: null, viewData: v.response, pendingUid: keepPending,
        resolve: c => {
          if (!S || !S.response) return;
          S.response = null; S.busy = true; render();
          sendToHost({ t: 'response', id: v.response.id, uid: c ? c.uid : null });
        }
      };
    }
    if (v.mode !== 'main') stagedAction = null;
    S = newS;
    // ゲスト側のカットイン演出・波紋（ホストから届いたイベントを再生）
    if (v.cutin && v.cutin.seq > lastGuestCutinSeq) {
      lastGuestCutinSeq = v.cutin.seq;
      if (v.mode === 'response') hideCutin(); else displayCutin(v.cutin);
    }
    if (v.mode === 'response') hideCutin();
    if (prevSig) {
      const newSig = JSON.stringify(S.arrows || []);
      if (newSig !== prevSig.arrows && S.arrows && S.arrows[0]) pulseTarget(S.arrows[0].toUid, 'purple');
      if (S.hitUid && S.hitUid !== prevSig.hit) pulseTarget(S.hitUid, 'red');
    }
    if (v.mode === 'over') closeModal();
    if (v.toast && v.toast.seq > lastGuestToastSeq) { lastGuestToastSeq = v.toast.seq; toast(v.toast.text, false, { flip: true, online: true }); }
    if ($('#home') && !$('#home').classList.contains('hidden')) showGameScreen();
    if ($('#matchBackdrop') && !$('#matchBackdrop').classList.contains('hidden')) $('#matchBackdrop').classList.add('hidden');
    if (!$('#game').classList.contains('hidden')) updateNetBadge();
    // 相手（ホスト）の操作待ちの間だけ見守りタイマーをリセット
    if (S.over) stopOppWatchdog();
    else if (v.mode === 'mulligan') {
      if (v.mulligan && v.mulligan.pending) stopOppWatchdog(); else startOppWatchdog('host_turn');
    }
    else if (v.mode === 'wait' || v.mode === 'resolving') startOppWatchdog('host_turn');
    else stopOppWatchdog();
    const rv = v.result || snap.result;
    if (rv && !S.resultShown) { S.resultShown = true; showResultView(rv); }
    render();
  }

  function onGuestMsg(data) {
    if (!data || typeof data !== 'object') return;
    if (!S || S.online !== 'host') return;
    if (data.t === 'act') {
      if (S.over || S.active !== 1 || S.phase !== 'main' || S.acting || !(S.remote && S.remote.active)) return;
      const card = findCard(data.uid);
      if (!card || card.owner !== 1) { broadcastNow(); return; }
      const a = getActionsFor(1, card).find(x => x.id === data.id) || (data.label ? getActionsFor(1, card).find(x => flipWords(x.label) === data.label) : null);
      if (!a) { broadcastNow(); return; }
      SFX.click();
      stopOppWatchdog();
      Promise.resolve(a.run()).then(() => {
        if (S && !S.over && S.remote && S.remote.active && S.active === 1 && S.phase === 'main' && !S.acting) startOppWatchdog('guest_turn');
      });
      return;
    }
    if (data.t === 'endTurn') {
      if (S.over || S.active !== 1 || S.phase !== 'main' || S.acting || !(S.remote && S.remote.active)) return;
      SFX.click();
      stopOppWatchdog();
      runMainAction(1, async () => { await endTurn(); }).then(() => {
        if (S && S.remote && S.remote.done) { const f = S.remote.done; S.remote.done = null; S.remote.active = false; f(); }
      });
      return;
    }
    if (data.t === 'target') {
      const rp = S.remotePrompt;
      if (!rp || rp.kind !== 'target' || rp.id !== data.id) { broadcastNow(); return; }
      if (data.back) { if (rp.allowBack) rp.resolve(BACK_SENTINEL); else broadcastNow(); return; }
      if (data.uid == null) { if (rp.optional) rp.resolve(null); else broadcastNow(); return; }
      if (!rp.candidates.includes(data.uid)) { broadcastNow(); return; }
      rp.resolve(findCard(data.uid));
      return;
    }
    if (data.t === 'response') {
      const rp = S.remotePrompt;
      if (!rp || rp.kind !== 'response' || rp.id !== data.id) { broadcastNow(); return; }
      if (data.uid == null) { rp.resolve(null); return; }
      if (!rp.items.includes(data.uid)) { broadcastNow(); return; }
      rp.resolve(findCard(data.uid));
      return;
    }
    if (data.t === 'mulligan') {
      const rp = S.remotePrompt;
      if (!rp || rp.kind !== 'mulligan' || rp.id !== data.id) { broadcastNow(); return; }
      if (S.mulligan) { S.mulligan.decided[1] = true; S.mulligan.redraw[1] = !data.keep; }
      rp.resolve(!!data.keep);
      return;
    }
  }

  /* ---------------- opponent watchdog (timeouts) ---------------- */
  let oppWatchdog = null;
  function startOppWatchdog(kind) {
    if (!S || !S.online) return;
    stopOppWatchdog();
    if (S.over) return;
    oppWatchdog = setTimeout(() => { oppWatchdog = null; onOppTimeout(kind); }, NET_TIMEOUT_MS);
  }
  function stopOppWatchdog() { if (oppWatchdog) { clearTimeout(oppWatchdog); oppWatchdog = null; } }
  function onOppTimeout(kind) {
    if (!S || S.over) return;
    if (S.online === 'host') {
      if (kind === 'guest_turn' && !(S.remote && S.remote.active && S.active === 1 && S.phase === 'main')) return;
      if ((kind === 'guest_response' || kind === 'guest_target') && !S.remotePrompt) return;
      if (kind === 'guest_mulligan' && !(S.remotePrompt && S.remotePrompt.kind === 'mulligan')) return;
    } else {
      if (kind === 'host_turn' && S.view && S.view.mode !== 'wait' && S.view.mode !== 'resolving' && S.view.mode !== 'mulligan') return;
      if (kind === 'host_turn' && S.view && S.view.mode === 'mulligan' && S.view.mulligan && S.view.mulligan.pending) return;
    }
    const secs = Math.round(NET_TIMEOUT_MS / 1000);
    openModal(T('modal.noResponseTitle'), `
      <p style="font-size:14px; font-weight:700; color:var(--navy); margin:0 0 6px">${esc(kind === 'host_turn' ? T('modal.noResponseHostTurn') : T('modal.noResponseGuest'))}</p>
      <p>${esc(T('modal.noResponseDetail', { secs }))}</p>
      <div class="act-btns">
        <button class="act-btn blue" data-net-wait="1"><span>${esc(T('modal.waitMore'))}</span><small>${esc(T('modal.waitMoreSmall'))}</small></button>
        ${S.online === 'host' ? `<button class="act-btn" data-net-forfeit="1"><span>${esc(T('modal.forfeit'))}</span></button>` : ''}
        <button class="act-btn ghost" data-net-leave="1"><span>${esc(T('modal.leave'))}</span></button>
      </div>`);
  }

  function onPeerLeft() {
    stopOppWatchdog();
    if (matchState === 'searching') { matchFail(T('match.errInterrupted')); return; }
    if (!S || !S.online || S.over) return;
    S.over = true; S.phase = 'over'; S.winner = 0; S.disconnect = true;
    abortMulliganPrompts();
    log(T('log.peerLeft'));
    if (S.online === 'host') {
      broadcastNow();
      showResult();
    } else {
      S.resultShown = true;
      showResultView(buildResultView(0));
      render();
    }
  }

  function leaveOnline() {
    stopOppWatchdog();
    if (bcastTimer) { clearTimeout(bcastTimer); bcastTimer = null; }
    if (NCNet && S && S.online) { try { NCNet.leave(); } catch (e) { /* ignore */ } }
    netSession = { role: null, seed: 0, opponentDeck: null };
  }

  function updateNetBadge() {
    const nb = $('#netBadge'); if (!nb) return;
    if (S && S.online) {
      nb.classList.remove('hidden');
      nb.textContent = T('net.onlineBadge', { seed: S.seed, role: T(S.online === 'host' ? 'role.host' : 'role.guest') });
    } else nb.classList.add('hidden');
  }

  function showResultView(rv) {
    const rc = $('#resultCard');
    rc.classList.toggle('lose', !rv.win);
    $('#resultTitle').textContent = FQ(rv.title);
    $('#resultSub').textContent = FQ(rv.sub);
    const stats = rv.stats || [];
    $('#resultStats').innerHTML = stats.length
      ? stats.map(x => `<div><b>${esc(x.n)}</b>${esc(FQ(x.label))}</div>`).join('')
      : '';
    const again = $('#resultAgain span');
    if (again) again.textContent = T(S && S.online ? 'result.againOnline' : 'result.again');
    $('#resultBackdrop').classList.remove('hidden');
  }

  /* ---------------- matchmaking UI ---------------- */
  let matchState = 'idle'; // idle | searching | found | playing
  let matchTimer = null, matchStartAt = 0;
  function fmtElapsed(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + pad2(s % 60); }
  function openMatchOverlay() {
    const card = $('#matchCard'); if (!card) return;
    card.classList.remove('found', 'error');
    $('#matchTitle').textContent = T('match.searching');
    $('#matchText').textContent = T('match.searchText');
    $('#matchDeck').textContent = I.deck(config.deck, 'name') + '（' + I.deck(config.deck, 'color') + '）';
    $('#matchElapsed').textContent = '0:00';
    $('#matchCancel').classList.remove('hidden');
    $('#matchBackdrop').classList.remove('hidden');
  }
  function closeMatchOverlay() {
    const el = $('#matchBackdrop'); if (el) el.classList.add('hidden');
    if (matchTimer) { clearInterval(matchTimer); matchTimer = null; }
    if (matchState === 'searching' || matchState === 'found') matchState = 'idle';
  }
  function matchFail(text) {
    if (matchTimer) { clearInterval(matchTimer); matchTimer = null; }
    matchState = 'idle';
    const el = $('#matchBackdrop'); if (el) el.classList.add('hidden');
    openModal(T('modal.commError'), `<p style="font-weight:700; color:var(--navy)">${esc(text)}</p><p>${esc(T('modal.cpuStill'))}</p><div class="act-btns"><button class="act-btn blue" data-net-ok="1"><span>OK</span></button></div>`);
  }
  function startMatchmaking() {
    if (!NCNet) { matchFail(T('match.errNoNet')); return; }
    if (matchState === 'searching' || matchState === 'found') return;
    SFX.click();
    matchState = 'searching';
    openMatchOverlay();
    matchStartAt = Date.now();
    if (matchTimer) clearInterval(matchTimer);
    matchTimer = setInterval(() => { const el = $('#matchElapsed'); if (el) el.textContent = fmtElapsed(Date.now() - matchStartAt); }, 500);
    NCNet.queue(config.deck).catch(() => {
      if (matchState === 'searching') matchFail(T('match.errConnect'));
    });
  }
  function cancelMatchmaking() {
    if (NCNet) { try { NCNet.cancel(); } catch (e) { /* ignore */ } }
    closeMatchOverlay();
  }

  function setupNet() {
    if (!NCNet) return;
    NCNet.on('queued', () => { if (matchState === 'searching') matchState = 'searching'; });
    NCNet.on('matched', (msg) => {
      if (matchTimer) { clearInterval(matchTimer); matchTimer = null; }
      netSession = { role: msg.role, seed: msg.seed, opponentDeck: msg.opponentDeck };
      matchState = 'found';
      const card = $('#matchCard'); if (card) card.classList.add('found');
      $('#matchTitle').textContent = T('match.found');
      $('#matchText').textContent = T('match.foundText', { deck: I.deck(msg.opponentDeck, 'name'), color: I.deck(msg.opponentDeck, 'color'), seed: msg.seed });
      const el = $('#matchElapsed'); if (el) el.textContent = fmtElapsed(Date.now() - matchStartAt);
      const cb = $('#matchCancel'); if (cb) cb.classList.add('hidden');
      setTimeout(() => {
        if (matchState !== 'found') return;
        matchState = 'playing';
        const bd = $('#matchBackdrop'); if (bd) bd.classList.add('hidden');
        startOnlineGame(msg);
      }, 750);
    });
    NCNet.on('relay', (data) => {
      if (!data || typeof data !== 'object') return;
      if (netSession.role === 'guest') { if (data.t === 'state') applyGuestSnapshot(data); }
      else if (netSession.role === 'host') onGuestMsg(data);
    });
    NCNet.on('peer_left', () => onPeerLeft());
    NCNet.on('close', () => {
      if (matchState === 'searching') matchFail(T('match.errDisconnect'));
      else if (S && S.online && !S.over) onPeerLeft();
    });
    NCNet.on('error', (m) => { if (matchState === 'searching') matchFail(T('match.errServer', { msg: m })); });
  }

  /* ============================================================
     CPU AI
     ============================================================ */
  function cpuPickSummon(p, chars) {
    const defIds = ['hinata', 'jiraiya', 'orochimaru', 'sakura', 'kakashi', 'shisui', 'naruto', 'sasuke'];
    let best = chars[0], bs = -1e9;
    for (const c of chars) {
      const s = c.d.pow + (c.d.sup ? 0 : 6) - (defIds.includes(c.id) ? 5 : 0);
      if (s > bs) { bs = s; best = c; }
    }
    return best;
  }
  function cpuPickResponse(pi, usable, lastItem) {
    const p = S.players[pi];
    const find = id => usable.find(c => c.id === id);
    if (lastItem.kind === 'support') {
      const src = lastItem.card.id;
      const dangerous = ['hinata', 'jiraiya', 'orochimaru', 'sakura', 'shikamaru', 'karin'].includes(src) ||
        (['naruto', 'sasuke'].includes(src) && sumScore(p) >= sumScore(S.players[1 - pi]));
      if (!dangerous) return null;
      return find('shisui') || (p.leader.lp > 3 ? find('kakashi') : null);
    }
    const att = lastItem.attacker, target = lastItem.target;
    const isCharAtt = !isLeader(att), isLeaderTarget = isLeader(target);
    const dmg = isLeaderTarget ? dmgOf(att) : (powOf(att) >= hpOf(target) ? scoreFor(pi, target) / 4 : 0);
    if (dmg <= 0 && (!isCharAtt || !isEX(att))) return null;
    if (isCharAtt && !protectedFrom(att, pi)) {
      if (!isEX(att) && find('hinata')) return find('hinata');
      if (chakraAvail(p) >= 2 && (find('jiraiya') || find('orochimaru'))) return find('jiraiya') || find('orochimaru');
      if (find('sakura') && (isEX(att) || powOf(att) >= 7 || (isLeaderTarget && dmg >= 2))) return find('sakura');
    }
    if (find('shikamaru') && (dmg >= 2 || p.leader.lp <= 6 || !isLeaderTarget)) return find('shikamaru');
    if (find('karin') && isLeaderTarget && (p.leader.lp <= 9 || p.field.length < 2)) return find('karin');
    return null;
  }

  async function cpuTurn() {
    const p = S.players[1], hum = S.players[0];
    S.phase = 'main'; S.busy = true; S.selectedUid = null;
    setStatus(M('status.oppTurn'), M('status.auto'), 'cpu');
    S.banner = { badge: '', badgeClass: '', kicker: M('banner.cpuKicker'), title: M('banner.cpuTitle'), desc: M('banner.cpuDesc'), thumbId: p.leader.id, chain: null, kind: 'cpu', cutin: false };
    render(); await wait(850);
    if (S.over) return;

    // 1. recovery
    if (canRecover(p) && chakraAvail(p) <= 2) await cpuRecover(p);
    // 2. sasuke leader draw
    if (p.dk === 'S' && !p.usedLeaderMain && p.deck.length && p.hand.length) await cpuSasukeDraw(p);
    // 3. summon
    if (!p.usedSummon && p.field.length < 5) {
      const chars = p.hand.filter(c => c.d.type === 'char');
      if (chars.length) {
        const pick = cpuPickSummon(p, chars);
        p.usedSummon = true; takeCard(p, pick); S.banner = null;
        await doSummon(1, pick, { label: M('log.summonReasonDefault'), text: M('log.summonReasonEntry') });
        if (S.over) return;
      }
    }
    // 4. leader +3 for EX setup
    if (p.dk === 'N' && chakraAvail(p) >= 1 && !p.usedLeaderMain && p.hand.some(c => c.id === 'exnaruto' || c.id === 'bunta') && !p.field.some(c => powOf(c) >= 10)) {
      const cand = p.field.filter(c => powOf(c) + 3 >= 10).sort((a, b) => powOf(b) - powOf(a))[0];
      if (cand) {
        spendChakra(p, 1); cand.pm += 3; p.usedLeaderMain = true;
        log(T('log.leaderBuff', { who: pn(p), card: cname(cand), pow: powOf(cand) })); toast(M('toast.cpuPow3'));
        render(); await wait(550);
      }
    }
    // 5. EX
    for (const ex of p.hand.filter(c => c.d.type === 'ex').sort((a, b) => b.d.pow - a.d.pow)) {
      if (S.over) break;
      if (!p.hand.includes(ex)) continue;
      if (ex.id === 'manda' && p.field.some(c => !isEX(c) && scoreFor(1, c) >= 9)) continue;
      if (canEX(p, ex).ok) await cpuEX(p, ex);
      await wait(250);
    }
    if (S.over) return;
    // 6. ino
    if (inoReady(p)) { applyIno(p); render(); await wait(500); }
    // 7. set supports
    const plainChars = p.hand.filter(c => c.d.type === 'char' && !c.d.sup).length;
    for (const c of p.hand.filter(c => c.d.sup)) {
      if (p.sup.length >= 5) break;
      if (plainChars === 0 && p.hand.filter(x => x.d.type === 'char').length <= 1) break;
      takeCard(p, c); c.zone = 'sup'; p.sup.push(c);
      log(T('log.setSupport', { who: pn(p), card: cname(c), sup: I.supName(c.d) }));
      render(); await wait(320);
    }
    // 8. myMain ninjutsu
    const mm = p.sup.find(c => c.d.sup.t === 'myMain' && chakraAvail(p) >= c.d.sup.c);
    if (mm) {
      const oppScore = hum.field.reduce((a, c) => a + scoreFor(1, c), 0), myScore = p.field.reduce((a, c) => a + scoreFor(1, c), 0);
      if (hum.field.length >= 2 && oppScore - myScore >= 12) { await activateSupportFromMain(1, mm); S.phase = 'main'; S.active = 1; setStatus(M('status.oppTurn'), M('status.auto'), 'cpu'); render(); }
    }
    if (S.over) return;
    // 9. attacks
    for (let loop = 0; loop < 8; loop++) {
      if (S.over) break;
      S.phase = 'main'; S.active = 1; S.banner = null;
      const ready = [...p.field.filter(c => canAttack(c)).sort((a, b) => powOf(b) - powOf(a)), ...(canAttack(p.leader) ? [p.leader] : [])];
      if (!ready.length) break;
      const att = ready[0];
      if (p.dk === 'N' && chakraAvail(p) >= 1 && !p.usedLeaderMain && !isLeader(att) && hum.field.some(c => c.rested && powOf(att) < hpOf(c) && powOf(att) + 3 >= hpOf(c) && scoreFor(1, c) >= 8)) {
        spendChakra(p, 1); att.pm += 3; p.usedLeaderMain = true;
        log(T('log.leaderBuff', { who: pn(p), card: cname(att), pow: powOf(att) }));
        render(); await wait(450);
      }
      const targets = hum.field.filter(c => c.rested && powOf(att) >= hpOf(c)).sort((a, b) => scoreFor(1, b) - scoreFor(1, a));
      let target;
      if (targets.length && (isEX(targets[0]) || powOf(targets[0]) >= 7 || hum.leader.lp > 12)) target = targets[0]; else target = hum.leader;
      await declareAttack(1, att, target);
      if (S.over) break;
      S.phase = 'main'; S.active = 1; setStatus(M('status.oppTurn'), M('status.auto'), 'cpu'); render();
      await wait(350);
    }
    if (S.over) return;
    // 10. late recovery
    if (canRecover(p) && chakraAvail(p) <= 3) await cpuRecover(p);
    if (S.over) return;
    await endTurn();
  }

  async function cpuRecover(p) {
    p.leader.rested = true; flipChakra(p); SFX.heal();
    log(T('log.recover', { who: pn(p) })); toast(M('toast.cpuRecover'));
    render(); await wait(550);
  }
  async function cpuSasukeDraw(p) {
    p.usedLeaderMain = true;
    drawCards(p, 1);
    if (S.over || !p.hand.length) return;
    const worst = p.hand.reduce((a, c) => {
      const s = isEX(c) ? (flagEX(p, c) ? 99 : 4) : (c.d.pow + (c.d.sup ? 3 : 0));
      return s < a.s ? { c, s } : a;
    }, { c: null, s: 1e9 }).c;
    if (worst) { p.hand.splice(p.hand.indexOf(worst), 1); worst.zone = 'deck'; p.deck.unshift(worst); log(T('log.sasukeDraw', { who: pn(p), card: cname(worst) })); }
    render(); await wait(450);
  }
  async function cpuEX(p, ex) {
    const picks = [];
    if (ex.id === 'bunta' || ex.id === 'exnaruto') {
      const a = exSacrificeCandidates(p, ex).sort((x, y) => scoreFor(1, x) - scoreFor(1, y));
      if (a[0]) picks.push(a[0]);
    }
    if (ex.id === 'exsasuke') {
      const a = exSacrificeCandidates(p, ex).sort((x, y) => scoreFor(1, x) - scoreFor(1, y));
      if (a[0]) picks.push(a[0]);
    }
    if (ex.id === 'exnaruto' || ex.id === 'exsasuke' || ex.id === 'manda') {
      const a = p.field.filter(c => !picks.includes(c)).sort((x, y) => scoreFor(1, x) - scoreFor(1, y));
      if (a[0]) picks.push(a[0]);
    }
    if (!picks.length) return;
    toast(M('toast.exSummon', { card: CM(ex) })); SFX.summon();
    await payEX(p, ex, picks);
    await wait(450);
  }

  /* ============================================================
     CUT-IN / RIPPLE / POPUP / GUIDE (演出・補助UI)
     ============================================================ */
  function cutinDataForSupport(pi, card) {
    const sup = card.d.sup || {};
    return {
      cardId: card.id, technique: SM(card), sub: CM(card),
      chakra: sup.c || 0, dmg: 0, side: pi === 0 ? 'my' : 'opp', kind: 'support'
    };
  }
  function cutinDataForAttack(pi, attacker, target) {
    return {
      cardId: attacker.id, technique: M('cutin.techniqueAttack', { card: CM(attacker) }),
      sub: isLeader(target) ? M('cutin.toLeader', { who: WM(target.owner) }) : M('cutin.toCard', { card: CM(target) }),
      chakra: 0, dmg: dmgOf(attacker), side: pi === 0 ? 'my' : 'opp', kind: 'attack'
    };
  }
  function flipCutin(d) {
    if (!d) return null;
    return Object.assign({}, d, {
      side: d.side === 'my' ? 'opp' : 'my'
    });
  }
  function emitCutin(data) {
    if (!S || S.over || !data) return;
    const d = Object.assign({}, data, { seq: ++cutinSeq });
    S.lastCutin = d;
    displayCutin(d);
  }
  function displayCutin(d) {
    const layer = $('#cutinLayer'); if (!layer || !d) return;
    if (config.cutin === false) return;
    if (S && S.over) return;
    const card = CARDS[d.cardId];
    const img = $('#cutinImg');
    if (img) { img.src = IMG + (card ? card.img : SUPPORT_IMG.cardBack); img.alt = d.sub || ''; }
    const who = d.side === 'my' ? T('who.you') : T((S && S.online) ? 'who.opp' : 'who.cpu');
    const kicker = T(d.kind === 'attack' ? 'cutin.kickerAttack' : 'cutin.kickerCutin', { who });
    $('#cutinKicker').innerHTML = `<span class="cutin-bars">||</span>${esc(kicker)}`;
    $('#cutinName').textContent = F(d.technique) || '';
    $('#cutinSub').textContent = F(d.sub) || '';
    const chEl = $('#cutinChakra');
    if (d.chakra > 0) {
      chEl.className = 'cutin-chakra cost';
      chEl.innerHTML = `<span class="cc-label">${esc(T('cutin.chakra'))}</span><span class="cc-diamonds">${'<i></i>'.repeat(Math.max(1, Math.min(5, d.chakra)))}</span><b>-${d.chakra}</b>`;
    } else if (d.dmg > 0) {
      chEl.className = 'cutin-chakra dmg';
      chEl.innerHTML = `<span class="cc-label">DAMAGE</span><b>${d.dmg}</b>`;
    } else { chEl.className = 'cutin-chakra'; chEl.innerHTML = ''; }
    layer.dataset.side = d.side === 'my' ? 'my' : 'opp';
    layer.dataset.kind = d.kind || 'support';
    const fast = !!(pace.fast || (S && S.config && S.config.speed && S.config.speed < 0.6));
    layer.classList.toggle('fast', fast);
    layer.classList.remove('hidden');
    layer.classList.remove('show');
    void layer.offsetWidth; // アニメーションを最初から再生
    layer.classList.add('show');
    layer.setAttribute('aria-hidden', 'false');
    SFX.cutin();
    if (cutinTimer) clearTimeout(cutinTimer);
    cutinTimer = setTimeout(hideCutin, fast ? 640 : 1220);
  }
  function hideCutin() {
    if (cutinTimer) { clearTimeout(cutinTimer); cutinTimer = null; }
    const layer = $('#cutinLayer'); if (!layer) return;
    layer.classList.remove('show');
    layer.setAttribute('aria-hidden', 'true');
    setTimeout(() => {
      if (layer && !layer.classList.contains('show')) layer.classList.add('hidden');
    }, 230);
  }

  /* 盤面上の波紋・軌跡エフェクト */
  function pulseTarget(uid, color) {
    if (!S || !uid) return;
    if (!S.ripples) S.ripples = [];
    const id = ++rippleSeq;
    S.ripples.push({ id, uid, color: color || 'blue' });
    if (S.ripples.length > 8) S.ripples.shift();
    const st = S;
    requestAnimationFrame(renderRipples);
    setTimeout(() => {
      if (st && st.ripples) { st.ripples = st.ripples.filter(r => r.id !== id); if (S === st) requestAnimationFrame(renderRipples); }
    }, 1500);
  }
  function renderRipples() {
    const layer = $('#rippleLayer'), stage = $('#boardStage');
    if (!layer || !stage) return;
    if (!S || !S.ripples || !S.ripples.length) { layer.innerHTML = ''; return; }
    const sr = stage.getBoundingClientRect();
    let html = '';
    for (const r of S.ripples) {
      const el = document.querySelector(`[data-uid="${r.uid}"]`);
      if (!el) continue;
      const er = el.getBoundingClientRect();
      if (!er.width) continue;
      const x = er.left + er.width / 2 - sr.left;
      const y = er.top + er.height / 2 - sr.top;
      const size = Math.round(Math.max(118, Math.max(er.width, er.height) * 2.35));
      html += `<div class="ripple ${r.color || 'blue'}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${size}px;height:${size}px"><i></i><i></i><i></i><b></b></div>`;
    }
    layer.innerHTML = html;
  }

  /* 盤面上の発動ポップアップ（応答 / 伏せ札発動） */
  function responsePopupContext() {
    if (!S || S.over) return null;
    if (S.response && S.response.player === 0) {
      const items = (S.response.items || []).slice();
      if (!items.length) return null;
      const uid = items.includes(S.response.pendingUid) ? S.response.pendingUid : (items.includes(S.selectedUid) ? S.selectedUid : (items.includes(popupPickUid) ? popupPickUid : items[0]));
      popupPickUid = uid;
      const c = findCard(uid); if (!c) return null;
      let label = c.d.sup ? I.supName(c.d) : cname(c);
      let desc = supportDesc(c);
      let cost = c.d.sup ? c.d.sup.c : 0;
      return { mode: 'response', uid, card: c, name: label, desc, cost: cost || 1, items, index: items.indexOf(uid) };
    }
    if (S.active === 0 && S.phase === 'main' && !S.busy && S.selectedUid) {
      const c = findCard(S.selectedUid);
      if (c && c.owner === 0 && c.zone === 'sup' && c.d.sup && canActivateSupport(0, c, null)) {
        return { mode: 'main', uid: c.uid, card: c, name: I.supName(c.d), desc: supportDesc(c), cost: c.d.sup.c, items: [c.uid], index: 0 };
      }
    }
    return null;
  }
  function renderBoardPopup() {
    const el = $('#boardPopup'); if (!el) return;
    const ctx = responsePopupContext();
    if (!ctx) { el.classList.add('hidden'); el.dataset.popCard = ''; popupPickUid = null; return; }
    const wasHidden = el.classList.contains('hidden');
    el.classList.remove('hidden');
    el.dataset.popCard = String(ctx.uid);
    el.dataset.mode = ctx.mode;
    $('#bpThumb').src = cardImg(ctx.card);
    $('#bpName').textContent = ctx.name;
    $('#bpDesc').textContent = FQ(ctx.desc) || '';
    const btnA = $('#bpActivate');
    const armed = (ctx.mode === 'response' && S.response && S.response.pendingUid === ctx.uid);
    btnA.innerHTML = `<span>${esc(armed ? T('bp.activateConfirm') : T('bp.activate'))}</span><i>♦${ctx.cost}</i>`;
    btnA.classList.toggle('armed', !!armed);
    btnA.dataset.popUid = String(ctx.uid);
    $('#bpPass').classList.toggle('hidden', ctx.mode !== 'response');
    $('#bpInspect').dataset.popUid = String(ctx.uid);
    const pager = $('#bpPager');
    if (ctx.items.length > 1) {
      pager.classList.remove('hidden');
      pager.innerHTML = ctx.items.map((u, i) => `<button type="button" class="bp-dot ${i === ctx.index ? 'on' : ''}" data-pop-pick="${u}" aria-label="${esc(T('bp.pageAria', { n: i + 1 }))}"></button>`).join('') + `<span class="bp-count">${ctx.index + 1}/${ctx.items.length}</span>`;
    } else { pager.classList.add('hidden'); pager.innerHTML = ''; }
    if (wasHidden) { requestAnimationFrame(positionBoardPopup); SFX.popup(); }
    else requestAnimationFrame(positionBoardPopup);
  }
  function positionBoardPopup() {
    const el = $('#boardPopup'), stage = $('#boardStage');
    if (!el || !stage || el.classList.contains('hidden')) return;
    const uid = el.dataset.popCard;
    const anchor = document.querySelector(`.supcard[data-uid="${uid}"]`) || document.querySelector(`[data-uid="${uid}"]`);
    const sr = stage.getBoundingClientRect();
    const er = anchor ? anchor.getBoundingClientRect() : null;
    const pw = el.offsetWidth || 280, ph = el.offsetHeight || 96;
    let left, top, below = false;
    if (er && er.width > 0) {
      left = er.left + er.width / 2 - sr.left - pw / 2;
      top = er.top - sr.top - ph - 14;
      if (top < 6) { top = er.bottom - sr.top + 14; below = true; }
    } else { left = sr.width / 2 - pw / 2; top = sr.height * 0.42; }
    left = Math.max(8, Math.min(Math.max(8, sr.width - pw - 8), left));
    const viewLeft = left + sr.left;
    if (viewLeft < 8) left += 8 - viewLeft;
    if (viewLeft + pw > window.innerWidth - 8) left -= (viewLeft + pw - (window.innerWidth - 8));
    top = Math.max(4, Math.min(Math.max(4, sr.height - ph - 4), top));
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
    el.classList.toggle('below', below);
    if (er && er.width > 0) {
      const ax = er.left + er.width / 2 - sr.left;
      const arrowX = Math.max(20, Math.min(pw - 20, ax - left));
      el.style.setProperty('--arrow-x', Math.round(arrowX) + 'px');
    } else { el.style.setProperty('--arrow-x', '50%'); }
  }
  function popupActivate(uid) {
    if (!S) return;
    const c = findCard(uid); if (!c) return;
    if (S.response && S.response.player === 0 && S.response.items.includes(uid)) {
      // 1回目は選択（確認バー表示）、同じカードで「発動を確定」を押すと発動する
      if (S.response.pendingUid === uid) confirmResponsePick(uid);
      else armResponse(uid);
      return;
    }
    if (S.active === 0 && S.phase === 'main' && !S.busy && !S.over) {
      const act = getActions(c).find(a => a.id === 'activate');
      if (act) handleActionClick(act);
    }
  }

  /* 右下「わりこめるよ」ガイドパネル */
  function getResponseSourceText() {
    if (!S || !S.response) return '';
    if (S.response.viewData) return FQ(S.response.viewData.source || M('ip.oppEffect'));
    const li = S.response.lastItem; if (!li) return '';
    if (li.kind === 'attack') return FQ(M('resp.sourceAttack', { card: CM(li.attacker) }));
    return li.card && li.card.d ? cname(li.card) : FQ(li.short || li.title || M('ip.oppEffect'));
  }
  function renderIntercept() {
    const el = $('#interceptPanel'); if (!el) return;
    const rs = $('.right-side');
    const show = !!(S && !S.over && S.response && S.response.player === 0);
    el.classList.toggle('hidden', !show);
    if (rs) rs.classList.toggle('has-intercept', show);
    if (!show) { el.innerHTML = ''; return; }
    const me = S.players[0];
    let count = (S.response.items || []).length;
    if (S.response.viewData) count = (S.response.viewData.choices || []).length;
    const src = getResponseSourceText();
    el.innerHTML = `
      <div class="ip-head"><span class="ip-pulse"></span>${esc(T('ip.head'))}</div>
      <div class="ip-row"><span class="ip-ico">⚡</span><span class="ip-label">${esc(T('ip.usedBy'))}</span><b class="ip-val">${esc(src)}</b></div>
      <div class="ip-row"><span class="ip-ico">⚡</span><span class="ip-label">${esc(T('ip.faced'))}</span><b class="ip-val accent">${esc(T('ip.usableCount', { n: count }))}</b></div>
      <div class="ip-row"><span class="ip-ico">›</span><span class="ip-label">${esc(T('ip.pass'))}</span><b class="ip-val accent">${esc(T('ip.canDo'))}</b></div>
      <div class="ip-row"><span class="ip-ico">◈</span><span class="ip-label">${esc(T('ip.yourChakra'))}</span><b class="ip-val">${esc(T('ip.leftCount', { n: chakraAvail(me) }))}</b></div>`;
  }

  /* 左下「課題とヒント」 */
  function computeHint() {
    if (!S) return { text: '', detail: '' };
    const me = S.players[0], opp = S.players[1];
    const myLp = Math.max(0, me.leader.lp), oppLp = Math.max(0, opp.leader.lp);
    if (S.over) return { text: T(S.winner === 0 ? 'hint.win' : 'hint.lose'), detail: '' };
    if (S.phase === 'mulligan') return { text: T('hint.mulligan'), detail: T('hint.mulliganDetail') };
    if (S.response && S.response.player === 0) {
      const li = S.response.lastItem;
      if (S.response.viewData) {
        const desc = FQ(S.response.viewData.desc || M('hint.respChance'));
        return { text: T('hint.respView', { lp: myLp, desc }), detail: T('hint.respDetail') };
      }
      if (li && li.kind === 'attack') {
        const dmg = dmgOf(li.attacker);
        const lethal = myLp - dmg <= 0;
        return {
          text: lethal ? T('hint.respAttackStop', { lp: myLp, card: cname(li.attacker) }) : T('hint.respAttackBreak', { lp: myLp, card: cname(li.attacker), dmg }),
          detail: T(lethal ? 'hint.respAttackStopDetail' : 'hint.respAttackDetail')
        };
      }
      return { text: T('hint.respSupport', { lp: myLp, short: li ? FQ(li.short) : '' }), detail: T('hint.respSupportDetail') };
    }
    if (S.resolving) {
      const sh = S.resolving.item && S.resolving.item.short ? FQ(S.resolving.item.short) : T('hint.resolvingDetail');
      return { text: T('hint.resolving', { short: sh }), detail: T('hint.resolvingDetail') };
    }
    if (S.phase === 'main' && S.active === 0 && !S.busy) {
      const atkReady = [...me.field.filter(c => canAttack(c)), ...(canAttack(me.leader) ? [me.leader] : [])];
      const maxDmg = atkReady.reduce((a, c) => a + dmgOf(c), 0);
      if (atkReady.length && maxDmg >= oppLp) return { text: T('hint.lethal', { lp: oppLp }), detail: T('hint.lethalDetail') };
      if (me.turnNo < 2) return { text: T(me.field.length ? 'hint.turn1HasField' : 'hint.turn1NoField'), detail: T('hint.turn1Detail') };
      if (atkReady.length) return { text: T('hint.attackNow', { lp: oppLp }), detail: T('hint.attackNowDetail', { n: atkReady.length }) };
      if (!me.usedSummon && me.field.length < 5) return { text: T('hint.prepareAttack'), detail: T('hint.prepareAttackDetail') };
      return { text: T('hint.endTurnOk'), detail: '' };
    }
    if (S.active === 1) return { text: T('hint.oppTurn'), detail: T('hint.oppTurnDetail') };
    return { text: '', detail: '' };
  }
  function renderHint() {
    const card = $('#hintCard'), txt = $('#hintText'); if (!card || !txt) return;
    const gameEl = $('#game');
    const visible = !!(S && gameEl && !gameEl.classList.contains('hidden') && !S.over);
    card.classList.toggle('hidden', !visible);
    if (!visible) return;
    const h = computeHint();
    txt.textContent = h.text;
  }
  function hintHTML() {
    if (!S) return '';
    const h = computeHint();
    const me = S.players[0], opp = S.players[1];
    const usable = S.response && S.response.player === 0 ? ((S.response.viewData ? (S.response.viewData.choices || []).length : (S.response.items || []).length)) : 0;
    return `<div class="hint-modal-now"><b>${esc(T('hintmodal.now'))}</b><p>${esc(h.text)}</p>${h.detail ? `<p class="sub">${esc(h.detail)}</p>` : ''}</div>
      <div class="hint-grid">
        <div><small>${esc(T('hintmodal.yourLife'))}</small><b>${Math.max(0, me.leader.lp)}</b></div>
        <div><small>${esc(T('hintmodal.oppLife'))}</small><b>${Math.max(0, opp.leader.lp)}</b></div>
        <div><small>${esc(T('hintmodal.chakra'))}</small><b>${chakraAvail(me)}/5</b></div>
        <div><small>${esc(T('hintmodal.usableSup'))}</small><b>${esc(T('hintmodal.countUnit', { n: usable }))}</b></div>
      </div>
      <h3>${esc(T('hintmodal.tipsTitle'))}</h3>
      <ul>
        <li>${esc(T('hintmodal.t1'))}</li>
        <li>${esc(T('hintmodal.t2'))}</li>
        <li>${esc(T('hintmodal.t3'))}</li>
        <li>${esc(T('hintmodal.t4'))}</li>
        <li>${esc(T('hintmodal.t5'))}</li>
        <li>${esc(T('hintmodal.t6'))}</li>
      </ul>`;
  }

  /* ============================================================
     RENDERING
     ============================================================ */
  function whereLabel(c) {
    if (!c) return T('where.card');
    if (S.resolving && S.resolving.item.card && S.resolving.item.card.uid === c.uid && c.owner === 1) return T('where.oppTechnique');
    if (S.response && S.response.lastItem && S.response.lastItem.card && S.response.lastItem.card.uid === c.uid && c.owner === 1) return T('where.oppTechnique');
    if (c.zone === 'hand') return T(c.owner === 0 ? 'where.handSelf' : 'where.handOpp');
    if (c.zone === 'field') return T(c.owner === 0 ? 'where.fieldSelf' : 'where.fieldOpp');
    if (c.zone === 'sup') return T(c.owner === 0 ? 'where.supSelf' : 'where.supOpp');
    if (c.zone === 'leader') return T(c.owner === 0 ? 'where.leaderSelf' : 'where.leaderOpp');
    if (c.zone === 'trash') return T('where.trash');
    if (S.chain.length) { const it = S.chain.find(i => i.card && i.card.uid === c.uid); if (it) return T('where.effectCard'); }
    return T('where.card');
  }

  function render() {
    if (!S) return;
    renderLeft();
    renderBoard();
    renderHand();
    renderBanner();
    renderDetail();
    renderContext();
    renderIntercept();
    renderHint();
    renderMulligan();
    renderBoardPopup();
    renderChoiceBar();
    requestAnimationFrame(() => { renderArrows(); renderRipples(); positionBoardPopup(); });
    if (S.online === 'host') scheduleBroadcast();
  }

  /* ---- 選択・確認バー（確定前に「← 戻る／やめる／選び直す」） ---- */
  function renderChoiceBar() {
    const el = $('#choiceBar'); if (!el) return;
    const gameEl = $('#game');
    const gameVisible = gameEl && !gameEl.classList.contains('hidden');
    if (!S || S.over || !gameVisible) {
      el.classList.add('hidden');
      if (gameEl) { gameEl.classList.remove('choice-on'); gameEl.dataset.choiceMode = ''; }
      return;
    }
    let mode = '', kicker = '', title = '', sub = '', buttons = [];
    if (S.targetMode) {
      const tm = S.targetMode;
      const pend = tm.pendingUid;
      const pc = pend ? findCard(pend) : null;
      const lab = pend ? ((tm.labels && tm.labels[pend] && tm.labels[pend].label) || (pc ? cname(pc) : '')) : '';
      mode = 'target';
      kicker = T(tm.mandatory ? 'cb.kicker.selectMandatory' : 'cb.kicker.select') + (tm.promptStage ? ` ${tm.promptStage}` : '');
      title = pend ? T('cb.selectedTitle', { label: lab }) : tm.prompt;
      if (pend) {
        sub = T('cb.sub.confirmOrReselect');
        buttons.push({ id: 'cbConfirm', label: T('cb.confirmCard'), cls: 'primary', act: 'confirm-target' });
        buttons.push({ id: 'cbBack', label: T('cb.reselect'), cls: 'ghost', act: 'clear-target' });
        if (tm.allowBack) buttons.push({ id: 'cbPrev', label: '↩ ' + (tm.backLabel || T('back.label')), cls: 'ghost', act: 'prev-target' });
        if (tm.cancelable) buttons.push({ id: 'cbCancel', label: T('cb.cancel'), cls: 'danger', act: 'cancel-target' });
      } else if (tm.mandatory) {
        sub = T('cb.sub.mandatory');
      } else if (tm.allowBack) {
        sub = T('cb.sub.backOrPick');
        buttons.push({ id: 'cbBack', label: '← ' + (tm.backLabel || T('back.label')), cls: 'ghost', act: 'prev-target' });
        buttons.push({ id: 'cbCancel', label: T('cb.cancel'), cls: 'danger', act: 'cancel-target' });
      } else {
        sub = T('cb.sub.tapCard', { cancel: tm.cancelLabel || T('cancel.quit') });
        buttons.push({ id: 'cbCancel', label: '← ' + (tm.cancelLabel || T('cancel.quit')), cls: 'ghost', act: 'cancel-target' });
      }
    } else if (S.response && S.response.player === 0) {
      const resp = S.response;
      if (resp.pendingUid) {
        const c = findCard(resp.pendingUid);
        mode = 'response';
        kicker = T('cb.kicker.responseConfirm');
        title = T('cb.respAsk', { name: c && c.d.sup ? I.supName(c.d) : (c ? cname(c) : T('noun.support')) });
        sub = c && c.d.sup ? T('cb.respSub', { c: c.d.sup.c, desc: supportDescText(c) }) : '';
        buttons.push({ id: 'cbConfirm', label: T('cb.activateConfirm'), cls: 'primary', act: 'confirm-response' });
        buttons.push({ id: 'cbBack', label: T('cb.reselect'), cls: 'ghost', act: 'clear-response' });
        buttons.push({ id: 'cbCancel', label: T('cb.pass'), cls: 'danger', act: 'pass-response' });
      }
    } else if (stagedAction) {
      const c = stagedAction.uid ? findCard(stagedAction.uid) : null;
      const valid = c && c.owner === 0 && ['hand', 'sup', 'field', 'leader'].includes(c.zone) && S.phase === 'main' && S.active === 0 && !S.busy && !S.over;
      if (!valid) {
        stagedAction = null;
      } else {
        mode = 'action';
        kicker = T('cb.kicker.preConfirm');
        title = T('cb.actionTitle', { card: cname(c), label: stagedAction.label });
        sub = T('cb.confirmQ', { small: stagedAction.small ? stagedAction.small + T('sep.slash') : '' });
        buttons.push({ id: 'cbConfirm', label: T('cb.confirm'), cls: 'primary', act: 'confirm-action' });
        buttons.push({ id: 'cbBack', label: T('cb.back'), cls: 'ghost', act: 'cancel-action' });
      }
    } else if (S.selectedUid != null && !S.resolving) {
      const c = findCard(S.selectedUid);
      if (c) {
        mode = 'select';
        kicker = T('cb.kicker.selected');
        title = T('cb.selectedWhere', { card: cname(c), where: whereLabel(c).replace(/^[・·]\s*/, '') });
        sub = T('cb.deselectHint');
        buttons.push({ id: 'cbBack', label: T('cb.deselect'), cls: 'ghost', act: 'deselect' });
      }
    }
    if (!mode) {
      el.classList.add('hidden');
      if (gameEl) { gameEl.classList.remove('choice-on'); gameEl.dataset.choiceMode = ''; }
      return;
    }
    el.classList.remove('hidden');
    if (gameEl) { gameEl.classList.add('choice-on'); gameEl.dataset.choiceMode = mode; }
    el.dataset.mode = mode;
    $('#cbKicker').textContent = kicker;
    $('#cbTitle').textContent = title;
    const subEl = $('#cbSub');
    if (subEl) { subEl.textContent = sub || ''; subEl.classList.toggle('hidden', !sub); }
    const wrap = $('#cbBtns');
    if (wrap) wrap.innerHTML = buttons.map(b => `<button type="button" id="${b.id}" class="cb-btn ${b.cls}" data-cb="${b.act}">${esc(b.label)}</button>`).join('');
  }

  function linkCount(p) {
    const lt = p.leader.d.tags || [];
    let n = 0;
    for (const c of p.field) if ((c.d.tags || []).some(t => lt.includes(t))) n++;
    return Math.min(3, n);
  }

  function renderLeft() {
    const me = S.players[0], opp = S.players[1];
    const iAmFirst = S.firstPlayer === 0;
    $('#myRole').textContent = T('role.line', { who: T('player.you'), order: T(iAmFirst ? 'order.first' : 'order.second') });
    $('#oppRole').textContent = T('role.line', { who: T(S.online ? 'player.opp' : 'player.cpu'), order: T(iAmFirst ? 'order.second' : 'order.first') });
    $('#myName').textContent = T(me.dk === 'N' ? 'player.name.naruto' : 'player.name.sasuke');
    $('#oppName').textContent = T(opp.dk === 'N' ? 'player.name.naruto' : 'player.name.sasuke');
    $('#myAvatar').src = IMG + me.leader.d.img;
    $('#oppAvatar').src = IMG + opp.leader.d.img;
    // 自分・相手の手札枚数をカード情報エリア／手札エリアに常時表示（PC・モバイル共通、オンライン同期含む）
    const mbEl = $('#myCard .pc-hand-badge'), obEl = $('#oppCard .pc-hand-badge');
    if (mbEl) mbEl.innerHTML = T('pc.handBadge', { hand: 'my', n: me.hand.length });
    if (obEl) obEl.innerHTML = T('pc.handBadge', { hand: 'opp', n: opp.hand.length });
    const hcEl = $('#handCount'); if (hcEl) hcEl.textContent = me.hand.length;
    const ehcEl = $('#expandHandCount'); if (ehcEl) ehcEl.textContent = me.hand.length;
    $('#myLife').textContent = Math.max(0, me.leader.lp);
    $('#oppLife').textContent = Math.max(0, opp.leader.lp);
    buildLifeBar($('#myLifeBar'), me.leader.maxLp, Math.max(0, me.leader.lp));
    buildLifeBar($('#oppLifeBar'), opp.leader.maxLp, Math.max(0, opp.leader.lp));
    buildDiamonds($('#myChakra'), me.chakra, 'red');
    buildDiamonds($('#oppChakra'), opp.chakra, 'blue');
    $('#myChakraNum').textContent = chakraAvail(me);
    $('#oppChakraNum').textContent = chakraAvail(opp);
    buildLink($('#myLink'), linkCount(me));
    buildLink($('#oppLink'), linkCount(opp));
    $('#turnNo').textContent = 'TURN ' + pad2(Math.max(1, S.T));
    $('#turnMain').textContent = F(S.ui.main);
    $('#turnSub').textContent = F(S.ui.sub);
    const tb = $('#turnBox'); tb.className = 'turn-box ' + (S.ui.cls || '');
    updateNetBadge();
    const btn = $('#endTurnBtn'), lbl = $('#endTurnLabel');
    if (S.over) { btn.disabled = true; lbl.textContent = T('status.ended'); }
    else if (S.phase === 'mulligan') { btn.disabled = true; lbl.textContent = T('endTurn.mulligan'); }
    else if (S.active === 0 && S.phase === 'main' && !S.busy) { btn.disabled = false; lbl.innerHTML = esc(T('btn.endTurn')); }
    else if (S.active === 1) { btn.disabled = true; lbl.innerHTML = '<span class="spinner"></span> ' + esc(T('status.waitOther')); }
    else { btn.disabled = true; lbl.innerHTML = esc((S.phase === 'resolving') ? T('status.resolvingDots') : T('btn.endTurn')); }
  }
  function buildLifeBar(el, max, cur) {
    if (!el) return;
    if (el.dataset.max !== String(max)) { el.dataset.max = String(max); el.innerHTML = Array.from({ length: max }, () => '<i></i>').join(''); }
    $$('i', el).forEach((i, k) => i.classList.toggle('on', k < Math.round(cur / max * max)));
  }
  function buildDiamonds(el, chakra, color) {
    if (!el) return;
    el.className = 'diamonds ' + color;
    el.innerHTML = chakra.map(v => `<i class="${v ? 'on' : ''}"></i>`).join('');
  }
  function buildLink(el, n) { if (el) $$('i', el).forEach((i, k) => i.classList.toggle('on', k < n)); }

  /* ---------- board cards ---------- */
  function flagHTML(c) {
    let h = '';
    const p = S.players[c.owner];
    if (!isLeader(c) && c.st === S.T && c.zone === 'field') h += `<span class="flag played">${esc(T('flag.played'))}</span>`;
    if (c.rested) h += '<span class="flag rest">REST</span>';
    if (c.pm || c.dbl) h += `<span class="flag buff">${c.dbl ? '×2' : ''}${c.pm ? '+' + c.pm : ''}</span>`;
    if (c.dm) h += `<span class="flag dmg">DMG+${c.dm}</span>`;
    if (c.noAtk >= S.T) h += `<span class="flag noatk">${esc(T('flag.noatk'))}</span>`;
    return h;
  }
  function fieldCardHTML(c, opts) {
    opts = opts || {};
    const cls = ['bcard', c.d.deck];
    if (isLeader(c)) cls.push('leader');
    if (c.rested) cls.push('rested');
    if (S.selectedUid === c.uid) cls.push('selected');
    if (S.targetMode && S.targetMode.candidates.includes(c.uid)) {
      cls.push(c.owner === 0 ? 'buffpick' : 'target');
    }
    if (S.targetMode && S.targetMode.pendingUid === c.uid) cls.push('picked');
    if (S.glow && S.glow.uid === c.uid) cls.push(S.glow.color === 'blue' ? 'glow-blue' : 'glow-purple');
    if (S.hitUid === c.uid) cls.push('hit');
    return `<div class="${cls.join(' ')}" data-uid="${c.uid}" data-zone="${c.zone}">
      <img class="ci" src="${cardImg(c)}" alt="${esc(cname(c))}" draggable="false">
      <div class="bstats">${isLeader(c)
        ? `<span class="st d"><small>DMG</small><b>${dmgOf(c)}</b></span><span class="st p"><small>POW</small><b>${powOf(c)}</b></span><span class="st h"><small>LIFE</small><b>${Math.max(0, c.lp)}</b></span>`
        : `<span class="st d"><small>DMG</small><b>${dmgOf(c)}</b></span><span class="st p"><small>POW</small><b>${powOf(c)}</b></span><span class="st h"><small>HP</small><b>${hpOf(c)}</b></span>`}</div>
      <div class="bname" title="${esc(cname(c))}">${esc(cname(c))}</div>
      ${flagHTML(c)}
    </div>`;
  }
  function charSlotsHTML(p, reverse) {
    const idxs = reverse ? [4, 3, 2, 1, 0] : [0, 1, 2, 3, 4];
    return idxs.map(k => {
      const c = p.sup[k];
      if (!c) return `<div class="char-slot">${pad2(k + 1)}</div>`;
      const usable = S.response && S.response.items.includes(c.uid);
      const mine = p.i === 0;
      const picked = (S.targetMode && S.targetMode.pendingUid === c.uid) || (S.response && S.response.pendingUid === c.uid);
      return `<div class="char-slot has"><div class="supcard ${usable ? 'usable' : ''} ${picked ? 'picked' : ''} ${S.selectedUid === c.uid ? 'selected' : ''} ${mine ? 'mine' : ''}" data-uid="${c.uid}" data-zone="sup">
        <img src="${IMG}${SUPPORT_IMG.cardBack}" alt="" draggable="false"><span class="supname">${mine ? esc(cname(c)) : esc(T('sup.hidden'))}</span></div></div>`;
    }).join('');
  }
  function chakraRowHTML(p) {
    return p.chakra.map(v => `<div class="ch ${v ? '' : 'used'}"><img src="${IMG}${v ? DECKS[p.dk].chakraImg : SUPPORT_IMG.chakraBack}" alt="" draggable="false"></div>`).join('');
  }
  function entryHTML(p) {
    return `<div class="entry-card ${p.usedSummon ? 'used' : ''}"><img src="${IMG}${SUPPORT_IMG.entry}" alt="" draggable="false"></div>`;
  }

  function renderBoard() {
    const me = S.players[0], opp = S.players[1];
    // decks & entry & trash
    $('#oppDeckCount').textContent = T('count.cards', { n: opp.deck.length });
    $('#myDeckCount').textContent = T('count.cards', { n: me.deck.length });
    const oc = $('#oppChakraZoneCount'); if (oc) oc.textContent = chakraAvail(opp) + '/5';
    const mc = $('#myChakraZoneCount'); if (mc) mc.textContent = chakraAvail(me) + '/5';
    const os = $('#oppSupCount'); if (os) os.textContent = opp.sup.length + '/5';
    const ms = $('#mySupCount'); if (ms) ms.textContent = me.sup.length + '/5';
    $('#oppEntry').innerHTML = `<img src="${IMG}${SUPPORT_IMG.entry}" alt="">`;
    $('#oppEntry').className = 'entry-card ' + (opp.usedSummon ? 'used' : '');
    $('#myEntry').innerHTML = `<img src="${IMG}${SUPPORT_IMG.entry}" alt="">`;
    $('#myEntry').className = 'entry-card ' + (me.usedSummon ? 'used' : '');
    $('#oppTrash').textContent = T('count.cards', { n: opp.trash.length });
    $('#myTrash').textContent = T('count.cards', { n: me.trash.length });

    $('#oppChakraRow').innerHTML = chakraRowHTML(opp);
    $('#myChakraRow').innerHTML = chakraRowHTML(me);
    $('#oppCharSlots').innerHTML = charSlotsHTML(opp, true);
    $('#myCharSlots').innerHTML = charSlotsHTML(me, false);
    $('#oppLeaderSlot').innerHTML = fieldCardHTML(opp.leader);
    $('#myLeaderSlot').innerHTML = fieldCardHTML(me.leader);

    $('#oppField').innerHTML = opp.field.map(c => fieldCardHTML(c)).join('') || '';
    $('#myField').innerHTML = me.field.map(c => fieldCardHTML(c)).join('') || '';

    // opponent hand fan
    const oh = $('#oppHand');
    const n = Math.min(opp.hand.length, 8);
    let fan = '';
    for (let i = 0; i < n; i++) {
      const rot = (i - (n - 1) / 2) * 9;
      fan += `<div class="oh-card" style="transform:rotate(${rot}deg) translateY(${Math.abs(i - (n - 1) / 2) * 2}px)"><img src="${IMG}${SUPPORT_IMG.cardBack}" alt=""></div>`;
    }
    oh.innerHTML = fan + `<span class="opp-hand-count" id="oppHandCount">${esc(T('hand.oppFan', { n: opp.hand.length }))}</span>`;
  }

  function renderHand() {
    const me = S.players[0];
    const hcEl = $('#handCount'); if (hcEl) hcEl.textContent = me.hand.length;
    const ehcEl = $('#expandHandCount'); if (ehcEl) ehcEl.textContent = me.hand.length;
    const el = $('#myHand');
    const canAct = S.active === 0 && S.phase === 'main' && !S.busy && !S.over;
    el.innerHTML = me.hand.map((c, i) => {
      const cls = ['hand-card'];
      if (S.selectedUid === c.uid) cls.push('selected');
      if (S.targetMode && S.targetMode.candidates.includes(c.uid)) cls.push('targetpick');
      if ((S.targetMode && S.targetMode.pendingUid === c.uid) || (S.response && S.response.pendingUid === c.uid)) cls.push('picked');
      let tag = '';
      if (canAct && S.active === 0) {
        if (c.d.type === 'char' && !me.usedSummon && me.field.length < 5) { cls.push('can-play'); }
        else if (c.d.type === 'ex' && canEX(me, c).ok) { cls.push('can-play'); tag = `<span class="hc-tag ex">${esc(T('hand.exReady'))}</span>`; }
      }
      const n = me.hand.length;
      const mid = (n - 1) / 2;
      const rot = Math.max(-10, Math.min(10, (i - mid) * 3));
      const ty = Math.abs(i - mid) * 2.2;
      return `<div class="${cls.join(' ')}" data-uid="${c.uid}" data-zone="hand" style="transform: translateY(${ty}px) rotate(${rot}deg)" title="${esc(cname(c))}">
        ${tag}<img src="${cardImg(c)}" alt="${esc(cname(c))}" draggable="false">
      </div>`;
    }).join('');
    // 拡大表示
    const ex = $('#expandCards');
    if (ex) {
      ex.innerHTML = me.hand.map(c => `<div class="xcard ${S.selectedUid === c.uid ? 'selected' : ''} ${((S.targetMode && S.targetMode.pendingUid === c.uid) || (S.response && S.response.pendingUid === c.uid)) ? 'picked' : ''}" data-uid="${c.uid}" data-zone="hand"><img src="${cardImg(c)}" alt=""><div class="xname">${esc(cname(c))}${c.d.no ? ' <small>' + c.d.no + '</small>' : ''}</div></div>`).join('');
    }
  }

  function renderBanner() {
    const el = $('#banner');
    const gameEl = $('#game');
    if (!S.banner || S.over) {
      el.classList.add('hidden');
      if (gameEl) gameEl.classList.remove('banner-on');
      return;
    }
    el.classList.remove('hidden');
    if (gameEl) gameEl.classList.add('banner-on');
    const b = S.banner;
    const isCut = !!b.cutin || b.kind === 'attack' || b.kind === 'support';
    const isRes = !!b.resolving;
    el.classList.toggle('cutin', isCut);
    el.classList.toggle('resolving', isRes);
    el.classList.toggle('responding', !!(b.responding || (S.response && !S.resolving)));
    $('#fxBadge').textContent = b.badge === '' || b.badge == null ? '●' : b.badge;
    $('#fxBadge').parentElement.className = 'fx-badge ' + (b.badgeClass || '');
    $('#fxThumb').src = IMG + CARDS[b.thumbId].img;
    const kr = $('#fxKicker');
    const kickerText = F(b.kicker) || '';
    if (isCut && kickerText && !/^\|\|/.test(kickerText)) kr.innerHTML = `<span class="bars">||</span>${esc(kickerText)}`;
    else kr.textContent = kickerText;
    $('#fxTitle').textContent = F(b.title) || '';
    $('#fxDesc').textContent = F(b.desc) || '';
    const ch = $('#fxChain');
    if (b.chain && b.chain.length) {
      ch.innerHTML = `<span class="lbl">${esc(T('fx.chainOrder'))}</span>` + b.chain.map((p, i) =>
        `${i ? '<span class="gt">›</span>' : ''}<span class="pill ${p.active ? 'active' : ''} ${p.done ? 'done' : ''} ${p.negated ? 'negated' : ''} ${p.kind === 'attack' ? 'atk' : ''}"><b class="num">${p.n}</b><span>${esc(F(p.label))}</span>${p.negated ? '<em>×</em>' : ''}</span>`).join('');
      ch.style.display = 'flex';
    } else { ch.innerHTML = ''; ch.style.display = 'none'; }
    $('#fxPause').classList.toggle('on', pace.paused);
    $('#fxPause').textContent = pace.paused ? T('fx.resume') : T('fx.pause');
    $('#fxFast').classList.toggle('on', pace.fast);
    $('#fxFast').textContent = pace.fast ? T('fx.fastOn') : T('fx.fast');
  }

  function renderDetail() {
    let c = S.selectedUid ? findCard(S.selectedUid) : null;
    if (!c && S.response && S.response.lastItem) c = S.response.lastItem.card;
    if (!c && S.resolving && S.resolving.item) c = S.resolving.item.card;
    if (!c && S.players[0].hand.length) c = S.players[0].hand[0];
    if (!c) c = S.players[0].leader;
    if (!c) { $('#dpWhere').textContent = T('where.card'); return; }
    const hidden = c.zone === 'sup' && c.owner === 1; // 相手の伏せ札は非公開
    $('#dpWhere').textContent = whereLabel(c);
    const whereDot = $('#dpWhere').parentElement.querySelector('.dp-dot');
    if (whereDot) whereDot.style.background = c.owner === 0 ? 'var(--orange)' : 'var(--blue)';
    $('#dpNo').textContent = c.d.no || I.typeLabel(c.d.type);
    $('#dpImg').src = hidden ? IMG + SUPPORT_IMG.cardBack : cardImg(c);
    $('#dpName').textContent = hidden ? T('detail.hiddenName') : cname(c);
    $('#dpType').textContent = hidden ? T('detail.hiddenType') : I.typeLabel(c.d.type);
    const st = $('#dpStats');
    if (hidden) { st.innerHTML = `<div class="chip"><small>${esc(T('detail.info'))}</small><b style="font-size:12px;font-family:'Noto Sans JP',sans-serif">${esc(T('detail.hiddenValue'))}</b></div>`; }
    else if (isLeader(c)) {
      st.innerHTML = `<div class="chip dmg"><small>DMG</small><b>${dmgOf(c)}</b></div><div class="chip pow"><small>POW</small><b>${powOf(c)}</b></div><div class="chip hp"><small>LIFE</small><b>${Math.max(0, c.lp)}</b></div>`;
    } else {
      st.innerHTML = `<div class="chip dmg"><small>DMG</small><b>${dmgOf(c)}</b></div><div class="chip pow"><small>POW</small><b>${powOf(c)}</b></div><div class="chip hp"><small>HP</small><b>${hpOf(c)}</b></div>`;
    }
    const tx = $('#dpText');
    if (hidden) tx.innerHTML = `<p><span class="tx">${esc(T('detail.hiddenText'))}</span></p>`;
    else {
      let html = '';
      for (const ln of I.cardLines(c.d)) {
        let k = I.lineLabel(ln.k), t = ln.t || '';
        if (ln.sup) { t = T('detail.chakraFmt', { c: ln.c, t: (FQ(SM(c))) }); if (ln.quick) t = T('detail.quickTag') + t; }
        html += `<p><span class="k ${['常時', '速攻'].includes(ln.k) ? 'gray' : ''}">${esc(k)}</span><span class="tx">${esc(t)}</span></p>`;
      }
      if (c.d.sup) html += `<p><span class="k gray">${esc(T('detail.ninjutsu'))}</span><span class="tx">${esc(T('detail.supFmt', { sup: I.supName(c.d), c: c.d.sup.c, timing: I.timing(c.d.sup.t) }))}</span></p>`;
      if (c.d.tags && c.d.tags.length) html += `<div class="dp-tags">${c.d.tags.map(t => `<span>${esc(I.tag(t))}</span>`).join('')}</div>`;
      if (c.neg) html += `<p><span class="k gray">${esc(T('detail.status'))}</span><span class="tx">${esc(T('detail.neg'))}</span></p>`;
      if (c.rested) html += `<p><span class="k gray">${esc(T('detail.status'))}</span><span class="tx">${esc(T('detail.rest'))}</span></p>`;
      if (c.pm || c.dbl) html += `<p><span class="k gray">${esc(T('detail.mod'))}</span><span class="tx">${esc(T('detail.modPow', { val: (c.dbl ? '×2' : '') + (c.pm ? '+' + c.pm : ''), now: powOf(c) }))}</span></p>`;
      if (c.imm) html += `<p><span class="k gray">${esc(T('detail.status'))}</span><span class="tx">${esc(T('detail.imm'))}</span></p>`;
      if (c.noAtk >= S.T) {
        const left = c.noAtk - S.T + 1;
        html += `<p><span class="k gray">${esc(T('detail.status'))}</span><span class="tx">${esc(T(left >= 2 ? 'detail.noAtkLong' : 'detail.noAtkShort'))}</span></p>`;
      }
      tx.innerHTML = html;
    }
    tx.scrollTop = 0;
  }

  function buildContextActions() {
    return getActions(S.selectedUid ? findCard(S.selectedUid) : null);
  }

  function renderContext() {
    const el = $('#contextPanel');
    const me = S.players[0];
    const sel = S.selectedUid ? findCard(S.selectedUid) : null;
    let html = '';

    // 1) target mode
    if (S.targetMode) {
      const tm = S.targetMode, pend = tm.pendingUid;
      html += `<div class="ctx-title"><i></i>${esc(tm.prompt)}${tm.promptStage ? ` <span class="dp-type">${esc(tm.promptStage)}</span>` : ''}</div>`;
      html += `<p class="ctx-lead">${esc(pend ? T('ctx.pickConfirmLead') : (tm.mandatory ? T('ctx.pickMandatoryLead') : T('ctx.pickLead')))}</p><div class="act-btns">`;
      for (const uid of tm.candidates) {
        const c = findCard(uid); if (!c) continue;
        const lab = tm.labels && tm.labels[uid];
        const lbl = lab ? lab.label : (tm.label ? FQ(tm.label(c)) : T(isLeader(c) ? 'card.leaderLabel' : 'target.cardLabel', { card: cname(c) }));
        const small = lab ? lab.small : (isLeader(c) ? T('target.smallLeader', { lp: Math.max(0, c.lp) }) : T('target.smallChar', { dmg: dmgOf(c), pow: powOf(c), hp: hpOf(c) }));
        html += `<button class="act-btn blue ${pend === uid ? 'picked' : ''}" data-target="${uid}"><span>${pend === uid ? '✓ ' : ''}${esc(lbl)}</span><small>${esc(small)}</small></button>`;
      }
      if (pend) {
        html += `<button class="act-btn" data-confirm-target="1"><span>${esc(T('ctx.confirmPick'))}</span></button>`;
        html += `<button class="act-btn ghost" data-clear-target="1"><span>${esc(T('ctx.reselect'))}</span></button>`;
      }
      if (tm.allowBack) html += `<button class="act-btn ghost" data-prev-target="1"><span>↩ ${esc(tm.backLabel || T('back.label'))}</span></button>`;
      if (tm.cancelable) html += `<button class="act-btn ghost" data-cancel-target="1"><span>${esc(T('ctx.cancelBack', { label: pend ? T('cancel.quit') : (tm.cancelLabel || T('cancel.none')) }))}</span></button>`;
      html += `</div>`;
      el.innerHTML = html; return;
    }

    // 2) human response window
    if (S.response && S.response.player === 0) {
      const pend = S.response.pendingUid;
      const respBtnsTail = `${pend ? `<button class="act-btn" data-confirm-resp="1"><span>${esc(T('ctx.confirmResp'))}</span></button><button class="act-btn ghost" data-clear-resp="1"><span>${esc(T('ctx.clearResp'))}</span></button>` : ''}<button class="act-btn ghost" data-pass="1">${esc(T('resp.passFull'))}</button></div>`;
      if (S.response.viewData) {
        const vd = S.response.viewData;
        html += `<div class="ctx-title"><i style="background:var(--red)"></i>${esc(F(vd.title || M('resp.title')))}</div><p class="ctx-lead">${esc(F(vd.desc || ''))}${pend ? '' : esc(T('resp.pickHint'))}</p><div class="act-btns">`;
        for (const ch of (vd.choices || [])) {
          html += `<button class="act-btn ${pend === ch.uid ? 'picked' : ''}" data-resp="${ch.uid}"><span>${pend === ch.uid ? '✓ ' : ''}${esc(F(ch.label))}</span><small>${esc(F(ch.small || ''))}</small></button>`;
        }
        html += respBtnsTail;
        el.innerHTML = html; return;
      }
      const li = S.response.lastItem;
      const desc = li.kind === 'attack'
        ? (isLeader(li.target)
            ? T('resp.attackPromptLeader', { who: pn(S.players[li.player]), card: cname(li.attacker), dmg: dmgOf(li.attacker) })
            : T('resp.attackPromptChar', { who: pn(S.players[li.player]), card: cname(li.attacker), target: cname(li.target), pow: powOf(li.attacker) }))
        : T('resp.descSupport', { short: FQ(li.short) });
      html += `<div class="ctx-title"><i style="background:var(--red)"></i>${esc(T('resp.title'))}</div><p class="ctx-lead">${esc(desc)}${pend ? '' : esc(T('resp.pickHint'))}</p><div class="act-btns">`;
      for (const uid of S.response.items) {
        const c = findCard(uid); if (!c) continue;
        html += `<button class="act-btn ${pend === uid ? 'picked' : ''}" data-resp="${uid}"><span>${pend === uid ? '✓ ' : ''}${esc(T('resp.choiceLabel', { sup: I.supName(c.d), card: cname(c) }))}</span><small>${esc(T('resp.choiceSmall', { c: c.d.sup.c, timing: I.timing(c.d.sup.t), desc: supportDescText(c) }))}</small></button>`;
      }
      html += respBtnsTail;
      el.innerHTML = html; return;
    }

    // 3) resolving
    if (S.resolving) {
      html += `<div class="ctx-title"><i style="background:var(--red)"></i>${esc(T('ctx.resolvingTitle', { i: S.resolving.index, total: S.resolving.total }))}</div>`;
      html += `<div class="ctx-lead">${esc(T('ctx.resolvingLead'))}</div>`;
      const rev = S.resolving.viewItems ? S.resolving.viewItems : S.chain.slice().reverse().map((it, i) => ({
        n: it.n, short: it.short, negated: it.negated,
        done: i < S.resolving.index - 1, now: i === S.resolving.index - 1
      }));
      rev.forEach((it) => {
        html += `<div class="queue-row ${it.now ? 'now' : ''} ${it.done ? 'done' : ''}"><span class="qn">${it.n}</span><span>${esc(F(it.short))}${it.negated ? esc(T('ctx.negatedSuffix')) : ''}</span></div>`;
      });
      el.innerHTML = html; return;
    }

    if (S.phase === 'mulligan') {
      const gm = S.online === 'guest' && S.view && S.view.mulligan;
      html += `<div class="ctx-title"><i style="background:var(--orange)"></i>${esc(T('ctx.mulliganTitle'))}</div><p class="ctx-lead">${esc(gm && !gm.pending ? T('ctx.mulliganSent') : T('ctx.mulliganLead'))}</p>`;
      el.innerHTML = html; return;
    }

    // 4) CPU turn / busy
    if (S.active === 1 && !S.over) {
      const oppLabel = pn(S.players[1]);
      html += `<div class="ctx-title"><i style="background:var(--blue)"></i>${esc(T('ctx.oppTurnTitle'))}</div><div class="ctx-wait"><span class="spinner"></span>${esc(T('ctx.oppWorking', { who: oppLabel }))}</div><p class="ctx-lead">${esc(T('ctx.oppTurnLead'))}</p>`;
      el.innerHTML = html; return;
    }
    if (S.busy && !S.over) {
      html += `<div class="ctx-title"><i></i>${esc(T('ctx.processingTitle'))}</div><div class="ctx-wait"><span class="spinner"></span>${esc(T('ctx.processing'))}</div>`;
      el.innerHTML = html; return;
    }

    // 5) human main — selected card actions first (so they are visible without scrolling), then this turn options
    currentActions = buildContextActions();
    if (sel) {
      html += `<div class="ctx-title"><i style="background:var(--orange)"></i>${esc(T('cb.selectedTitle', { label: cname(sel) }))}</div>`;
      if (currentActions.length) {
        html += `<div class="act-btns">` + currentActions.map((a, i) => `<button class="act-btn ${a.cls || ''}" data-act="${i}"><span>${esc(a.label)}</span>${a.small ? `<small>${esc(a.small)}</small>` : ''}</button>`).join('') + `</div>`;
      } else if (sel.zone === 'hand' || sel.zone === 'field' || sel.zone === 'sup' || sel.zone === 'leader') {
        html += `<p class="ctx-lead">${esc(T('ctx.noActions'))}</p>`;
      } else {
        const lns = I.cardLines(sel.d);
        html += `<p class="ctx-lead">${esc(lns && lns.length ? (lns[0].t || I.lineLabel(lns[0].k)) : '')}</p>`;
      }
      html += `<div class="ctx-hr"></div>`;
    }
    html += `<div class="ctx-title"><i></i>${esc(T('ctx.thisTurn'))}</div>`;
    const atkReady = [...me.field.filter(c => canAttack(c)), ...(canAttack(me.leader) ? [me.leader] : [])].length;
    const rows = [
      { ico: '🎴', t: T('ctx.rowSummonT'), s: T('ctx.rowSummonS'), st: me.usedSummon ? T('ctx.used') : (me.field.length >= 5 ? T('ctx.full') : T('ctx.ok')), cls: me.usedSummon ? 'used' : (me.field.length >= 5 ? 'used' : 'ok') },
      { ico: '🥷', t: T('ctx.rowSupT'), s: T('ctx.rowSupS'), st: `${me.sup.length}/5`, cls: me.sup.length >= 5 ? 'used' : '' }
    ];
    if (me.dk === 'N') rows.push({ ico: '🍥', t: T('ctx.rowNarutoT'), s: T('ctx.rowNarutoS'), st: chakraAvail(me) >= 1 ? T('ctx.can') : T('ctx.noChakra'), cls: chakraAvail(me) >= 1 ? 'ok' : 'used' });
    else rows.push({ ico: '⚡', t: T('ctx.rowSasukeT'), s: T('ctx.rowSasukeS'), st: me.usedLeaderMain ? T('ctx.used') : T('ctx.can'), cls: me.usedLeaderMain ? 'used' : 'ok' });
    rows.push({ ico: '⚔️', t: T('ctx.rowAttackT'), s: T('ctx.rowAttackS'), st: me.turnNo < 2 ? T('ctx.fromTurn2') : (atkReady ? T('ctx.readyCount', { n: atkReady }) : T('ctx.none')), cls: me.turnNo < 2 ? 'used' : (atkReady ? 'ok' : 'used') });
    rows.push({ ico: '♻️', t: T('ctx.rowRecoverT'), s: T('ctx.rowRecoverS'), st: canRecover(me) ? T('ctx.can') : (me.turnNo < 2 ? T('ctx.fromTurn2') : (chakraAvail(me) >= 5 ? T('ctx.fullChakra') : T('ctx.leaderUsed'))), cls: canRecover(me) ? 'ok' : 'used' });
    html += `<div class="ctx-list">` + rows.map(r => `<div class="ctx-item ${r.cls === 'ok' ? 'on' : ''}"><span class="ico">${r.ico}</span><span class="txt">${esc(r.t)}<small>${esc(r.s)}</small></span><span class="st ${r.cls}">${esc(r.st)}</span></div>`).join('') + `</div>`;
    if (!sel) html += `<div class="ctx-hr"></div><p class="ctx-lead">${esc(T('ctx.tapHint'))}</p>`;
    el.innerHTML = html;
  }

  function renderArrows() {
    const svg = $('#arrowLayer'), stage = $('#boardStage');
    if (!svg || !stage) return;
    if (!S || !S.arrows.length) { svg.innerHTML = ''; return; }
    const sr = stage.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${sr.width} ${sr.height}`);
    svg.style.width = sr.width + 'px'; svg.style.height = sr.height + 'px';
    let html = `<defs>
      <linearGradient id="arrGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5aa8ff"/><stop offset=".55" stop-color="#3b6fe8"/><stop offset="1" stop-color="#8b4dff"/></linearGradient>
      <marker id="arrHead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#3b6fe8"/></marker>
      <filter id="arrGlow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>`;
    for (const a of S.arrows) {
      const fromEl = a.fromUid === 'fxThumb' ? document.getElementById('fxThumb') : document.querySelector(`[data-uid="${a.fromUid}"]`);
      const toEl = document.querySelector(`[data-uid="${a.toUid}"]`);
      if (!fromEl || !toEl) continue;
      const fr = fromEl.getBoundingClientRect(), tr = toEl.getBoundingClientRect();
      const x1 = fr.left + fr.width / 2 - sr.left, y1 = fr.top + fr.height / 2 - sr.top;
      const x2 = tr.left + tr.width / 2 - sr.left, y2 = tr.top + tr.height / 2 - sr.top;
      const mx = (x1 + x2) / 2 + (x2 > x1 ? 20 : -20), my = (y1 + y2) / 2 - Math.min(80, Math.abs(x2 - x1) * 0.3 + 34);
      const d = `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
      html += `<path d="${d}" fill="none" stroke="url(#arrGrad)" stroke-width="11" stroke-linecap="round" opacity=".18"/>`;
      html += `<path d="${d}" fill="none" stroke="url(#arrGrad)" stroke-width="4.5" stroke-linecap="round" opacity=".95" marker-end="url(#arrHead)" filter="url(#arrGlow)" class="nc-arrow-flow"/>`;
      html += `<circle r="5" fill="#eaf6ff" opacity=".9"><animateMotion dur="0.85s" repeatCount="indefinite" path="${d}"/></circle>`;
      if (a.nFrom) html += `<circle cx="${x1}" cy="${y1}" r="14" fill="#2f6be4" stroke="#fff" stroke-width="2.8"/><text x="${x1}" y="${y1 + 5}" text-anchor="middle" font-size="15" font-weight="900" fill="#fff" font-family="Oswald,sans-serif">${a.nFrom}</text>`;
      if (a.nTo) html += `<circle cx="${x2}" cy="${y2}" r="14" fill="#2f6be4" stroke="#fff" stroke-width="2.8"/><circle cx="${x2}" cy="${y2}" r="14" fill="none" stroke="#2f6be4" stroke-width="2"><animate attributeName="r" values="14;22" dur="1.1s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="1.1s" repeatCount="indefinite"/></circle><text x="${x2}" y="${y2 + 5}" text-anchor="middle" font-size="15" font-weight="900" fill="#fff" font-family="Oswald,sans-serif">${a.nTo}</text>`;
    }
    svg.innerHTML = html;
  }

  /* ============================================================
     MODALS / UI CONTROLS
     ============================================================ */
  let currentModalKey = null;
  function openModal(title, html, key) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    $('#modalBackdrop').classList.remove('hidden');
    currentModalKey = key || null;
  }
  function closeModal() { $('#modalBackdrop').classList.add('hidden'); currentModalKey = null; }

  function rulesHTML() {
    return `<dl class="rule-grid">` + I.rules().map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('') + `</dl>
      <div class="note-box">${T('rules.note')}</div>`;
  }
  function guideHTML() {
    const fs = ['f1', 'f2', 'f3', 'f4'].map(k => `<li>${T('guide.' + k)}</li>`).join('');
    const bs = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10'].map(k => `<li>${T('guide.' + k)}</li>`).join('');
    const ks = ['k1', 'k2', 'k3', 'k4', 'k5'].map(k => `<li>${T('guide.' + k)}</li>`).join('');
    return `<h3>${esc(T('guide.h1'))}</h3>
      <ul>
        ${fs}
      </ul>
      <h3>${esc(T('guide.h2'))}</h3>
      <ol>
        ${bs}
      </ol>
      <h3>${esc(T('guide.h3'))}</h3>
      <ul>
        ${ks}
      </ul>
      <div class="note-box">${esc(T('guide.note'))}</div>`;
  }
  function langTabsHTML(id) {
    return `<div class="lang-tabs lang-tabs-settings" id="${id}" role="group" aria-label="${esc(T('lang.aria'))}">` + I.LANGS.map(l =>
      `<button type="button" class="lang-tab ${l === I.lang ? 'active' : ''}" data-lang="${l}" aria-pressed="${l === I.lang ? 'true' : 'false'}"><span class="lt-full">${I.LABEL[l]}</span></button>`).join('') + `</div>`;
  }
  function settingsHTML() {
    return `<div class="setting-row"><div><b>${esc(T('set.langTitle'))}</b><div style="font-size:11.5px">${esc(T('set.langDesc'))}</div></div>${langTabsHTML('setLangTabs')}</div>
      <div class="setting-row"><div><b>${esc(T('set.seTitle'))}</b><div style="font-size:11.5px">${esc(T('set.seDesc'))}</div></div>
        <div class="seg" id="setSoundSeg"><button data-sound="on" class="${config.sound ? 'selected' : ''}">ON</button><button data-sound="off" class="${!config.sound ? 'selected' : ''}">OFF</button></div></div>
      <div class="setting-row"><div><b>${esc(T('set.bgmTitle'))}</b><div style="font-size:11.5px">${esc(T('set.bgmDesc'))}</div></div>
        <div class="seg" id="setBgmSeg"><button data-bgm="on" class="${config.bgm ? 'selected' : ''}">ON</button><button data-bgm="off" class="${!config.bgm ? 'selected' : ''}">OFF</button></div></div>
      <div class="setting-row"><div><b>${esc(T('set.bgmVolTitle'))}</b><div style="font-size:11.5px">${esc(T('set.bgmVolDesc'))}</div></div>
        <div class="bgm-vol-wrap"><input type="range" id="setBgmVol" min="0" max="100" step="5" value="${config.bgmVol}" aria-label="${esc(T('set.bgmVolAria'))}"><span id="setBgmVolVal">${config.bgmVol}%</span></div></div>
      <div class="setting-row"><div><b>${esc(T('set.cutinTitle'))}</b><div style="font-size:11.5px">${esc(T('set.cutinDesc'))}</div></div>
        <div class="seg" id="setCutinSeg"><button data-cutin="on" class="${config.cutin !== false ? 'selected' : ''}">ON</button><button data-cutin="off" class="${config.cutin === false ? 'selected' : ''}">OFF</button></div></div>
      <div class="setting-row"><div><b>${esc(T('set.speedTitle'))}</b><div style="font-size:11.5px">${esc(T('set.speedDesc'))}</div></div>
        <div class="seg" id="setSpeedSeg"><button data-speed="1" class="${config.speed === 1 ? 'selected' : ''}">${esc(T('set.normal'))}</button><button data-speed="0.55" class="${config.speed !== 1 ? 'selected' : ''}">${esc(T('set.fast'))}</button></div></div>
      <div class="setting-row"><div><b>${esc(T('set.camTitle'))}</b><div style="font-size:11.5px">${esc(T('set.camDesc'))}</div></div>
        <div class="seg" id="setCamSeg"><button data-cam="front" class="${config.cam === 'front' ? 'selected' : ''}">${esc(T('set.front'))}</button><button data-cam="flat" class="${config.cam !== 'front' ? 'selected' : ''}">${esc(T('set.flat'))}</button></div></div>
      <div class="setting-row"><div><b>${esc(T('set.restartTitle'))}</b><div style="font-size:11.5px">${esc(T('set.restartDesc'))}</div></div><button class="pill-btn" id="setRestart">${esc(T('set.restartBtn'))}</button></div>
      <div class="note-box">${esc(T('set.note'))}</div>`;
  }
  function menuHTML() {
    return `<div class="act-btns">
      <button class="act-btn blue" id="mnuGuide"><span>${esc(T('menu.guide'))}</span></button>
      <button class="act-btn blue" id="mnuRules"><span>${esc(T('menu.rules'))}</span></button>
      <button class="act-btn" id="mnuSettings"><span>${esc(T('menu.settings'))}</span></button>
      <button class="act-btn ghost" id="mnuRestart"><span>${esc(T('menu.restart'))}</span></button>
      <button class="act-btn ghost" id="mnuHome"><span>${esc(T('menu.home'))}</span></button>
    </div>`;
  }

  function bindModalEvents() {
    const body = $('#modalBody');
    body.addEventListener('input', e => {
      const t = e.target;
      if (t && t.id === 'setBgmVol') {
        setBgmVol(parseInt(t.value, 10));
        const v = $('#setBgmVolVal'); if (v) v.textContent = config.bgmVol + '%';
      }
    });
    body.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset && t.dataset.lang) { I.setLang(t.dataset.lang); return; }
      if (t.dataset.sound) { setSound(t.dataset.sound === 'on'); openModal(T('modal.settings'), settingsHTML(), 'settings'); }
      if (t.dataset.bgm) { setBgm(t.dataset.bgm === 'on'); openModal(T('modal.settings'), settingsHTML(), 'settings'); }
      if (t.dataset.cutin) {
        config.cutin = t.dataset.cutin === 'on';
        if (!config.cutin) hideCutin();
        openModal(T('modal.settings'), settingsHTML(), 'settings');
      }
      if (t.dataset.speed) { config.speed = parseFloat(t.dataset.speed); if (S) S.config.speed = config.speed; openModal(T('modal.settings'), settingsHTML(), 'settings'); }
      if (t.dataset.cam) { setCam(t.dataset.cam); openModal(T('modal.settings'), settingsHTML(), 'settings'); }
      if (t.id === 'setRestart' || t.id === 'mnuRestart') {
        closeModal();
        if (S && S.online) { showHome(); return; }
        startGame();
      }
      if (t.id === 'mnuGuide') openModal(T('modal.guide'), guideHTML(), 'guide');
      if (t.id === 'mnuRules') openModal(T('modal.rules'), rulesHTML(), 'rules');
      if (t.id === 'mnuSettings') openModal(T('modal.settings'), settingsHTML(), 'settings');
      if (t.id === 'mnuHome') { closeModal(); showHome(); }
      // online net modals
      if (t.dataset && t.dataset.netWait) {
        closeModal();
        if (S && S.online === 'host') {
          if (S.remotePrompt && S.remotePrompt.kind === 'mulligan') startOppWatchdog('guest_mulligan');
          else startOppWatchdog((S.remote && S.remote.active) ? 'guest_turn' : 'guest_response');
        }
        else if (S && S.online === 'guest') startOppWatchdog('host_turn');
      }
      if (t.dataset && t.dataset.netForfeit) {
        closeModal();
        if (S && S.online === 'host' && !S.over) {
          stopOppWatchdog();
          S.over = true; S.phase = 'over'; S.winner = 0; S.disconnect = true;
          abortMulliganPrompts();
          log(T('log.peerTimeout'));
          broadcastNow();
          showResult();
        }
      }
      if (t.dataset && t.dataset.netLeave) { closeModal(); showHome(); }
      if (t.dataset && t.dataset.netOk) closeModal();
    });
  }

  function setSound(on) {
    config.sound = on; SFX.setEnabled(on);
    $('#soundIcon').textContent = on ? '🔊' : '🔇';
    const bs = $('#btnSound'); if (bs) bs.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) SFX.click();
  }
  function setBgm(on) {
    config.bgm = on;
    if (NC.BGM && NC.BGM.setEnabled) NC.BGM.setEnabled(on);
    syncBgmUI();
  }
  function setBgmVol(v) {
    if (isNaN(v)) return;
    config.bgmVol = Math.max(0, Math.min(100, v));
    if (NC.BGM && NC.BGM.setVolume) NC.BGM.setVolume(config.bgmVol);
  }
  function syncBgmUI() {
    const on = !!config.bgm;
    const icon = $('#bgmIcon'); if (icon) icon.textContent = on ? '🎵' : '🔕';
    const bb = $('#btnBgm');
    if (bb) {
      bb.setAttribute('aria-pressed', on ? 'true' : 'false');
      bb.classList.toggle('is-off', !on);
      bb.title = on ? T('nav.bgmOnTitle') : T('nav.bgmOffTitle');
    }
  }
  function setCam(mode) {
    config.cam = mode;
    $('#game').classList.toggle('cam-flat', mode === 'flat');
    $('#camLabel').textContent = T(mode === 'flat' ? 'nav.camFlat' : 'nav.camFront');
  }
  function setPauseUI() { const b = $('#fxPause'); if (b) { b.classList.toggle('on', pace.paused); b.textContent = T(pace.paused ? 'fx.resume' : 'fx.pause'); } }
  function setFastUI() { const b = $('#fxFast'); if (b) { b.classList.toggle('on', pace.fast); b.textContent = T(pace.fast ? 'fx.fastOn' : 'fx.fast'); } }

  function showHome() {
    if (NCNet && matchState === 'searching') { try { NCNet.cancel(); } catch (e) { /* ignore */ } }
    clearAllChoiceUI();
    closeMatchOverlay();
    leaveOnline();
    if (S) { S.over = true; abortMulliganPrompts(); }
    hideCutin();
    $('#game').classList.remove('banner-on');
    $('#game').classList.add('hidden');
    if (NC.BGM && NC.BGM.stop) NC.BGM.stop();
    $('#home').classList.remove('hidden');
    $('#resultBackdrop').classList.add('hidden');
    $('#expandBackdrop').classList.add('hidden');
    window.scrollTo(0, 0); document.body.scrollTop = 0; document.documentElement.scrollTop = 0;
  }

  function showResult() {
    if (!S || !$('#home').classList.contains('hidden')) return;
    S.resultShown = true;
    showResultView(buildResultView(0));
    if (S.online === 'host') broadcastNow();
  }

  function openGuide() { openModal(T('modal.guide'), guideHTML(), 'guide'); }
  function openRules() { openModal(T('modal.rules'), rulesHTML(), 'rules'); }
  function openSettings() { openModal(T('modal.settings'), settingsHTML(), 'settings'); }
  function openMenu() { openModal(T('modal.menu'), menuHTML(), 'menu'); }

  /* ============================================================
     EVENTS
     ============================================================ */
  function bindEvents() {
    // home
    $('#deckChoices').addEventListener('click', e => {
      const b = e.target.closest('.deck-choice'); if (!b) return;
      config.deck = b.dataset.deck;
      $$('.deck-choice').forEach(x => x.classList.toggle('selected', x === b));
      SFX.select();
    });
    $('#orderSeg').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      config.order = b.dataset.order;
      $$('#orderSeg button').forEach(x => x.classList.toggle('selected', x === b));
      SFX.select();
    });
    if ($('#modeSeg')) {
      $('#modeSeg').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        config.mode = b.dataset.mode;
        $$('#modeSeg button').forEach(x => x.classList.toggle('selected', x === b));
        const online = config.mode === 'online';
        const ob = $('#orderBlock'); if (ob) ob.classList.toggle('online-dim', online);
        const on = $('#onlineOrderNote'); if (on) on.classList.toggle('hidden', !online);
        const nc = $('#noteCpu'); if (nc) nc.classList.toggle('hidden', online);
        const no = $('#noteOnline'); if (no) no.classList.toggle('hidden', !online);
        const sl = $('#startBtnLabel'); if (sl) sl.textContent = T(online ? 'start.onlineBtn' : 'start.btn');
        SFX.select();
      });
    }
    $('#startBtn').addEventListener('click', () => {
      if (config.mode === 'online') { startMatchmaking(); return; }
      SFX.click();
      startGame();
    });
    if ($('#matchCancel')) $('#matchCancel').addEventListener('click', () => { SFX.click(); cancelMatchmaking(); });
    const mqRedraw = $('#mulliganRedraw'); if (mqRedraw) mqRedraw.addEventListener('click', e => { e.stopPropagation(); chooseMulligan(true); });
    const mqKeep = $('#mulliganKeep'); if (mqKeep) mqKeep.addEventListener('click', e => { e.stopPropagation(); chooseMulligan(false); });
    $('#homeGuideBtn').addEventListener('click', openGuide);
    $('#homeRulesBtn').addEventListener('click', openRules);

    // top nav
    $('#btnHome').addEventListener('click', () => {
      if (S && !S.over && S.T > 0) { if (!confirm(T('confirm.leave'))) return; }
      showHome();
    });
    $('#btnMenu').addEventListener('click', openMenu);
    $('#btnCam').addEventListener('click', () => { setCam(config.cam === 'flat' ? 'front' : 'flat'); SFX.click(); });
    $('#btnBook').addEventListener('click', openGuide);
    $('#btnSound').addEventListener('click', () => setSound(!config.sound));
    $('#btnBgm').addEventListener('click', () => { setBgm(!config.bgm); SFX.click(); });
    $('#btnSettings').addEventListener('click', openSettings);
    $('#guideBtn').addEventListener('click', openGuide);
    const hintBtn = $('#hintBtn'); if (hintBtn) hintBtn.addEventListener('click', () => { SFX.click(); openModal(T('modal.hints'), hintHTML(), 'hints'); });
    const cutinSkip = $('#cutinSkip'); if (cutinSkip) cutinSkip.addEventListener('click', e => { e.stopPropagation(); hideCutin(); SFX.click(); });
    // Web Audio はユーザー操作後に解錠（デフォルトミュートではないが無操作では鳴らない）
    document.addEventListener('pointerdown', () => { if (SFX.unlock) SFX.unlock(); }, { once: true, passive: true });
    $('#retryBtn').addEventListener('click', () => {
      if (S && S.online) { if (!S.over && !confirm(T('confirm.leave'))) return; showHome(); return; }
      if (S && !S.over && S.T > 0 && !confirm(T('confirm.restart'))) return;
      startGame();
    });

    // end turn
    $('#endTurnBtn').addEventListener('click', () => {
      if (!S || S.busy || S.over || S.active !== 0 || S.phase !== 'main') return;
      SFX.click();
      if (S.online === 'guest') {
        S.busy = true;
        render();
        sendToHost({ t: 'endTurn' });
        return;
      }
      runHuman(async () => { await endTurn(); });
    });

    // banner controls
    $('#fxPause').addEventListener('click', () => { pace.paused = !pace.paused; setPauseUI(); SFX.click(); });
    $('#fxFast').addEventListener('click', () => { pace.fast = !pace.fast; setFastUI(); SFX.click(); });

    // modals
    $('#modalClose').addEventListener('click', closeModal);
    $('#modalBackdrop').addEventListener('click', e => { if (e.target === $('#modalBackdrop')) closeModal(); });
    bindModalEvents();

    // hand expand
    $('#handExpandBtn').addEventListener('click', () => { $('#expandBackdrop').classList.remove('hidden'); render(); });
    $('#expandClose').addEventListener('click', () => $('#expandBackdrop').classList.add('hidden'));
    $('#expandBackdrop').addEventListener('click', e => {
      if (e.target === $('#expandBackdrop')) { $('#expandBackdrop').classList.add('hidden'); return; }
      const x = e.target.closest('.xcard');
      if (x) { e.stopPropagation(); $('#expandBackdrop').classList.add('hidden'); handleCardClick(+x.dataset.uid); }
    });

    // result
    $('#resultAgain').addEventListener('click', () => {
      if (S && S.online) {
        $('#resultBackdrop').classList.add('hidden');
        showHome();
        setTimeout(() => { if (config.mode === 'online') startMatchmaking(); }, 60);
        return;
      }
      startGame();
    });
    $('#resultHome').addEventListener('click', () => showHome());
    $('#resultView').addEventListener('click', () => $('#resultBackdrop').classList.add('hidden'));

    // global card/action click
    document.addEventListener('click', e => {
      // 盤面上の発動ポップアップ（応答 / 伏せ札発動）
      const popPick = e.target.closest('[data-pop-pick]');
      if (popPick && S && S.response) {
        const uid = +popPick.dataset.popPick;
        if (S.response.items.includes(uid)) { popupPickUid = uid; S.response.pendingUid = uid; SFX.select(); S.selectedUid = uid; render(); }
        return;
      }
      const popAct = e.target.closest('#bpActivate');
      if (popAct && S) { popupActivate(+popAct.dataset.popUid); return; }
      const popPass = e.target.closest('#bpPass');
      if (popPass && S && S.response) { SFX.click(); if (S.response) S.response.pendingUid = null; S.response.resolve(null); return; }
      const popInspect = e.target.closest('#bpInspect');
      if (popInspect && S) {
        const uid = +popInspect.dataset.popUid;
        if (!isNaN(uid)) { S.selectedUid = uid; SFX.select(); render(); const cp = $('#contextPanel'); if (cp) cp.scrollTop = 0; }
        return;
      }
      // 選択・確認バー（戻る / やめる / 選び直す / 確定）
      const cbEl = e.target.closest('[data-cb]');
      if (cbEl && S) {
        const act = cbEl.dataset.cb;
        if (act === 'confirm-target') confirmTargetPick();
        else if (act === 'clear-target') clearTargetPick();
        else if (act === 'prev-target') prevTargetPick();
        else if (act === 'cancel-target') cancelTargetPick();
        else if (act === 'confirm-response') confirmResponsePick();
        else if (act === 'clear-response') clearResponsePick();
        else if (act === 'pass-response') { if (S.response) { S.response.pendingUid = null; SFX.click(); S.response.resolve(null); } }
        else if (act === 'confirm-action') confirmStagedAction();
        else if (act === 'cancel-action') cancelStagedAction();
        else if (act === 'deselect') deselectCard();
        return;
      }
      const actEl = e.target.closest('[data-act]');
      if (actEl && S) {
        const a = currentActions[+actEl.dataset.act];
        if (a) handleActionClick(a);
        return;
      }
      const targetEl = e.target.closest('[data-target]');
      if (targetEl && S && S.targetMode) {
        pickTargetCandidate(+targetEl.dataset.target);
        return;
      }
      const confirmTargetEl = e.target.closest('[data-confirm-target]');
      if (confirmTargetEl && S && S.targetMode) { confirmTargetPick(); return; }
      const clearTargetEl = e.target.closest('[data-clear-target]');
      if (clearTargetEl && S && S.targetMode) { clearTargetPick(); return; }
      const prevTargetEl = e.target.closest('[data-prev-target]');
      if (prevTargetEl && S && S.targetMode) { prevTargetPick(); return; }
      const cancelEl = e.target.closest('[data-cancel-target]');
      if (cancelEl && S && S.targetMode) { cancelTargetPick(); return; }
      const respEl = e.target.closest('[data-resp]');
      if (respEl && S && S.response) {
        armResponse(+respEl.dataset.resp);
        return;
      }
      const confirmRespEl = e.target.closest('[data-confirm-resp]');
      if (confirmRespEl && S && S.response) { confirmResponsePick(); return; }
      const clearRespEl = e.target.closest('[data-clear-resp]');
      if (clearRespEl && S && S.response) { clearResponsePick(); return; }
      const passEl = e.target.closest('[data-pass]');
      if (passEl && S && S.response) { SFX.click(); if (S.response) S.response.pendingUid = null; S.response.resolve(null); return; }
      // card click
      const uidEl = e.target.closest('[data-uid]');
      if (uidEl && S) {
        // ignore clicks inside modal/expand handled separately
        handleCardClick(+uidEl.dataset.uid);
        return;
      }
      // 空白クリックで選択解除（盤面のカード・ボタン以外）
      if (S && !S.over && !S.targetMode && !S.response) {
        const t = e.target;
        const onBlankBoard = t.closest('#boardStage') && !t.closest('.board-popup, button, [data-uid], [data-act], [data-cb]');
        const onBlankGame = t === $('#game') || t === $('#boardStage') || t.classList && (t.classList.contains('board3d') || t.classList.contains('board') || t.classList.contains('battle-area') || t.classList.contains('half'));
        if (onBlankBoard || onBlankGame) {
          if (stagedAction) { stagedAction = null; render(); }
          else if (S.selectedUid != null) deselectCard();
        }
      }
    });

    // keyboard
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!$('#expandBackdrop').classList.contains('hidden')) $('#expandBackdrop').classList.add('hidden');
        else if (!$('#modalBackdrop').classList.contains('hidden')) closeModal();
        else if (S && S.targetMode) backTargetOrCancel();
        else if (stagedAction) cancelStagedAction();
        else if (S && S.response && S.response.player === 0 && S.response.pendingUid) clearResponsePick();
        else if (S && S.selectedUid != null) deselectCard();
      }
    });
    window.addEventListener('resize', () => { if (S) requestAnimationFrame(() => { renderArrows(); renderRipples(); positionBoardPopup(); }); });
    document.addEventListener('scroll', () => { if (S) requestAnimationFrame(positionBoardPopup); }, { capture: true, passive: true });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (S) requestAnimationFrame(positionBoardPopup); });
  }

  /* ============================================================
     INIT
     ============================================================ */
  /* ============================================================
     LANGUAGE UI
     ============================================================ */
  function renderHomeDecks() {
    const wrap = $('#deckChoices'); if (!wrap) return;
    const mk = dk => {
      const leader = CARDS[DECKS[dk].leader];
      const listNames = DECKS[dk].list.map(id => I.cardName(CARDS[id])).join(T('list.sep'));
      const cls = ['deck-choice', dk]; if (config.deck === dk) cls.push('selected');
      return `<button class="${cls.join(' ')}" data-deck="${dk}">
        <div class="dc-art"><img src="${IMG}${leader.img}" alt="${esc(I.cardName(leader))}"></div>
        <div class="dc-info">
          <b class="dc-name">${esc(I.deck(dk, 'name'))} <i>${esc(I.deck(dk, 'color'))}</i></b>
          <span class="dc-leader">${esc(T('deck.leaderLine', { name: I.cardName(leader), life: leader.life, dmg: leader.dmg, pow: leader.pow }))}</span>
          <span class="dc-catch">${esc(I.deck(dk, 'catch'))}</span>
          <small>${esc(T('deck.listLine', { list: listNames }))}</small>
        </div>
        <span class="dc-check">✓</span>
      </button>`;
    };
    wrap.innerHTML = mk('N') + mk('S');
  }
  function updateStartLabel() {
    const sl = $('#startBtnLabel'); if (sl) sl.textContent = T(config.mode === 'online' ? 'start.onlineBtn' : 'start.btn');
  }
  function renderLangTabs() {
    I.buildLangTabs($('#homeLangTabs'), { short: true });
    I.buildLangTabs($('#gameLangTabs'), { short: true });
  }
  function applyLanguage() {
    I.applyStatic();
    renderHomeDecks();
    renderLangTabs();
    updateStartLabel();
    syncBgmUI();
    setPauseUI(); setFastUI();
    setCam(config.cam);
    if (S) render();
    const key = currentModalKey;
    if (key && !$('#modalBackdrop').classList.contains('hidden')) {
      if (key === 'settings') openModal(T('modal.settings'), settingsHTML(), 'settings');
      else if (key === 'guide') openModal(T('modal.guide'), guideHTML(), 'guide');
      else if (key === 'rules') openModal(T('modal.rules'), rulesHTML(), 'rules');
      else if (key === 'menu') openModal(T('modal.menu'), menuHTML(), 'menu');
      else if (key === 'hints') openModal(T('modal.hints'), hintHTML(), 'hints');
    }
  }

  function init() {
    I.onChange(() => applyLanguage());
    bindEvents();
    setupNet();
    setSound(true);
    if (NC.BGM) {
      if (NC.BGM.isEnabled) config.bgm = NC.BGM.isEnabled();
      if (NC.BGM.getVolume) config.bgmVol = NC.BGM.getVolume();
    }
    renderLangTabs();
    I.applyStatic();
    renderHomeDecks();
    updateStartLabel();
    syncBgmUI();
    setCam('front');
    render();
  }
  init();

  // debug / test API (read-only state access + helpers)
  window.__NC = {
    getState: () => S,
    getConfig: () => config,
    getUI: () => ({
      staged: stagedAction ? { uid: stagedAction.uid, label: stagedAction.label } : null,
      targetPending: S && S.targetMode ? S.targetMode.pendingUid : null,
      responsePending: S && S.response ? S.response.pendingUid : null
    }),
    deselect: deselectCard,
    getMatchState: () => matchState,
    start: startGame,
    chooseMulligan,
    setConfig: c => Object.assign(config, c),
    attack: (pi, attUid, tgtUid) => declareAttack(pi, findCard(attUid), findCard(tgtUid)),
    render: () => render(),
    previewCutin: opts => displayCutin(Object.assign({ cardId: 'shikamaru', technique: SM('shikamaru'), sub: CM('shikamaru'), chakra: 1, dmg: 0, side: 'my', kind: 'support' }, opts || {})),
    hideCutin,
    cards: CARDS
  };
})();
