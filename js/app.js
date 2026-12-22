/* ============================================================
   NARUTO カードゲーム 体験ファンGAME — main app
   UI / ゲームエンジン / CPU / 演出
   ============================================================ */
(function () {
  'use strict';

  const NC = window.NC;
  const { CARDS, DECKS, IMG, TIMING_LABEL, TYPE_LABEL, SFX, SUPPORT_IMG, rulesText } = NC;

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
  const cname = c => c.d.exName || c.d.name;
  const cardImg = c => IMG + c.d.img;
  const pn = p => p.i === 0 ? 'あなた' : ((S && S.online) ? '相手' : 'CPU');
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
  function toast(msg, priv) {
    const el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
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
      i, dk, human, name: human ? 'あなた' : 'CPU',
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
      ui: { main: 'あなたの番', sub: 'メイン', cls: '' }, pause: false,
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
    let show = false, decided = false, online = false, starting = false, title = '最初の手札（5枚）';
    if (S && !S.over) {
      if (S.online === 'guest') {
        online = true;
        show = !!(S.view && S.view.mode === 'mulligan');
        if (show) {
          const m = S.view.mulligan || {};
          if (m.id != null && m.id !== guestMulliganId) { guestMulliganId = m.id; guestMulliganSent = false; }
          starting = !!m.starting;
          decided = !!(guestMulliganSent || m.id == null);
          title = '最初の手札（5枚）｜オンライン対戦';
        }
      } else if (S.phase === 'mulligan' && S.mulligan) {
        online = !!S.online;
        show = true;
        starting = !!S.mulligan.starting;
        decided = !!S.mulligan.decided[0];
        if (online) title = '最初の手札（5枚）｜オンライン対戦';
      }
    }
    bd.classList.toggle('hidden', !show);
    if (!show) return;
    const hand = (S.players[0] && S.players[0].hand) || [];
    const hEl = $('#mulliganHand');
    if (hEl) hEl.innerHTML = hand.map(c => `<div class="m-card"><img src="${cardImg(c)}" alt="${esc(cname(c))}" draggable="false"><span>${esc(cname(c))}</span></div>`).join('');
    const tr = $('#mulliganTitle'); if (tr) tr.textContent = title.replace('（5枚）', `（${hand.length}枚）`);
    const tx = $('#mulliganText');
    if (tx) tx.textContent = (decided && starting) ? '手札を確認しています…' : (decided ? '選択しました。相手の準備ができたら対戦開始です。' : '先攻・後攻とも1回だけ、5枚まとめて山札に戻してシャッフルし、引き直せます。');
    const rb = $('#mulliganRedraw'), kb = $('#mulliganKeep');
    if (rb) rb.disabled = decided;
    if (kb) kb.disabled = decided;
    const st = $('#mulliganStatus');
    if (st) st.textContent = decided ? (starting ? '対戦を開始します…' : '選択を送信しました。相手の選択を待っています…') : `手札 ${hand.length}枚`;
  }
  async function beginMulliganOffline() {
    const st = S;
    const p0 = S.players[0], p1 = S.players[1];
    const cpuRedraw = shouldCpuMulligan(p1);
    S.mulligan.decided[1] = true; S.mulligan.redraw[1] = cpuRedraw;
    const humanRedraw = await promptMulligan(0);
    if (S !== st || !S || S.over) return;
    if (humanRedraw) { performMulligan(p0); log('あなた：手札5枚を引き直した'); }
    else log('あなた：手札をキープ');
    if (cpuRedraw) { performMulligan(p1); log('CPU：手札5枚を引き直した'); }
    else log('CPU：手札をキープ');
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
    if (hostRedraw) { performMulligan(p0); log('あなた：手札5枚を引き直した'); }
    else log('あなた：手札をキープ');
    if (guestRedraw) { performMulligan(p1); log('相手：手札5枚を引き直した'); }
    else log('相手：手札をキープ');
    S.mulligan.decided[0] = true; S.mulligan.decided[1] = true; S.mulligan.starting = true;
    S.remotePrompt = null;
    stopOppWatchdog();
    setStatus(st.firstPlayer === 0 ? 'あなたの番' : '相手の番', 'メイン', '');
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
    log('対戦開始！ あなた：' + DECKS[p0.dk].name + ' ／ CPU：' + DECKS[p1.dk].name + ' ／ ' + (humanFirst ? 'あなたが先攻' : 'CPUが先攻'));
    S.phase = 'mulligan'; S.busy = true;
    S.mulligan = { decided: [false, false], redraw: [false, false], waiting: null, resolve: null };
    setStatus('手札の引き直し', '1回だけ引き直せます', '');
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
    log('対戦開始！ あなた：' + DECKS[p0.dk].name + ' ／ 相手：' + DECKS[p1.dk].name + ' ／ ' + (hostFirst ? 'あなたが先攻' : '相手が先攻') + ' ／ シード ' + seed);
    S.phase = 'mulligan'; S.busy = true;
    S.mulligan = { decided: [false, false], redraw: [false, false], waiting: null, resolve: null };
    setStatus('手札の引き直し', hostFirst ? 'あなたが先攻' : '相手が先攻', '');
    render();
    startOnlineMulligan();
  }

  function drawCards(p, n, silent) {
    for (let k = 0; k < n; k++) {
      if (!p.deck.length) { if (!silent) { loseGame(p, '山札が尽きた'); return; } else continue; }
      const c = p.deck.shift(); c.zone = 'hand'; p.hand.push(c);
      if (!silent) { log(`${pn(p)}はカードを1枚ドロー（残り山札 ${p.deck.length}）`); SFX.draw(); }
    }
  }

  function checkWin() {
    if (!S || S.over) return true;
    for (const p of S.players) {
      if (p.leader.lp <= 0) { loseGame(p, 'リーダーのLPが0になった'); return true; }
    }
    return S.over;
  }
  function loseGame(loser, reason) {
    if (!S || S.over) return;
    S.over = true; S.winner = 1 - loser.i; S.phase = 'over';
    log(`${pn(loser)}の負け（${reason}）／ ${pn(S.players[S.winner])}の勝ち！`, 'big');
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
    setStatus(p.i === 0 ? 'あなたの番' : '相手の番', 'メイン', '');
    log(`── TURN ${S.T}：${pn(p)}のターン（リフレッシュ）`);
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
    setStatus('相手の番', 'メイン', '');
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
    log('エンドフェイズ：一時効果の終了・HP全回復');
    setStatus(S.active === 0 ? 'あなたの番' : '相手の番', 'エンド', '');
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
    toast(`公開：${cname(card)}`);
  }

  async function doSummon(pi, card, reason) {
    const p = S.players[pi];
    if (p.field.length >= 5) { takeCard(p, card); card.zone = 'trash'; p.trash.push(card); log(`場がいっぱいで ${cname(card)} は登場できない`); render(); return; }
    if (card.zone !== 'limbo') takeCard(p, card);
    resetCard(card); if (reason && reason.negate) card.neg = true; card.zone = 'field'; card.st = S.T;
    p.field.push(card);
    S.stats.summons++;
    S.glow = { uid: card.uid, color: 'blue' };
    const rl = reason && reason.label ? reason.label : '登場';
    log(`${pn(p)}：${cname(card)}を登場（${rl}）`);
    SFX.summon();
    S.banner = { badge: '', badgeClass: '', kicker: '登場', title: `${pn(p)}：${cname(card)}`, desc: (reason && reason.text) || 'キャラクターが登場しました', thumbId: card.id, chain: null };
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
    log(`${pn(p)}の ${cname(c)} がKO`);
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
      if (!cands.length) log('→ トラッシュに対象がいない');
      else if (p.field.length >= 5) log('→ 場がいっぱいで、トラッシュから登場できない');
      else {
        const pick = await chooseTarget(p, 'ガマブン太：トラッシュから登場させるカード（EX以外のナルト・自来也・ミナト）', cands, { optional: false, cpuPick: cs => cs.slice().sort((a, b) => powOf(b) - powOf(a))[0] });
        if (pick) { p.trash.splice(p.trash.indexOf(pick), 1); await doSummon(pi, pick, { label: 'ガマブン太の効果', text: 'トラッシュから登場' }); }
        else log('→ トラッシュに対象がいない');
      }
    }
    if (card.id === 'manda') {
      if (!p.deck.length) { log('デッキが空で公開できない'); return; }
      const top = p.deck[0];
      log(`${pn(p)}：マンダの登場時、デッキの一番上を公開 →「${cname(top)}」`); revealTop(top);
      if (top.d.type === 'char') { p.deck.shift(); await doSummon(pi, top, { label: 'マンダの効果', text: 'デッキの上から登場' }); }
      else log('→ EX以外のキャラではなかった');
    }
    if (card.id === 'exnaruto') {
      const fromDeck = p.deck.filter(c => c.d.type === 'char' && c.d.name === 'うずまきナルト');
      const fromTrash = p.trash.filter(c => c.d.type === 'char' && c.d.name === 'うずまきナルト');
      let pick = null;
      if (p.human) {
        const opts = []; if (fromDeck.length) opts.push(fromDeck[0]); if (fromTrash.length) opts.push(fromTrash[0]);
        if (opts.length) pick = await chooseTarget(p, 'EXナルト：デッキかトラッシュから「うずまきナルト」を1枚まで登場（効果は無効）', opts, { optional: true, label: c => (c.zone === 'deck' ? 'デッキから：' : 'トラッシュから：') + cname(c) });
      } else { pick = fromTrash[0] || fromDeck[0] || null; }
      if (pick) {
        const z = p.deck.includes(pick) ? 'deck' : 'trash';
        p[z].splice(p[z].indexOf(pick), 1); if (z === 'deck') shuffle(p.deck);
        await doSummon(pi, pick, { label: 'EXナルトの効果（効果無効）', text: '効果を無効にして登場', negate: true });
      } else log('→ デッキ・トラッシュに対象なし');
    }
    if (card.id === 'exsasuke') {
      const opp = S.players[1 - pi];
      const cands = [opp.leader, ...opp.field];
      const pick = await chooseTarget(p, 'EXサスケ：アタック不可にする相手のリーダーかキャラを1体選ぶ（次の相手ターン終了時まで）', cands, { optional: false, cpuPick: cs => cpuPickExSasukeTarget(pi, cs) });
      if (pick) {
        pick.noAtk = (S.active === pick.owner) ? S.T + 2 : S.T + 1;
        log(`→ ${cname(pick)} は次の相手ターン終了までアタックできない`); toast(`${cname(pick)} アタック不可`);
      }
      render(); await wait(400);
    }
    if (card.id === 'itachi') {
      const list = [S.players[0].leader, S.players[1].leader, ...allFieldChars()];
      const pick = await chooseTarget(p, 'うちはイタチ：アタック不可にするカードを選ぶ（デッキの一番上を公開）', list, { optional: false, cpuPick: cs => cs.slice().sort((a, b) => (b.owner === 0 ? 1 : 0) - (a.owner === 0 ? 1 : 0) || scoreFor(1 - pi, b) - scoreFor(1 - pi, a))[0] });
      if (!p.deck.length) { log('デッキが空で公開できない'); return; }
      const top = p.deck[0];
      log(`${pn(p)}：うちはイタチの登場時、デッキの一番上を公開 →「${cname(top)}」`); revealTop(top);
      if (pick && top.d.tags && top.d.tags.includes('うちは一族')) {
        pick.noAtk = (S.active === pick.owner) ? S.T + 2 : S.T + 1;
        log(`→ うちは一族！ ${cname(pick)} は次のターン中アタックできない`); toast(`うちは一族！ ${cname(pick)} アタック不可`);
      } else log('→ うちは一族ではなかった');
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
    const m = {
      shikamaru: 'このカードを登場させ、そのアタックを止める。',
      choji: 'このカードを登場させ、選んだキャラのパワーをこのターン中2倍にする。',
      naruto: 'キャラすべてをKOする。',
      hinata: 'EX以外のキャラ1枚を選び、KOする。',
      kakashi: 'サポートの発動を無効にする。その後、自分のライフを1減らす。',
      jiraiya: 'レスト状態のキャラを2枚まで選び、KOする。',
      sasuke: 'キャラすべてをKOする。',
      karin: 'このカードを登場させ、ライフを2得る。',
      suigetsu: 'このカードを登場させ、選んだキャラはこのターン中、相手のサポート効果を受けない。',
      shisui: 'サポートの発動を無効にする。その後、次の自分のターン終了まで自分はチャクラを表にできない。',
      orochimaru: 'レスト状態のキャラを2枚まで選び、KOする。',
      sakura: 'キャラ1枚を選び、持ち主の手札に戻す。'
    };
    return m[card.id] || '';
  }

  function mkSupportItem(pi, card, ctx, n) {
    const sup = card.d.sup;
    return {
      n, kind: 'support', player: pi, card, ctx: ctx || null,
      title: `${pn(S.players[pi])}の${card.d.name}「${sup.n}」`, short: sup.n, desc: supportDesc(card),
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
    let kicker = '効果を処理中';
    let desc = cur.desc;
    if (S.resolving) kicker = `解決中 ${S.resolving.index} / ${S.resolving.total}`;
    else if (S.response || (S.remotePrompt && S.remotePrompt.kind === 'response')) {
      const rp = S.response ? S.response.player : 1;
      const who = rp === 0 ? 'あなた' : (S.online ? '相手' : 'CPU');
      kicker = `${who}のカットイン`;
      if (cur.kind === 'attack') {
        desc = `${pn(S.players[1 - cur.player])}の${isLeader(cur.target) ? 'リーダー' : cname(cur.target)}へのアタック。` + (rp === 0 ? 'サポートで割り込めます' : '応答待ちです…');
      } else {
        desc = `${pn(S.players[cur.player])}が「${cur.short}」を発動。` + (rp === 0 ? '無効にするサポートで割り込めます' : '応答待ちです…');
      }
    } else {
      const last = S.chain[S.chain.length - 1];
      const who = last.player === 0 ? 'あなた' : (S.online ? '相手' : 'CPU');
      kicker = last.kind === 'attack' ? `${who}のアタック` : `${who}のカットイン`;
    }
    S.banner = {
      badge: cur.n, badgeClass: cur.kind === 'attack' ? 'attack' : '', kicker, title: cur.title, desc,
      thumbId: cur.thumbId || (cur.card && cur.card.id), chain: chainPills,
      kind: cur.kind, cutin: /カットイン|アタック/.test(kicker), responding: (!!S.response || !!(S.remotePrompt && S.remotePrompt.kind === 'response')) && !S.resolving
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
    log(`${pn(p)}：チェーン「${sup.n}」（${card.d.name}／チャクラ${sup.c}）`);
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
      setStatus('解決中', '自動で進みます', 'resolving');
      showChainBanner(); render();
      await wait(1150);
      if (S.over) break;
      if (item.negated) {
        log(`→「${item.short}」は無効になった（効果なし）`);
        toast(`${item.short} は無効`);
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
    if (item.stopped) { log('→ アタックは止められた'); toast('アタック停止'); render(); await wait(350); return; }
    const attackerAlive = isLeader(attacker) ? attacker.zone === 'leader' : attacker.zone === 'field';
    if (!attackerAlive) { log('→ アタックしたカードがいない'); render(); await wait(300); return; }
    if (isLeader(target)) {
      const dmg = dmgOf(attacker);
      def.leader.lp = Math.max(0, def.leader.lp - dmg);
      SFX.hit(); S.hitUid = def.leader.uid; S.glow = { uid: def.leader.uid, color: 'purple' }; pulseTarget(def.leader.uid, 'red');
      log(`→ ${pn(def)}のリーダーに ${dmg} ダメージ（残りLP ${def.leader.lp}）`, 'big');
      toast(`リーダーに ${dmg} ダメージ！`);
      render(); await wait(700);
      S.hitUid = null; S.glow = null;
    } else {
      if (target.zone !== 'field') { log('→ 対象はいなくなった'); render(); await wait(250); return; }
      if (powOf(attacker) >= hpOf(target)) {
        log(`→ パワー${powOf(attacker)} が HP${hpOf(target)} 以上！`);
        pulseTarget(target.uid, 'red');
        koCard(target); render(); await wait(500);
      } else {
        log(`→ パワー${powOf(attacker)} は HP${hpOf(target)} に届かず`);
        toast(`届かず（POW ${powOf(attacker)} ＜ HP ${hpOf(target)}）`);
        render(); await wait(400);
      }
    }
    checkWin();
  }

  async function resolveSupportEffect(item, idx) {
    const pi = item.player, p = S.players[pi], card = item.card, sup = card.d.sup;
    const ctx = item.ctx;
    let summoned = false;
    const summonSelf = async () => { await doSummon(pi, card, { label: sup.n, text: 'サポートから登場' }); summoned = true; };
    const fromUid = 'fxThumb';
    const arrowTo = (target, n) => { S.arrows = [{ fromUid, toUid: target.uid, nFrom: String(item.n), nTo: '' }]; S.glow = { uid: target.uid, color: 'purple' }; pulseTarget(target.uid, 'purple'); };

    switch (card.id) {
      case 'shikamaru':
        if (ctx) { ctx.stopped = true; log('→ アタックを止めた'); toast('影真似の術！ アタック停止'); }
        await summonSelf(); break;
      case 'choji': {
        const cands = allFieldChars().filter(c => !protectedFrom(c, pi));
        const pick = await chooseTarget(p, '倍化の術：パワーを2倍にするキャラを選ぶ', cands, { optional: false, cpuPick: cs => cpuPickOwn(pi, cs) });
        if (pick) { pick.dbl = true; log(`→ ${cname(pick)} のパワーが2倍（${powOf(pick)}）`); toast(`${cname(pick)} POW×2`); }
        await summonSelf(); break;
      }
      case 'suigetsu': {
        const cands = allFieldChars();
        const pick = await chooseTarget(p, '水化の術：相手のサポート効果を受けなくするキャラを選ぶ', cands, { optional: false, cpuPick: cs => cpuPickOwn(pi, cs) });
        if (pick) { pick.imm = true; log(`→ ${cname(pick)} はこのターン、相手のサポート効果を受けない`); toast(`${cname(pick)} サポート耐性`); }
        await summonSelf(); break;
      }
      case 'karin':
        p.leader.lp = Math.min(p.leader.maxLp + 10, p.leader.lp + 2); SFX.heal();
        log(`→ ${pn(p)}のライフ+2（LP ${p.leader.lp}）`); toast('LIFE +2');
        await summonSelf(); break;
      case 'naruto': case 'sasuke': {
        const cands = allFieldChars().filter(c => !protectedFrom(c, pi));
        log(`→ キャラすべてをKO（${cands.length}枚）`); toast(`${sup.n}！！`); SFX.attack();
        for (const c of cands) koCard(c);
        render(); await wait(650); break;
      }
      case 'hinata': {
        const cands = allFieldChars().filter(c => !isEX(c) && !protectedFrom(c, pi));
        const pick = await chooseTarget(p, '八卦空掌：KOするキャラ（EX以外）を選ぶ', cands, { optional: false, cpuPick: cs => cpuPickEnemy(pi, cs) });
        if (pick) { arrowTo(pick, item.n); render(); await wait(350); koCard(pick); render(); await wait(450); }
        break;
      }
      case 'jiraiya': case 'orochimaru': {
        for (let i = 0; i < 2; i++) {
          const cands = allFieldChars().filter(c => c.rested && !protectedFrom(c, pi) && c.zone === 'field');
          const pick = await chooseTarget(p, `${sup.n}：KOするレスト中のキャラ（${i + 1}枚目・2枚まで）`, cands, { optional: true, cpuPick: cs => cpuPickEnemy(pi, cs) });
          if (!pick) break;
          arrowTo(pick, item.n); render(); await wait(300);
          koCard(pick); render(); await wait(350);
        }
        break;
      }
      case 'kakashi': {
        const prev = findPrevItem(idx);
        if (prev) { prev.negated = true; log(`→「${prev.short}」を無効化`); toast(`雷切！「${prev.short}」無効`); }
        p.leader.lp = Math.max(0, p.leader.lp - 1); SFX.hit();
        log(`→ ${pn(p)}のライフ-1（LP ${p.leader.lp}）`); render(); await wait(550);
        break;
      }
      case 'shisui': {
        const prev = findPrevItem(idx);
        if (prev) { prev.negated = true; log(`→「${prev.short}」を無効化`); toast(`別天神！「${prev.short}」無効`); }
        p.lock = (S.active === pi) ? S.T + 2 : S.T + 1;
        log(`→ ${pn(p)}は次の自分のターン終了までチャクラを表向きにできない`); render(); await wait(550);
        break;
      }
      case 'sakura': {
        const cands = allFieldChars().filter(c => !protectedFrom(c, pi));
        const pick = await chooseTarget(p, 'しゃーんなろー!!：手札に戻すキャラを選ぶ', cands, { optional: false, cpuPick: cs => cpuPickEnemy(pi, cs) });
        if (pick) {
          arrowTo(pick, item.n); S.glow = { uid: pick.uid, color: 'purple' }; render(); await wait(450);
          bounceCard(pick); log(`→ ${cname(pick)} を持ち主の手札に戻した`); toast(`${cname(pick)} を手札へ`); SFX.support();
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
      title: `${pn(p)}の${cname(attacker)}の攻撃`, short: `${cname(attacker)}の攻撃`,
      desc: `${pn(opp)}の${isLeader(target) ? 'リーダー' : cname(target)}にアタック`, stopped: false, negated: false, thumbId: attacker.id
    };
    S.chain = [item]; S.phase = 'attack';
    SFX.attack();
    log(`${pn(p)}：${cname(attacker)} が ${isLeader(target) ? 'リーダー' : cname(target)} にアタック`);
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
      if (S.active === 1) setStatus('相手の番', S.online ? 'メイン' : '自動で進みます', S.online ? '' : 'cpu');
    }
    render();
  }

  async function jugoTrigger(p) {
    if (!p.deck.length) { log('デッキが空で公開できない'); return; }
    const top = p.deck[0];
    log(`${pn(p)}：重吾のアタック時、デッキの一番上を公開 →「${cname(top)}」`); revealTop(top);
    if (top.d.type === 'char' && (top.d.name === 'うちはサスケ' || (top.d.tags && top.d.tags.includes('鷹')))) {
      p.deck.shift();
      await doSummon(p.i, top, { label: '重吾の効果', text: 'デッキの上から登場' });
    } else log('→ 条件に合わずそのまま');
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
      setStatus('応答の番', 'サポート', 'response');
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
      setStatus('相手の応答待ち', 'サポート', 'response');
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
      S.remotePrompt = {
        id, kind: 'target', prompt, optional: opts.optional !== false,
        cancelable, mandatory: !cancelable,
        cancelLabel: opts.cancelLabel || (opts.optional === false ? 'キャンセル不可' : '選ばない（やめる）'),
        allowBack: !!opts.allowBack, backLabel: opts.backLabel || '1つ前の選択に戻る',
        candidates: candidates.map(c => c.uid),
        candInfo: candidates.map(c => ({
          uid: c.uid,
          label: opts.label ? opts.label(c) : cname(c) + (isLeader(c) ? '（リーダー）' : ''),
          small: isLeader(c) ? `LP ${Math.max(0, c.lp)}` : `DMG ${dmgOf(c)} / POW ${powOf(c)} / HP ${hpOf(c)}`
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
    for (const c of picks) { const i = p.field.indexOf(c); if (i >= 0) p.field.splice(i, 1); cardToTrash(p, c); log(`${pn(p)}：${cname(c)} をトラッシュに置いた`); }
    takeCard(p, ex);
    SFX.resolve();
    await doSummon(p.i, ex, { label: 'EX登場', text: ex.d.ex.cond });
  }

  async function exAction(pi, ex) {
    const p = S.players[pi];
    // EX登場は「選択→確定」を1段ずつ確認でき、確定（全コスト選択完了）までは何も消費しない。
    // 2段目からは1段目へ戻って選び直せる／途中でEX登場自体をやめられる。
    const steps = [];
    if (ex.id === 'bunta' || ex.id === 'exnaruto') {
      steps.push({ prompt: `トラッシュに置く：パワー10以上のキャラ（${ex.d.ex.cond}）`, cands: () => exSacrificeCandidates(p, ex) });
    }
    if (ex.id === 'exsasuke') {
      steps.push({ prompt: 'トラッシュに置く：「鷹」のキャラ', cands: () => exSacrificeCandidates(p, ex) });
    }
    if (ex.id === 'exnaruto' || ex.id === 'exsasuke' || ex.id === 'manda') {
      steps.push({ prompt: `トラッシュに置く：キャラ1枚（${ex.d.ex.cond}）`, cands: prev => p.field.filter(c => !prev.includes(c)) });
    }
    const picks = [];
    let si = 0;
    while (si < steps.length) {
      if (S.over) return;
      const st = steps[si];
      const cands = st.cands(picks);
      if (!cands.length) {
        if (pi === 0) S.selectedUid = ex.uid;
        toast('コストにできるキャラがいません');
        return;
      }
      const pick = await chooseTarget(p, st.prompt, cands, {
        optional: true, cancelable: true, cancelLabel: 'EX登場をやめる',
        allowBack: si > 0, backLabel: '1つ前の選択に戻る（選び直す）',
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
        toast('EX登場をやめました');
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
    return acts.map(a => ({
      label: a.label, small: a.small || '', cls: a.cls || '', direct: !!a.direct,
      run: () => sendGuestAction(c.uid, a.label, a.small || '')
    }));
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
    if (c.zone === 'hand') {
      if (c.d.type === 'char' && !p.usedSummon && p.field.length < 5) out.push({ label: '登場させる（登場カードをレスト）', small: `DMG ${c.d.dmg} / POW ${c.d.pow} / HP ${c.d.hp}`, cls: '', run: () => summonAction(pi, c) });
      if (c.d.sup && p.sup.length < 5) out.push({ label: `サポートにセット（忍術：${c.d.sup.n}）`, small: `チャクラ${c.d.sup.c}・${TIMING_LABEL[c.d.sup.t]}`, cls: 'blue', run: () => setSupportAction(pi, c) });
      if (c.d.type === 'ex' && canEX(p, c).ok) out.push({ label: `EX登場（${c.d.ex.cond}）`, small: '条件を満たすキャラをトラッシュへ', cls: 'blue', direct: true, run: () => exMainAction(pi, c) });
    }
    if (c.zone === 'sup' && c.owner === pi) {
      if (canActivateSupport(pi, c, null)) out.push({ label: `発動：${c.d.sup.n}（チャクラ${c.d.sup.c}）`, small: supportDesc(c), cls: '', run: () => activateSupportAction(pi, c) });
    }
    if (c.zone === 'field' && c.owner === pi) {
      if (canAttack(c)) out.push({ label: 'アタック', small: `POW ${powOf(c)} / DMG ${dmgOf(c)}`, cls: '', direct: true, run: () => attackAction(pi, c) });
      if (c.id === 'ino' && inoReady(p)) out.push({ label: '起動：猪鹿蝶（3人に速攻・パワー+5・ダメージ+1）', small: 'ターン1回', cls: 'blue', run: () => inoAction(pi) });
    }
    if (c.zone === 'leader' && c.owner === pi) {
      if (canAttack(c)) out.push({ label: 'リーダーでアタック', small: `DMG ${dmgOf(c)} / POW ${powOf(c)}`, cls: '', direct: true, run: () => attackAction(pi, c) });
      if (p.dk === 'N' && chakraAvail(p) >= 1 && p.field.length > 0) out.push({ label: '起動：チャクラ1枚でキャラのパワー+3', small: 'このターン中', cls: 'blue', direct: true, run: () => leaderBuffAction(pi) });
      if (p.dk === 'S' && !p.usedLeaderMain && p.deck.length && p.hand.length) out.push({ label: '起動：1枚引いて、手札1枚をデッキの上へ', small: 'ターン1回', cls: 'blue', direct: true, run: () => sasukeDrawAction(pi) });
      if (canRecover(p)) out.push({ label: '回復：リーダーをレストしてチャクラを全部表に', small: '第2ターン以降', cls: 'blue', run: () => recoverAction(pi) });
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
    try { await fn(); } catch (e) { console.error(e); log('エラー：' + (e && e.message)); }
    S.acting = false;
    if (S && !S.over && S.active === pi && S.phase === 'main') {
      if (pi === 0) { S.busy = false; setStatus('あなたの番', 'メイン', ''); }
      else setStatus('相手の番', 'メイン', '');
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
      await doSummon(pi, card, { label: '登場カード', text: '登場カードをレストして登場' });
    });
  }
  function setSupportAction(pi, card) {
    return runMainAction(pi, async () => {
      const p = S.players[pi];
      takeCard(p, card); card.zone = 'sup'; p.sup.push(card);
      SFX.click(); toast(`サポートにセット：${card.d.sup.n}`, S.online === 'host' && pi === 0);
      log(`${pn(p)}：サポートを1枚セット（${card.d.name}「${card.d.sup.n}」）`);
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
    SFX.support(); toast('猪鹿蝶！ 速攻・POW+5・DMG+1');
    log(`${pn(p)}：いの・シカマル・チョウジが【速攻】とパワー+5／ダメージ+1を得た`);
  }
  function recoverAction(pi) {
    return runMainAction(pi, async () => {
      const p = S.players[pi];
      p.leader.rested = true; flipChakra(p); SFX.heal(); toast('チャクラ全回復！');
      log(`${pn(p)}：リーダーをレストしてチャクラをすべて表向きにした（5/5）`);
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
      const card = await chooseTarget(p, 'デッキの上に置く手札を1枚選ぶ（やめると起動前に戻ります）', p.hand, {
        optional: true, cancelable: true, cancelLabel: 'ドロー起動をやめる（元に戻す）',
        cpuPick: cs => cs.slice().sort((a, b) => (a.d.pow + (a.d.sup ? 3 : 0)) - (b.d.pow + (b.d.sup ? 3 : 0)))[0]
      });
      if (!card) {
        // やめた場合はドローと起動を元に戻す（チャクラ・手札・山札の順番は元のまま）
        const di = p.hand.indexOf(drawn);
        if (di >= 0) p.hand.splice(di, 1);
        p.deck.unshift(drawn); p.usedLeaderMain = false;
        log(`${pn(p)}：ドロー起動をやめた（元に戻した）`);
        if (pi === 0) S.selectedUid = p.leader.uid;
        render(); await wait(200);
        return;
      }
      p.hand.splice(p.hand.indexOf(card), 1); card.zone = 'deck'; p.deck.unshift(card);
      log(`${pn(p)}：1枚引き、${cname(card)}をデッキの上に置いた`); toast('デッキの上に戻した');
      render(); await wait(250);
    });
  }
  function leaderBuffAction(pi) {
    return runMainAction(pi, async () => {
      const p = S.players[pi];
      if (chakraAvail(p) < 1) return;
      const pick = await chooseTarget(p, 'リーダー：チャクラ1枚を裏向きにして、パワー+3するキャラを選ぶ', allFieldChars(), {
        optional: true, cancelable: true, cancelLabel: 'リーダー効果をやめる',
        cpuPick: cs => cpuPickOwn(pi, cs)
      });
      if (pick) { spendChakra(p, 1); pick.pm += 3; SFX.support(); log(`${pn(p)}：リーダーの効果で ${cname(pick)} のパワー+3（${powOf(pick)}）`); toast(`${cname(pick)} POW+3`); }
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
      const pick = await chooseTarget(S.players[pi], `${cname(card)} のアタック先を選ぶ（相手リーダーか、レスト中の相手キャラ）`, cands, {
        optional: true, cancelable: true, cancelLabel: 'アタックをやめる',
        cpuPick: cs => cs[0]
      });
      if (!pick) {
        if (pi === 0) S.selectedUid = card.uid;
        toast('アタックをやめました');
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
    setStatus('解決中', '自動で進みます', 'resolving');
    SFX.support(); toast(`${sup.n}！`);
    log(`${pn(p)}：サポート発動「${sup.n}」（${card.d.name}／チャクラ${sup.c}）`);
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
      if (pi === 0) setStatus('あなたの番', 'メイン', '');
      else setStatus('相手の番', S.online ? 'メイン' : '自動で進みます', S.online ? '' : 'cpu');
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
        S.targetMode = {
          prompt, candidates: candidates.map(c => c.uid), optional: opts.optional !== false,
          cancelable, mandatory: !cancelable,
          cancelLabel: opts.cancelLabel || (opts.optional === false ? 'キャンセル不可' : '選ばない（やめる）'),
          allowBack: !!opts.allowBack, backLabel: opts.backLabel || '1つ前の選択に戻る',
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
    if (!S.targetMode.candidates.includes(uid)) { SFX.error(); toast('光っているカードを選んでください'); return; }
    S.targetMode.pendingUid = (S.targetMode.pendingUid === uid) ? null : uid;
    SFX.select();
    render();
  }
  function confirmTargetPick() {
    if (!S || !S.targetMode) return;
    const tm = S.targetMode, uid = tm.pendingUid;
    if (!uid) { SFX.error(); toast('先に候補を選んでください'); return; }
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
    if (!tm.cancelable) { SFX.error(); toast('この効果は必須のためキャンセルできません'); return; }
    SFX.click();
    tm.resolve(null);
  }
  function backTargetOrCancel() {
    if (!S || !S.targetMode) return;
    const tm = S.targetMode;
    if (tm.pendingUid) { clearTargetPick(); return; }
    if (tm.allowBack) { prevTargetPick(); return; }
    if (tm.cancelable) { cancelTargetPick(); return; }
    SFX.error(); toast('この効果は必須のためキャンセルできません（候補は選び直せます）');
  }

  function armResponse(uid) {
    if (!S || !S.response) return;
    if (!S.response.items.includes(uid)) { SFX.error(); toast('光っているサポートカードを選んでください'); return; }
    S.response.pendingUid = (S.response.pendingUid === uid) ? null : uid;
    if (S.response.pendingUid) S.selectedUid = uid;
    SFX.select();
    render();
  }
  function confirmResponsePick(uid) {
    if (!S || !S.response) return;
    const resp = S.response;
    const targetUid = uid != null ? uid : resp.pendingUid;
    if (!targetUid) { SFX.error(); toast('先に発動するサポートを選んでください'); return; }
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
      else { SFX.error(); toast('光っているサポートカードを選んでください'); }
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
    if (!b) return null;
    return Object.assign({}, b, {
      title: flipWords(b.title), desc: flipWords(b.desc), kicker: flipWords(b.kicker),
      chain: b.chain ? b.chain.map(x => Object.assign({}, x, { label: flipWords(x.label) })) : null
    });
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
    let desc = '', source = '';
    if (lastItem && lastItem.kind === 'attack') {
      source = `${cname(lastItem.attacker)}の攻撃`;
      desc = `相手の ${cname(lastItem.attacker)} があなたの ${isLeader(lastItem.target) ? 'リーダー' : cname(lastItem.target)} にアタック（${isLeader(lastItem.target) ? 'ダメージ' + dmgOf(lastItem.attacker) : 'パワー' + powOf(lastItem.attacker)}）。サポートで応答できます。`;
    } else if (lastItem) {
      source = lastItem.card && lastItem.card.d ? lastItem.card.d.name : lastItem.short;
      desc = `相手が「${lastItem.short}」を発動。無効にするサポートはありますか？`;
    }
    const choices = [];
    for (const uid of items || []) {
      const c = findCard(uid); if (!c || !c.d.sup) continue;
      choices.push({ uid, label: `発動：${c.d.sup.n}（${c.d.name}）`, small: `チャクラ${c.d.sup.c}・${TIMING_LABEL[c.d.sup.t]}／${supportDesc(c)}` });
    }
    return { title: '応答の番｜サポート', desc, source, choices };
  }
  function buildResultView(viewer) {
    const win = S.winner === viewer;
    const me = S.players[viewer];
    const winMsg = me.dk === 'N' ? 'ナルトの道は開けた！' : 'サスケの道は開けた！';
    return {
      win,
      title: win ? (S.disconnect ? '不戦勝！' : '勝利！') : '敗北…',
      sub: S.disconnect ? (win ? '相手が切断しました（不戦勝）。' : '通信が切断されました。')
        : `${S.T}ターンで決着。${win ? winMsg : '次はもっと上手く戦える。'}`,
      statsHTML: `<div><b>${S.T}</b>ターン</div><div><b>${S.stats.attacks}</b>アタック</div><div><b>${S.stats.supports}</b>サポート発動</div><div><b>${Math.max(0, me.leader.lp)}</b>残りLIFE</div>`
    };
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
      ui: { main: flipWords(S.ui.main), sub: flipWords(S.ui.sub), cls: S.ui.cls || '' },
      banner: flipBanner(S.banner),
      arrows: S.arrows, glow: S.glow, hitUid: S.hitUid,
      cutin: flipCutin(S.lastCutin)
    };
    if (S.toastState) v.toast = S.toastState;
    if (S.over) {
      v.mode = 'over';
      v.ui = { main: '対戦終了', sub: '', cls: '' };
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
          id: S.remotePrompt.id, prompt: flipWords(S.remotePrompt.prompt), optional: S.remotePrompt.optional,
          cancelable: S.remotePrompt.cancelable !== false, mandatory: S.remotePrompt.mandatory === true,
          cancelLabel: flipWords(S.remotePrompt.cancelLabel || '選ばない（やめる）'),
          allowBack: !!S.remotePrompt.allowBack, backLabel: flipWords(S.remotePrompt.backLabel || '1つ前の選択に戻る'),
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
        for (const a of getActionsFor(1, c)) actions.push({ uid: c.uid, label: flipWords(a.label), small: flipWords(a.small || ''), cls: a.cls || '', direct: !!a.direct });
      }
      v.offer = { actions };
    } else if (S.resolving || S.phase === 'resolving') {
      v.mode = 'resolving';
      const rev = S.chain.slice().reverse();
      v.resolving = {
        index: S.resolving ? S.resolving.index : 0,
        total: S.resolving ? S.resolving.total : rev.length,
        items: rev.map((it, i) => ({
          n: it.n, short: flipWords(it.short), negated: !!it.negated,
          done: S.resolving ? i < S.resolving.index - 1 : false,
          now: S.resolving ? i === S.resolving.index - 1 : false
        }))
      };
    } else if (S.acting) { v.mode = 'wait'; v.waitText = '相手が操作中です…'; }
    else if (S.active === 0) { v.mode = 'wait'; v.waitText = '相手のターンです…'; }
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

  function sendGuestAction(uid, label, small) {
    if (!S || S.online !== 'guest' || !S.view || S.view.mode !== 'main') return;
    SFX.click();
    S.busy = true;
    render();
    sendToHost({ t: 'act', uid, label, small });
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
        i: idx, dk: ps.dk, human: idx === 0, name: idx === 0 ? 'あなた' : '相手',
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
      ui: v.ui || { main: myActive === 0 ? 'あなたの番' : '相手の番', sub: 'メイン', cls: '' },
      log: [], view: v, resultShown: S ? !!S.resultShown : false, ripples: []
    };
    if (v.mode === 'target' && v.target) {
      const labels = {};
      for (const c of v.target.candidates || []) labels[c.uid] = { label: c.label, small: c.small };
      const candUids = (v.target.candidates || []).map(c => c.uid);
      const keepPending = (prevTargetPending && prevTargetPending.id === v.target.id && candUids.includes(prevTargetPending.uid)) ? prevTargetPending.uid : null;
      const cancelable = v.target.cancelable != null ? !!v.target.cancelable : !!v.target.optional;
      newS.targetMode = {
        viewId: v.target.id, prompt: v.target.prompt, candidates: candUids, optional: !!v.target.optional,
        cancelable, mandatory: v.target.mandatory != null ? !!v.target.mandatory : !cancelable,
        cancelLabel: v.target.cancelLabel || (v.target.optional ? '選ばない（やめる）' : 'キャンセル不可'),
        allowBack: !!v.target.allowBack, backLabel: v.target.backLabel || '1つ前の選択に戻る',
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
    if (v.toast && v.toast.seq > lastGuestToastSeq) { lastGuestToastSeq = v.toast.seq; toast(v.toast.text); }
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
      const a = getActionsFor(1, card).find(x => (flipWords(x.label) === data.label || x.label === data.label) && (flipWords(x.small || '') === data.small || (x.small || '') === data.small));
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
    openModal('応答がありません', `
      <p style="font-size:14px; font-weight:700; color:var(--navy); margin:0 0 6px">${kind === 'host_turn' ? '相手の操作が止まっているようです。' : '相手からの応答がありません。'}</p>
      <p>通信が不安定か、相手が離席している可能性があります（${secs}秒応答なし）。</p>
      <div class="act-btns">
        <button class="act-btn blue" data-net-wait="1"><span>もう少し待つ</span><small>タイムアウトを再計測します</small></button>
        ${S.online === 'host' ? '<button class="act-btn" data-net-forfeit="1"><span>不戦勝で対戦を終了する</span></button>' : ''}
        <button class="act-btn ghost" data-net-leave="1"><span>退出してホームへ戻る</span></button>
      </div>`);
  }

  function onPeerLeft() {
    stopOppWatchdog();
    if (matchState === 'searching') { matchFail('マッチングが中断されました。もう一度お試しください。'); return; }
    if (!S || !S.online || S.over) return;
    S.over = true; S.phase = 'over'; S.winner = 0; S.disconnect = true;
    abortMulliganPrompts();
    log('相手が切断しました（不戦勝）');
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
      nb.textContent = `🌐 オンライン｜シード ${S.seed}｜${S.online === 'host' ? 'ホスト' : 'ゲスト'}`;
    } else nb.classList.add('hidden');
  }

  function showResultView(rv) {
    const rc = $('#resultCard');
    rc.classList.toggle('lose', !rv.win);
    $('#resultTitle').textContent = rv.title;
    $('#resultSub').textContent = rv.sub;
    $('#resultStats').innerHTML = rv.statsHTML;
    const again = $('#resultAgain span');
    if (again && S && S.online) again.textContent = 'もう一度ランダム対戦';
    $('#resultBackdrop').classList.remove('hidden');
  }

  /* ---------------- matchmaking UI ---------------- */
  let matchState = 'idle'; // idle | searching | found | playing
  let matchTimer = null, matchStartAt = 0;
  function fmtElapsed(ms) { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + pad2(s % 60); }
  function openMatchOverlay() {
    const card = $('#matchCard'); if (!card) return;
    card.classList.remove('found', 'error');
    $('#matchTitle').textContent = '対戦相手を探しています…';
    $('#matchText').textContent = '同じルールで対戦できるプレイヤーを待っています。';
    $('#matchDeck').textContent = DECKS[config.deck].name + '（' + DECKS[config.deck].color + '）';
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
    openModal('通信エラー', `<p style="font-weight:700; color:var(--navy)">${esc(text)}</p><p>CPU対戦はそのまま遊べます。</p><div class="act-btns"><button class="act-btn blue" data-net-ok="1"><span>OK</span></button></div>`);
  }
  function startMatchmaking() {
    if (!NCNet) { matchFail('オンライン機能が読み込まれていません。'); return; }
    if (matchState === 'searching' || matchState === 'found') return;
    SFX.click();
    matchState = 'searching';
    openMatchOverlay();
    matchStartAt = Date.now();
    if (matchTimer) clearInterval(matchTimer);
    matchTimer = setInterval(() => { const el = $('#matchElapsed'); if (el) el.textContent = fmtElapsed(Date.now() - matchStartAt); }, 500);
    NCNet.queue(config.deck).catch(() => {
      if (matchState === 'searching') matchFail('マッチングサーバーに接続できませんでした。');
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
      $('#matchTitle').textContent = '対戦相手が見つかりました！';
      $('#matchText').textContent = `相手：${DECKS[msg.opponentDeck].name}（${DECKS[msg.opponentDeck].color}）／先攻・後攻と山札はシード ${msg.seed} で両者同期します。`;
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
      if (matchState === 'searching') matchFail('サーバーとの接続が切れました。');
      else if (S && S.online && !S.over) onPeerLeft();
    });
    NCNet.on('error', (m) => { if (matchState === 'searching') matchFail('サーバーエラー：' + m); });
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
    setStatus('相手の番', '自動で進みます', 'cpu');
    S.banner = { badge: '', badgeClass: '', kicker: '自動で進行', title: 'CPUのターン', desc: 'CPUが操作しています…', thumbId: p.leader.id, chain: null };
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
        await doSummon(1, pick, { label: '登場カード', text: '登場カードをレストして登場' });
        if (S.over) return;
      }
    }
    // 4. leader +3 for EX setup
    if (p.dk === 'N' && chakraAvail(p) >= 1 && !p.usedLeaderMain && p.hand.some(c => c.id === 'exnaruto' || c.id === 'bunta') && !p.field.some(c => powOf(c) >= 10)) {
      const cand = p.field.filter(c => powOf(c) + 3 >= 10).sort((a, b) => powOf(b) - powOf(a))[0];
      if (cand) {
        spendChakra(p, 1); cand.pm += 3; p.usedLeaderMain = true;
        log(`CPU：リーダーの効果で ${cname(cand)} のパワー+3（${powOf(cand)}）`); toast('CPU：パワー+3');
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
      log(`CPU：サポートを1枚セット（${c.d.name}「${c.d.sup.n}」）`);
      render(); await wait(320);
    }
    // 8. myMain ninjutsu
    const mm = p.sup.find(c => c.d.sup.t === 'myMain' && chakraAvail(p) >= c.d.sup.c);
    if (mm) {
      const oppScore = hum.field.reduce((a, c) => a + scoreFor(1, c), 0), myScore = p.field.reduce((a, c) => a + scoreFor(1, c), 0);
      if (hum.field.length >= 2 && oppScore - myScore >= 12) { await activateSupportFromMain(1, mm); S.phase = 'main'; S.active = 1; setStatus('相手の番', '自動で進みます', 'cpu'); render(); }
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
        log(`CPU：リーダーの効果で ${cname(att)} のパワー+3（${powOf(att)}）`);
        render(); await wait(450);
      }
      const targets = hum.field.filter(c => c.rested && powOf(att) >= hpOf(c)).sort((a, b) => scoreFor(1, b) - scoreFor(1, a));
      let target;
      if (targets.length && (isEX(targets[0]) || powOf(targets[0]) >= 7 || hum.leader.lp > 12)) target = targets[0]; else target = hum.leader;
      await declareAttack(1, att, target);
      if (S.over) break;
      S.phase = 'main'; S.active = 1; setStatus('相手の番', '自動で進みます', 'cpu'); render();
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
    log(`CPU：リーダーをレストしてチャクラをすべて表向きにした（5/5）`); toast('CPU：チャクラ回復');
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
    if (worst) { p.hand.splice(p.hand.indexOf(worst), 1); worst.zone = 'deck'; p.deck.unshift(worst); log(`CPU：1枚引き、${cname(worst)}をデッキの上に置いた`); }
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
    toast(`EX ${cname(ex)} 登場！`); SFX.summon();
    await payEX(p, ex, picks);
    await wait(450);
  }

  /* ============================================================
     CUT-IN / RIPPLE / POPUP / GUIDE (演出・補助UI)
     ============================================================ */
  function cutinDataForSupport(pi, card) {
    const sup = card.d.sup || {};
    return {
      cardId: card.id, technique: sup.n || cname(card), sub: card.d.name,
      chakra: sup.c || 0, dmg: 0, side: pi === 0 ? 'my' : 'opp', kind: 'support'
    };
  }
  function cutinDataForAttack(pi, attacker, target) {
    return {
      cardId: attacker.id, technique: `${cname(attacker)}の攻撃`,
      sub: isLeader(target) ? `${pn(S.players[1 - pi])}のリーダーへ` : `${cname(target)}へ`,
      chakra: 0, dmg: dmgOf(attacker), side: pi === 0 ? 'my' : 'opp', kind: 'attack'
    };
  }
  function flipCutin(d) {
    if (!d) return null;
    return Object.assign({}, d, {
      side: d.side === 'my' ? 'opp' : 'my',
      technique: flipWords(d.technique || ''), sub: flipWords(d.sub || '')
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
    const who = d.side === 'my' ? 'あなた' : ((S && S.online) ? '相手' : 'CPU');
    const kicker = d.kind === 'attack' ? `${who}のアタック` : `${who}のカットイン`;
    $('#cutinKicker').innerHTML = `<span class="cutin-bars">||</span>${esc(kicker)}`;
    $('#cutinName').textContent = d.technique || '';
    $('#cutinSub').textContent = d.sub || '';
    const chEl = $('#cutinChakra');
    if (d.chakra > 0) {
      chEl.className = 'cutin-chakra cost';
      chEl.innerHTML = `<span class="cc-label">チャクラ</span><span class="cc-diamonds">${'<i></i>'.repeat(Math.max(1, Math.min(5, d.chakra)))}</span><b>-${d.chakra}</b>`;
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
      let label = c.d.sup ? c.d.sup.n : cname(c);
      let desc = supportDesc(c);
      let cost = c.d.sup ? c.d.sup.c : 0;
      if (S.response.viewData) {
        const ch = (S.response.viewData.choices || []).find(x => x.uid === uid);
        if (ch) {
          const m = String(ch.label || '').match(/発動：(.+?)（/);
          if (m) label = m[1];
          const sm = String(ch.small || '');
          const cut = sm.match(/／(.+)$/);
          if (cut) desc = cut[1];
          const cm = sm.match(/^チャクラ(\d+)/); if (cm) cost = +cm[1];
        }
      }
      return { mode: 'response', uid, card: c, name: label, desc, cost: cost || 1, items, index: items.indexOf(uid) };
    }
    if (S.active === 0 && S.phase === 'main' && !S.busy && S.selectedUid) {
      const c = findCard(S.selectedUid);
      if (c && c.owner === 0 && c.zone === 'sup' && c.d.sup && canActivateSupport(0, c, null)) {
        return { mode: 'main', uid: c.uid, card: c, name: c.d.sup.n, desc: supportDesc(c), cost: c.d.sup.c, items: [c.uid], index: 0 };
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
    $('#bpDesc').textContent = ctx.desc || '';
    const btnA = $('#bpActivate');
    const armed = (ctx.mode === 'response' && S.response && S.response.pendingUid === ctx.uid);
    btnA.innerHTML = `<span>${armed ? '✅ 発動を確定' : '⚡ 発動'}</span><i>♦${ctx.cost}</i>`;
    btnA.classList.toggle('armed', !!armed);
    btnA.dataset.popUid = String(ctx.uid);
    $('#bpPass').classList.toggle('hidden', ctx.mode !== 'response');
    $('#bpInspect').dataset.popUid = String(ctx.uid);
    const pager = $('#bpPager');
    if (ctx.items.length > 1) {
      pager.classList.remove('hidden');
      pager.innerHTML = ctx.items.map((u, i) => `<button type="button" class="bp-dot ${i === ctx.index ? 'on' : ''}" data-pop-pick="${u}" aria-label="${i + 1}枚目"></button>`).join('') + `<span class="bp-count">${ctx.index + 1}/${ctx.items.length}</span>`;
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
      const act = getActions(c).find(a => /発動/.test(a.label));
      if (act) handleActionClick(act);
    }
  }

  /* 右下「わりこめるよ」ガイドパネル */
  function getResponseSourceText() {
    if (!S || !S.response) return '';
    if (S.response.viewData) return S.response.viewData.source || '相手の効果';
    const li = S.response.lastItem; if (!li) return '';
    if (li.kind === 'attack') return `${cname(li.attacker)}の攻撃`;
    return li.card && li.card.d ? li.card.d.name : (li.short || li.title || '効果');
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
      <div class="ip-head"><span class="ip-pulse"></span>わりこめるよ</div>
      <div class="ip-row"><span class="ip-ico">⚡</span><span class="ip-label">わざを使った人</span><b class="ip-val">${esc(src)}</b></div>
      <div class="ip-row"><span class="ip-ico">⚡</span><span class="ip-label">ふせた わざ</span><b class="ip-val accent">${count}枚使える</b></div>
      <div class="ip-row"><span class="ip-ico">›</span><span class="ip-label">見送る</span><b class="ip-val accent">できる</b></div>
      <div class="ip-row"><span class="ip-ico">◈</span><span class="ip-label">きみのチャクラ</span><b class="ip-val">あと${chakraAvail(me)}枚</b></div>`;
  }

  /* 左下「課題とヒント」 */
  function computeHint() {
    if (!S) return { text: '', detail: '' };
    const me = S.players[0], opp = S.players[1];
    const myLp = Math.max(0, me.leader.lp), oppLp = Math.max(0, opp.leader.lp);
    if (S.over) return { text: S.winner === 0 ? '勝利！ お見事！' : '敗北… もう一度挑戦しよう。', detail: '' };
    if (S.phase === 'mulligan') return { text: '最初の手札を確認。1回だけ5枚まとめて引き直せます。', detail: '「このまま開始する」か「5枚引き直す」を選ぼう。' };
    if (S.response && S.response.player === 0) {
      const li = S.response.lastItem;
      if (S.response.viewData) {
        const desc = S.response.viewData.desc || '応答のチャンス。';
        return { text: `残りLIFEは${myLp}。${desc}`, detail: 'サポートで割り込むか、見送るかを選ぼう。' };
      }
      if (li && li.kind === 'attack') {
        const dmg = dmgOf(li.attacker);
        const lethal = myLp - dmg <= 0;
        return {
          text: `残りLIFEは${myLp}。${cname(li.attacker)}の攻撃${lethal ? 'を止めよう' : `（${dmg}ダメージ）に割り込める`}。`,
          detail: lethal ? 'このまま通すと負け。持っているサポートで止めよう。' : '必要ならサポートで応答。温存して見送るのも手。'
        };
      }
      return { text: `残りLIFEは${myLp}。相手の「${li ? li.short : ''}」に割り込めるよ。`, detail: '無効にしたいならサポートを発動しよう。' };
    }
    if (S.resolving) {
      const sh = S.resolving.item && S.resolving.item.short ? S.resolving.item.short : '効果';
      return { text: `「${sh}」を解決中…`, detail: '自動で進みます。' };
    }
    if (S.phase === 'main' && S.active === 0 && !S.busy) {
      const atkReady = [...me.field.filter(c => canAttack(c)), ...(canAttack(me.leader) ? [me.leader] : [])];
      const maxDmg = atkReady.reduce((a, c) => a + dmgOf(c), 0);
      if (atkReady.length && maxDmg >= oppLp) return { text: `相手の残りLIFEは${oppLp}。攻め切れる！`, detail: 'アタックで相手リーダーのLIFEを0にしよう。' };
      if (me.turnNo < 2) return { text: me.field.length ? 'アタックは2ターン目から。伏せ札を置いて備えよう。' : 'まずはキャラを登場させよう。', detail: '登場は1ターン1回。手札のキャラを選ぼう。' };
      if (atkReady.length) return { text: `相手の残りLIFEは${oppLp}。アタックで削ろう。`, detail: `攻撃できるのは${atkReady.length}体。` };
      if (!me.usedSummon && me.field.length < 5) return { text: 'キャラを出して攻撃の準備をしよう。', detail: '手札のキャラを選んで「登場させる」。' };
      return { text: '手札とチャクラを確認。ターンを終えてもいい。', detail: '' };
    }
    if (S.active === 1) return { text: '相手のターン。伏せ札があればアタック時に割り込める。', detail: '「わりこめるよ」が出たらサポートを発動できる。' };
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
    return `<div class="hint-modal-now"><b>いまの目標</b><p>${esc(h.text)}</p>${h.detail ? `<p class="sub">${esc(h.detail)}</p>` : ''}</div>
      <div class="hint-grid">
        <div><small>あなたのLIFE</small><b>${Math.max(0, me.leader.lp)}</b></div>
        <div><small>相手のLIFE</small><b>${Math.max(0, opp.leader.lp)}</b></div>
        <div><small>チャクラ</small><b>${chakraAvail(me)}/5</b></div>
        <div><small>応答できる伏せ札</small><b>${usable}枚</b></div>
      </div>
      <h3>💡 ヒント</h3>
      <ul>
        <li>対戦開始直後の最初の手札5枚は、先攻・後攻とも1回だけ「5枚引き直す」ことができる（同じ手札を戻してシャッフルし5枚ドロー）。</li>
        <li>相手のアタックや忍術には、伏せ札のサポートで割り込める（カットイン）。解決は最後に発動したものから逆順。</li>
        <li>チャクラは使うと戻らない。第2ターン以降はリーダーをレストして全回復できる。</li>
        <li>EXキャラは条件を満たすキャラをトラッシュに置くと登場できる。うちはサスケ(EX)は相手のリーダーかキャラ1体を次の相手ターン終了までアタック不可にする。</li>
        <li>「アタック不可」のカードは、指定されたターンの終了まで攻撃できない（盤面に「アタック不可」バッジ表示）。</li>
        <li>「↺ やり直し」で同じ設定のまま最初からやり直せる。</li>
      </ul>`;
  }

  /* ============================================================
     RENDERING
     ============================================================ */
  function whereLabel(c) {
    if (!c) return '・カード';
    if (S.resolving && S.resolving.item.card && S.resolving.item.card.uid === c.uid && c.owner === 1) return '・相手の発動した術';
    if (S.response && S.response.lastItem && S.response.lastItem.card && S.response.lastItem.card.uid === c.uid && c.owner === 1) return '・相手の発動した術';
    if (c.zone === 'hand') return c.owner === 0 ? '・手札' : '・相手の手札';
    if (c.zone === 'field') return c.owner === 0 ? '・場のキャラ' : '・相手の場のキャラ';
    if (c.zone === 'sup') return c.owner === 0 ? '・伏せ札（サポート）' : '・相手の伏せ札';
    if (c.zone === 'leader') return c.owner === 0 ? '・あなたのリーダー' : '・相手のリーダー';
    if (c.zone === 'trash') return '・トラッシュ';
    if (S.chain.length) { const it = S.chain.find(i => i.card && i.card.uid === c.uid); if (it) return '・効果のカード'; }
    return '・カード';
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
      kicker = (tm.mandatory ? '効果の対象を選択（必須）' : '対象を選択') + (tm.promptStage ? ` ${tm.promptStage}` : '');
      title = pend ? `選択中：${lab}` : tm.prompt;
      if (pend) {
        sub = 'このカードでよければ「確定」、別の候補なら「選び直す」';
        buttons.push({ id: 'cbConfirm', label: '✅ これで確定', cls: 'primary', act: 'confirm-target' });
        buttons.push({ id: 'cbBack', label: '← 選び直す', cls: 'ghost', act: 'clear-target' });
        if (tm.allowBack) buttons.push({ id: 'cbPrev', label: '↩ ' + (tm.backLabel || '1つ前の選択に戻る'), cls: 'ghost', act: 'prev-target' });
        if (tm.cancelable) buttons.push({ id: 'cbCancel', label: '✕ やめる', cls: 'danger', act: 'cancel-target' });
      } else if (tm.mandatory) {
        sub = '必須効果：キャンセル不可（候補は選び直せます）。光っているカードをタップ';
      } else if (tm.allowBack) {
        sub = '1つ前の選択に戻るか、候補を選んでください';
        buttons.push({ id: 'cbBack', label: '← ' + (tm.backLabel || '1つ前の選択に戻る'), cls: 'ghost', act: 'prev-target' });
        buttons.push({ id: 'cbCancel', label: '✕ やめる', cls: 'danger', act: 'cancel-target' });
      } else {
        sub = `光っているカードをタップ。「${tm.cancelLabel || 'やめる'}」で確定前に戻れます`;
        buttons.push({ id: 'cbCancel', label: '← ' + (tm.cancelLabel || 'やめる'), cls: 'ghost', act: 'cancel-target' });
      }
    } else if (S.response && S.response.player === 0) {
      const resp = S.response;
      if (resp.pendingUid) {
        const c = findCard(resp.pendingUid);
        mode = 'response';
        kicker = '応答の確認';
        title = `${c && c.d.sup ? c.d.sup.n : (c ? cname(c) : 'サポート')} を発動しますか？`;
        sub = c && c.d.sup ? `チャクラ -${c.d.sup.c}／${supportDesc(c)}` : '';
        buttons.push({ id: 'cbConfirm', label: '✅ 発動を確定', cls: 'primary', act: 'confirm-response' });
        buttons.push({ id: 'cbBack', label: '← 選び直す', cls: 'ghost', act: 'clear-response' });
        buttons.push({ id: 'cbCancel', label: '見送る', cls: 'danger', act: 'pass-response' });
      }
    } else if (stagedAction) {
      const c = stagedAction.uid ? findCard(stagedAction.uid) : null;
      const valid = c && c.owner === 0 && ['hand', 'sup', 'field', 'leader'].includes(c.zone) && S.phase === 'main' && S.active === 0 && !S.busy && !S.over;
      if (!valid) {
        stagedAction = null;
      } else {
        mode = 'action';
        kicker = '確定前の確認';
        title = `${cname(c)}：${stagedAction.label}`;
        sub = (stagedAction.small ? stagedAction.small + ' ／ ' : '') + '確定しますか？';
        buttons.push({ id: 'cbConfirm', label: '✅ 確定する', cls: 'primary', act: 'confirm-action' });
        buttons.push({ id: 'cbBack', label: '← 戻る', cls: 'ghost', act: 'cancel-action' });
      }
    } else if (S.selectedUid != null && !S.resolving) {
      const c = findCard(S.selectedUid);
      if (c) {
        mode = 'select';
        kicker = '選択中';
        title = `${cname(c)}（${whereLabel(c).replace('・', '')}）`;
        sub = '同じカード再タップ・空白・Esc・「選択解除」で戻れます';
        buttons.push({ id: 'cbBack', label: '✕ 選択解除', cls: 'ghost', act: 'deselect' });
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
    $('#myRole').textContent = `あなた｜${iAmFirst ? '先攻' : '後攻'}`;
    $('#oppRole').textContent = `${S.online ? '相手' : 'CPU'}｜${iAmFirst ? '後攻' : '先攻'}`;
    $('#myName').textContent = me.dk === 'N' ? 'ナルト' : 'サスケ';
    $('#oppName').textContent = opp.dk === 'N' ? 'ナルト' : 'サスケ';
    $('#myAvatar').src = IMG + me.leader.d.img;
    $('#oppAvatar').src = IMG + opp.leader.d.img;
    // 自分・相手の手札枚数をカード情報エリア／手札エリアに常時表示（PC・モバイル共通、オンライン同期含む）
    $$('.hand-num[data-hand="my"]').forEach(el => { el.textContent = me.hand.length; });
    $$('.hand-num[data-hand="opp"]').forEach(el => { el.textContent = opp.hand.length; });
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
    $('#turnMain').textContent = S.ui.main;
    $('#turnSub').textContent = S.ui.sub;
    const tb = $('#turnBox'); tb.className = 'turn-box ' + (S.ui.cls || '');
    updateNetBadge();
    const btn = $('#endTurnBtn'), lbl = $('#endTurnLabel');
    if (S.over) { btn.disabled = true; lbl.textContent = '対戦終了'; }
    else if (S.phase === 'mulligan') { btn.disabled = true; lbl.textContent = '手札の引き直し'; }
    else if (S.active === 0 && S.phase === 'main' && !S.busy) { btn.disabled = false; lbl.innerHTML = 'ターン終了 →'; }
    else if (S.active === 1) { btn.disabled = true; lbl.innerHTML = '<span class="spinner"></span> 相手の操作中'; }
    else { btn.disabled = true; lbl.innerHTML = (S.phase === 'resolving') ? '解決中…' : 'ターン終了 →'; }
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
    if (!isLeader(c) && c.st === S.T && c.zone === 'field') h += '<span class="flag played">登場</span>';
    if (c.rested) h += '<span class="flag rest">REST</span>';
    if (c.pm || c.dbl) h += `<span class="flag buff">${c.dbl ? '×2' : ''}${c.pm ? '+' + c.pm : ''}</span>`;
    if (c.dm) h += `<span class="flag dmg">DMG+${c.dm}</span>`;
    if (c.noAtk >= S.T) h += '<span class="flag noatk">アタック不可</span>';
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
        <img src="${IMG}${SUPPORT_IMG.cardBack}" alt="" draggable="false"><span class="supname">${mine ? esc(c.d.name) : '伏せ札'}</span></div></div>`;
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
    $('#oppDeckCount').textContent = opp.deck.length + '枚';
    $('#myDeckCount').textContent = me.deck.length + '枚';
    const oc = $('#oppChakraZoneCount'); if (oc) oc.textContent = chakraAvail(opp) + '/5';
    const mc = $('#myChakraZoneCount'); if (mc) mc.textContent = chakraAvail(me) + '/5';
    const os = $('#oppSupCount'); if (os) os.textContent = opp.sup.length + '/5';
    const ms = $('#mySupCount'); if (ms) ms.textContent = me.sup.length + '/5';
    $('#oppEntry').innerHTML = `<img src="${IMG}${SUPPORT_IMG.entry}" alt="">`;
    $('#oppEntry').className = 'entry-card ' + (opp.usedSummon ? 'used' : '');
    $('#myEntry').innerHTML = `<img src="${IMG}${SUPPORT_IMG.entry}" alt="">`;
    $('#myEntry').className = 'entry-card ' + (me.usedSummon ? 'used' : '');
    $('#oppTrash').textContent = `${opp.trash.length}枚`;
    $('#myTrash').textContent = `${me.trash.length}枚`;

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
    oh.innerHTML = fan + `<span class="opp-hand-count" id="oppHandCount">手札 ${opp.hand.length}枚</span>`;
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
        else if (c.d.type === 'ex' && canEX(me, c).ok) { cls.push('can-play'); tag = '<span class="hc-tag ex">EX登場OK</span>'; }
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
    const isCut = !!b.cutin || /カットイン|アタック/.test(b.kicker || '');
    const isRes = /解決中/.test(b.kicker || '');
    el.classList.toggle('cutin', isCut);
    el.classList.toggle('resolving', isRes);
    el.classList.toggle('responding', !!(b.responding || (S.response && !S.resolving)));
    $('#fxBadge').textContent = b.badge === '' || b.badge == null ? '●' : b.badge;
    $('#fxBadge').parentElement.className = 'fx-badge ' + (b.badgeClass || '');
    $('#fxThumb').src = IMG + CARDS[b.thumbId].img;
    const kr = $('#fxKicker');
    if (isCut && b.kicker && !/^\|\|/.test(b.kicker)) kr.innerHTML = `<span class="bars">||</span>${esc(b.kicker)}`;
    else kr.textContent = b.kicker || '';
    $('#fxTitle').textContent = b.title || '';
    $('#fxDesc').textContent = b.desc || '';
    const ch = $('#fxChain');
    if (b.chain && b.chain.length) {
      ch.innerHTML = `<span class="lbl">解決順 →</span>` + b.chain.map((p, i) =>
        `${i ? '<span class="gt">›</span>' : ''}<span class="pill ${p.active ? 'active' : ''} ${p.done ? 'done' : ''} ${p.negated ? 'negated' : ''} ${p.kind === 'attack' ? 'atk' : ''}"><b class="num">${p.n}</b><span>${esc(p.label)}</span>${p.negated ? '<em>×</em>' : ''}</span>`).join('');
      ch.style.display = 'flex';
    } else { ch.innerHTML = ''; ch.style.display = 'none'; }
    $('#fxPause').classList.toggle('on', pace.paused);
    $('#fxPause').textContent = pace.paused ? '▶ 再開' : '⏸ 一時停止';
    $('#fxFast').classList.toggle('on', pace.fast);
    $('#fxFast').textContent = pace.fast ? '⏩ 早送り中' : '⏩ 早送り';
  }

  function renderDetail() {
    let c = S.selectedUid ? findCard(S.selectedUid) : null;
    if (!c && S.response && S.response.lastItem) c = S.response.lastItem.card;
    if (!c && S.resolving && S.resolving.item) c = S.resolving.item.card;
    if (!c && S.players[0].hand.length) c = S.players[0].hand[0];
    if (!c) c = S.players[0].leader;
    if (!c) { $('#dpWhere').textContent = '・カード'; return; }
    const hidden = c.zone === 'sup' && c.owner === 1; // 相手の伏せ札は非公開
    $('#dpWhere').textContent = whereLabel(c);
    const whereDot = $('#dpWhere').parentElement.querySelector('.dp-dot');
    if (whereDot) whereDot.style.background = c.owner === 0 ? 'var(--orange)' : 'var(--blue)';
    $('#dpNo').textContent = c.d.no || TYPE_LABEL[c.d.type];
    $('#dpImg').src = hidden ? IMG + SUPPORT_IMG.cardBack : cardImg(c);
    $('#dpName').textContent = hidden ? '伏せられたサポート' : cname(c);
    $('#dpType').textContent = hidden ? 'サポート' : TYPE_LABEL[c.d.type];
    const st = $('#dpStats');
    if (hidden) { st.innerHTML = `<div class="chip"><small>情報</small><b style="font-size:12px;font-family:'Noto Sans JP',sans-serif">非公開</b></div>`; }
    else if (isLeader(c)) {
      st.innerHTML = `<div class="chip dmg"><small>DMG</small><b>${dmgOf(c)}</b></div><div class="chip pow"><small>POW</small><b>${powOf(c)}</b></div><div class="chip hp"><small>LIFE</small><b>${Math.max(0, c.lp)}</b></div>`;
    } else {
      st.innerHTML = `<div class="chip dmg"><small>DMG</small><b>${dmgOf(c)}</b></div><div class="chip pow"><small>POW</small><b>${powOf(c)}</b></div><div class="chip hp"><small>HP</small><b>${hpOf(c)}</b></div>`;
    }
    const tx = $('#dpText');
    if (hidden) tx.innerHTML = `<p><span class="tx">相手のサポートカード（裏向き）。相手のアタック時などに発動されるかもしれません。</span></p>`;
    else {
      let html = '';
      for (const ln of c.d.lines) {
        let k = ln.k, t = ln.t || '';
        if (ln.sup) { t = `${ln.quick ? '【クイック】' : ''}チャクラ${ln.c}：${t}`; }
        html += `<p><span class="k ${['常時', '速攻'].includes(ln.k) ? 'gray' : ''}">${esc(k)}</span><span class="tx">${esc(t)}</span></p>`;
      }
      if (c.d.sup) html += `<p><span class="k gray">忍術</span><span class="tx">${esc(c.d.sup.n)}（チャクラ${c.d.sup.c}・${esc(TIMING_LABEL[c.d.sup.t])}）</span></p>`;
      if (c.d.tags && c.d.tags.length) html += `<div class="dp-tags">${c.d.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>`;
      if (c.neg) html += `<p><span class="k gray">状態</span><span class="tx">効果無効</span></p>`;
      if (c.rested) html += `<p><span class="k gray">状態</span><span class="tx">レスト</span></p>`;
      if (c.pm || c.dbl) html += `<p><span class="k gray">補正</span><span class="tx">パワー ${c.dbl ? '×2' : ''}${c.pm ? '+' + c.pm : ''}（現在 ${powOf(c)}）</span></p>`;
      if (c.imm) html += `<p><span class="k gray">状態</span><span class="tx">相手のサポート効果を受けない</span></p>`;
      if (c.noAtk >= S.T) {
        const left = c.noAtk - S.T + 1;
        html += `<p><span class="k gray">状態</span><span class="tx">${left >= 2 ? 'アタック不可（相手の次のターン終了まで）' : 'このターン中アタック不可'}</span></p>`;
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
      html += `<p class="ctx-lead">${pend ? '選んだ候補でよければ「確定」、変えるなら「選び直す」を押してください。' : (tm.mandatory ? '光っているカードをタップして選んでください（必須効果：キャンセル不可・選び直しOK）。' : '光っているカードをタップして選んでください。「← 戻る／やめる」で確定前に戻れます。')}</p><div class="act-btns">`;
      for (const uid of tm.candidates) {
        const c = findCard(uid); if (!c) continue;
        const lab = tm.labels && tm.labels[uid];
        const lbl = lab ? lab.label : (tm.label ? tm.label(c) : cname(c) + (isLeader(c) ? '（リーダー）' : ''));
        const small = lab ? lab.small : (isLeader(c) ? 'LP ' + Math.max(0, c.lp) : 'DMG ' + dmgOf(c) + ' / POW ' + powOf(c) + ' / HP ' + hpOf(c));
        html += `<button class="act-btn blue ${pend === uid ? 'picked' : ''}" data-target="${uid}"><span>${pend === uid ? '✓ ' : ''}${esc(lbl)}</span><small>${esc(small)}</small></button>`;
      }
      if (pend) {
        html += `<button class="act-btn" data-confirm-target="1"><span>✅ このカードで確定する</span></button>`;
        html += `<button class="act-btn ghost" data-clear-target="1"><span>← 選び直す</span></button>`;
      }
      if (tm.allowBack) html += `<button class="act-btn ghost" data-prev-target="1"><span>↩ ${esc(tm.backLabel || '1つ前の選択に戻る')}</span></button>`;
      if (tm.cancelable) html += `<button class="act-btn ghost" data-cancel-target="1"><span>← ${esc(pend ? 'やめる' : (tm.cancelLabel || '選ばない（やめる）'))}</span></button>`;
      html += `</div>`;
      el.innerHTML = html; return;
    }

    // 2) human response window
    if (S.response && S.response.player === 0) {
      const pend = S.response.pendingUid;
      const respBtnsTail = `${pend ? `<button class="act-btn" data-confirm-resp="1"><span>✅ 発動を確定する</span></button><button class="act-btn ghost" data-clear-resp="1"><span>← 選び直す</span></button>` : ''}<button class="act-btn ghost" data-pass="1">見送る（何もしない）</button></div>`;
      if (S.response.viewData) {
        const vd = S.response.viewData;
        html += `<div class="ctx-title"><i style="background:var(--red)"></i>${esc(vd.title || '応答の番｜サポート')}</div><p class="ctx-lead">${esc(vd.desc || '')}${pend ? '' : '　発動するサポートを選んでください（選んでから確定できます）。'}</p><div class="act-btns">`;
        for (const ch of (vd.choices || [])) {
          html += `<button class="act-btn ${pend === ch.uid ? 'picked' : ''}" data-resp="${ch.uid}"><span>${pend === ch.uid ? '✓ ' : ''}${esc(ch.label)}</span><small>${esc(ch.small || '')}</small></button>`;
        }
        html += respBtnsTail;
        el.innerHTML = html; return;
      }
      const li = S.response.lastItem;
      const desc = li.kind === 'attack'
        ? `${S.online ? '相手' : 'CPU'}の ${cname(li.attacker)} があなたの ${isLeader(li.target) ? 'リーダー' : cname(li.target)} にアタック（${isLeader(li.target) ? 'ダメージ' + dmgOf(li.attacker) : 'パワー' + powOf(li.attacker)}）。サポートで応答できます。`
        : `相手が「${li.short}」を発動。無効にするサポートはありますか？`;
      html += `<div class="ctx-title"><i style="background:var(--red)"></i>応答の番｜サポート</div><p class="ctx-lead">${esc(desc)}${pend ? '' : '　発動するサポートを選んでください（選んでから確定できます）。'}</p><div class="act-btns">`;
      for (const uid of S.response.items) {
        const c = findCard(uid); if (!c) continue;
        html += `<button class="act-btn ${pend === uid ? 'picked' : ''}" data-resp="${uid}"><span>${pend === uid ? '✓ ' : ''}発動：${esc(c.d.sup.n)}（${esc(c.d.name)}）</span><small>チャクラ${c.d.sup.c}・${esc(TIMING_LABEL[c.d.sup.t])}／${esc(supportDesc(c))}</small></button>`;
      }
      html += respBtnsTail;
      el.innerHTML = html; return;
    }

    // 3) resolving
    if (S.resolving) {
      html += `<div class="ctx-title"><i style="background:var(--red)"></i>いま解決している効果 ${S.resolving.index} / ${S.resolving.total}</div>`;
      html += `<div class="ctx-lead">結果を待とう。自動で進みます。</div>`;
      const rev = S.resolving.viewItems ? S.resolving.viewItems : S.chain.slice().reverse().map((it, i) => ({
        n: it.n, short: it.short, negated: it.negated,
        done: i < S.resolving.index - 1, now: i === S.resolving.index - 1
      }));
      rev.forEach((it) => {
        html += `<div class="queue-row ${it.now ? 'now' : ''} ${it.done ? 'done' : ''}"><span class="qn">${it.n}</span><span>${esc(it.short)}${it.negated ? '（無効）' : ''}</span></div>`;
      });
      el.innerHTML = html; return;
    }

    if (S.phase === 'mulligan') {
      const gm = S.online === 'guest' && S.view && S.view.mulligan;
      html += `<div class="ctx-title"><i style="background:var(--orange)"></i>最初の手札</div><p class="ctx-lead">${gm && !gm.pending ? '選択を送信しました。相手の準備ができたら対戦開始です。' : '1回だけ5枚まとめて山札に戻してシャッフルし、引き直せます。上の画面で「5枚引き直す」か「このまま開始する」を選んでください。'}</p>`;
      el.innerHTML = html; return;
    }

    // 4) CPU turn / busy
    if (S.active === 1 && !S.over) {
      const oppLabel = S.online ? '相手' : 'CPU';
      html += `<div class="ctx-title"><i style="background:var(--blue)"></i>相手のターン</div><div class="ctx-wait"><span class="spinner"></span>${oppLabel}が操作中です…</div><p class="ctx-lead">応答できるサポートがあれば、アタック時に「応答の番」で選べます。</p>`;
      el.innerHTML = html; return;
    }
    if (S.busy && !S.over) {
      html += `<div class="ctx-title"><i></i>処理中</div><div class="ctx-wait"><span class="spinner"></span>効果を処理しています…</div>`;
      el.innerHTML = html; return;
    }

    // 5) human main — selected card actions first (so they are visible without scrolling), then this turn options
    currentActions = buildContextActions();
    if (sel) {
      html += `<div class="ctx-title"><i style="background:var(--orange)"></i>選択中：${esc(cname(sel))}</div>`;
      if (currentActions.length) {
        html += `<div class="act-btns">` + currentActions.map((a, i) => `<button class="act-btn ${a.cls || ''}" data-act="${i}"><span>${esc(a.label)}</span>${a.small ? `<small>${esc(a.small)}</small>` : ''}</button>`).join('') + `</div>`;
      } else if (sel.zone === 'hand' || sel.zone === 'field' || sel.zone === 'sup' || sel.zone === 'leader') {
        html += `<p class="ctx-lead">いまこのカードでできる操作はありません。</p>`;
      } else {
        html += `<p class="ctx-lead">${esc(sel.d.lines ? (sel.d.lines[0].t || sel.d.lines[0].k) : '')}</p>`;
      }
      html += `<div class="ctx-hr"></div>`;
    }
    html += `<div class="ctx-title"><i></i>このターンできること</div>`;
    const atkReady = [...me.field.filter(c => canAttack(c)), ...(canAttack(me.leader) ? [me.leader] : [])].length;
    const rows = [
      { ico: '🎴', t: '通常登場', s: '登場カードをレストしてキャラを出す', st: me.usedSummon ? '使用済み' : (me.field.length >= 5 ? '満杯' : 'OK'), cls: me.usedSummon ? 'used' : (me.field.length >= 5 ? 'used' : 'ok') },
      { ico: '🥷', t: '伏せ札を置く', s: '忍術持ちキャラをサポート枠へ（最大5）', st: `${me.sup.length}/5`, cls: me.sup.length >= 5 ? 'used' : '' }
    ];
    if (me.dk === 'N') rows.push({ ico: '🍥', t: 'ナルトで強化', s: 'チャクラ1枚でキャラ1枚をパワー+3', st: chakraAvail(me) >= 1 ? 'できる' : 'チャクラ不足', cls: chakraAvail(me) >= 1 ? 'ok' : 'used' });
    else rows.push({ ico: '⚡', t: 'サスケのドロー', s: '1枚引いて手札1枚をデッキの上へ（ターン1回）', st: me.usedLeaderMain ? '使用済み' : 'できる', cls: me.usedLeaderMain ? 'used' : 'ok' });
    rows.push({ ico: '⚔️', t: 'アタック', s: '相手リーダーかレスト中の相手キャラへ', st: me.turnNo < 2 ? '2ターン目から' : (atkReady ? `${atkReady}体OK` : 'なし'), cls: me.turnNo < 2 ? 'used' : (atkReady ? 'ok' : 'used') });
    rows.push({ ico: '♻️', t: '回復', s: 'リーダーをレストしてチャクラを全表に', st: canRecover(me) ? 'できる' : (me.turnNo < 2 ? '2ターン目から' : (chakraAvail(me) >= 5 ? '満タン' : 'リーダー使用済み')), cls: canRecover(me) ? 'ok' : 'used' });
    html += `<div class="ctx-list">` + rows.map(r => `<div class="ctx-item ${r.cls === 'ok' ? 'on' : ''}"><span class="ico">${r.ico}</span><span class="txt">${r.t}<small>${r.s}</small></span><span class="st ${r.cls}">${r.st}</span></div>`).join('') + `</div>`;
    if (!sel) html += `<div class="ctx-hr"></div><p class="ctx-lead">手札や場のカードをタップすると、ここに「いまできる操作」が表示されます。</p>`;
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
  function openModal(title, html) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    $('#modalBackdrop').classList.remove('hidden');
  }
  function closeModal() { $('#modalBackdrop').classList.add('hidden'); }

  function rulesHTML() {
    return `<dl class="rule-grid">` + rulesText.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('') + `</dl>
      <div class="note-box">公式の総合ルールは未発表です。カード22種の効果はNARUTO速報のデモデッキ記事、ターンの流れ・バトルの決着・サポート枠は海外体験会の情報をもとにした仮ルールです。<br>非公式のファン体験ゲームです。公式公開のSAMPLE画像を使用しています。</div>`;
  }
  function guideHTML() {
    return `<h3>✨ 演出とガイド（新機能）</h3>
      <ul>
        <li><b>カットイン演出</b>：忍術・サポート発動・割り込みのときに、キャラの切り抜き風フラッシュと斜め帯（技名・チャクラ -N）・盤面の波紋が出ます。右下の「スキップ ⏭」ですぐ送り、⏩早送り、設定でOFFも可能。</li>
        <li><b>発動ポップアップ</b>：応答の番や伏せ札発動時に、カードのそばに「⚡ 発動 ♦N／見送る／🔍」のボタンが出ます（右パネルのボタンと同じ動き）。</li>
        <li><b>わりこめるよ</b>：右下のガイドに「わざを使った人」「ふせた わざ（何枚使える）」「見送る」「きみのチャクラ」を表示。</li>
        <li><b>課題とヒント</b>：左下のメッセージと「⚑ 課題とヒント」ボタンで、いまの目標とヒントを確認できます。</li>
      </ul>
      <h3>🎮 基本の操作</h3>
      <ol>
        <li><b>開始時の引き直し</b>：対戦開始直後、最初の手札5枚が表示されます。「5枚引き直す」で5枚まとめて山札に戻してシャッフルし引き直し、「このまま開始する」でそのまま開始します（先攻・後攻とも1回だけ）。</li>
        <li><b>手札・場のカードをタップ</b>すると、右の詳細パネルにカード情報と「いまできる操作」ボタンが出ます。自分・相手の手札枚数は、左右のプレイヤーカード欄（🖐 手札 N枚）と手札エリア（手札 N枚）でいつでも確認できます。</li>
        <li><b>選択の取り消し・確定前に戻る</b>：操作や対象を選んだあとは、画面下のバー（スマホは画面下固定）の「← 戻る／やめる／選び直す」で確定前に戻れます。即実行の操作（登場・サポートにセット・発動・回復など）は「✅ 確定する」を押すまで実行されません。対象選択では「選ぶ → ✅ 確定する」で確定、EX登場はコストを全部選び終えるまで何も消費せず、2体目から1体目への選び直しやEX登場自体の取りやめもできます。カードの選択状態は同じカードの再タップ・空白タップ・Esc・「✕ 選択解除」で解除できます。</li>
        <li><b>登場</b>：手札のキャラを選び「登場させる」→「✅ 確定する」で、登場カードをレストして場に出ます（1ターン1回・5体まで）。</li>
        <li><b>伏せ札（サポート）</b>：忍術を持つキャラは「サポートにセット」で伏せ札にできます。後に「発動」でチャクラを払って忍術を使えます。</li>
        <li><b>アタック</b>：場のキャラかリーダーを選び「アタック」→ 相手リーダー、またはレスト中の相手キャラをタップ →「✅ これで確定」。「← アタックをやめる」でアタック前に戻れます。最初のターンはアタックできません。出したターンは【速攻】がないとアタックできません。</li>
        <li><b>応答の番</b>：CPUのアタック時に、使えるサポートがあると「応答の番」になります。光っている伏せ札かボタンを選び、「✅ 発動を確定」で発動（または盤面ポップアップの「⚡ 発動」を押して確定）。「← 選び直す」「見送る」も選べます。効果はチェーン解決順（最後に発動したものから）で処理されます。</li>
        <li><b>アタックの解決</b>：リーダーならDMG分LPを減らす。キャラならパワーがHP以上でKO。届かなければ何も起きません。</li>
        <li><b>チャクラと回復</b>：チャクラは使うと裏向き（オレンジの裏）になり自然には戻りません。第2ターン以降、リーダーを選んで「回復」するとリーダーをレストして全チャクラが表向きになります。</li>
        <li><b>EXキャラ</b>：条件を満たすキャラをトラッシュに置くと、手札からEX登場できます。</li>
      </ol>
      <h3>🔘 画面のボタン</h3>
      <ul>
        <li><b>← ホーム</b>：タイトルに戻る　／　<b>☰</b>：メニュー</li>
        <li><b>📷 正面</b>：盤面のカメラ角度を「正面／斜め」に切り替え</li>
        <li><b>📖</b>：ルールブック　／　<b>🔊</b>：効果音のON/OFF　／　<b>🎵</b>：BGMのON/OFF　／　<b>⚙</b>：設定（BGM音量・演出速度など）</li>
        <li><b>ターン終了 →</b>：自分のメインを終えて相手にターンを渡す</li>
        <li><b>🔍 拡大</b>：手札を大きく見る　／　<b>↺ やり直し</b>：同じ設定で最初から</li>
      </ul>
      <div class="note-box">非公式のファン体験ゲームです。公式公開のSAMPLE画像を使用しています。</div>`;
  }
  function settingsHTML() {
    return `<div class="setting-row"><div><b>🔊 音量（SE）</b><div style="font-size:11.5px">操作音・効果音（和太鼓・琴・鈴など和風サウンド／ユーザー操作後に再生）</div></div>
        <div class="seg" id="setSoundSeg"><button data-sound="on" class="${config.sound ? 'selected' : ''}">ON</button><button data-sound="off" class="${!config.sound ? 'selected' : ''}">OFF</button></div></div>
      <div class="setting-row"><div><b>🎵 BGM（対戦中の和風バトル曲）</b><div style="font-size:11.5px">対戦中だけループ再生（ホームに戻るとフェードアウト／ユーザー操作後に再生）</div></div>
        <div class="seg" id="setBgmSeg"><button data-bgm="on" class="${config.bgm ? 'selected' : ''}">ON</button><button data-bgm="off" class="${!config.bgm ? 'selected' : ''}">OFF</button></div></div>
      <div class="setting-row"><div><b>🎚️ BGM音量</b><div style="font-size:11.5px">効果音（SE）とは別に調整できます（初期値 70%）</div></div>
        <div class="bgm-vol-wrap"><input type="range" id="setBgmVol" min="0" max="100" step="5" value="${config.bgmVol}" aria-label="BGM音量"><span id="setBgmVolVal">${config.bgmVol}%</span></div></div>
      <div class="setting-row"><div><b>✨ カットイン演出</b><div style="font-size:11.5px">忍術・割り込み時のフラッシュ／斜め帯・波紋</div></div>
        <div class="seg" id="setCutinSeg"><button data-cutin="on" class="${config.cutin !== false ? 'selected' : ''}">ON</button><button data-cutin="off" class="${config.cutin === false ? 'selected' : ''}">OFF</button></div></div>
      <div class="setting-row"><div><b>⏩ 演出速度</b><div style="font-size:11.5px">CPUや効果処理の進み方</div></div>
        <div class="seg" id="setSpeedSeg"><button data-speed="1" class="${config.speed === 1 ? 'selected' : ''}">ふつう</button><button data-speed="0.55" class="${config.speed !== 1 ? 'selected' : ''}">はやい</button></div></div>
      <div class="setting-row"><div><b>📷 カメラ角度</b><div style="font-size:11.5px">盤面の見え方</div></div>
        <div class="seg" id="setCamSeg"><button data-cam="front" class="${config.cam === 'front' ? 'selected' : ''}">正面</button><button data-cam="flat" class="${config.cam !== 'front' ? 'selected' : ''}">斜め</button></div></div>
      <div class="setting-row"><div><b>↺ 最初からやり直す</b><div style="font-size:11.5px">同じデッキ・同じ先攻後攻で再戦</div></div><button class="pill-btn" id="setRestart">やり直し</button></div>
      <div class="note-box">ルール：公式の総合ルールは未発表のため、海外体験会の情報をもとにした仮ルールで動作します。非公式のファン体験ゲームです。</div>`;
  }
  function menuHTML() {
    return `<div class="act-btns">
      <button class="act-btn blue" id="mnuGuide"><span>📖 操作ガイド</span></button>
      <button class="act-btn blue" id="mnuRules"><span>📜 ルールブック</span></button>
      <button class="act-btn" id="mnuSettings"><span>⚙ 設定</span></button>
      <button class="act-btn ghost" id="mnuRestart"><span>↺ 同じ設定でやり直す</span></button>
      <button class="act-btn ghost" id="mnuHome"><span>🏠 タイトルへ戻る（デッキを選び直す）</span></button>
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
      if (t.dataset.sound) { setSound(t.dataset.sound === 'on'); openModal('設定', settingsHTML()); }
      if (t.dataset.bgm) { setBgm(t.dataset.bgm === 'on'); openModal('設定', settingsHTML()); }
      if (t.dataset.cutin) {
        config.cutin = t.dataset.cutin === 'on';
        if (!config.cutin) hideCutin();
        openModal('設定', settingsHTML());
      }
      if (t.dataset.speed) { config.speed = parseFloat(t.dataset.speed); if (S) S.config.speed = config.speed; openModal('設定', settingsHTML()); }
      if (t.dataset.cam) { setCam(t.dataset.cam); openModal('設定', settingsHTML()); }
      if (t.id === 'setRestart' || t.id === 'mnuRestart') {
        closeModal();
        if (S && S.online) { showHome(); return; }
        startGame();
      }
      if (t.id === 'mnuGuide') openModal('操作ガイド', guideHTML());
      if (t.id === 'mnuRules') openModal('ルールブック', rulesHTML());
      if (t.id === 'mnuSettings') openModal('設定', settingsHTML());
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
          log('相手が応答しないため不戦勝で終了');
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
      bb.title = on ? '🎵 BGM ON（クリックでOFF）' : '🎵 BGM OFF（クリックでON）';
    }
  }
  function setCam(mode) {
    config.cam = mode;
    $('#game').classList.toggle('cam-flat', mode === 'flat');
    $('#camLabel').textContent = mode === 'flat' ? '斜め' : '正面';
  }
  function setPauseUI() { const b = $('#fxPause'); if (b) { b.classList.toggle('on', pace.paused); b.textContent = pace.paused ? '▶ 再開' : '⏸ 一時停止'; } }
  function setFastUI() { const b = $('#fxFast'); if (b) { b.classList.toggle('on', pace.fast); b.textContent = pace.fast ? '⏩ 早送り中' : '⏩ 早送り'; } }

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

  function openGuide() { openModal('操作ガイド', guideHTML()); }
  function openRules() { openModal('ルールブック', rulesHTML()); }
  function openSettings() { openModal('設定', settingsHTML()); }
  function openMenu() { openModal('メニュー', menuHTML()); }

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
        const sl = $('#startBtnLabel'); if (sl) sl.textContent = online ? 'ランダム対戦を開始' : '対戦スタート';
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
      if (S && !S.over && S.T > 0) { if (!confirm('対戦をやめてタイトルへ戻りますか？')) return; }
      showHome();
    });
    $('#btnMenu').addEventListener('click', openMenu);
    $('#btnCam').addEventListener('click', () => { setCam(config.cam === 'flat' ? 'front' : 'flat'); SFX.click(); });
    $('#btnBook').addEventListener('click', openGuide);
    $('#btnSound').addEventListener('click', () => setSound(!config.sound));
    $('#btnBgm').addEventListener('click', () => { setBgm(!config.bgm); SFX.click(); });
    $('#btnSettings').addEventListener('click', openSettings);
    $('#guideBtn').addEventListener('click', openGuide);
    const hintBtn = $('#hintBtn'); if (hintBtn) hintBtn.addEventListener('click', () => { SFX.click(); openModal('課題とヒント', hintHTML()); });
    const cutinSkip = $('#cutinSkip'); if (cutinSkip) cutinSkip.addEventListener('click', e => { e.stopPropagation(); hideCutin(); SFX.click(); });
    // Web Audio はユーザー操作後に解錠（デフォルトミュートではないが無操作では鳴らない）
    document.addEventListener('pointerdown', () => { if (SFX.unlock) SFX.unlock(); }, { once: true, passive: true });
    $('#retryBtn').addEventListener('click', () => {
      if (S && S.online) { if (!S.over && !confirm('対戦をやめてタイトルへ戻りますか？')) return; showHome(); return; }
      if (S && !S.over && S.T > 0 && !confirm('同じ設定で最初からやり直しますか？')) return;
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
  function init() {
    bindEvents();
    setupNet();
    setSound(true);
    if (NC.BGM) {
      if (NC.BGM.isEnabled) config.bgm = NC.BGM.isEnabled();
      if (NC.BGM.getVolume) config.bgmVol = NC.BGM.getVolume();
    }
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
    previewCutin: opts => displayCutin(Object.assign({ cardId: 'shikamaru', technique: '影真似の術', sub: '奈良シカマル', chakra: 1, dmg: 0, side: 'my', kind: 'support' }, opts || {})),
    hideCutin,
    cards: CARDS
  };
})();
