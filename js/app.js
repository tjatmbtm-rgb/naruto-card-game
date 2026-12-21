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
  const config = { deck: 'N', order: 'first', cam: 'front', sound: true, speed: 1 };
  let pace = { paused: false, fast: false };
  let S = null;          // game state
  let uidSeq = 0;
  let currentActions = [];
  let toastTimer = null;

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
  const pn = p => p.human ? 'あなた' : 'CPU';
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
  function toast(msg) {
    const el = $('#toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1500);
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
  function newPlayer(i, dk, human, isSecond) {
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
    shuffle(p.deck);
    return p;
  }

  function startGame() {
    const humanFirst = config.order === 'first' ? true : config.order === 'second' ? false : Math.random() < 0.5;
    const p0 = newPlayer(0, config.deck, true, !humanFirst);
    const p1 = newPlayer(1, config.deck === 'N' ? 'S' : 'N', false, humanFirst);
    S = {
      config: { speed: config.speed },
      players: [p0, p1], active: 0, T: 0, phase: 'main', over: false, winner: null,
      chain: [], resolving: null, response: null, targetMode: null, busy: true,
      selectedUid: null, banner: null, arrows: [], glow: null, hitUid: null, log: [],
      firstPlayer: humanFirst ? 0 : 1, stats: { summons: 0, attacks: 0, supports: 0 },
      ui: { main: 'あなたの番', sub: 'メイン', cls: '' }, pause: false
    };
    pace = { paused: false, fast: false };
    $('#resultBackdrop').classList.add('hidden');
    $('#expandBackdrop').classList.add('hidden');
    for (let k = 0; k < 5; k++) { p0.hand.push(p0.deck.shift()); p0.hand[p0.hand.length - 1].zone = 'hand'; p0.hand[p0.hand.length - 1]; }
    p0.hand.forEach(c => c.zone = 'hand');
    for (let k = 0; k < 5; k++) { p1.hand.push(p1.deck.shift()); }
    p1.hand.forEach(c => c.zone = 'hand');
    $('#home').classList.add('hidden');
    $('#game').classList.remove('hidden');
    window.scrollTo(0, 0); document.body.scrollTop = 0; document.documentElement.scrollTop = 0;
    setPauseUI(); setFastUI();
    log('対戦開始！ あなた：' + DECKS[p0.dk].name + ' ／ CPU：' + DECKS[p1.dk].name + ' ／ ' + (humanFirst ? 'あなたが先攻' : 'CPUが先攻'));
    render();
    beginTurn(humanFirst ? 0 : 1);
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
    const p = S.players[pi];
    S.active = pi; S.T++; p.turnNo++;
    p.leader.rested = false;
    p.field.forEach(c => { c.rested = false; });
    p.usedSummon = false; p.usedIno = false; p.usedLeaderMain = false;
    S.phase = 'main'; S.targetMode = null; S.response = null; S.chain = []; S.arrows = []; S.resolving = null; S.banner = null;
    S.glow = null; S.hitUid = null;
    setStatus(p.human ? 'あなたの番' : '相手の番', 'メイン', '');
    log(`── TURN ${S.T}：${pn(p)}のターン（リフレッシュ）`);
    SFX.turn();
    drawCards(p, S.T === 1 ? 1 : 2);
    if (checkWin()) return;
    S.selectedUid = null;
    render();
    await wait(550);
    if (S.over) return;
    if (p.human) { S.busy = false; render(); }
    else { await cpuTurn(); }
  }

  async function endTurn() {
    if (!S || S.over) return;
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
      const cands = allFieldChars().filter(c => c !== card);
      const pick = await chooseTarget(p, 'EXサスケ：KOするキャラを1枚選ぶ', cands, { optional: false, cpuPick: cs => cpuPickEnemy(pi, cs) });
      if (pick) { log(`→ ${cname(pick)} をKO`); koCard(pick); render(); await wait(450); }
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
      kakashi: 'サポートの発動を無効にする。その後、自分のライフを2減らす。',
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
      title: `${card.d.name}「${sup.n}」`, short: sup.n, desc: supportDesc(card),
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
    const chainPills = S.chain.slice().reverse().map(it => ({ n: it.n, label: it.short, active: cur === it }));
    let kicker = '効果を処理中';
    let desc = cur.desc;
    if (S.resolving) kicker = `解決中 ${S.resolving.index} / ${S.resolving.total}`;
    else if (S.response) {
      kicker = '応答の番｜サポート';
      if (cur.kind === 'attack') desc = `${pn(S.players[1 - cur.player])}の${isLeader(cur.target) ? 'リーダー' : cname(cur.target)}へのアタック。サポートで応答できます`;
      else desc = `相手が「${cur.short}」を発動。無効にするサポートはありますか？`;
    } else kicker = '自動で進行';
    S.banner = { badge: cur.n, badgeClass: cur.kind === 'attack' ? 'attack' : '', kicker, title: cur.title, desc, thumbId: cur.thumbId || (cur.card && cur.card.id), chain: chainPills };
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
    showChainBanner(); render();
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
      SFX.hit(); S.hitUid = def.leader.uid; S.glow = { uid: def.leader.uid, color: 'purple' };
      log(`→ ${pn(def)}のリーダーに ${dmg} ダメージ（残りLP ${def.leader.lp}）`, 'big');
      toast(`リーダーに ${dmg} ダメージ！`);
      render(); await wait(700);
      S.hitUid = null; S.glow = null;
    } else {
      if (target.zone !== 'field') { log('→ 対象はいなくなった'); render(); await wait(250); return; }
      if (powOf(attacker) >= hpOf(target)) {
        log(`→ パワー${powOf(attacker)} が HP${hpOf(target)} 以上！`);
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
    const arrowTo = (target, n) => { S.arrows = [{ fromUid, toUid: target.uid, nFrom: String(item.n), nTo: '' }]; S.glow = { uid: target.uid, color: 'purple' }; };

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
        p.leader.lp = Math.max(0, p.leader.lp - 2); SFX.hit();
        log(`→ ${pn(p)}のライフ-2（LP ${p.leader.lp}）`); render(); await wait(550);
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
    showChainBanner(); render();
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
      if (rp.human) {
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
      if (S.active === 1) setStatus('相手の番', '自動で進みます', 'cpu');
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
    return new Promise(resolve => {
      S.response = {
        player: pi, items: usable.map(c => c.uid), lastItem,
        resolve: card => { S.response = null; render(); resolve(card || null); }
      };
      S.phase = 'response';
      setStatus('応答の番', 'サポート', 'response');
      S.glow = null;
      showChainBanner(); render();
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

  async function humanEX(ex) {
    const p = S.players[0]; const picks = [];
    if (ex.id === 'bunta' || ex.id === 'exnaruto') {
      const a = exSacrificeCandidates(p, ex);
      const pick = await chooseTarget(p, `トラッシュに置く：パワー10以上のキャラ（${ex.d.ex.cond}）`, a, { optional: false, cpuPick: cs => cs.slice().sort((x, y) => scoreFor(0, x) - scoreFor(0, y))[0] });
      if (!pick) return; picks.push(pick);
    }
    if (ex.id === 'exsasuke') {
      const a = exSacrificeCandidates(p, ex);
      const pick = await chooseTarget(p, 'トラッシュに置く：「鷹」のキャラ', a, { optional: false, cpuPick: cs => cs.slice().sort((x, y) => scoreFor(0, x) - scoreFor(0, y))[0] });
      if (!pick) return; picks.push(pick);
    }
    if (ex.id === 'exnaruto' || ex.id === 'exsasuke' || ex.id === 'manda') {
      const a = p.field.filter(c => !picks.includes(c));
      const pick = await chooseTarget(p, `トラッシュに置く：キャラ1枚（${ex.d.ex.cond}）`, a, { optional: false, cpuPick: cs => cs.slice().sort((x, y) => scoreFor(0, x) - scoreFor(0, y))[0] });
      if (!pick) return; picks.push(pick);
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

  function getActions(c) {
    const out = [];
    if (!c || !S || S.over || S.busy || S.active !== 0 || S.phase !== 'main') return out;
    const p = S.players[0];
    if (c.zone === 'hand') {
      if (c.d.type === 'char' && !p.usedSummon && p.field.length < 5) out.push({ label: '登場させる（登場カードをレスト）', small: `DMG ${c.d.dmg} / POW ${c.d.pow} / HP ${c.d.hp}`, cls: '', run: () => humanSummon(c) });
      if (c.d.sup && p.sup.length < 5) out.push({ label: `サポートにセット（忍術：${c.d.sup.n}）`, small: `チャクラ${c.d.sup.c}・${TIMING_LABEL[c.d.sup.t]}`, cls: 'blue', run: () => humanSetSupport(c) });
      if (c.d.type === 'ex' && canEX(p, c).ok) out.push({ label: `EX登場（${c.d.ex.cond}）`, small: '条件を満たすキャラをトラッシュへ', cls: 'blue', run: () => humanEXAction(c) });
    }
    if (c.zone === 'sup' && c.owner === 0) {
      if (canActivateSupport(0, c, null)) out.push({ label: `発動：${c.d.sup.n}（チャクラ${c.d.sup.c}）`, small: supportDesc(c), cls: '', run: () => humanActivateSupport(c) });
    }
    if (c.zone === 'field' && c.owner === 0) {
      if (canAttack(c)) out.push({ label: 'アタック', small: `POW ${powOf(c)} / DMG ${dmgOf(c)}`, cls: '', run: () => humanAttack(c) });
      if (c.id === 'ino' && inoReady(p)) out.push({ label: '起動：猪鹿蝶（3人に速攻・パワー+5・ダメージ+1）', small: 'ターン1回', cls: 'blue', run: () => humanInoAction() });
    }
    if (c.zone === 'leader' && c.owner === 0) {
      if (canAttack(c)) out.push({ label: 'リーダーでアタック', small: `DMG ${dmgOf(c)} / POW ${powOf(c)}`, cls: '', run: () => humanAttack(c) });
      if (p.dk === 'N' && chakraAvail(p) >= 1 && p.field.length > 0) out.push({ label: '起動：チャクラ1枚でキャラのパワー+3', small: 'このターン中', cls: 'blue', run: () => humanLeaderBuff() });
      if (p.dk === 'S' && !p.usedLeaderMain && p.deck.length && p.hand.length) out.push({ label: '起動：1枚引いて、手札1枚をデッキの上へ', small: 'ターン1回', cls: 'blue', run: () => humanSasukeDraw() });
      if (canRecover(p)) out.push({ label: '回復：リーダーをレストしてチャクラを全部表に', small: '第2ターン以降', cls: 'blue', run: () => humanRecover() });
    }
    return out;
  }

  async function runHuman(fn) {
    if (!S || S.busy || S.over) return;
    if (S.active !== 0 || S.phase !== 'main') { SFX.error(); return; }
    S.busy = true; S.targetMode = null; S.banner = null; S.selectedUid = null;
    render();
    try { await fn(); } catch (e) { console.error(e); log('エラー：' + e.message); }
    if (S && !S.over && S.active === 0 && S.phase === 'main') { S.busy = false; setStatus('あなたの番', 'メイン', ''); }
    render();
  }

  function humanSummon(card) {
    return runHuman(async () => {
      const p = S.players[0];
      p.usedSummon = true; S.selectedUid = null;
      takeCard(p, card);
      await doSummon(0, card, { label: '登場カード', text: '登場カードをレストして登場' });
    });
  }
  function humanSetSupport(card) {
    return runHuman(async () => {
      const p = S.players[0];
      takeCard(p, card); card.zone = 'sup'; p.sup.push(card);
      SFX.click(); toast(`サポートにセット：${card.d.sup.n}`);
      log(`あなた：サポートを1枚セット（${card.d.name}「${card.d.sup.n}」）`);
      S.selectedUid = card.uid; render();
      await wait(200);
    });
  }
  function humanEXAction(ex) { return runHuman(async () => { await humanEX(ex); }); }
  function humanInoAction() {
    return runHuman(async () => {
      applyIno(S.players[0]); render(); await wait(300);
    });
  }
  function applyIno(p) {
    p.usedIno = true;
    p.field.filter(c => ['ino', 'shikamaru', 'choji'].includes(c.id)).forEach(c => { c.rush = true; c.pm += 5; c.dm += 1; });
    SFX.support(); toast('猪鹿蝶！ 速攻・POW+5・DMG+1');
    log(`${pn(p)}：いの・シカマル・チョウジが【速攻】とパワー+5／ダメージ+1を得た`);
  }
  function humanRecover() {
    return runHuman(async () => {
      const p = S.players[0];
      p.leader.rested = true; flipChakra(p); SFX.heal(); toast('チャクラ全回復！');
      log('あなた：リーダーをレストしてチャクラをすべて表向きにした（5/5）');
      render(); await wait(450);
    });
  }
  function humanSasukeDraw() {
    return runHuman(async () => {
      const p = S.players[0];
      p.usedLeaderMain = true;
      drawCards(p, 1);
      if (S.over) return;
      const card = await chooseTarget(p, 'デッキの上に置く手札を1枚選ぶ', p.hand, { optional: false });
      if (card) { p.hand.splice(p.hand.indexOf(card), 1); card.zone = 'deck'; p.deck.unshift(card); log(`あなた：1枚引き、${cname(card)}をデッキの上に置いた`); toast('デッキの上に戻した'); }
      render(); await wait(250);
    });
  }
  function humanLeaderBuff() {
    return runHuman(async () => {
      const p = S.players[0];
      if (chakraAvail(p) < 1) return;
      const pick = await chooseTarget(p, 'リーダー：チャクラ1枚を裏向きにして、パワー+3するキャラを選ぶ', allFieldChars(), { optional: true });
      if (pick) { spendChakra(p, 1); pick.pm += 3; SFX.support(); log(`あなた：リーダーの効果で ${cname(pick)} のパワー+3（${powOf(pick)}）`); toast(`${cname(pick)} POW+3`); }
      render();
    });
  }
  function humanActivateSupport(card) {
    return runHuman(async () => { await activateSupportFromMain(0, card); });
  }
  function humanAttack(card) {
    return runHuman(async () => {
      const opp = S.players[1];
      const cands = [opp.leader, ...opp.field.filter(c => c.rested)];
      const pick = await chooseTarget(S.players[0], `${cname(card)} のアタック先を選ぶ（相手リーダーか、レスト中の相手キャラ）`, cands, { optional: true });
      if (!pick) return;
      S.selectedUid = null;
      await declareAttack(0, card, pick);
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
    showChainBanner(); render();
    await wait(650);
    // 相手は「サポートの発動時」でチェーンして無効化できる
    let lastItem = item, responder = 1 - pi;
    for (let r = 0; r < 24; r++) {
      if (S.over) break;
      const usable = usableResponses(responder, lastItem);
      if (!usable.length) break;
      let choice = null;
      if (S.players[responder].human) {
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
      else setStatus('相手の番', '自動で進みます', 'cpu');
    }
    render();
  }

  /* ============================================================
     TARGET CHOICE
     ============================================================ */
  function chooseTarget(p, prompt, candidates, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      if (!candidates.length) { resolve(null); return; }
      if (p.human) {
        S.targetMode = {
          prompt, candidates: candidates.map(c => c.uid), optional: opts.optional !== false, label: opts.label || null,
          resolve: c => { if (S.targetMode) { S.targetMode = null; render(); } resolve(c || null); }
        };
        render();
      } else {
        const pick = opts.cpuPick ? opts.cpuPick(candidates) : candidates[0];
        resolve(pick || null);
      }
    });
  }

  function handleCardClick(uid) {
    if (!S) return;
    if (S.targetMode) {
      if (S.targetMode.candidates.includes(uid)) {
        const c = findCard(uid);
        SFX.click();
        S.targetMode.resolve(c);
      } else { SFX.error(); toast('光っているカードを選んでください'); }
      return;
    }
    if (S.response) {
      if (S.response.items.includes(uid)) {
        const c = findCard(uid);
        if (c) { SFX.click(); S.response.resolve(c); }
      } else { SFX.error(); toast('光っているサポートカードを選んでください'); }
      return;
    }
    if (S.busy && !(S.over)) { /* inspecting allowed */ }
    S.selectedUid = (S.selectedUid === uid) ? null : uid;
    SFX.select();
    render();
    const cp = $('#contextPanel'); if (cp) cp.scrollTop = 0;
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
      return find('shisui') || (p.leader.lp > 6 ? find('kakashi') : null);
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
    requestAnimationFrame(renderArrows);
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
    $('#oppRole').textContent = `CPU｜${iAmFirst ? '後攻' : '先攻'}`;
    $('#myName').textContent = me.dk === 'N' ? 'ナルト' : 'サスケ';
    $('#oppName').textContent = opp.dk === 'N' ? 'ナルト' : 'サスケ';
    $('#myAvatar').src = IMG + me.leader.d.img;
    $('#oppAvatar').src = IMG + opp.leader.d.img;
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
    const btn = $('#endTurnBtn'), lbl = $('#endTurnLabel');
    if (S.over) { btn.disabled = true; lbl.textContent = '対戦終了'; }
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
    if (c.rested) h += '<span class="flag rest">休</span>';
    if (c.pm || c.dbl) h += `<span class="flag buff">${c.dbl ? '×2' : ''}${c.pm ? '+' + c.pm : ''}</span>`;
    if (c.dm) h += `<span class="flag dmg">DMG+${c.dm}</span>`;
    if (c.noAtk >= S.T) h += '<span class="flag played" style="top:auto;bottom:-8px;background:#7a879c">アタック不可</span>';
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
    if (S.glow && S.glow.uid === c.uid) cls.push(S.glow.color === 'blue' ? 'glow-blue' : 'glow-purple');
    if (S.hitUid === c.uid) cls.push('hit');
    return `<div class="${cls.join(' ')}" data-uid="${c.uid}" data-zone="${c.zone}">
      <img class="ci" src="${cardImg(c)}" alt="${esc(cname(c))}" draggable="false">
      <div class="bstats">${isLeader(c)
        ? `<span class="st d"><small>DMG</small><b>${dmgOf(c)}</b></span><span class="st p"><small>POW</small><b>${powOf(c)}</b></span>`
        : `<span class="st d"><small>DMG</small><b>${dmgOf(c)}</b></span><span class="st p"><small>POW</small><b>${powOf(c)}</b></span><span class="st h"><small>HP</small><b>${hpOf(c)}</b></span>`}</div>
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
      return `<div class="char-slot has"><div class="supcard ${usable ? 'usable' : ''} ${S.selectedUid === c.uid ? 'selected' : ''} ${mine ? 'mine' : ''}" data-uid="${c.uid}" data-zone="sup">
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
    $('#oppDeckCount').textContent = opp.deck.length;
    $('#myDeckCount').textContent = me.deck.length;
    $('#oppEntry').innerHTML = `<img src="${IMG}${SUPPORT_IMG.entry}" alt="">`;
    $('#oppEntry').className = 'entry-card ' + (opp.usedSummon ? 'used' : '');
    $('#myEntry').innerHTML = `<img src="${IMG}${SUPPORT_IMG.entry}" alt="">`;
    $('#myEntry').className = 'entry-card ' + (me.usedSummon ? 'used' : '');
    $('#oppTrash').textContent = opp.trash.length ? `×${opp.trash.length}` : '0';
    $('#myTrash').textContent = me.trash.length ? `×${me.trash.length}` : '0';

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
    oh.innerHTML = fan + `<span class="opp-hand-count" id="oppHandCount">×${opp.hand.length}</span>`;
  }

  function renderHand() {
    const me = S.players[0];
    $('#handCount').textContent = me.hand.length;
    const el = $('#myHand');
    const canAct = S.active === 0 && S.phase === 'main' && !S.busy && !S.over;
    el.innerHTML = me.hand.map((c, i) => {
      const cls = ['hand-card'];
      if (S.selectedUid === c.uid) cls.push('selected');
      if (S.targetMode && S.targetMode.candidates.includes(c.uid)) cls.push('targetpick');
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
      ex.innerHTML = me.hand.map(c => `<div class="xcard ${S.selectedUid === c.uid ? 'selected' : ''}" data-uid="${c.uid}" data-zone="hand"><img src="${cardImg(c)}" alt=""><div class="xname">${esc(cname(c))}${c.d.no ? ' <small>' + c.d.no + '</small>' : ''}</div></div>`).join('');
    }
  }

  function renderBanner() {
    const el = $('#banner');
    if (!S.banner || S.over) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const b = S.banner;
    $('#fxBadge').textContent = b.badge === '' || b.badge == null ? '●' : b.badge;
    $('#fxBadge').parentElement.className = 'fx-badge ' + (b.badgeClass || '');
    $('#fxThumb').src = IMG + CARDS[b.thumbId].img;
    $('#fxKicker').textContent = b.kicker || '';
    $('#fxTitle').textContent = b.title || '';
    $('#fxDesc').textContent = b.desc || '';
    const ch = $('#fxChain');
    if (b.chain && b.chain.length) {
      ch.innerHTML = `<span class="lbl">解決順 →</span>` + b.chain.map((p, i) => `${i ? '<span class="gt">＞</span>' : ''}<span class="pill ${p.active ? 'active' : ''}">${p.n} ${esc(p.label)}</span>`).join('');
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
      if (c.noAtk >= S.T) html += `<p><span class="k gray">状態</span><span class="tx">このターン中アタック不可</span></p>`;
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
      html += `<div class="ctx-title"><i></i>${esc(S.targetMode.prompt)}</div>`;
      html += `<p class="ctx-lead">光っているカードをタップして選んでください。</p><div class="act-btns">`;
      for (const uid of S.targetMode.candidates) {
        const c = findCard(uid); if (!c) continue;
        const lbl = S.targetMode.label ? S.targetMode.label(c) : cname(c) + (isLeader(c) ? '（リーダー）' : '');
        html += `<button class="act-btn blue" data-target="${uid}"><span>${esc(lbl)}</span><small>${isLeader(c) ? 'LP ' + Math.max(0, c.lp) : 'DMG ' + dmgOf(c) + ' / POW ' + powOf(c) + ' / HP ' + hpOf(c)}</small></button>`;
      }
      if (S.targetMode.optional) html += `<button class="act-btn ghost" data-cancel-target="1">選ばない（やめる）</button>`;
      html += `</div>`;
      el.innerHTML = html; return;
    }

    // 2) human response window
    if (S.response && S.response.player === 0) {
      const li = S.response.lastItem;
      const desc = li.kind === 'attack'
        ? `CPUの ${cname(li.attacker)} があなたの ${isLeader(li.target) ? 'リーダー' : cname(li.target)} にアタック（${isLeader(li.target) ? 'ダメージ' + dmgOf(li.attacker) : 'パワー' + powOf(li.attacker)}）。サポートで応答できます。`
        : `相手が「${li.short}」を発動。無効にするサポートはありますか？`;
      html += `<div class="ctx-title"><i style="background:var(--red)"></i>応答の番｜サポート</div><p class="ctx-lead">${esc(desc)}</p><div class="act-btns">`;
      for (const uid of S.response.items) {
        const c = findCard(uid); if (!c) continue;
        html += `<button class="act-btn" data-resp="${uid}"><span>発動：${esc(c.d.sup.n)}（${esc(c.d.name)}）</span><small>チャクラ${c.d.sup.c}・${esc(TIMING_LABEL[c.d.sup.t])}／${esc(supportDesc(c))}</small></button>`;
      }
      html += `<button class="act-btn ghost" data-pass="1">見送る（何もしない）</button></div>`;
      el.innerHTML = html; return;
    }

    // 3) resolving
    if (S.resolving) {
      html += `<div class="ctx-title"><i style="background:var(--red)"></i>いま解決している効果 ${S.resolving.index} / ${S.resolving.total}</div>`;
      html += `<div class="ctx-lead">結果を待とう。自動で進みます。</div>`;
      const rev = S.chain.slice().reverse();
      rev.forEach((it, i) => {
        const done = i < S.resolving.index - 1, now = i === S.resolving.index - 1;
        html += `<div class="queue-row ${now ? 'now' : ''} ${done ? 'done' : ''}"><span class="qn">${it.n}</span><span>${esc(it.short)}${it.negated ? '（無効）' : ''}</span></div>`;
      });
      el.innerHTML = html; return;
    }

    // 4) CPU turn / busy
    if (S.active === 1 && !S.over) {
      html += `<div class="ctx-title"><i style="background:var(--blue)"></i>相手のターン</div><div class="ctx-wait"><span class="spinner"></span>CPUが操作中です…</div><p class="ctx-lead">応答できるサポートがあれば、アタック時に「応答の番」で選べます。</p>`;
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
    let html = `<defs><marker id="arrHead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#3b6fe8"/></marker></defs>`;
    for (const a of S.arrows) {
      const fromEl = a.fromUid === 'fxThumb' ? document.getElementById('fxThumb') : document.querySelector(`[data-uid="${a.fromUid}"]`);
      const toEl = document.querySelector(`[data-uid="${a.toUid}"]`);
      if (!fromEl || !toEl) continue;
      const fr = fromEl.getBoundingClientRect(), tr = toEl.getBoundingClientRect();
      const x1 = fr.left + fr.width / 2 - sr.left, y1 = fr.top + fr.height / 2 - sr.top;
      const x2 = tr.left + tr.width / 2 - sr.left, y2 = tr.top + tr.height / 2 - sr.top;
      const mx = (x1 + x2) / 2 + (x2 > x1 ? 20 : -20), my = (y1 + y2) / 2 - Math.min(80, Math.abs(x2 - x1) * 0.3 + 34);
      html += `<path d="M${x1},${y1} Q${mx},${my} ${x2},${y2}" fill="none" stroke="#2f6be4" stroke-width="4.5" stroke-linecap="round" opacity=".92" marker-end="url(#arrHead)"/>`;
      if (a.nFrom) html += `<circle cx="${x1}" cy="${y1}" r="13" fill="#2f6be4" stroke="#fff" stroke-width="2.5"/><text x="${x1}" y="${y1 + 5}" text-anchor="middle" font-size="14" font-weight="900" fill="#fff" font-family="Oswald,sans-serif">${a.nFrom}</text>`;
      if (a.nTo) html += `<circle cx="${x2}" cy="${y2}" r="13" fill="#2f6be4" stroke="#fff" stroke-width="2.5"/><text x="${x2}" y="${y2 + 5}" text-anchor="middle" font-size="14" font-weight="900" fill="#fff" font-family="Oswald,sans-serif">${a.nTo}</text>`;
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
    return `<h3>🎮 基本の操作</h3>
      <ol>
        <li><b>手札・場のカードをタップ</b>すると、右の詳細パネルにカード情報と「いまできる操作」ボタンが出ます。</li>
        <li><b>登場</b>：手札のキャラを選び「登場させる」を押すと、登場カードをレストして場に出ます（1ターン1回・5体まで）。</li>
        <li><b>伏せ札（サポート）</b>：忍術を持つキャラは「サポートにセット」で伏せ札にできます。後に「発動」でチャクラを払って忍術を使えます。</li>
        <li><b>アタック</b>：場のキャラかリーダーを選び「アタック」→ 相手リーダー、またはレスト中の相手キャラをタップ。最初のターンはアタックできません。出したターンは【速攻】がないとアタックできません。</li>
        <li><b>応答の番</b>：CPUのアタック時に、使えるサポートがあると「応答の番」になります。ボタンか光っている伏せ札をタップして発動。効果はチェーン解決順（最後に発動したものから）で処理されます。</li>
        <li><b>アタックの解決</b>：リーダーならDMG分LPを減らす。キャラならパワーがHP以上でKO。届かなければ何も起きません。</li>
        <li><b>チャクラと回復</b>：チャクラは使うと裏向き（オレンジの裏）になり自然には戻りません。第2ターン以降、リーダーを選んで「回復」するとリーダーをレストして全チャクラが表向きになります。</li>
        <li><b>EXキャラ</b>：条件を満たすキャラをトラッシュに置くと、手札からEX登場できます。</li>
      </ol>
      <h3>🔘 画面のボタン</h3>
      <ul>
        <li><b>← ホーム</b>：タイトルに戻る　／　<b>☰</b>：メニュー</li>
        <li><b>📷 正面</b>：盤面のカメラ角度を「正面／斜め」に切り替え</li>
        <li><b>📖</b>：ルールブック　／　<b>🔊</b>：音のON/OFF　／　<b>⚙</b>：設定（演出速度など）</li>
        <li><b>ターン終了 →</b>：自分のメインを終えて相手にターンを渡す</li>
        <li><b>🔍 拡大</b>：手札を大きく見る　／　<b>↺ やり直し</b>：同じ設定で最初から</li>
      </ul>
      <div class="note-box">非公式のファン体験ゲームです。公式公開のSAMPLE画像を使用しています。</div>`;
  }
  function settingsHTML() {
    return `<div class="setting-row"><div><b>🔊 音量</b><div style="font-size:11.5px">操作音・効果音（Web Audio）</div></div>
        <div class="seg" id="setSoundSeg"><button data-sound="on" class="${config.sound ? 'selected' : ''}">ON</button><button data-sound="off" class="${!config.sound ? 'selected' : ''}">OFF</button></div></div>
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
    body.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t) return;
      if (t.dataset.sound) { setSound(t.dataset.sound === 'on'); openModal('設定', settingsHTML()); }
      if (t.dataset.speed) { config.speed = parseFloat(t.dataset.speed); if (S) S.config.speed = config.speed; openModal('設定', settingsHTML()); }
      if (t.dataset.cam) { setCam(t.dataset.cam); openModal('設定', settingsHTML()); }
      if (t.id === 'setRestart' || t.id === 'mnuRestart') { closeModal(); startGame(); }
      if (t.id === 'mnuGuide') openModal('操作ガイド', guideHTML());
      if (t.id === 'mnuRules') openModal('ルールブック', rulesHTML());
      if (t.id === 'mnuSettings') openModal('設定', settingsHTML());
      if (t.id === 'mnuHome') { closeModal(); showHome(); }
    });
  }

  function setSound(on) {
    config.sound = on; SFX.setEnabled(on);
    $('#soundIcon').textContent = on ? '🔊' : '🔇';
    if (on) SFX.click();
  }
  function setCam(mode) {
    config.cam = mode;
    $('#game').classList.toggle('cam-flat', mode === 'flat');
    $('#camLabel').textContent = mode === 'flat' ? '斜め' : '正面';
  }
  function setPauseUI() { const b = $('#fxPause'); if (b) { b.classList.toggle('on', pace.paused); b.textContent = pace.paused ? '▶ 再開' : '⏸ 一時停止'; } }
  function setFastUI() { const b = $('#fxFast'); if (b) { b.classList.toggle('on', pace.fast); b.textContent = pace.fast ? '⏩ 早送り中' : '⏩ 早送り'; } }

  function showHome() {
    if (S) { S.over = true; }
    $('#game').classList.add('hidden');
    $('#home').classList.remove('hidden');
    $('#resultBackdrop').classList.add('hidden');
    $('#expandBackdrop').classList.add('hidden');
    window.scrollTo(0, 0); document.body.scrollTop = 0; document.documentElement.scrollTop = 0;
  }

  function showResult() {
    if (!S || !$('#home').classList.contains('hidden')) return;
    const win = S.winner === 0;
    const me = S.players[0];
    const rc = $('#resultCard');
    rc.classList.toggle('lose', !win);
    $('#resultTitle').textContent = win ? '勝利！' : '敗北…';
    const winMsg = me.dk === 'N' ? 'ナルトの道は開けた！' : 'サスケの道は開けた！';
    $('#resultSub').textContent = `${S.T}ターンで決着。${win ? winMsg : '次はもっと上手く戦える。'}`;
    $('#resultStats').innerHTML = `<div><b>${S.T}</b>ターン</div><div><b>${S.stats.attacks}</b>アタック</div><div><b>${S.stats.supports}</b>サポート発動</div><div><b>${Math.max(0, me.leader.lp)}</b>残りLIFE</div>`;
    $('#resultBackdrop').classList.remove('hidden');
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
    $('#startBtn').addEventListener('click', () => { SFX.click(); startGame(); });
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
    $('#btnSettings').addEventListener('click', openSettings);
    $('#guideBtn').addEventListener('click', openGuide);
    $('#retryBtn').addEventListener('click', () => { if (S && !S.over && S.T > 0 && !confirm('同じ設定で最初からやり直しますか？')) return; startGame(); });

    // end turn
    $('#endTurnBtn').addEventListener('click', () => {
      if (!S || S.busy || S.over || S.active !== 0 || S.phase !== 'main') return;
      SFX.click();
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
    $('#resultAgain').addEventListener('click', () => { startGame(); });
    $('#resultHome').addEventListener('click', () => showHome());
    $('#resultView').addEventListener('click', () => $('#resultBackdrop').classList.add('hidden'));

    // global card/action click
    document.addEventListener('click', e => {
      const actEl = e.target.closest('[data-act]');
      if (actEl && S) {
        const a = currentActions[+actEl.dataset.act];
        if (a) { SFX.click(); a.run(); }
        return;
      }
      const targetEl = e.target.closest('[data-target]');
      if (targetEl && S && S.targetMode) {
        const c = findCard(+targetEl.dataset.target); SFX.click();
        if (c) S.targetMode.resolve(c);
        return;
      }
      const cancelEl = e.target.closest('[data-cancel-target]');
      if (cancelEl && S && S.targetMode) { S.targetMode.resolve(null); return; }
      const respEl = e.target.closest('[data-resp]');
      if (respEl && S && S.response) {
        const c = findCard(+respEl.dataset.resp); SFX.click();
        if (c) S.response.resolve(c);
        return;
      }
      const passEl = e.target.closest('[data-pass]');
      if (passEl && S && S.response) { SFX.click(); S.response.resolve(null); return; }
      // card click
      const uidEl = e.target.closest('[data-uid]');
      if (uidEl && S) {
        // ignore clicks inside modal/expand handled separately
        handleCardClick(+uidEl.dataset.uid);
        return;
      }
    });

    // keyboard
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!$('#expandBackdrop').classList.contains('hidden')) $('#expandBackdrop').classList.add('hidden');
        else if (!$('#modalBackdrop').classList.contains('hidden')) closeModal();
        else if (S && S.targetMode && S.targetMode.optional) S.targetMode.resolve(null);
      }
    });
    window.addEventListener('resize', () => { if (S) requestAnimationFrame(renderArrows); });
  }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    bindEvents();
    setSound(true);
    setCam('front');
    render();
  }
  init();

  // debug / test API (read-only state access + helpers)
  window.__NC = {
    getState: () => S,
    getConfig: () => config,
    start: startGame,
    setConfig: c => Object.assign(config, c),
    attack: (pi, attUid, tgtUid) => declareAttack(pi, findCard(attUid), findCard(tgtUid)),
    render: () => render(),
    cards: CARDS
  };
})();
