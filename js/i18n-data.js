/* ============================================================
   NARUTO カードゲーム 体験ファンGAME — i18n data
   ja (canonical) / en / zh-CN / zh-TW
   ============================================================ */
(function (global) {
  'use strict';

  const dict = {};
  function K(key, ja, en, cn, tw) { dict[key] = { ja: ja, en: en, cn: cn, tw: tw }; }

  /* ================= meta / home ================= */
  K('meta.title',
    'NARUTOカードゲーム 体験ファンGAME｜ナルトカード デモデッキ CPU対戦',
    'NARUTO Card Game — Fan Experience DEMO | Naruto Card Demo Deck CPU Battle',
    'NARUTO卡牌游戏 体验FAN GAME｜火影忍者卡牌 体验卡组 CPU对战',
    'NARUTO卡牌遊戲 體驗FAN GAME｜火影忍者卡牌 體驗牌組 CPU對戰');
  K('meta.desc',
    'NARUTOカードゲームの体験会用デモデッキ（ナルト赤・サスケ青）でCPUと対戦できる非公式ファン体験ゲーム。登録不要・スマホOK。',
    'An unofficial fan game where you battle the CPU with the NARUTO Card Game demo decks (Naruto Red / Sasuke Blue). No sign-up, mobile friendly.',
    '使用NARUTO卡牌游戏体验会体验卡组（鸣人红・佐助蓝）与CPU对战的非官方粉丝体验游戏。无需注册・支持手机。',
    '使用NARUTO卡牌遊戲體驗會體驗牌組（鳴人紅・佐助藍）與CPU對戰的非官方粉絲體驗遊戲。無需註冊・支援手機。');

  K('brand.jp', 'NARUTO カードゲーム', 'NARUTO CARD GAME', 'NARUTO 卡牌游戏', 'NARUTO 卡牌遊戲');
  K('brand.en', 'FAN EXPERIENCE GAME', 'FAN EXPERIENCE GAME', 'FAN EXPERIENCE GAME', 'FAN EXPERIENCE GAME');
  K('home.guide', '📖 操作ガイド', '📖 How to Play', '📖 操作指南', '📖 操作指南');
  K('home.rules', '📜 ルール', '📜 Rules', '📜 规则', '📜 規則');
  K('home.kicker', 'DEMO DECK BATTLE', 'DEMO DECK BATTLE', '体验卡组对战', '體驗牌組對戰');
  K('home.titleHtml',
    '<span class="mark">🍥</span> ナルトカード<br><em>体験ファンGAME</em>',
    '<span class="mark">🍥</span> NARUTO Card Game<br><em>Fan Experience DEMO</em>',
    '<span class="mark">🍥</span> 火影忍者卡牌<br><em>体验FAN GAME</em>',
    '<span class="mark">🍥</span> 火影忍者卡牌<br><em>體驗FAN GAME</em>');
  K('home.sub',
    '海外体験会のデモデッキ2種（全22カード）で、CPUまたは全国のプレイヤーと1対1。登録不要・ブラウザですぐ遊べる。',
    'Battle 1-on-1 against the CPU or players online with the 2 overseas demo decks (22 cards total). No sign-up — play right in your browser.',
    '使用2套海外体验会体验卡组（全22张卡），与CPU或全国的玩家1对1对战。无需注册，浏览器打开即可游玩。',
    '使用2套海外體驗會體驗牌組（全22張卡），與CPU或全國的玩家1對1對戰。無需註冊，瀏覽器打開即可遊玩。');
  K('setup.step1', 'デッキを選ぶ', 'Choose a Deck', '选择卡组', '選擇牌組');
  K('setup.step2', '対戦モード', 'Battle Mode', '对战模式', '對戰模式');
  K('setup.step3', '先攻・後攻', 'First / Second', '先攻／后攻', '先攻／後攻');
  K('mode.cpu', '🤖 CPUと対戦', '🤖 Battle vs CPU', '🤖 与CPU对战', '🤖 與CPU對戰');
  K('mode.online', '🌐 ランダム対戦（オンライン）', '🌐 Random Match (Online)', '🌐 随机对战（在线）', '🌐 隨機對戰（線上）');
  K('order.first', '先攻', 'First', '先攻', '先攻');
  K('order.second', '後攻', 'Second', '后攻', '後攻');
  K('order.secondNote', 'LIFE+2', 'LIFE+2', 'LIFE+2', 'LIFE+2');
  K('order.rand', 'ランダム', 'Random', '随机', '隨機');
  K('order.onlineNote',
    '🌐 オンライン対戦では先攻・後攻と山札はマッチング時に配信されるシードで両者同じ内容に決まります。',
    '🌐 In online matches, turn order and deck order are decided identically for both players by the seed sent at matchmaking.',
    '🌐 在线对战中，先攻／后攻与卡组顺序由匹配时下发的种子决定，双方内容相同。',
    '🌐 線上對戰中，先攻／後攻與牌組順序由配對時下發的種子決定，雙方內容相同。');
  K('start.btn', '対戦スタート', 'Start Battle', '开始对战', '開始對戰');
  K('start.onlineBtn', 'ランダム対戦を開始', 'Start Random Match', '开始随机对战', '開始隨機對戰');
  K('note.life', '⚡ 後攻はLIFE +2（17）でスタート', '⚡ Going second starts with LIFE +2 (17)', '⚡ 后攻以LIFE +2（17）开始', '⚡ 後攻以LIFE +2（17）開始');
  K('note.deck', '🎴 デッキ30枚・チャクラ5枚・登場カード1枚・手札5枚', '🎴 Deck 30 · Chakra 5 · Entry card 1 · Hand 5', '🎴 卡组30张・查克拉5张・登场卡1张・手牌5张', '🎴 牌組30張・查克拉5張・登場卡1張・手牌5張');
  K('note.mulligan', '🔄 開始時に1回だけ5枚引き直しOK（先攻・後攻とも）', '🔄 One 5-card redraw at the start (both first and second player)', '🔄 开局时可1次重抽5张（先攻・后攻均可）', '🔄 開局時可1次重抽5張（先攻・後攻均可）');
  K('note.cpu', '🤖 CPUは相手デッキを自動選択', '🤖 The CPU automatically picks its deck', '🤖 CPU会自动选择对手卡组', '🤖 CPU會自動選擇對手牌組');
  K('note.online', '🌐 同じデッキどうしでも対戦OK・相手が切断すると不戦勝', '🌐 Same-deck matches are OK · Win by forfeit if the opponent disconnects', '🌐 相同卡组也可对战・对手断线则判不战而胜', '🌐 相同牌組也可對戰・對手斷線則判不戰而勝');

  K('deck.leaderLine', 'リーダー：{name}（LIFE {life} / DMG {dmg} / POW {pow}）', 'Leader: {name} (LIFE {life} / DMG {dmg} / POW {pow})', '领袖：{name}（LIFE {life} / DMG {dmg} / POW {pow}）', '領袖：{name}（LIFE {life} / DMG {dmg} / POW {pow}）');
  K('deck.listLine', '収録：{list}', 'Includes: {list}', '收录：{list}', '收錄：{list}');
  K('list.sep', '・', ' · ', '・', '・');

  K('match.kicker', 'RANDOM MATCH', 'RANDOM MATCH', '随机匹配', '隨機配對');
  K('match.searching', '対戦相手を探しています…', 'Looking for an opponent…', '正在寻找对手…', '正在尋找對手…');
  K('match.searchText', '同じルールで対戦できるプレイヤーを待っています。', 'Waiting for a player who can battle under the same rules.', '正在等待可以按相同规则对战的玩家。', '正在等待可以按相同規則對戰的玩家。');
  K('match.yourDeck', 'あなたのデッキ：', 'Your deck: ', '你的卡组：', '你的牌組：');
  K('match.waitTime', '待機時間 ', 'Waiting ', '等待时间 ', '等待時間 ');
  K('match.cancel', 'キャンセル', 'Cancel', '取消', '取消');
  K('match.found', '対戦相手が見つかりました！', 'Opponent found!', '已找到对手！', '已找到對手！');
  K('match.foundText', '相手：{deck}（{color}）／先攻・後攻と山札はシード {seed} で両者同期します。',
    'Opponent: {deck} ({color}) / Turn order and decks stay in sync for both players with seed {seed}.',
    '对手：{deck}（{color}）／先攻后攻与卡组将通过种子 {seed} 在双方同步。',
    '對手：{deck}（{color}）／先攻後攻與牌組將透過種子 {seed} 在雙方同步。');
  K('home.foot1', '非公式のファン体験ゲームです。公式公開のSAMPLE画像を使用しています。',
    'An unofficial fan-made experience game. Official public SAMPLE images are used.',
    '这是非官方的粉丝体验游戏，使用了官方公开的SAMPLE图片。',
    '這是非官方的粉絲體驗遊戲，使用了官方公開的SAMPLE圖片。');

  /* ================= nav / static game ================= */
  K('nav.home', '← ホーム', '← Home', '← 主页', '← 首頁');
  K('nav.homeTitle', 'ホームへ戻る', 'Back to Home', '返回主页', '返回首頁');
  K('nav.menu', 'メニュー', 'Menu', '菜单', '選單');
  K('nav.camFront', '正面', 'Front', '正面', '正面');
  K('nav.camFlat', '斜め', 'Angled', '斜视', '斜視');
  K('nav.camTitle', '正面ビュー／カメラ切替', 'Front view / Toggle camera', '正面视图／切换视角', '正面視圖／切換視角');
  K('nav.camAria', 'カメラ切替', 'Toggle camera', '切换视角', '切換視角');
  K('nav.bookTitle', '📖 ルール確認・操作ガイド', '📖 Rules & How to Play', '📖 规则与操作指南', '📖 規則與操作指南');
  K('nav.bookAria', 'ルール確認', 'Rules', '查看规则', '查看規則');
  K('nav.soundTitle', '🔊 SE（効果音）ON/OFF', '🔊 SE (sound effects) ON/OFF', '🔊 音效 ON/OFF', '🔊 音效 ON/OFF');
  K('nav.soundAria', 'SE切替', 'Toggle sound effects', '切换音效', '切換音效');
  K('nav.bgmTitle', '🎵 BGM ON/OFF（対戦中の和風バトル曲）', '🎵 BGM ON/OFF (Japanese-style battle music)', '🎵 BGM ON/OFF（对战中播放和风战斗曲）', '🎵 BGM ON/OFF（對戰中播放和風戰鬥曲）');
  K('nav.bgmOnTitle', '🎵 BGM ON（クリックでOFF）', '🎵 BGM ON (click to turn OFF)', '🎵 BGM ON（点击关闭）', '🎵 BGM ON（點擊關閉）');
  K('nav.bgmOffTitle', '🎵 BGM OFF（クリックでON）', '🎵 BGM OFF (click to turn ON)', '🎵 BGM OFF（点击开启）', '🎵 BGM OFF（點擊開啟）');
  K('nav.bgmAria', 'BGM切替', 'Toggle BGM', '切换BGM', '切換BGM');
  K('nav.settingsTitle', '🎛️ 設定（演出・速度）', '🎛️ Settings (effects & speed)', '🎛️ 设置（演出・速度）', '🎛️ 設定（演出・速度）');
  K('nav.settingsAria', '設定', 'Settings', '设置', '設定');
  K('net.onlineBadge', '🌐 オンライン｜シード {seed}｜{role}', '🌐 Online | seed {seed} | {role}', '🌐 在线｜种子 {seed}｜{role}', '🌐 線上｜種子 {seed}｜{role}');
  K('role.host', 'ホスト', 'Host', '主机', '主機');
  K('role.guest', 'ゲスト', 'Guest', '访客', '訪客');
  K('stat.chakra', 'チャクラ', 'Chakra', '查克拉', '查克拉');
  K('stat.link', '連携', 'Link', '羁绊', '羈絆');
  K('pc.handBadge', '🖐 手札 <b class="hand-num" data-hand="{hand}">{n}</b>枚', '🖐 Hand <b class="hand-num" data-hand="{hand}">{n}</b>', '🖐 手牌 <b class="hand-num" data-hand="{hand}">{n}</b>张', '🖐 手牌 <b class="hand-num" data-hand="{hand}">{n}</b>張');
  K('hand.oppFan', '手札 {n}枚', 'Hand: {n}', '手牌 {n}张', '手牌 {n}張');
  K('hand.pillLabel', '手札', 'Hand', '手牌', '手牌');
  K('hand.pillUnit', '枚', '', '张', '張');
  K('hand.expand', '🔍 拡大', '🔍 Zoom', '🔍 放大', '🔍 放大');
  K('territory.opp', '相手の陣地', "Opponent's Field", '对手阵地', '對手陣地');
  K('territory.my', 'あなたの陣地', 'Your Field', '我方阵地', '我方陣地');
  K('zone.deckEntry', '山札・登場', 'Deck · Entry', '卡组・登场', '牌組・登場');
  K('zone.deck', '山札', 'Deck', '卡组', '牌組');
  K('zone.entry', '登場カード', 'Entry Card', '登场卡', '登場卡');
  K('zone.trash', 'トラッシュ', 'Trash', '弃牌区', '棄牌區');
  K('zone.chakra', 'チャクラ', 'Chakra', '查克拉', '查克拉');
  K('zone.sup', '伏せ札', 'Set Cards', '盖卡', '蓋卡');
  K('zone.leader', 'リーダー', 'Leader', '领袖', '領袖');
  K('zone.battleArea', 'BATTLE AREA', 'BATTLE AREA', 'BATTLE AREA', 'BATTLE AREA');
  K('count.cards', '{n}枚', '{n}', '{n}张', '{n}張');
  K('btn.hint', '⚑ 課題とヒント', '⚑ Goal & Hints', '⚑ 课题与提示', '⚑ 課題與提示');
  K('btn.hintTitle', 'くわしいヒントを見る', 'See detailed hints', '查看详细提示', '查看詳細提示');
  K('btn.guide', 'ⓘ 操作ガイド', 'ⓘ How to Play', 'ⓘ 操作指南', 'ⓘ 操作指南');
  K('btn.retry', '↺ やり直し', '↺ Restart', '↺ 重新开始', '↺ 重新開始');
  K('btn.endTurn', 'ターン終了 →', 'End Turn →', '结束回合 →', '結束回合 →');
  K('turn.defaultMain', 'あなたの番', 'Your Turn', '你的回合', '你的回合');
  K('turn.defaultSub', 'メイン', 'Main', '主要阶段', '主要階段');
  K('player.you', 'あなた', 'You', '你', '你');
  K('player.opp', '相手', 'Opponent', '对手', '對手');
  K('player.cpu', 'CPU', 'CPU', 'CPU', 'CPU');
  K('player.name.naruto', 'ナルト', 'Naruto', '鸣人', '鳴人');
  K('player.name.sasuke', 'サスケ', 'Sasuke', '佐助', '佐助');
  K('role.line', '{who}｜{order}', '{who} | {order}', '{who}｜{order}', '{who}｜{order}');
  K('fx.processing', '効果を処理中', 'Resolving effects', '正在处理效果', '正在處理效果');
  K('fx.pause', '⏸ 一時停止', '⏸ Pause', '⏸ 暂停', '⏸ 暫停');
  K('fx.resume', '▶ 再開', '▶ Resume', '▶ 继续', '▶ 繼續');
  K('fx.fast', '⏩ 早送り', '⏩ Fast Forward', '⏩ 快进', '⏩ 快轉');
  K('fx.fastOn', '⏩ 早送り中', '⏩ Fast Forwarding', '⏩ 快进中', '⏩ 快轉中');
  K('fx.chainOrder', '解決順 →', 'Resolve order →', '结算顺序 →', '結算順序 →');
  K('bp.activate', '⚡ 発動', '⚡ Activate', '⚡ 发动', '⚡ 發動');
  K('bp.activateConfirm', '✅ 発動を確定', '✅ Confirm Activate', '✅ 确认发动', '✅ 確認發動');
  K('bp.pass', '見送る', 'Pass', '跳过', '跳過');
  K('bp.inspectTitle', 'カード詳細を見る', 'View card details', '查看卡片详情', '查看卡片詳情');
  K('bp.inspectAria', 'カード詳細', 'Card details', '卡片详情', '卡片詳情');
  K('bp.pageAria', '{n}枚目', 'Card {n}', '第{n}张', '第{n}張');
  K('cutin.skip', 'スキップ ⏭', 'Skip ⏭', '跳过 ⏭', '跳過 ⏭');
  K('cutin.chakra', 'チャクラ', 'Chakra', '查克拉', '查克拉');
  K('cutin.kickerAttack', '{who}のアタック', "{who}'s Attack", '{who}的攻击', '{who}的攻擊');
  K('cutin.kickerCutin', '{who}のカットイン', "{who}'s Cut-in", '{who}的切入', '{who}的切入');
  K('cutin.techniqueAttack', '{card}の攻撃', '{card}\'s Attack', '{card}的攻击', '{card}的攻擊');
  K('cutin.toLeader', '{who}のリーダーへ', "to {who} Leader", '攻击{who}的领袖', '攻擊{who}的領袖');
  K('cutin.toCard', '{card}へ', 'to {card}', '攻击{card}', '攻擊{card}');
  K('who.you', 'あなた', 'You', '你', '你');
  K('who.opp', '相手', 'Opponent', '对手', '對手');
  K('who.cpu', 'CPU', 'CPU', 'CPU', 'CPU');

  /* ================= mulligan / expand / result ================= */
  K('mulligan.kicker', 'OPENING HAND', 'OPENING HAND', '起手手牌', '起手手牌');
  K('mulligan.title', '最初の手札（{n}枚）', 'Opening Hand ({n})', '起始手牌（{n}张）', '起始手牌（{n}張）');
  K('mulligan.titleOnline', '最初の手札（{n}枚）｜オンライン対戦', 'Opening Hand ({n}) | Online Match', '起始手牌（{n}张）｜在线对战', '起始手牌（{n}張）｜線上對戰');
  K('mulligan.text', '先攻・後攻とも1回だけ、5枚まとめて山札に戻してシャッフルし、引き直せます。',
    'Both first and second player may once return all 5 cards to the deck, shuffle, and redraw.',
    '先攻和后攻均可最多1次将5张一起放回卡组洗牌后重新抽取。',
    '先攻和後攻均可最多1次將5張一起放回牌組洗牌後重新抽取。');
  K('mulligan.checking', '手札を確認しています…', 'Checking hand…', '正在确认手牌…', '正在確認手牌…');
  K('mulligan.chosen', '選択しました。相手の準備ができたら対戦開始です。', 'Choice sent. The battle starts once the opponent is ready.', '已选择。对手准备好后即可开始对战。', '已選擇。對手準備好後即可開始對戰。');
  K('mulligan.starting', '対戦を開始します…', 'Starting the battle…', '正在开始对战…', '正在開始對戰…');
  K('mulligan.sent', '選択を送信しました。相手の選択を待っています…', 'Choice sent. Waiting for the opponent…', '已发送选择。正在等待对手选择…', '已發送選擇。正在等待對手選擇…');
  K('mulligan.handStatus', '手札 {n}枚', 'Hand: {n}', '手牌 {n}张', '手牌 {n}張');
  K('mulligan.redraw', '🔄 5枚引き直す', '🔄 Redraw 5', '🔄 重抽5张', '🔄 重抽5張');
  K('mulligan.keep', 'このまま開始する', 'Keep & Start', '保持并开始', '保持並開始');
  K('expand.titlePre', 'あなたの手札', 'Your Hand', '你的手牌', '你的手牌');
  K('expand.title', 'あなたの手札 {n}枚', 'Your Hand ({n})', '你的手牌 {n}张', '你的手牌 {n}張');
  K('expand.close', '✕ 閉じる', '✕ Close', '✕ 关闭', '✕ 關閉');
  K('result.kicker', 'BATTLE RESULT', 'BATTLE RESULT', '对战结果', '對戰結果');
  K('result.again', '同じ設定でもう一度', 'Play Again (same settings)', '以相同设置再来一局', '以相同設定再來一局');
  K('result.againOnline', 'もう一度ランダム対戦', 'Random Match Again', '再来一次随机对战', '再來一次隨機對戰');
  K('result.home', 'デッキを選び直す', 'Choose Deck Again', '重新选择卡组', '重新選擇牌組');
  K('result.view', '盤面を見る', 'View Board', '查看盘面', '查看盤面');
  K('result.win', '勝利！', 'Victory!', '胜利！', '勝利！');
  K('result.lose', '敗北…', 'Defeat…', '败北…', '敗北…');
  K('result.forfeitWin', '不戦勝！', 'Win by Forfeit!', '不战而胜！', '不戰而勝！');
  K('result.winNaruto', 'ナルトの道は開けた！', 'The way of Naruto is open!', '鸣人之路已开启！', '鳴人之路已開啟！');
  K('result.winSasuke', 'サスケの道は開けた！', 'The way of Sasuke is open!', '佐助之路已开启！', '佐助之路已開啟！');
  K('result.tryAgain', '次はもっと上手く戦える。', 'You will fight even better next time.', '下次会打得更好。', '下次會打得更好。');
  K('result.sub', '{turns}ターンで決着。{msg}', 'Decided in {turns} turns. {msg}', '共{turns}回合决出胜负。{msg}', '共{turns}回合決出勝負。{msg}');
  K('result.peerLeftWin', '相手が切断しました（不戦勝）。', 'The opponent disconnected (win by forfeit).', '对手已断线（不战而胜）。', '對手已斷線（不戰而勝）。');
  K('result.peerLeftLose', '通信が切断されました。', 'The connection was lost.', '连接已断开。', '連線已中斷。');
  K('result.stats.turns', 'ターン', 'Turns', '回合', '回合');
  K('result.stats.attacks', 'アタック', 'Attacks', '攻击', '攻擊');
  K('result.stats.supports', 'サポート発動', 'Supports Used', '发动支援', '發動支援');
  K('result.stats.life', '残りLIFE', 'LIFE Left', '剩余LIFE', '剩餘LIFE');

  /* ================= status / turn ================= */
  K('status.yourTurn', 'あなたの番', 'Your Turn', '你的回合', '你的回合');
  K('status.oppTurn', '相手の番', "Opponent's Turn", '对手的回合', '對手的回合');
  K('status.main', 'メイン', 'Main', '主要阶段', '主要階段');
  K('status.end', 'エンド', 'End', '结束', '結束');
  K('status.resolving', '解決中', 'Resolving', '结算中', '結算中');
  K('status.auto', '自動で進みます', 'Advances automatically', '自动进行', '自動進行');
  K('status.response', 'サポート', 'Support', '支援', '支援');
  K('status.mulligan', '手札の引き直し', 'Opening Redraw', '重抽起手', '重抽起手');
  K('status.mulliganSub', '1回だけ引き直せます', 'One redraw allowed', '可重抽1次', '可重抽1次');
  K('status.oppWaiting', '相手の応答待ち', 'Waiting for Opponent', '等待对手响应', '等待對手回應');
  K('status.respondMain', '応答の番', 'Response Window', '响应阶段', '回應階段');
  K('status.oppRespWait', '相手の応答待ち', 'Waiting for Opponent', '等待对手响应', '等待對手回應');
  K('status.ended', '対戦終了', 'Battle Over', '对战结束', '對戰結束');
  K('status.waitOther', '相手の操作中', "Opponent's move", '对手操作中', '對手操作中');
  K('status.resolvingDots', '解決中…', 'Resolving…', '结算中…', '結算中…');
  K('endTurn.mulligan', '手札の引き直し', 'Opening Redraw', '重抽起手', '重抽起手');

  /* ================= banner / chain items ================= */
  K('banner.summonKicker', '登場', 'Summon', '登场', '登場');
  K('banner.summonTitle', '{who}：{card}', '{who}: {card}', '{who}：{card}', '{who}：{card}');
  K('banner.summonDesc', 'キャラクターが登場しました', 'A character was summoned', '角色已登场', '角色已登場');
  K('banner.cpuKicker', '自動で進行', 'Auto', '自动进行', '自動進行');
  K('banner.cpuTitle', 'CPUのターン', "CPU's Turn", 'CPU的回合', 'CPU的回合');
  K('banner.cpuDesc', 'CPUが操作しています…', 'The CPU is taking its turn…', 'CPU正在操作…', 'CPU正在操作…');
  K('banner.resolving', '解決中 {i} / {total}', 'Resolving {i} / {total}', '结算中 {i} / {total}', '結算中 {i} / {total}');
  K('banner.whoCutin', '{who}のカットイン', "{who}'s Cut-in", '{who}的切入', '{who}的切入');
  K('banner.whoAttack', '{who}のアタック', "{who}'s Attack", '{who}的攻击', '{who}的攻擊');
  K('banner.attackDescLeader', '{who}のリーダーへのアタック。', "Attack on {who} Leader. ", '攻击{who}的领袖。', '攻擊{who}的領袖。');
  K('banner.attackDescChar', '{who}の{card}へのアタック。', "Attack on {who} {card}. ", '攻击{who}的{card}。', '攻擊{who}的{card}。');
  K('banner.supportDesc', '{who}が「{sup}」を発動。', "{who} activated \"{sup}\". ", '{who}发动了「{sup}」。', '{who}發動了「{sup}」。');
  K('banner.hintRespond', 'サポートで割り込めます', 'You can cut in with a Support', '可用支援切入', '可用支援切入');
  K('banner.hintWaiting', '応答待ちです…', 'Waiting for a response…', '等待响应中…', '等待回應中…');
  K('banner.hintNegate', '無効にするサポートで割り込めます', 'You can cut in with a Support to negate it', '可用支援无效化并切入', '可用支援無效化並切入');
  K('banner.combined', '{base}{hint}', '{base}{hint}', '{base}{hint}', '{base}{hint}');
  K('item.attackTitle', '{who}の{card}の攻撃', "{who}'s {card} Attack", '{who}的{card}攻击', '{who}的{card}攻擊');
  K('item.attackShort', '{card}の攻撃', '{card} Attack', '{card}攻击', '{card}攻擊');
  K('item.attackDescLeader', '{who}のリーダーにアタック', 'Attack on {who} Leader', '攻击{who}的领袖', '攻擊{who}的領袖');
  K('item.attackDescChar', '{card}にアタック', 'Attack on {card}', '攻击{card}', '攻擊{card}');
  K('item.supportTitle', '{who}の{card}「{sup}」', "{who}'s {card} \"{sup}\"", '{who}的{card}「{sup}」', '{who}的{card}「{sup}」');
  K('noun.leader', 'リーダー', 'Leader', '领袖', '領袖');
  K('noun.support', 'サポート', 'Support', '支援', '支援');

  K('resp.title', '応答の番｜サポート', 'Response Window | Support', '响应阶段｜支援', '回應階段｜支援');
  K('resp.sourceAttack', '{card}の攻撃', '{card} Attack', '{card}攻击', '{card}攻擊');
  K('resp.descAttackLeader', '{attackerWho}の {card} が{targetWho}の リーダー にアタック（ダメージ{dmg}）。サポートで応答できます。',
    "{attackerWho}'s {card} is attacking {targetWho} Leader (Damage {dmg}). You can respond with a Support.",
    '{attackerWho}的 {card} 正在攻击{targetWho}的领袖（伤害{dmg}）。可用支援响应。',
    '{attackerWho}的 {card} 正在攻擊{targetWho}的領袖（傷害{dmg}）。可用支援回應。');
  K('resp.descAttackChar', '{attackerWho}の {card} が{targetWho}の {target} にアタック（パワー{pow}）。サポートで応答できます。',
    "{attackerWho}'s {card} is attacking {targetWho} {target} (Power {pow}). You can respond with a Support.",
    '{attackerWho}的 {card} 正在攻击{targetWho}的 {target}（力量{pow}）。可用支援响应。',
    '{attackerWho}的 {card} 正在攻擊{targetWho}的 {target}（力量{pow}）。可用支援回應。');
  K('resp.descSupport', '相手が「{short}」を発動。無効にするサポートはありますか？',
    'The opponent activated "{short}". Do you have a Support to negate it?',
    '对手发动了「{short}」。有可无效化的支援吗？',
    '對手發動了「{short}」。有可無效化的支援嗎？');
  K('resp.choiceLabel', '発動：{sup}（{card}）', 'Activate: {sup} ({card})', '发动：{sup}（{card}）', '發動：{sup}（{card}）');
  K('resp.choiceSmall', 'チャクラ{c}・{timing}／{desc}', 'Chakra {c} · {timing} / {desc}', '查克拉{c}・{timing}／{desc}', '查克拉{c}・{timing}／{desc}');
  K('resp.attackPromptLeader', '{who}の {card} があなたの リーダー にアタック（ダメージ{dmg}）。サポートで応答できます。',
    "{who}'s {card} is attacking your Leader (Damage {dmg}). You can respond with a Support.",
    '{who}的 {card} 正在攻击你的领袖（伤害{dmg}）。可用支援响应。',
    '{who}的 {card} 正在攻擊你的領袖（傷害{dmg}）。可用支援回應。');
  K('resp.attackPromptChar', '{who}の {card} があなたの {target} にアタック（パワー{pow}）。サポートで応答できます。',
    "{who}'s {card} is attacking your {target} (Power {pow}). You can respond with a Support.",
    '{who}的 {card} 正在攻击你的 {target}（力量{pow}）。可用支援响应。',
    '{who}的 {card} 正在攻擊你的 {target}（力量{pow}）。可用支援回應。');
  K('resp.pickHint', '　発動するサポートを選んでください（選んでから確定できます）。',
    ' Choose the Support to activate (you can select, then confirm).',
    '　请选择要发动的支援（选择后可以确认）。',
    '　請選擇要發動的支援（選擇後可以確認）。');  K('resp.passFull', '見送る（何もしない）', 'Pass (do nothing)', '跳过（什么都不做）', '跳過（什麼都不做）');
  K('ctx.confirmResp', '✅ 発動を確定する', '✅ Confirm Activate', '✅ 确认发动', '✅ 確認發動');
  K('ctx.clearResp', '← 選び直す', '← Reselect', '← 重新选择', '← 重新選擇');

  /* ================= support descriptions ================= */
  K('supdesc.shikamaru', 'このカードを登場させ、そのアタックを止める。', 'Summon this card and stop that attack.', '将此卡登场，并阻止那次攻击。', '將此卡登場，並阻止那次攻擊。');
  K('supdesc.choji', 'このカードを登場させ、選んだキャラのパワーをこのターン中2倍にする。', 'Summon this card and double the chosen character\'s Power this turn.', '将此卡登场，使被选角色的力量本回合变为2倍。', '將此卡登場，使被選角色的力量本回合變為2倍。');
  K('supdesc.naruto', 'キャラすべてをKOする。', 'KO all characters.', '将所有角色KO。', '將所有角色KO。');
  K('supdesc.hinata', 'EX以外のキャラ1枚を選び、KOする。', 'Choose 1 non-EX character and KO it.', '选择1名EX以外的角色，将其KO。', '選擇1名EX以外的角色，將其KO。');
  K('supdesc.kakashi', 'サポートの発動を無効にする。その後、自分のライフを1減らす。', 'Negate the Support activation. Then lose 1 Life.', '将支援的发动无效化。然后自己的生命减1。', '將支援的發動無效化。然後自己的生命減1。');
  K('supdesc.jiraiya', 'レスト状態のキャラを2枚まで選び、KOする。', 'Choose up to 2 rested characters and KO them.', '最多选择2名休息状态的角色，将其KO。', '最多選擇2名休息狀態的角色，將其KO。');
  K('supdesc.sasuke', 'キャラすべてをKOする。', 'KO all characters.', '将所有角色KO。', '將所有角色KO。');
  K('supdesc.karin', 'このカードを登場させ、ライフを2得る。', 'Summon this card and gain 2 Life.', '将此卡登场，获得2点生命。', '將此卡登場，獲得2點生命。');
  K('supdesc.suigetsu', 'このカードを登場させ、選んだキャラはこのターン中、相手のサポート効果を受けない。', 'Summon this card; the chosen character is unaffected by the opponent\'s Support effects this turn.', '将此卡登场，被选角色本回合不受对手的支援效果影响。', '將此卡登場，被選角色本回合不受對手的支援效果影響。');
  K('supdesc.shisui', 'サポートの発動を無効にする。その後、次の自分のターン終了まで自分はチャクラを表にできない。', 'Negate the Support activation. Then, until the end of your next turn, you cannot turn your Chakra face-up.', '将支援的发动无效化。然后，直到自己下个回合结束，自己不能将查克拉翻至正面。', '將支援的發動無效化。然後，直到自己下個回合結束，自己不能將查克拉翻至正面。');
  K('supdesc.orochimaru', 'レスト状態のキャラを2枚まで選び、KOする。', 'Choose up to 2 rested characters and KO them.', '最多选择2名休息状态的角色，将其KO。', '最多選擇2名休息狀態的角色，將其KO。');
  K('supdesc.sakura', 'キャラ1枚を選び、持ち主の手札に戻す。', 'Choose 1 character and return it to its owner\'s hand.', '选择1名角色，返回持有者的手牌。', '選擇1名角色，返回持有者的手牌。');

  /* ================= actions ================= */
  K('act.summon', '登場させる（登場カードをレスト）', 'Summon (rest Entry Card)', '登场（将登场卡转为休息）', '登場（將登場卡轉為休息）');
  K('act.summonSmall', 'DMG {dmg} / POW {pow} / HP {hp}', 'DMG {dmg} / POW {pow} / HP {hp}', 'DMG {dmg} / POW {pow} / HP {hp}', 'DMG {dmg} / POW {pow} / HP {hp}');
  K('act.setSupport', 'サポートにセット（忍術：{sup}）', 'Set as Support (Jutsu: {sup})', '设为支援（忍术：{sup}）', '設為支援（忍術：{sup}）');
  K('act.setSupportSmall', 'チャクラ{c}・{timing}', 'Chakra {c} · {timing}', '查克拉{c}・{timing}', '查克拉{c}・{timing}');
  K('act.ex', 'EX登場（{cond}）', 'Summon EX ({cond})', 'EX登场（{cond}）', 'EX登場（{cond}）');
  K('act.exSmall', '条件を満たすキャラをトラッシュへ', 'Trash characters meeting the condition', '将符合条件的角色置入弃牌区', '將符合條件的角色置入棄牌區');
  K('act.activate', '発動：{sup}（チャクラ{c}）', 'Activate: {sup} (Chakra {c})', '发动：{sup}（查克拉{c}）', '發動：{sup}（查克拉{c}）');
  K('act.attack', 'アタック', 'Attack', '攻击', '攻擊');
  K('act.attackSmall', 'POW {pow} / DMG {dmg}', 'POW {pow} / DMG {dmg}', 'POW {pow} / DMG {dmg}', 'POW {pow} / DMG {dmg}');
  K('act.ino', '起動：猪鹿蝶（3人に速攻・パワー+5・ダメージ+1）', 'Activate: Ino-Shika-Cho (Swift, +5 Power, +1 Damage to all 3)', '起效：猪鹿蝶（3人获得速攻・力量+5・伤害+1）', '起效：豬鹿蝶（3人獲得速攻・力量+5・傷害+1）');
  K('act.turnOnce', 'ターン1回', 'Once per turn', '每回合1次', '每回合1次');
  K('act.leaderAttack', 'リーダーでアタック', 'Leader Attacks', '领袖攻击', '領袖攻擊');
  K('act.leaderAttackSmall', 'DMG {dmg} / POW {pow}', 'DMG {dmg} / POW {pow}', 'DMG {dmg} / POW {pow}', 'DMG {dmg} / POW {pow}');
  K('act.leaderBuff', '起動：チャクラ1枚でキャラのパワー+3', 'Activate: Spend 1 Chakra for +3 Power to a character', '起效：消耗1张查克拉，使1名角色力量+3', '起效：消耗1張查克拉，使1名角色力量+3');
  K('act.thisTurn', 'このターン中', 'This turn', '本回合内', '本回合內');
  K('act.sasukeDraw', '起動：1枚引いて、手札1枚をデッキの上へ', 'Activate: Draw 1, put 1 hand card on top of deck', '起效：抽1张，将1张手牌放到卡组最上方', '起效：抽1張，將1張手牌放到牌組最上方');
  K('act.recover', '回復：リーダーをレストしてチャクラを全部表に', 'Recover: Rest Leader to turn all Chakra face-up', '回复：将领袖转为休息，将所有查克拉翻至正面', '回復：將領袖轉為休息，將所有查克拉翻至正面');
  K('act.fromTurn2', '第2ターン以降', 'From turn 2', '第2回合起', '第2回合起');

  /* ================= target prompts ================= */
  K('prompt.bunta', 'ガマブン太：トラッシュから登場させるカード（EX以外のナルト・自来也・ミナト）', 'Gamabunta: Card to summon from trash (non-EX Naruto, Jiraiya, or Minato)', '蛤蟆文太：从弃牌区登场的卡（EX以外的鸣人・自来也・水门）', '蛤蟆文太：從棄牌區登場的卡（EX以外的鳴人・自來也・水門）');
  K('prompt.exNaruto', 'EXナルト：デッキかトラッシュから「うずまきナルト」を1枚まで登場（効果は無効）', 'EX Naruto: Summon up to 1 "Uzumaki Naruto" from deck or trash (effect negated)', 'EX鸣人：从卡组或弃牌区最多登场1张「漩涡鸣人」（效果无效）', 'EX鳴人：從牌組或棄牌區最多登場1張「漩渦鳴人」（效果無效）');
  K('prompt.exNarutoFromDeck', 'デッキから：{card}', 'From deck: {card}', '从卡组：{card}', '從牌組：{card}');
  K('prompt.exNarutoFromTrash', 'トラッシュから：{card}', 'From trash: {card}', '从弃牌区：{card}', '從棄牌區：{card}');
  K('prompt.exSasuke', 'EXサスケ：アタック不可にする相手のリーダーかキャラを1体選ぶ（次の相手ターン終了時まで）', 'EX Sasuke: Choose the opponent\'s leader or 1 character that cannot attack (until end of opponent\'s next turn)', 'EX佐助：选择1名使其无法攻击的对手领袖或角色（直到对手下个回合结束）', 'EX佐助：選擇1名使其無法攻擊的對手領袖或角色（直到對手下個回合結束）');
  K('prompt.itachi', 'うちはイタチ：アタック不可にするカードを選ぶ（デッキの一番上を公開）', 'Uchiha Itachi: Choose a card that cannot attack (reveal top of deck)', '宇智波鼬：选择1张使其无法攻击的卡（公开卡组最上方）', '宇智波鼬：選擇1張使其無法攻擊的卡（公開牌組最上方）');
  K('prompt.choji', '倍化の術：パワーを2倍にするキャラを選ぶ', 'Expansion Jutsu: Choose a character whose Power is doubled', '倍化术：选择1名力量变为2倍的角色', '倍化術：選擇1名力量變為2倍的角色');
  K('prompt.suigetsu', '水化の術：相手のサポート効果を受けなくするキャラを選ぶ', 'Hydrification Jutsu: Choose a character unaffected by opponent Support effects', '水化之术：选择1名不受对手支援效果影响的角色', '水化之術：選擇1名不受對手支援效果影響的角色');
  K('prompt.hinata', '八卦空掌：KOするキャラ（EX以外）を選ぶ', 'Eight Trigrams Vacuum Palm: Choose a non-EX character to KO', '八卦空掌：选择1名要KO的角色（EX以外）', '八卦空掌：選擇1名要KO的角色（EX以外）');
  K('prompt.jiraiyaOro', '{sup}：KOするレスト中のキャラ（{i}枚目・2枚まで）', '{sup}: Choose a rested character to KO ({i} of up to 2)', '{sup}：选择要KO的休息中角色（第{i}张・最多2张）', '{sup}：選擇要KO的休息中角色（第{i}張・最多2張）');
  K('prompt.sakura', 'しゃーんなろー!!：手札に戻すキャラを選ぶ', 'Shannaro!!: Choose a character to return to hand', '笨蛋!!：选择1名要返回手牌的的角色', '混帳!!：選擇1名要返回手牌的的角色');
  K('prompt.exStepPow10', 'トラッシュに置く：パワー10以上のキャラ（{cond}）', 'To trash: a character with 10+ Power ({cond})', '置入弃牌区：力量10以上的角色（{cond}）', '置入棄牌區：力量10以上的角色（{cond}）');
  K('prompt.exStepTaka', 'トラッシュに置く：「鷹」のキャラ', 'To trash: a "Taka" character', '置入弃牌区：「鹰」角色', '置入棄牌區：「鷹」角色');
  K('prompt.exStepChar', 'トラッシュに置く：キャラ1枚（{cond}）', 'To trash: 1 character ({cond})', '置入弃牌区：1名角色（{cond}）', '置入棄牌區：1名角色（{cond}）');
  K('prompt.sasukeDraw', 'デッキの上に置く手札を1枚選ぶ（やめると起動前に戻ります）', 'Choose 1 hand card to put on top of the deck (cancel to undo)', '选择1张手牌放到卡组最上方（取消则回到起效前）', '選擇1張手牌放到牌組最上方（取消則回到起效前）');
  K('prompt.leaderBuff', 'リーダー：チャクラ1枚を裏向きにして、パワー+3するキャラを選ぶ', 'Leader: Flip 1 Chakra face-down and choose a character to gain +3 Power', '领袖：将1张查克拉翻至背面，选择1名力量+3的角色', '領袖：將1張查克拉翻至背面，選擇1名力量+3的角色');
  K('prompt.attackTarget', '{card} のアタック先を選ぶ（相手リーダーか、レスト中の相手キャラ）', 'Choose the attack target for {card} (opponent Leader or rested opponent character)', '选择 {card} 的攻击目标（对手领袖或休息中的对手角色）', '選擇 {card} 的攻擊目標（對手領袖或休息中的對手角色）');
  K('card.leaderSuffix', '（リーダー）', ' (Leader)', '（领袖）', '（領袖）');
  K('card.leaderLabel', '{card}（リーダー）', '{card} (Leader)', '{card}（领袖）', '{card}（領袖）');
  K('target.smallLeader', 'LP {lp}', 'LP {lp}', 'LP {lp}', 'LP {lp}');
  K('target.smallChar', 'DMG {dmg} / POW {pow} / HP {hp}', 'DMG {dmg} / POW {pow} / HP {hp}', 'DMG {dmg} / POW {pow} / HP {hp}', 'DMG {dmg} / POW {pow} / HP {hp}');
  K('target.cardLabel', '{card}', '{card}', '{card}', '{card}');
  K('cancel.ex', 'EX登場をやめる', 'Cancel EX Summon', '取消EX登场', '取消EX登場');
  K('cancel.draw', 'ドロー起動をやめる（元に戻す）', 'Cancel draw ability (undo)', '取消抽卡起效（恢复原状）', '取消抽卡起效（恢復原狀）');
  K('cancel.leaderBuff', 'リーダー効果をやめる', 'Cancel Leader effect', '取消领袖效果', '取消領袖效果');
  K('cancel.attack', 'アタックをやめる', 'Cancel Attack', '取消攻击', '取消攻擊');
  K('cancel.cannot', 'キャンセル不可', 'Cannot cancel', '不可取消', '不可取消');
  K('cancel.none', '選ばない（やめる）', 'Do not select (cancel)', '不选择（取消）', '不選擇（取消）');
  K('cancel.quit', 'やめる', 'Cancel', '取消', '取消');
  K('back.label', '1つ前の選択に戻る', 'Back to previous selection', '返回上一步选择', '返回上一步選擇');
  K('back.labelReselect', '1つ前の選択に戻る（選び直す）', 'Back to previous selection (reselect)', '返回上一步选择（重选）', '返回上一步選擇（重選）');

  /* ================= toasts ================= */
  K('toast.reveal', '公開：{card}', 'Revealed: {card}', '公开：{card}', '公開：{card}');
  K('toast.attackStopped', 'アタック停止', 'Attack stopped', '攻击停止', '攻擊停止');
  K('toast.attackStoppedShikamaru', '影真似の術！ アタック停止', 'Shadow Imitation Jutsu! Attack stopped', '影子模仿术！攻击停止', '影子模仿術！攻擊停止');
  K('toast.leaderDmg', 'リーダーに {dmg} ダメージ！', '{dmg} damage to Leader!', '领袖受到 {dmg} 点伤害！', '領袖受到 {dmg} 點傷害！');
  K('toast.notEnough', '届かず（POW {pow} ＜ HP {hp}）', 'Not enough (POW {pow} < HP {hp})', '未命中（POW {pow} ＜ HP {hp}）', '未命中（POW {pow} ＜ HP {hp}）');
  K('toast.chojiDbl', '{card} POW×2', '{card} POW×2', '{card} POW×2', '{card} POW×2');
  K('toast.suigetsuImm', '{card} サポート耐性', '{card} Support-proof', '{card} 支援抗性', '{card} 支援抗性');
  K('toast.lifePlus2', 'LIFE +2', 'LIFE +2', 'LIFE +2', 'LIFE +2');
  K('toast.supBang', '{sup}！！', '{sup}!!', '{sup}！！', '{sup}！！');
  K('toast.supOne', '{sup}！', '{sup}!', '{sup}！', '{sup}！');
  K('toast.kakashiNull', '雷切！「{short}」無効', 'Raikiri! "{short}" negated', '雷切！「{short}」无效', '雷切！「{short}」無效');
  K('toast.shisuiNull', '別天神！「{short}」無効', 'Kotoamatsukami! "{short}" negated', '别天神！「{short}」无效', '別天神！「{short}」無效');
  K('toast.sakuraBounce', '{card} を手札へ', '{card} returned to hand', '{card} 返回手牌', '{card} 返回手牌');
  K('toast.noAtk', '{card} アタック不可', '{card} cannot attack', '{card} 无法攻击', '{card} 無法攻擊');
  K('toast.itachiNoAtk', 'うちは一族！ {card} アタック不可', 'Uchiha Clan! {card} cannot attack', '宇智波一族！{card} 无法攻击', '宇智波一族！{card} 無法攻擊');
  K('toast.negated', '{short} は無効', '{short} was negated', '{short} 已无效', '{short} 已無效');
  K('toast.setSupport', 'サポートにセット：{sup}', 'Set as Support: {sup}', '设为支援：{sup}', '設為支援：{sup}');
  K('toast.ino', '猪鹿蝶！ 速攻・POW+5・DMG+1', 'Ino-Shika-Cho! Swift, POW+5, DMG+1', '猪鹿蝶！速攻・POW+5・DMG+1', '豬鹿蝶！速攻・POW+5・DMG+1');
  K('toast.chakraFull', 'チャクラ全回復！', 'Chakra fully recovered!', '查克拉全部恢复！', '查克拉全部恢復！');
  K('toast.deckTop', 'デッキの上に戻した', 'Put on top of the deck', '已放回卡组最上方', '已放回牌組最上方');
  K('toast.leaderBuff', '{card} POW+3', '{card} POW+3', '{card} POW+3', '{card} POW+3');
  K('toast.attackCancel', 'アタックをやめました', 'Attack cancelled', '已取消攻击', '已取消攻擊');
  K('toast.exCancel', 'EX登場をやめました', 'EX summon cancelled', '已取消EX登场', '已取消EX登場');
  K('toast.exNoCost', 'コストにできるキャラがいません', 'No characters can pay the cost', '没有可以作为代价的角色', '沒有可以作為代價的角色');
  K('toast.exSummon', 'EX {card} 登場！', 'EX {card} summoned!', 'EX {card} 登场！', 'EX {card} 登場！');
  K('toast.cpuPow3', 'CPU：パワー+3', 'CPU: Power +3', 'CPU：力量+3', 'CPU：力量+3');
  K('toast.cpuRecover', 'CPU：チャクラ回復', 'CPU: Chakra recovered', 'CPU：查克拉恢复', 'CPU：查克拉恢復');
  K('toast.selectGlow', '光っているカードを選んでください', 'Choose a highlighted card', '请选择高亮的卡片', '請選擇高亮的卡片');
  K('toast.selectGlowSupport', '光っているサポートカードを選んでください', 'Choose a highlighted Support card', '请选择高亮的支援卡', '請選擇高亮的支援卡');
  K('toast.pickFirst', '先に候補を選んでください', 'Select a candidate first', '请先选择候选项', '請先選擇候選項');
  K('toast.pickFirstSupport', '先に発動するサポートを選んでください', 'Select a Support to activate first', '请先选择要发动的支援', '請先選擇要發動的支援');
  K('toast.mandatory', 'この効果は必須のためキャンセルできません', 'This effect is mandatory and cannot be cancelled', '该效果为必须，无法取消', '該效果為必須，無法取消');
  K('toast.mandatoryReselect', 'この効果は必須のためキャンセルできません（候補は選び直せます）', 'This effect is mandatory and cannot be cancelled (you can reselect)', '该效果为必须，无法取消（可以重新选择候选项）', '該效果為必須，無法取消（可以重新選擇候選項）');

  /* ================= intercept panel ================= */
  K('ip.head', 'わりこめるよ', 'Cut-in Ready', '可以切入', '可以切入');
  K('ip.usedBy', 'わざを使った人', 'Triggered by', '发动者', '發動者');
  K('ip.faced', 'ふせた わざ', 'Set cards', '盖着的卡', '蓋著的卡');
  K('ip.usableCount', '{n}枚使える', '{n} usable', '可用{n}张', '可用{n}張');
  K('ip.pass', '見送る', 'Pass', '跳过', '跳過');
  K('ip.canDo', 'できる', 'Yes', '可以', '可以');
  K('ip.yourChakra', 'きみのチャクラ', 'Your Chakra', '你的查克拉', '你的查克拉');
  K('ip.leftCount', 'あと{n}枚', '{n} left', '还剩{n}张', '還剩{n}張');
  K('ip.oppEffect', '相手の効果', "Opponent's effect", '对手的效果', '對手的效果');

  /* ================= hints ================= */
  K('hint.win', '勝利！ お見事！', 'Victory! Well played!', '胜利！漂亮！', '勝利！漂亮！');
  K('hint.lose', '敗北… もう一度挑戦しよう。', 'Defeat… Try again.', '败北…再来挑战一次吧。', '敗北…再來挑戰一次吧。');
  K('hint.mulligan', '最初の手札を確認。1回だけ5枚まとめて引き直せます。', 'Check your opening hand. You may redraw all 5 once.', '确认起手手牌。可一次性重抽5张，仅限1次。', '確認起手手牌。可一次性重抽5張，僅限1次。');
  K('hint.mulliganDetail', '「このまま開始する」か「5枚引き直す」を選ぼう。', 'Choose "Keep & Start" or "Redraw 5".', '选择「保持并开始」或「重抽5张」。', '選擇「保持並開始」或「重抽5張」。');
  K('hint.respChance', '応答のチャンス。', 'A chance to respond.', '是响应的机会。', '是回應的機會。');
  K('hint.respView', '残りLIFEは{lp}。{desc}', 'LIFE left: {lp}. {desc}', '剩余LIFE为{lp}。{desc}', '剩餘LIFE為{lp}。{desc}');
  K('hint.respDetail', 'サポートで割り込むか、見送るかを選ぼう。', 'Choose whether to cut in with a Support or pass.', '选择用支援切入，或跳过。', '選擇用支援切入，或跳過。');
  K('hint.respAttackStop', '残りLIFEは{lp}。{card}の攻撃を止めよう。', 'LIFE left: {lp}. Stop {card}\'s attack.', '剩余LIFE为{lp}。阻止{card}的攻击吧。', '剩餘LIFE為{lp}。阻止{card}的攻擊吧。');
  K('hint.respAttackBreak', '残りLIFEは{lp}。{card}の攻撃（{dmg}ダメージ）に割り込める。', 'LIFE left: {lp}. You can cut in on {card}\'s attack ({dmg} damage).', '剩余LIFE为{lp}。可切入{card}的攻击（{dmg}点伤害）。', '剩餘LIFE為{lp}。可切入{card}的攻擊（{dmg}點傷害）。');
  K('hint.respAttackStopDetail', 'このまま通すと負け。持っているサポートで止めよう。', 'Letting it through loses the game. Stop it with a Support you hold.', '这样通过就会输。用手中的支援拦住它吧。', '這樣通過就會輸。用手中的支援攔住它吧。');
  K('hint.respAttackDetail', '必要ならサポートで応答。温存して見送るのも手。', 'Respond with a Support if needed; saving it and passing is also an option.', '需要时用支援响应；保留实力跳过也是一种选择。', '需要時用支援回應；保留實力跳過也是一種選擇。');
  K('hint.respSupport', '残りLIFEは{lp}。相手の「{short}」に割り込めるよ。', 'LIFE left: {lp}. You can cut in on the opponent\'s "{short}".', '剩余LIFE为{lp}。可切入对手的「{short}」。', '剩餘LIFE為{lp}。可切入對手的「{short}」。');
  K('hint.respSupportDetail', '無効にしたいならサポートを発動しよう。', 'Activate a Support if you want to negate it.', '想无效化的话就发动支援吧。', '想無效化的話就發動支援吧。');
  K('hint.resolving', '「{short}」を解決中…', 'Resolving "{short}"…', '正在结算「{short}」…', '正在結算「{short}」…');
  K('hint.resolvingDetail', '自動で進みます。', 'Advances automatically.', '自动进行。', '自動進行。');
  K('hint.lethal', '相手の残りLIFEは{lp}。攻め切れる！', 'Opponent has {lp} LIFE left. You can finish it!', '对手剩余LIFE为{lp}。可以一口气拿下！', '對手剩餘LIFE為{lp}。可以一口氣拿下！');
  K('hint.lethalDetail', 'アタックで相手リーダーのLIFEを0にしよう。', 'Attack to reduce the opponent Leader\'s LIFE to 0.', '用攻击将对手领袖的LIFE降为0吧。', '用攻擊將對手領袖的LIFE降為0吧。');
  K('hint.turn1HasField', 'アタックは2ターン目から。伏せ札を置いて備えよう。', 'You can attack from turn 2. Set cards to prepare.', '第2回合起才能攻击。先盖卡做准备吧。', '第2回合起才能攻擊。先蓋卡做準備吧。');
  K('hint.turn1NoField', 'まずはキャラを登場させよう。', 'First, summon a character.', '首先让角色登场吧。', '首先讓角色登場吧。');
  K('hint.turn1Detail', '登場は1ターン1回。手札のキャラを選ぼう。', 'Summon once per turn. Choose a character from your hand.', '每回合只能登场1次。选择手牌中的角色吧。', '每回合只能登場1次。選擇手牌中的角色吧。');
  K('hint.attackNow', '相手の残りLIFEは{lp}。アタックで削ろう。', 'Opponent has {lp} LIFE left. Chip away with attacks.', '对手剩余LIFE为{lp}。用攻击削减吧。', '對手剩餘LIFE為{lp}。用攻擊削減吧。');
  K('hint.attackNowDetail', '攻撃できるのは{n}体。', 'You can attack with {n}.', '可攻击的有{n}个。', '可攻擊的有{n}個。');
  K('hint.prepareAttack', 'キャラを出して攻撃の準備をしよう。', 'Summon a character to get ready to attack.', '让角色登场，准备攻击吧。', '讓角色登場，準備攻擊吧。');
  K('hint.prepareAttackDetail', '手札のキャラを選んで「登場させる」。', 'Choose a character in hand and tap "Summon".', '选择手牌中的角色，点击「登场」。', '選擇手牌中的角色，點擊「登場」。');
  K('hint.endTurnOk', '手札とチャクラを確認。ターンを終えてもいい。', 'Check your hand and Chakra. You may end your turn.', '确认手牌与查克拉。可以结束回合了。', '確認手牌與查克拉。可以結束回合了。');
  K('hint.oppTurn', '相手のターン。伏せ札があればアタック時に割り込める。', 'Opponent\'s turn. If you have set cards, you can cut in during an attack.', '对手的回合。若有盖卡，可在攻击时切入。', '對手的回合。若有蓋卡，可在攻擊時切入。');
  K('hint.oppTurnDetail', '「わりこめるよ」が出たらサポートを発動できる。', 'When "Cut-in Ready" appears, you can activate a Support.', '出现「可以切入」时即可发动支援。', '出現「可以切入」時即可發動支援。');
  K('hintmodal.now', 'いまの目標', 'Current Goal', '当前目标', '當前目標');
  K('hintmodal.yourLife', 'あなたのLIFE', 'Your LIFE', '你的LIFE', '你的LIFE');
  K('hintmodal.oppLife', '相手のLIFE', 'Opponent LIFE', '对手LIFE', '對手LIFE');
  K('hintmodal.chakra', 'チャクラ', 'Chakra', '查克拉', '查克拉');
  K('hintmodal.usableSup', '応答できる伏せ札', 'Usable Supports', '可响应的盖卡', '可回應的蓋卡');
  K('hintmodal.countUnit', '{n}枚', '{n}', '{n}张', '{n}張');
  K('hintmodal.tipsTitle', '💡 ヒント', '💡 Hints', '💡 提示', '💡 提示');
  K('hintmodal.t1', '対戦開始直後の最初の手札5枚は、先攻・後攻とも1回だけ「5枚引き直す」ことができる（同じ手札を戻してシャッフルし5枚ドロー）。', 'Right after the match starts, both players may once "Redraw 5" (return all 5 cards, shuffle, and draw 5 again).', '对战开始时的起手5张牌，先攻和后攻均可使用1次「重抽5张」（将同样的5张牌放回洗牌后重新抽5张）。', '對戰開始時的起手5張牌，先攻和後攻均可使用1次「重抽5張」（將同樣的5張牌放回洗牌後重新抽5張）。');
  K('hintmodal.t2', '相手のアタックや忍術には、伏せ札のサポートで割り込める（カットイン）。解決は最後に発動したものから逆順。', 'You can cut in on the opponent\'s attacks or jutsu with set Support cards. Effects resolve in reverse order, starting from the last one activated.', '对手的攻击或忍术，可以用盖着的支援切入（Cut-in）。结算从最后发动的效果开始倒序进行。', '對手的攻擊或忍術，可以用蓋著的支援切入（Cut-in）。結算從最後發動的效果開始倒序進行。');
  K('hintmodal.t3', 'チャクラは使うと戻らない。第2ターン以降はリーダーをレストして全回復できる。', 'Spent Chakra does not come back by itself. From turn 2 onward, rest your Leader to recover all Chakra.', '查克拉使用后不会自动恢复。第2回合起，可将领袖转为休息来回复全部查克拉。', '查克拉使用後不會自動恢復。第2回合起，可將領袖轉為休息來回復全部查克拉。');
  K('hintmodal.t4', 'EXキャラは条件を満たすキャラをトラッシュに置くと登場できる。うちはサスケ(EX)は相手のリーダーかキャラ1体を次の相手ターン終了までアタック不可にする。', 'EX characters can be summoned by trashing characters that meet the condition. Uchiha Sasuke (EX) makes the opponent\'s leader or 1 character unable to attack until the end of the opponent\'s next turn.', 'EX角色可以通过将符合条件的角色置入弃牌区来登场。宇智波佐助(EX)会使对手的领袖或1名角色直到对手下个回合结束都无法攻击。', 'EX角色可以透過將符合條件的角色置入棄牌區來登場。宇智波佐助(EX)會使對手的領袖或1名角色直到對手下個回合結束都無法攻擊。');
  K('hintmodal.t5', '「アタック不可」のカードは、指定されたターンの終了まで攻撃できない（盤面に「アタック不可」バッジ表示）。', 'Cards marked "Cannot attack" cannot attack until the end of the specified turn (shown with a "Cannot attack" badge on the board).', '标记为「无法攻击」的卡，在指定回合结束前无法攻击（盘面上显示「无法攻击」标记）。', '標記為「無法攻擊」的卡，在指定回合結束前無法攻擊（盤面上顯示「無法攻擊」標記）。');
  K('hintmodal.t6', '「↺ やり直し」で同じ設定のまま最初からやり直せる。', '"↺ Restart" lets you start over with the same settings.', '「↺ 重新开始」可以保持相同设置从头再来。', '「↺ 重新開始」可以保持相同設定從頭再來。');

  /* ================= choice bar / context ================= */
  K('cb.aria', '選択と確認', 'Selection & Confirmation', '选择与确认', '選擇與確認');
  K('cb.kicker.selectMandatory', '効果の対象を選択（必須）', 'Choose a target (required)', '选择效果对象（必须）', '選擇效果對象（必須）');
  K('cb.kicker.select', '対象を選択', 'Choose a target', '选择对象', '選擇對象');
  K('cb.kicker.selected', '選択中', 'Selected', '选择中', '選擇中');
  K('cb.selectedTitle', '選択中：{label}', 'Selected: {label}', '选择中：{label}', '選擇中：{label}');
  K('cb.sub.confirmOrReselect', 'このカードでよければ「確定」、別の候補なら「選び直す」', 'Tap "Confirm" if this card is right, or "Reselect" for another candidate', '若选此卡请点「确认」，换候选请点「重新选择」', '若選此卡請點「確認」，換候選請點「重新選擇」');
  K('cb.confirmCard', '✅ これで確定', '✅ Confirm', '✅ 就选这个', '✅ 就選這個');
  K('cb.reselect', '← 選び直す', '← Reselect', '← 重新选择', '← 重新選擇');
  K('cb.cancel', '✕ やめる', '✕ Cancel', '✕ 取消', '✕ 取消');
  K('cb.sub.mandatory', '必須効果：キャンセル不可（候補は選び直せます）。光っているカードをタップ', 'Required: cannot cancel (you can reselect). Tap a highlighted card', '必须效果：不可取消（可重新选择）。请点击高亮的卡', '必須效果：不可取消（可重新選擇）。請點擊高亮的卡');
  K('cb.sub.backOrPick', '1つ前の選択に戻るか、候補を選んでください', 'Go back to the previous selection or choose a candidate', '返回上一步选择，或选择候选项', '返回上一步選擇，或選擇候選項');
  K('cb.sub.tapCard', '光っているカードをタップ。「{cancel}」で確定前に戻れます', 'Tap a highlighted card. "{cancel}" returns before confirming.', '点击高亮的卡。点击「{cancel}」可回到确认前。', '點擊高亮的卡。點擊「{cancel}」可回到確認前。');
  K('cb.kicker.responseConfirm', '応答の確認', 'Confirm Response', '响应确认', '回應確認');
  K('cb.respAsk', '{name} を発動しますか？', 'Activate {name}?', '要发动 {name} 吗？', '要發動 {name} 嗎？');
  K('cb.respSub', 'チャクラ -{c}／{desc}', 'Chakra -{c} / {desc}', '查克拉 -{c}／{desc}', '查克拉 -{c}／{desc}');
  K('cb.activateConfirm', '✅ 発動を確定', '✅ Confirm Activate', '✅ 确认发动', '✅ 確認發動');
  K('cb.pass', '見送る', 'Pass', '跳过', '跳過');
  K('cb.kicker.preConfirm', '確定前の確認', 'Confirm Before Acting', '确认前检查', '確認前檢查');
  K('cb.confirmQ', '{small}確定しますか？', '{small}Confirm?', '{small}确定吗？', '{small}確定嗎？');
  K('cb.actionTitle', '{card}：{label}', '{card}: {label}', '{card}：{label}', '{card}：{label}');
  K('sep.slash', ' ／ ', ' / ', ' ／ ', ' ／ ');
  K('cb.confirm', '✅ 確定する', '✅ Confirm', '✅ 确定', '✅ 確定');
  K('cb.back', '← 戻る', '← Back', '← 返回', '← 返回');
  K('cb.selectedWhere', '{card}（{where}）', '{card} ({where})', '{card}（{where}）', '{card}（{where}）');
  K('cb.deselectHint', '同じカード再タップ・空白・Esc・「選択解除」で戻れます', 'Tap the same card again, tap empty space, press Esc, or "Deselect" to cancel', '再次点击同一张卡、点击空白、按Esc或点「取消选择」均可返回', '再次點擊同一張卡、點擊空白、按Esc或點「取消選擇」均可返回');
  K('cb.deselect', '✕ 選択解除', '✕ Deselect', '✕ 取消选择', '✕ 取消選擇');
  K('ctx.pickConfirmLead', '選んだ候補でよければ「確定」、変えるなら「選び直す」を押してください。', 'Press "Confirm" if the chosen candidate is right, or "Reselect" to change.', '若所选候选正确请点「确认」，要更改请点「重新选择」。', '若所選候選正確請點「確認」，要更改請點「重新選擇」。');
  K('ctx.pickMandatoryLead', '光っているカードをタップして選んでください（必須効果：キャンセル不可・選び直しOK）。', 'Tap a highlighted card to choose (required: cannot cancel, reselect OK).', '请点击高亮的卡进行选择（必须效果：不可取消・可重新选择）。', '請點擊高亮的卡進行選擇（必須效果：不可取消・可重新選擇）。');
  K('ctx.pickLead', '光っているカードをタップして選んでください。「← 戻る／やめる」で確定前に戻れます。', 'Tap a highlighted card to choose. "← Back / Cancel" returns before confirming.', '请点击高亮的卡进行选择。点击「← 返回／取消」可回到确认前。', '請點擊高亮的卡進行選擇。點擊「← 返回／取消」可回到確認前。');
  K('ctx.confirmPick', '✅ このカードで確定する', '✅ Confirm This Card', '✅ 确认选择此卡', '✅ 確認選擇此卡');
  K('ctx.reselect', '← 選び直す', '← Reselect', '← 重新选择', '← 重新選擇');
  K('ctx.cancelBack', '← {label}', '← {label}', '← {label}', '← {label}');
  K('ctx.resolvingTitle', 'いま解決している効果 {i} / {total}', 'Resolving Effect {i} / {total}', '正在结算的效果 {i} / {total}', '正在結算的效果 {i} / {total}');
  K('ctx.resolvingLead', '結果を待とう。自動で進みます。', 'Wait for the result. It advances automatically.', '等待结果吧。会自动进行。', '等待結果吧。會自動進行。');
  K('ctx.negatedSuffix', '（無効）', ' (Negated)', '（无效）', '（無效）');
  K('ctx.mulliganTitle', '最初の手札', 'Opening Hand', '起始手牌', '起始手牌');
  K('ctx.mulliganSent', '選択を送信しました。相手の準備ができたら対戦開始です。', 'Choice sent. The battle starts once the opponent is ready.', '已发送选择。对手准备好后即可开始对战。', '已發送選擇。對手準備好後即可開始對戰。');
  K('ctx.mulliganLead', '1回だけ5枚まとめて山札に戻してシャッフルし、引き直せます。上の画面で「5枚引き直す」か「このまま開始する」を選んでください。', 'Once only, you may return all 5 cards to the deck, shuffle and redraw. Choose "Redraw 5" or "Keep & Start" on the panel above.', '仅限1次，可将5张一起放回卡组洗牌后重抽。请在上方画面选择「重抽5张」或「保持并开始」。', '僅限1次，可將5張一起放回牌組洗牌後重抽。請在上方畫面選擇「重抽5張」或「保持並開始」。');
  K('ctx.oppTurnTitle', '相手のターン', "Opponent's Turn", '对手的回合', '對手的回合');
  K('ctx.oppWorking', '{who}が操作中です…', '{who} is taking a turn…', '{who}正在操作…', '{who}正在操作…');
  K('ctx.oppTurnLead', '応答できるサポートがあれば、アタック時に「応答の番」で選べます。', 'If you have a usable Support, you can choose it in the "Response Window" during an attack.', '若有可响应的支援，可在攻击时的「响应阶段」选择。', '若有可回應的支援，可在攻擊時的「回應階段」選擇。');
  K('ctx.processingTitle', '処理中', 'Processing', '处理中', '處理中');
  K('ctx.processing', '効果を処理しています…', 'Resolving effects…', '正在处理效果…', '正在處理效果…');
  K('ctx.noActions', 'いまこのカードでできる操作はありません。', 'There are no actions available for this card now.', '当前此卡没有可执行的操作。', '當前此卡沒有可執行的操作。');
  K('ctx.thisTurn', 'このターンできること', 'Available This Turn', '本回合可做的事', '本回合可做的事');
  K('ctx.tapHint', '手札や場のカードをタップすると、ここに「いまできる操作」が表示されます。', 'Tap a card in your hand or on the field to see available actions here.', '点击手牌或场上的卡，这里会显示「当前可执行的操作」。', '點擊手牌或場上的卡，這裡會顯示「當前可執行的操作」。');
  K('ctx.used', '使用済み', 'Used', '已使用', '已使用');
  K('ctx.full', '満杯', 'Full', '已满', '已滿');
  K('ctx.ok', 'OK', 'OK', 'OK', 'OK');
  K('ctx.can', 'できる', 'Available', '可以', '可以');
  K('ctx.noChakra', 'チャクラ不足', 'Not enough Chakra', '查克拉不足', '查克拉不足');
  K('ctx.fromTurn2', '2ターン目から', 'From turn 2', '第2回合起', '第2回合起');
  K('ctx.readyCount', '{n}体OK', '{n} ready', '{n}个可攻击', '{n}個可攻擊');
  K('ctx.none', 'なし', 'None', '无', '無');
  K('ctx.fullChakra', '満タン', 'Full', '已满', '已滿');
  K('ctx.leaderUsed', 'リーダー使用済み', 'Leader used', '领袖已使用', '領袖已使用');
  K('ctx.rowSummonT', '通常登場', 'Normal Summon', '通常登场', '通常登場');
  K('ctx.rowSummonS', '登場カードをレストしてキャラを出す', 'Rest the Entry Card to summon a character', '将登场卡转为休息来让角色登场', '將登場卡轉為休息來讓角色登場');
  K('ctx.rowSupT', '伏せ札を置く', 'Set a Card', '盖卡', '蓋卡');
  K('ctx.rowSupS', '忍術持ちキャラをサポート枠へ（最大5）', 'Move a jutsu character to a Support slot (max 5)', '将持有忍术的角色放到支援区（最多5）', '將持有忍術的角色放到支援區（最多5）');
  K('ctx.rowNarutoT', 'ナルトで強化', 'Naruto Buff', '鸣人强化', '鳴人強化');
  K('ctx.rowNarutoS', 'チャクラ1枚でキャラ1枚をパワー+3', 'Spend 1 Chakra for +3 Power to a character', '消耗1张查克拉，使1名角色力量+3', '消耗1張查克拉，使1名角色力量+3');
  K('ctx.rowSasukeT', 'サスケのドロー', 'Sasuke Draw', '佐助抽卡', '佐助抽卡');
  K('ctx.rowSasukeS', '1枚引いて手札1枚をデッキの上へ（ターン1回）', 'Draw 1 and put 1 hand card on top of deck (once per turn)', '抽1张，将1张手牌放到卡组最上方（每回合1次）', '抽1張，將1張手牌放到牌組最上方（每回合1次）');
  K('ctx.rowAttackT', 'アタック', 'Attack', '攻击', '攻擊');
  K('ctx.rowAttackS', '相手リーダーかレスト中の相手キャラへ', 'Opponent Leader or a rested opponent character', '对手领袖或休息中的对手角色', '對手領袖或休息中的對手角色');
  K('ctx.rowRecoverT', '回復', 'Recover', '回复', '回復');
  K('ctx.rowRecoverS', 'リーダーをレストしてチャクラを全表に', 'Rest Leader to turn all Chakra face-up', '将领袖转为休息，将所有查克拉翻至正面', '將領袖轉為休息，將所有查克拉翻至正面');

  /* ================= detail panel / flags ================= */
  K('detail.hiddenName', '伏せられたサポート', 'Set Support', '盖着的支援', '蓋著的支援');
  K('detail.hiddenType', 'サポート', 'Support', '支援', '支援');
  K('detail.info', '情報', 'Info', '信息', '資訊');
  K('detail.hiddenValue', '非公開', 'Hidden', '不公开', '不公開');
  K('detail.hiddenText', '相手のサポートカード（裏向き）。相手のアタック時などに発動されるかもしれません。', 'Opponent\'s face-down Support card. It may be activated during the opponent\'s attack or other timings.', '对手的支援卡（背面）。可能在对手攻击时等发动。', '對手的支援卡（背面）。可能在對手攻擊時等發動。');
  K('detail.ninjutsu', '忍術', 'Jutsu', '忍术', '忍術');
  K('detail.status', '状態', 'Status', '状态', '狀態');
  K('detail.mod', '補正', 'Modifier', '修正', '修正');
  K('detail.neg', '効果無効', 'Effect negated', '效果无效', '效果無效');
  K('detail.rest', 'レスト', 'Rested', '休息', '休息');
  K('detail.modPow', 'パワー {val}（現在 {now}）', 'Power {val} (now {now})', '力量 {val}（当前 {now}）', '力量 {val}（當前 {now}）');
  K('detail.imm', '相手のサポート効果を受けない', 'Unaffected by opponent Support effects', '不受对手支援效果影响', '不受對手支援效果影響');
  K('detail.noAtkLong', 'アタック不可（相手の次のターン終了まで）', 'Cannot attack (until end of opponent\'s next turn)', '无法攻击（直到对手下个回合结束）', '無法攻擊（直到對手下個回合結束）');
  K('detail.noAtkShort', 'このターン中アタック不可', 'Cannot attack this turn', '本回合内无法攻击', '本回合內無法攻擊');
  K('detail.chakraFmt', 'チャクラ{c}：{t}', 'Chakra {c}: {t}', '查克拉{c}：{t}', '查克拉{c}：{t}');
  K('detail.quickTag', '【クイック】', '[Quick] ', '【快速】', '【快速】');
  K('detail.supFmt', '{sup}（チャクラ{c}・{timing}）', '{sup} (Chakra {c} · {timing})', '{sup}（查克拉{c}・{timing}）', '{sup}（查克拉{c}・{timing}）');
  K('detail.hiddenCardName', '非公開カード', 'Hidden Card', '不公开的卡', '不公開的卡');
  K('detail.hiddenCardText', '非公開のカードです。', 'This card is hidden.', '这是不公开的卡。', '這是不公開的卡。');
  K('flag.played', '登場', 'Summoned', '登场', '登場');
  K('flag.noatk', 'アタック不可', 'Cannot Attack', '无法攻击', '無法攻擊');
  K('hand.exReady', 'EX登場OK', 'EX Ready', '可EX登场', '可EX登場');
  K('sup.hidden', '伏せ札', 'Set', '盖卡', '蓋卡');
  K('tag.hidden', '');

  K('where.handSelf', '・手札', '· Hand', '· 手牌', '· 手牌');
  K('where.handOpp', '・相手の手札', "· Opponent's hand", '· 对手的手牌', '· 對手的手牌');
  K('where.fieldSelf', '・場のキャラ', '· Field character', '· 场上的角色', '· 場上的角色');
  K('where.fieldOpp', '・相手の場のキャラ', "· Opponent's character", '· 对手场上的角色', '· 對手場上的角色');
  K('where.supSelf', '・伏せ札（サポート）', '· Set card (Support)', '· 盖卡（支援）', '· 蓋卡（支援）');
  K('where.supOpp', '・相手の伏せ札', "· Opponent's set card", '· 对手的盖卡', '· 對手的蓋卡');
  K('where.leaderSelf', '・あなたのリーダー', '· Your Leader', '· 你的领袖', '· 你的領袖');
  K('where.leaderOpp', '・相手のリーダー', "· Opponent's Leader", '· 对手的领袖', '· 對手的領袖');
  K('where.trash', '・トラッシュ', '· Trash', '· 弃牌区', '· 棄牌區');
  K('where.oppTechnique', '・相手の発動した術', "· Opponent's activated jutsu", '· 对手发动的术', '· 對手發動的術');
  K('where.effectCard', '・効果のカード', '· Effect card', '· 效果卡', '· 效果卡');
  K('where.card', '・カード', '· Card', '· 卡片', '· 卡片');

  /* ================= lines labels ================= */
  K('linelabel.起動メイン', '起動メイン', 'Activate (Main)', '起动·主要阶段', '起動·主要階段');
  K('linelabel.回復', '回復', 'Recover', '回复', '回復');
  K('linelabel.サポート', 'サポート', 'Support', '支援', '支援');
  K('linelabel.相手のアタック時', '相手のアタック時', 'Opponent Attack', '对手攻击时', '對手攻擊時');
  K('linelabel.クイック', 'クイック', 'Quick', '快速', '快速');
  K('linelabel.自分のメイン中', '自分のメイン中', 'Your Main Phase', '我方主要阶段', '我方主要階段');
  K('linelabel.サポートの発動時', 'サポートの発動時', 'Support Activation', '支援发动时', '支援發動時');
  K('linelabel.常時', '常時', 'Constant', '常时', '常時');
  K('linelabel.登場条件', '登場条件', 'Summon Condition', '登场条件', '登場條件');
  K('linelabel.登場時', '登場時', 'On Summon', '登场时', '登場時');
  K('linelabel.速攻', '速攻', 'Swift', '速攻', '速攻');
  K('linelabel.アタック時', 'アタック時', 'On Attack', '攻击时', '攻擊時');
  K('linelabel.情報', '情報', 'Info', '信息', '資訊');

  /* ================= logs ================= */
  K('log.redraw', '{who}：手札5枚を引き直した', '{who}: redrew 5 cards', '{who}：重抽了5张手牌', '{who}：重抽了5張手牌');
  K('log.keep', '{who}：手札をキープ', '{who}: kept hand', '{who}：保留手牌', '{who}：保留手牌');
  K('log.startCpu', '対戦開始！ あなた：{d0} ／ CPU：{d1} ／ {first}', 'Battle start! You: {d0} / CPU: {d1} / {first}', '对战开始！你：{d0}／CPU：{d1}／{first}', '對戰開始！你：{d0}／CPU：{d1}／{first}');
  K('log.startOnline', '対戦開始！ あなた：{d0} ／ 相手：{d1} ／ {first} ／ シード {seed}', 'Battle start! You: {d0} / Opponent: {d1} / {first} / seed {seed}', '对战开始！你：{d0}／对手：{d1}／{first}／种子 {seed}', '對戰開始！你：{d0}／對手：{d1}／{first}／種子 {seed}');
  K('log.firstYou', 'あなたが先攻', 'you go first', '你先攻', '你先攻');
  K('log.firstOpp', '相手が先攻', 'opponent goes first', '对手先攻', '對手先攻');
  K('log.firstCpu', 'CPUが先攻', 'CPU goes first', 'CPU先攻', 'CPU先攻');
  K('log.deckEmpty', '山札が尽きた', 'ran out of deck', '卡组用尽', '牌組用盡');
  K('log.lpZero', 'リーダーのLPが0になった', "Leader's LP reached 0", '领袖的LP变为0', '領袖的LP變為0');
  K('log.loseWin', '{loser}の負け（{reason}）／ {winner}の勝ち！', '{loser} loses ({reason}) / {winner} wins!', '{loser}败北（{reason}）／{winner}胜利！', '{loser}敗北（{reason}）／{winner}勝利！');
  K('log.turnStart', '── TURN {n}：{who}のターン（リフレッシュ）', '── TURN {n}: {who} turn (Refresh)', '── TURN {n}：{who}的回合（重置）', '── TURN {n}：{who}的回合（重置）');
  K('log.endPhase', 'エンドフェイズ：一時効果の終了・HP全回復', 'End phase: temporary effects end, HP fully restored', '结束阶段：临时效果结束・HP全部回复', '結束階段：臨時效果結束・HP全部回復');
  K('log.drawOne', '{who}はカードを1枚ドロー（残り山札 {deck}）', '{who} drew 1 card (deck: {deck})', '{who}抽了1张卡（剩余卡组 {deck}）', '{who}抽了1張卡（剩餘牌組 {deck}）');
  K('log.fieldFullSummon', '場がいっぱいで {card} は登場できない', 'Field is full; {card} cannot be summoned', '场上已满，{card} 无法登场', '場上已滿，{card} 無法登場');
  K('log.summon', '{who}：{card}を登場（{reason}）', '{who}: summoned {card} ({reason})', '{who}：{card}登场（{reason}）', '{who}：{card}登場（{reason}）');
  K('log.ko', '{who}の {card} がKO', "{who}'s {card} was KO'd", '{who}的 {card} 被KO', '{who}的 {card} 被KO');
  K('log.noTargetTrash', '→ トラッシュに対象がいない', '→ No target in trash', '→ 弃牌区没有目标', '→ 棄牌區沒有目標');
  K('log.fieldFullTrash', '→ 場がいっぱいで、トラッシュから登場できない', '→ Field is full; cannot summon from trash', '→ 场上已满，无法从弃牌区登场', '→ 場上已滿，無法從棄牌區登場');
  K('log.deckEmptyReveal', 'デッキが空で公開できない', 'Deck is empty; cannot reveal', '卡组为空，无法公开', '牌組為空，無法公開');
  K('log.mandaReveal', '{who}：マンダの登場時、デッキの一番上を公開 →「{card}」', '{who}: Manda on-summon — reveal top of deck → "{card}"', '{who}：万蛇登场时，公开卡组最上方 →「{card}」', '{who}：萬蛇登場時，公開牌組最上方 →「{card}」');
  K('log.notExChar', '→ EX以外のキャラではなかった', '→ It was not a non-EX character', '→ 不是EX以外的角色', '→ 不是EX以外的角色');
  K('log.exNarutoNoTarget', '→ デッキ・トラッシュに対象なし', '→ No target in deck or trash', '→ 卡组・弃牌区没有目标', '→ 牌組・棄牌區沒有目標');
  K('log.exSasukeNoAtk', '→ {card} は次の相手ターン終了までアタックできない', '→ {card} cannot attack until end of next opponent turn', '→ {card} 直到对手下个回合结束无法攻击', '→ {card} 直到對手下個回合結束無法攻擊');
  K('log.itachiReveal', '{who}：うちはイタチの登場時、デッキの一番上を公開 →「{card}」', '{who}: Uchiha Itachi on-summon — reveal top of deck → "{card}"', '{who}：宇智波鼬登场时，公开卡组最上方 →「{card}」', '{who}：宇智波鼬登場時，公開牌組最上方 →「{card}」');
  K('log.itachiNoAtk', '→ うちは一族！ {card} は次のターン中アタックできない', '→ Uchiha Clan! {card} cannot attack during the next turn', '→ 宇智波一族！{card} 下个回合无法攻击', '→ 宇智波一族！{card} 下個回合無法攻擊');
  K('log.itachiNotUchiha', '→ うちは一族ではなかった', '→ It was not Uchiha Clan', '→ 不是宇智波一族', '→ 不是宇智波一族');
  K('log.chainSupport', '{who}：チェーン「{sup}」（{card}／チャクラ{c}）', '{who}: chain "{sup}" ({card} / Chakra {c})', '{who}：连锁「{sup}」（{card}／查克拉{c}）', '{who}：連鎖「{sup}」（{card}／查克拉{c}）');
  K('log.negated', '→「{short}」は無効になった（効果なし）', '→ "{short}" was negated (no effect)', '→「{short}」已无效（无效果）', '→「{short}」已無效（無效果）');
  K('log.attackStopped', '→ アタックは止められた', '→ The attack was stopped', '→ 攻击被阻止了', '→ 攻擊被阻止了');
  K('log.attackerGone', '→ アタックしたカードがいない', '→ The attacking card is gone', '→ 攻击的卡不在了', '→ 攻擊的卡不在了');
  K('log.leaderDamage', '→ {who}のリーダーに {dmg} ダメージ（残りLP {lp}）', '→ {dmg} damage to {who} Leader (LP left {lp})', '→ {who}的领袖受到 {dmg} 点伤害（剩余LP {lp}）', '→ {who}的領袖受到 {dmg} 點傷害（剩餘LP {lp}）');
  K('log.targetGone', '→ 対象はいなくなった', '→ The target is gone', '→ 目标已不存在', '→ 目標已不存在');
  K('log.powOverHp', '→ パワー{pow} が HP{hp} 以上！', '→ Power {pow} is at least HP {hp}!', '→ 力量{pow} 达到 HP{hp} 以上！', '→ 力量{pow} 達到 HP{hp} 以上！');
  K('log.powBelowHp', '→ パワー{pow} は HP{hp} に届かず', '→ Power {pow} is less than HP {hp}', '→ 力量{pow} 未达到 HP{hp}', '→ 力量{pow} 未達到 HP{hp}');
  K('log.attackStoppedShikamaru', '→ アタックを止めた', '→ Stopped the attack', '→ 阻止了攻击', '→ 阻止了攻擊');
  K('log.chojiDbl', '→ {card} のパワーが2倍（{pow}）', '→ {card} Power doubled ({pow})', '→ {card} 的力量变为2倍（{pow}）', '→ {card} 的力量變為2倍（{pow}）');
  K('log.suigetsuImm', '→ {card} はこのターン、相手のサポート効果を受けない', '→ {card} is unaffected by opponent Support effects this turn', '→ {card} 本回合不受对手支援效果影响', '→ {card} 本回合不受對手支援效果影響');
  K('log.lifePlus2', '→ {who}のライフ+2（LP {lp}）', '→ {who} gains 2 Life (LP {lp})', '→ {who}的生命+2（LP {lp}）', '→ {who}的生命+2（LP {lp}）');
  K('log.koAll', '→ キャラすべてをKO（{n}枚）', '→ KO all characters ({n})', '→ 将所有角色KO（{n}张）', '→ 將所有角色KO（{n}張）');
  K('log.kakashiNull', '→「{short}」を無効化', '→ Negated "{short}"', '→ 将「{short}」无效化', '→ 將「{short}」無效化');
  K('log.lifeMinus1', '→ {who}のライフ-1（LP {lp}）', '→ {who} loses 1 Life (LP {lp})', '→ {who}的生命-1（LP {lp}）', '→ {who}的生命-1（LP {lp}）');
  K('log.shisuiLock', '→ {who}は次の自分のターン終了までチャクラを表向きにできない', '→ {who} cannot turn Chakra face-up until end of their next turn', '→ {who}直到自己下个回合结束不能将查克拉翻至正面', '→ {who}直到自己下個回合結束不能將查克拉翻至正面');
  K('log.bounce', '→ {card} を持ち主の手札に戻した', '→ Returned {card} to its owner\'s hand', '→ 将 {card} 返回持有者的手牌', '→ 將 {card} 返回持有者的手牌');
  K('log.attackDeclare', '{who}：{card} が {target} にアタック', '{who}: {card} attacks {target}', '{who}：{card} 攻击 {target}', '{who}：{card} 攻擊 {target}');
  K('log.jugoReveal', '{who}：重吾のアタック時、デッキの一番上を公開 →「{card}」', '{who}: Jugo on-attack — reveal top of deck → "{card}"', '{who}：重吾攻击时，公开卡组最上方 →「{card}」', '{who}：重吾攻擊時，公開牌組最上方 →「{card}」');
  K('log.jugoFail', '→ 条件に合わずそのまま', '→ Condition not met; nothing happens', '→ 不符合条件，保持原样', '→ 不符合條件，保持原樣');
  K('log.payEX', '{who}：{card} をトラッシュに置いた', '{who}: put {card} into trash', '{who}：将 {card} 置入弃牌区', '{who}：將 {card} 置入棄牌區');
  K('log.error', 'エラー：{msg}', 'Error: {msg}', '错误：{msg}', '錯誤：{msg}');
  K('log.setSupport', '{who}：サポートを1枚セット（{card}「{sup}」）', '{who}: set 1 Support ({card} "{sup}")', '{who}：盖了1张支援（{card}「{sup}」）', '{who}：蓋了1張支援（{card}「{sup}」）');
  K('log.inoEffect', '{who}：いの・シカマル・チョウジが【速攻】とパワー+5／ダメージ+1を得た', '{who}: Ino, Shikamaru and Choji gain Swift, +5 Power / +1 Damage', '{who}：井野・鹿丸・丁次获得【速攻】与力量+5／伤害+1', '{who}：井野・鹿丸・丁次獲得【速攻】與力量+5／傷害+1');
  K('log.recover', '{who}：リーダーをレストしてチャクラをすべて表向きにした（5/5）', '{who}: rested Leader to turn all Chakra face-up (5/5)', '{who}：将领袖转为休息，将所有查克拉翻至正面（5/5）', '{who}：將領袖轉為休息，將所有查克拉翻至正面（5/5）');
  K('log.drawCancel', '{who}：ドロー起動をやめた（元に戻した）', '{who}: cancelled draw ability (undone)', '{who}：取消了抽卡起效（已恢复原状）', '{who}：取消了抽卡起效（已恢復原狀）');
  K('log.sasukeDraw', '{who}：1枚引き、{card}をデッキの上に置いた', '{who}: drew 1 and put {card} on top of deck', '{who}：抽1张，将 {card} 放到卡组最上方', '{who}：抽1張，將 {card} 放到牌組最上方');
  K('log.leaderBuff', '{who}：リーダーの効果で {card} のパワー+3（{pow}）', '{who}: Leader effect gives {card} +3 Power ({pow})', '{who}：领袖效果使 {card} 力量+3（{pow}）', '{who}：領袖效果使 {card} 力量+3（{pow}）');
  K('log.supportActivate', '{who}：サポート発動「{sup}」（{card}／チャクラ{c}）', '{who}: activated Support "{sup}" ({card} / Chakra {c})', '{who}：发动支援「{sup}」（{card}／查克拉{c}）', '{who}：發動支援「{sup}」（{card}／查克拉{c}）');
  K('log.peerLeft', '相手が切断しました（不戦勝）', 'Opponent disconnected (win by forfeit)', '对手已断线（不战而胜）', '對手已斷線（不戰而勝）');
  K('log.peerTimeout', '相手が応答しないため不戦勝で終了', 'Opponent did not respond; match ended as win by forfeit', '对手未响应，以不战而胜结束', '對手未回應，以不戰而勝結束');
  K('log.summonReasonSupport', 'サポートから登場', 'Summoned from Support', '从支援登场', '從支援登場');
  K('log.summonReasonEntry', '登場カードをレストして登場', 'Rest Entry Card to summon', '将登场卡转为休息来登场', '將登場卡轉為休息來登場');
  K('log.summonReasonTrash', 'トラッシュから登場', 'Summoned from trash', '从弃牌区登场', '從棄牌區登場');
  K('log.summonReasonDeckTop', 'デッキの上から登場', 'Summoned from top of deck', '从卡组最上方登场', '從牌組最上方登場');
  K('log.summonReasonNegated', '効果を無効にして登場', 'Summoned with effect negated', '效果无效并登场', '效果無效並登場');
  K('log.summonReasonBunta', 'ガマブン太の効果', 'Gamabunta effect', '蛤蟆文太的效果', '蛤蟆文太的效果');
  K('log.summonReasonManda', 'マンダの効果', 'Manda effect', '万蛇的效果', '萬蛇的效果');
  K('log.summonReasonExNaruto', 'EXナルトの効果（効果無効）', 'EX Naruto effect (negated)', 'EX鸣人的效果（效果无效）', 'EX鳴人的效果（效果無效）');
  K('log.summonReasonJugo', '重吾の効果', 'Jugo effect', '重吾的效果', '重吾的效果');
  K('log.summonReasonEx', 'EX登場', 'EX Summon', 'EX登场', 'EX登場');
  K('log.summonReasonDefault', '登場', 'Summon', '登场', '登場');
  K('log.attackTargetLeader', 'リーダー', 'Leader', '领袖', '領袖');

  /* ================= modals / match errors ================= */
  K('modal.noResponseTitle', '応答がありません', 'No Response', '没有响应', '沒有回應');
  K('modal.noResponseHostTurn', '相手の操作が止まっているようです。', 'The opponent\'s action seems to have stopped.', '对手的操作似乎停住了。', '對手似乎停住了。');
  K('modal.noResponseGuest', '相手からの応答がありません。', 'There is no response from the opponent.', '没有收到对手的响应。', '沒有收到對手的回應。');
  K('modal.noResponseDetail', '通信が不安定か、相手が離席している可能性があります（{secs}秒応答なし）。', 'The connection may be unstable or the opponent may have stepped away (no response for {secs}s).', '通信可能不稳定，或对手暂时离开（{secs}秒无响应）。', '連線可能不穩定，或對手暫時離開（{secs}秒無回應）。');
  K('modal.waitMore', 'もう少し待つ', 'Wait a bit longer', '再等一会儿', '再等一會兒');
  K('modal.waitMoreSmall', 'タイムアウトを再計測します', 'Restarts the timeout timer', '重新计时', '重新計時');
  K('modal.forfeit', '不戦勝で対戦を終了する', 'End match as win by forfeit', '以不战而胜结束对战', '以不戰而勝結束對戰');
  K('modal.leave', '退出してホームへ戻る', 'Leave and return Home', '退出并返回主页', '退出並返回首頁');
  K('modal.commError', '通信エラー', 'Connection Error', '通信错误', '通訊錯誤');
  K('modal.cpuStill', 'CPU対戦はそのまま遊べます。', 'You can still play against the CPU.', '你仍可继续与CPU对战。', '你仍可繼續與CPU對戰。');
  K('modal.ok', 'OK', 'OK', 'OK', 'OK');
  K('match.errInterrupted', 'マッチングが中断されました。もう一度お試しください。', 'Matchmaking was interrupted. Please try again.', '匹配被中断。请再试一次。', '配对被中斷。請再試一次。');
  K('match.errNoNet', 'オンライン機能が読み込まれていません。', 'The online feature has not loaded.', '在线功能尚未加载。', '線上功能尚未載入。');
  K('match.errConnect', 'マッチングサーバーに接続できませんでした。', 'Could not connect to the matchmaking server.', '无法连接到匹配服务器。', '無法連接到配對伺服器。');
  K('match.errDisconnect', 'サーバーとの接続が切れました。', 'The connection to the server was lost.', '与服务器的连接已断开。', '與伺服器的連線已中斷。');
  K('match.errServer', 'サーバーエラー：{msg}', 'Server error: {msg}', '服务器错误：{msg}', '伺服器錯誤：{msg}');
  K('modal.settings', '設定', 'Settings', '设置', '設定');
  K('modal.guide', '操作ガイド', 'How to Play', '操作指南', '操作指南');
  K('modal.rules', 'ルールブック', 'Rulebook', '规则书', '規則書');
  K('modal.menu', 'メニュー', 'Menu', '菜单', '選單');
  K('modal.hints', '課題とヒント', 'Goal & Hints', '课题与提示', '課題與提示');

  /* ================= rules ================= */
  K('rules.note',
    '公式の総合ルールは未発表です。カード22種の効果はNARUTO速報のデモデッキ記事、ターンの流れ・バトルの決着・サポート枠は海外体験会の情報をもとにした仮ルールです。<br>非公式のファン体験ゲームです。公式公開のSAMPLE画像を使用しています。',
    'The official comprehensive rules have not been published. The effects of the 22 cards are based on the NARUTO news demo deck article; the turn flow, battle resolution and Support slots are provisional rules based on overseas demo event info.<br>An unofficial fan experience game. Official public SAMPLE images are used.',
    '官方综合规则尚未公布。22张卡的效果依据NARUTO速报的体验卡组文章，回合流程・对战结算・支援区为根据海外体验会信息制定的暂定规则。<br>非官方粉丝体验游戏，使用官方公开的SAMPLE图片。',
    '官方綜合規則尚未公布。22張卡的效果依據NARUTO速報的體驗牌組文章，回合流程・對戰結算・支援區為根據海外體驗會資訊制定的暫定規則。<br>非官方粉絲體驗遊戲，使用官方公開的SAMPLE圖片。');

  /* ================= guide ================= */
  K('guide.h1', '✨ 演出とガイド（新機能）', '✨ Effects & Guides (New)', '✨ 演出与指南（新功能）', '✨ 演出與指南（新功能）');
  K('guide.f1', '<b>カットイン演出</b>：忍術・サポート発動・割り込みのときに、キャラの切り抜き風フラッシュと斜め帯（技名・チャクラ -N）・盤面の波紋が出ます。右下の「スキップ ⏭」ですぐ送り、⏩早送り、設定でOFFも可能。',
    '<b>Cut-in effect</b>: When a jutsu, Support or cut-in activates, a character flash, diagonal band (technique name, Chakra -N) and board ripple appear. Use "Skip ⏭" at the bottom right to skip, ⏩ to fast-forward, or turn it OFF in Settings.',
    '<b>切入演出</b>：发动忍术・支援或切入时，会出现角色特写闪光、斜向横幅（招式名・查克拉 -N）和盘面波纹。点击右下角「跳过 ⏭」可立即跳过，也可⏩快进或在设置中关闭。',
    '<b>切入演出</b>：發動忍術・支援或切入時，會出現角色特寫閃光、斜向橫幅（招式名・查克拉 -N）和盤面波紋。點擊右下角「跳過 ⏭」可立即跳過，也可⏩快轉或在設定中關閉。');
  K('guide.f2', '<b>発動ポップアップ</b>：応答の番や伏せ札発動時に、カードのそばに「⚡ 発動 ♦N／見送る／🔍」のボタンが出ます（右パネルのボタンと同じ動き）。',
    '<b>Activation popup</b>: During a Response Window or when activating a set card, buttons "⚡ Activate ♦N / Pass / 🔍" appear near the card (same as the right panel buttons).',
    '<b>发动弹窗</b>：在响应阶段或发动盖卡时，卡片旁会出现「⚡ 发动 ♦N／跳过／🔍」按钮（与右侧面板按钮功能相同）。',
    '<b>發動彈窗</b>：在回應階段或發動蓋卡時，卡片旁會出現「⚡ 發動 ♦N／跳過／🔍」按鈕（與右側面板按鈕功能相同）。');
  K('guide.f3', '<b>わりこめるよ</b>：右下のガイドに「わざを使った人」「ふせた わざ（何枚使える）」「見送る」「きみのチャクラ」を表示。',
    '<b>Cut-in Ready</b>: The bottom-right guide shows "Triggered by", "Set cards (how many usable)", "Pass" and "Your Chakra".',
    '<b>可以切入</b>：右下角指南会显示「发动者」「盖着的卡（可用几张）」「跳过」「你的查克拉」。',
    '<b>可以切入</b>：右下角指南會顯示「發動者」「蓋著的卡（可用幾張）」「跳過」「你的查克拉」。');
  K('guide.f4', '<b>課題とヒント</b>：左下のメッセージと「⚑ 課題とヒント」ボタンで、いまの目標とヒントを確認できます。',
    '<b>Goal & Hints</b>: Check the current goal and hints in the lower-left message and the "⚑ Goal & Hints" button.',
    '<b>课题与提示</b>：通过左下角的消息和「⚑ 课题与提示」按钮，可查看当前目标与提示。',
    '<b>課題與提示</b>：透過左下角的訊息和「⚑ 課題與提示」按鈕，可查看當前目標與提示。');
  K('guide.h2', '🎮 基本の操作', '🎮 Basic Controls', '🎮 基本操作', '🎮 基本操作');
  K('guide.b1', '<b>開始時の引き直し</b>：対戦開始直後、最初の手札5枚が表示されます。「5枚引き直す」で5枚まとめて山札に戻してシャッフルし引き直し、「このまま開始する」でそのまま開始します（先攻・後攻とも1回だけ）。',
    '<b>Opening redraw</b>: Right after the match starts, your 5 opening cards are shown. "Redraw 5" returns all 5 cards to the deck, shuffles and redraws; "Keep & Start" starts as is (once for both first and second player).',
    '<b>开局重抽</b>：对战开始时会显示起手5张牌。点「重抽5张」将5张一起放回卡组洗牌后重抽，点「保持并开始」则直接开始（先攻・后攻均可使用1次）。',
    '<b>開局重抽</b>：對戰開始時會顯示起手5張牌。點「重抽5張」將5張一起放回牌組洗牌後重抽，點「保持並開始」則直接開始（先攻・後攻均可使用1次）。');
  K('guide.b2', '<b>手札・場のカードをタップ</b>すると、右の詳細パネルにカード情報と「いまできる操作」ボタンが出ます。自分・相手の手札枚数は、左右のプレイヤーカード欄（🖐 手札 N枚）と手札エリア（手札 N枚）でいつでも確認できます。',
    '<b>Tap a card in hand or on the field</b> to see its details and available action buttons in the right panel. You can always check both players\' hand counts in the player cards (🖐 Hand N) and the hand area (Hand N).',
    '<b>点击手牌・场上的卡</b>后，右侧详情面板会显示卡片信息和「当前可执行的操作」按钮。双方的手牌数量可随时在左右玩家卡栏（🖐 手牌 N张）和手牌区（手牌 N张）确认。',
    '<b>點擊手牌・場上的卡</b>後，右側詳情面板會顯示卡片資訊和「當前可執行的操作」按鈕。雙方的手牌數量可隨時在左右玩家卡欄（🖐 手牌 N張）和手牌區（手牌 N張）確認。');
  K('guide.b3', '<b>選択の取り消し・確定前に戻る</b>：操作や対象を選んだあとは、画面下のバー（スマホは画面下固定）の「← 戻る／やめる／選び直す」で確定前に戻れます。即実行の操作（登場・サポートにセット・発動・回復など）は「✅ 確定する」を押すまで実行されません。対象選択では「選ぶ → ✅ 確定する」で確定、EX登場はコストを全部選び終えるまで何も消費せず、2体目から1体目への選び直しやEX登場自体の取りやめもできます。カードの選択状態は同じカードの再タップ・空白タップ・Esc・「✕ 選択解除」で解除できます。',
    '<b>Cancel / go back before confirming</b>: After choosing an action or target, use "← Back / Cancel / Reselect" on the bar at the bottom (fixed at the bottom on mobile) to return before confirming. Immediate actions (Summon, Set Support, Activate, Recover, etc.) do not execute until you press "✅ Confirm". For target selection, choose → ✅ Confirm; for EX Summon, nothing is spent until all costs are chosen, and you can go back from the 2nd cost to the 1st or cancel the EX Summon entirely. Deselect a card by tapping it again, tapping empty space, pressing Esc, or "✕ Deselect".',
    '<b>取消选择・确认前返回</b>：选择操作或对象后，可通过画面下方（手机固定在底部）的「← 返回／取消／重新选择」回到确认前。即时操作（登场・设为支援・发动・回复等）在按下「✅ 确定」前不会执行。对象选择为「选择 → ✅ 确定」，EX登场在选完所有代价前不会消耗任何东西，也可从第2个返回第1个重新选择或取消EX登场本身。点击同一张卡、点击空白、按Esc或「✕ 取消选择」可解除卡片选择状态。',
    '<b>取消選擇・確認前返回</b>：選擇操作或對象後，可透過畫面下方（手機固定在底部）的「← 返回／取消／重新選擇」回到確認前。即時操作（登場・設為支援・發動・回復等）在按下「✅ 確定」前不會執行。對象選擇為「選擇 → ✅ 確定」，EX登場在選完所有代價前不會消耗任何東西，也可從第2個返回第1個重新選擇或取消EX登場本身。點擊同一張卡、點擊空白、按Esc或「✕ 取消選擇」可解除卡片選擇狀態。');
  K('guide.b4', '<b>登場</b>：手札のキャラを選び「登場させる」→「✅ 確定する」で、登場カードをレストして場に出ます（1ターン1回・5体まで）。',
    '<b>Summon</b>: Choose a character in hand, tap "Summon" → "✅ Confirm" to rest the Entry Card and put it on the field (once per turn, up to 5).',
    '<b>登场</b>：选择手牌中的角色，点「登场」→「✅ 确定」，将登场卡转为休息并放到场上（每回合1次・最多5个）。',
    '<b>登場</b>：選擇手牌中的角色，點「登場」→「✅ 確定」，將登場卡轉為休息並放到場上（每回合1次・最多5個）。');
  K('guide.b5', '<b>伏せ札（サポート）</b>：忍術を持つキャラは「サポートにセット」で伏せ札にできます。後に「発動」でチャクラを払って忍術を使えます。',
    '<b>Set cards (Support)</b>: Characters with a jutsu can be set face-down with "Set as Support". Later, pay Chakra to use the jutsu with "Activate".',
    '<b>盖卡（支援）</b>：持有忍术的角色可通过「设为支援」盖放。之后可用「发动」支付查克拉来使用忍术。',
    '<b>蓋卡（支援）</b>：持有忍術的角色可透過「設為支援」蓋放。之後可用「發動」支付查克拉來使用忍術。');
  K('guide.b6', '<b>アタック</b>：場のキャラかリーダーを選び「アタック」→ 相手リーダー、またはレスト中の相手キャラをタップ →「✅ これで確定」。「← アタックをやめる」でアタック前に戻れます。最初のターンはアタックできません。出したターンは【速攻】がないとアタックできません。',
    '<b>Attack</b>: Choose a character or the Leader and tap "Attack" → tap the opponent Leader or a rested opponent character → "✅ Confirm". "← Cancel Attack" returns before attacking. You cannot attack on the first turn, and a character summoned this turn cannot attack without Swift.',
    '<b>攻击</b>：选择场上的角色或领袖并点「攻击」→ 点击对手领袖或休息中的对手角色 →「✅ 就选这个」。「← 取消攻击」可回到攻击前。第1回合不能攻击，登场当回合没有【速攻】也不能攻击。',
    '<b>攻擊</b>：選擇場上的角色或領袖並點「攻擊」→ 點擊對手領袖或休息中的對手角色 →「✅ 就選這個」。「← 取消攻擊」可回到攻擊前。第1回合不能攻擊，登場當回合沒有【速攻】也不能攻擊。');
  K('guide.b7', '<b>応答の番</b>：CPUのアタック時に、使えるサポートがあると「応答の番」になります。光っている伏せ札かボタンを選び、「✅ 発動を確定」で発動（または盤面ポップアップの「⚡ 発動」を押して確定）。「← 選び直す」「見送る」も選べます。効果はチェーン解決順（最後に発動したものから）で処理されます。',
    '<b>Response Window</b>: When the CPU attacks and you have a usable Support, a Response Window opens. Choose a highlighted set card or button and tap "✅ Confirm Activate" (or press "⚡ Activate" on the board popup). You can also "← Reselect" or "Pass". Effects resolve in chain order, starting from the last activated.',
    '<b>响应阶段</b>：CPU攻击时，若有可用的支援就会进入「响应阶段」。选择高亮的盖卡或按钮，按「✅ 确认发动」来发动（或点击盘面弹窗的「⚡ 发动」确认）。也可选择「← 重新选择」「跳过」。效果按连锁结算顺序（从最后发动的开始）处理。',
    '<b>回應階段</b>：CPU攻擊時，若有可用的支援就會進入「回應階段」。選擇高亮的蓋卡或按鈕，按「✅ 確認發動」來發動（或點擊盤面彈窗的「⚡ 發動」確認）。也可選擇「← 重新選擇」「跳過」。效果按連鎖結算順序（從最後發動的開始）處理。');
  K('guide.b8', '<b>アタックの解決</b>：リーダーならDMG分LPを減らす。キャラならパワーがHP以上でKO。届かなければ何も起きません。',
    '<b>Attack resolution</b>: Against a Leader, reduce LP by DMG. Against a character, KO it if Power is at least its HP. If it does not reach, nothing happens.',
    '<b>攻击结算</b>：攻击领袖则按DMG减少LP。攻击角色则力量达到HP以上即KO。未达到则什么都不会发生。',
    '<b>攻擊結算</b>：攻擊領袖則按DMG減少LP。攻擊角色則力量達到HP以上即KO。未達到則什麼都不會發生。');
  K('guide.b9', '<b>チャクラと回復</b>：チャクラは使うと裏向き（オレンジの裏）になり自然には戻りません。第2ターン以降、リーダーを選んで「回復」するとリーダーをレストして全チャクラが表向きになります。',
    '<b>Chakra & Recovery</b>: Used Chakra turns face-down (orange back) and does not return on its own. From turn 2 onward, choose the Leader and tap "Recover" to rest the Leader and turn all Chakra face-up.',
    '<b>查克拉与回复</b>：查克拉使用后会翻至背面（橙色背面），不会自然恢复。第2回合起，选择领袖并点「回复」，可将领袖转为休息并使所有查克拉翻至正面。',
    '<b>查克拉與回復</b>：查克拉使用後會翻至背面（橙色背面），不會自然恢復。第2回合起，選擇領袖並點「回復」，可將領袖轉為休息並使所有查克拉翻至正面。');
  K('guide.b10', '<b>EXキャラ</b>：条件を満たすキャラをトラッシュに置くと、手札からEX登場できます。',
    '<b>EX Characters</b>: Trash characters that meet the condition to summon an EX character from your hand.',
    '<b>EX角色</b>：将符合条件的角色置入弃牌区，即可从手牌EX登场。',
    '<b>EX角色</b>：將符合條件的角色置入棄牌區，即可從手牌EX登場。');
  K('guide.h3', '🔘 画面のボタン', '🔘 On-screen Buttons', '🔘 画面按钮', '🔘 畫面按鈕');
  K('guide.k1', '<b>← ホーム</b>：タイトルに戻る　／　<b>☰</b>：メニュー', '<b>← Home</b>: back to title ／ <b>☰</b>: Menu', '<b>← 主页</b>：返回标题　／　<b>☰</b>：菜单', '<b>← 首頁</b>：返回標題　／　<b>☰</b>：選單');
  K('guide.k2', '<b>📷 正面</b>：盤面のカメラ角度を「正面／斜め」に切り替え', '<b>📷 Front</b>: toggle the board camera between Front and Angled', '<b>📷 正面</b>：将盘面视角切换为「正面／斜视」', '<b>📷 正面</b>：將盤面視角切換為「正面／斜視」');
  K('guide.k3', '<b>📖</b>：ルールブック　／　<b>🔊</b>：効果音のON/OFF　／　<b>🎵</b>：BGMのON/OFF　／　<b>⚙</b>：設定（BGM音量・演出速度など）', '<b>📖</b>: Rulebook ／ <b>🔊</b>: Sound effects ON/OFF ／ <b>🎵</b>: BGM ON/OFF ／ <b>⚙</b>: Settings (BGM volume, effect speed, etc.)', '<b>📖</b>：规则书　／　<b>🔊</b>：音效 ON/OFF　／　<b>🎵</b>：BGM ON/OFF　／　<b>⚙</b>：设置（BGM音量・演出速度等）', '<b>📖</b>：規則書　／　<b>🔊</b>：音效 ON/OFF　／　<b>🎵</b>：BGM ON/OFF　／　<b>⚙</b>：設定（BGM音量・演出速度等）');
  K('guide.k4', '<b>ターン終了 →</b>：自分のメインを終えて相手にターンを渡す', '<b>End Turn →</b>: finish your Main phase and pass the turn', '<b>结束回合 →</b>：结束我方主要阶段，将回合交给对手', '<b>結束回合 →</b>：結束我方主要階段，將回合交給對手');
  K('guide.k5', '<b>🔍 拡大</b>：手札を大きく見る　／　<b>↺ やり直し</b>：同じ設定で最初から', '<b>🔍 Zoom</b>: view your hand larger ／ <b>↺ Restart</b>: start over with the same settings', '<b>🔍 放大</b>：放大查看手牌　／　<b>↺ 重新开始</b>：以相同设置从头开始', '<b>🔍 放大</b>：放大查看手牌　／　<b>↺ 重新開始</b>：以相同設定從頭開始');
  K('guide.note', '非公式のファン体験ゲームです。公式公開のSAMPLE画像を使用しています。', 'An unofficial fan experience game. Official public SAMPLE images are used.', '这是非官方的粉丝体验游戏，使用了官方公开的SAMPLE图片。', '這是非官方的粉絲體驗遊戲，使用了官方公開的SAMPLE圖片。');

  /* ================= settings / menu ================= */
  K('set.langTitle', '🌐 言語（Language）', '🌐 Language', '🌐 语言（Language）', '🌐 語言（Language）');
  K('set.langDesc', '表示言語を切り替え（選んだ言語は保存されます）', 'Switch the display language (your choice is saved)', '切换显示语言（所选语言会被保存）', '切換顯示語言（所選語言會被儲存）');
  K('set.seTitle', '🔊 音量（SE）', '🔊 Sound Effects (SE)', '🔊 音量（SE）', '🔊 音量（SE）');
  K('set.seDesc', '操作音・効果音（和太鼓・琴・鈴など和風サウンド／ユーザー操作後に再生）', 'UI sounds and effects (Japanese drums, koto, bells — plays after user interaction)', '操作音・效果音（和太鼓・琴・铃等和风音效／用户操作后播放）', '操作音・效果音（和太鼓・琴・鈴等和風音效／使用者操作後播放）');
  K('set.bgmTitle', '🎵 BGM（対戦中の和風バトル曲）', '🎵 BGM (Japanese-style battle theme)', '🎵 BGM（对战中播放的和风战斗曲）', '🎵 BGM（對戰中播放的和風戰鬥曲）');
  K('set.bgmDesc', '対戦中だけループ再生（ホームに戻るとフェードアウト／ユーザー操作後に再生）', 'Loops only during battle (fades out when returning Home / plays after user interaction)', '仅在对战中循环播放（返回主页时淡出／用户操作后播放）', '僅在對戰中循環播放（返回首頁時淡出／使用者操作後播放）');
  K('set.bgmVolTitle', '🎚️ BGM音量', '🎚️ BGM Volume', '🎚️ BGM音量', '🎚️ BGM音量');
  K('set.bgmVolDesc', '効果音（SE）とは別に調整できます（初期値 70%）', 'Adjust separately from sound effects (default 70%)', '可与音效（SE）分开调节（初始值 70%）', '可與音效（SE）分開調節（初始值 70%）');
  K('set.bgmVolAria', 'BGM音量', 'BGM volume', 'BGM音量', 'BGM音量');
  K('set.cutinTitle', '✨ カットイン演出', '✨ Cut-in Effects', '✨ 切入演出', '✨ 切入演出');
  K('set.cutinDesc', '忍術・割り込み時のフラッシュ／斜め帯・波紋', 'Flash, diagonal band and ripple on jutsu / cut-in', '忍术・切入时的闪光／斜向横幅・波纹', '忍術・切入時的閃光／斜向橫幅・波紋');
  K('set.speedTitle', '⏩ 演出速度', '⏩ Effect Speed', '⏩ 演出速度', '⏩ 演出速度');
  K('set.speedDesc', 'CPUや効果処理の進み方', 'How fast the CPU and effects proceed', 'CPU与效果处理的推进速度', 'CPU與效果處理的推進速度');
  K('set.normal', 'ふつう', 'Normal', '普通', '普通');
  K('set.fast', 'はやい', 'Fast', '快速', '快速');
  K('set.camTitle', '📷 カメラ角度', '📷 Camera Angle', '📷 视角', '📷 視角');
  K('set.camDesc', '盤面の見え方', 'How the board is viewed', '盘面的显示方式', '盤面的顯示方式');
  K('set.front', '正面', 'Front', '正面', '正面');
  K('set.flat', '斜め', 'Angled', '斜视', '斜視');
  K('set.restartTitle', '↺ 最初からやり直す', '↺ Restart from the Beginning', '↺ 从头开始', '↺ 從頭開始');
  K('set.restartDesc', '同じデッキ・同じ先攻後攻で再戦', 'Rematch with the same deck and turn order', '以相同的卡组和先攻后攻再战', '以相同的牌組和先攻後攻再戰');
  K('set.restartBtn', 'やり直し', 'Restart', '重新开始', '重新開始');
  K('set.on', 'ON', 'ON', 'ON', 'ON');
  K('set.off', 'OFF', 'OFF', 'OFF', 'OFF');
  K('set.note', 'ルール：公式の総合ルールは未発表のため、海外体験会の情報をもとにした仮ルールで動作します。非公式のファン体験ゲームです。', 'Rules: official comprehensive rules are unpublished; this runs on provisional rules based on overseas demo event info. An unofficial fan experience game.', '规则：官方综合规则尚未公布，本作采用依据海外体验会信息制定的暂定规则。非官方粉丝体验游戏。', '規則：官方綜合規則尚未公布，本作採用依據海外體驗會資訊制定的暫定規則。非官方粉絲體驗遊戲。');
  K('menu.guide', '📖 操作ガイド', '📖 How to Play', '📖 操作指南', '📖 操作指南');
  K('menu.rules', '📜 ルールブック', '📜 Rulebook', '📜 规则书', '📜 規則書');
  K('menu.settings', '⚙ 設定', '⚙ Settings', '⚙ 设置', '⚙ 設定');
  K('menu.restart', '↺ 同じ設定でやり直す', '↺ Restart with Same Settings', '↺ 以相同设置重新开始', '↺ 以相同設定重新開始');
  K('menu.home', '🏠 タイトルへ戻る（デッキを選び直す）', '🏠 Back to Title (choose deck again)', '🏠 返回标题（重新选择卡组）', '🏠 返回標題（重新選擇牌組）');
  K('confirm.leave', '対戦をやめてタイトルへ戻りますか？', 'Quit the battle and return to the title?', '要放弃对战并返回标题吗？', '要放棄對戰並返回標題嗎？');
  K('confirm.restart', '同じ設定で最初からやり直しますか？', 'Restart from the beginning with the same settings?', '要以相同设置从头重新开始吗？', '要以相同設定從頭重新開始嗎？');
  K('lang.aria', '言語を切り替え', 'Switch language', '切换语言', '切換語言');
  K('lang.label', '言語', 'Language', '语言', '語言');

  /* ================= cards ================= */
  const cards = {
    N_leader: {
      name: 'うずまきナルト', exName: null,
      en: { name: 'Uzumaki Naruto', tags: ['Konoha', 'Team 7', 'Jinchuriki'], lines: [
        'Flip 1 Chakra face-down and choose 1 character. That character gains +3 Power this turn.',
        'From turn 2 onward, rest this card to turn all your Chakra face-up.'
      ] },
      cn: { name: '漩涡鸣人', tags: ['木叶', '第七班', '人柱力'], lines: [
        '将1张查克拉翻至背面，选择1名角色。该角色本回合力量+3。',
        '第2回合起，将此卡转为休息状态，将自己所有查克拉翻至正面。'
      ] },
      tw: { name: '漩渦鳴人', tags: ['木葉', '第七班', '人柱力'], lines: [
        '將1張查克拉翻至背面，選擇1名角色。該角色本回合力量+3。',
        '第2回合起，將此卡轉為休息狀態，將自己的所有查克拉翻至正面。'
      ] }
    },
    shikamaru: {
      name: '奈良シカマル',
      en: { name: 'Nara Shikamaru', tags: ['Konoha', 'Team 10'], sup: 'Shadow Imitation Jutsu', lines: ['', 'Summon this card and stop that attack.'] },
      cn: { name: '奈良鹿丸', tags: ['木叶', '第十班'], sup: '影子模仿术', lines: ['', '将此卡登场，并阻止那次攻击。'] },
      tw: { name: '奈良鹿丸', tags: ['木葉', '第十班'], sup: '影子模仿術', lines: ['', '將此卡登場，並阻止那次攻擊。'] }
    },
    ino: {
      name: '山中いの',
      en: { name: 'Yamanaka Ino', tags: ['Konoha', 'Team 10'], lines: [
        'Once per turn: if you have Nara Shikamaru and Akimichi Choji on your field, Ino, Shikamaru and Choji gain Swift and +5 Power / +1 Damage this turn.'
      ] },
      cn: { name: '山中井野', tags: ['木叶', '第十班'], lines: [
        '每回合1次：若自己的场上有奈良鹿丸和秋道丁次，则井野、鹿丸、丁次在本回合获得「速攻」与力量+5／伤害+1。'
      ] },
      tw: { name: '山中井野', tags: ['木葉', '第十班'], lines: [
        '每回合1次：若自己的場上有奈良鹿丸和秋道丁次，則井野、鹿丸、丁次在本回合獲得「速攻」與力量+5／傷害+1。'
      ] }
    },
    choji: {
      name: '秋道チョウジ',
      en: { name: 'Akimichi Choji', tags: ['Konoha', 'Team 10'], sup: 'Expansion Jutsu', lines: ['', 'Choose 1 character and summon this card. The chosen card\'s Power is doubled this turn.'] },
      cn: { name: '秋道丁次', tags: ['木叶', '第十班'], sup: '倍化术', lines: ['', '选择1名角色，将此卡登场。被选角色本回合力量变为2倍。'] },
      tw: { name: '秋道丁次', tags: ['木葉', '第十班'], sup: '倍化術', lines: ['', '選擇1名角色，將此卡登場。被選角色本回合力量變為2倍。'] }
    },
    naruto: {
      name: 'うずまきナルト',
      en: { name: 'Uzumaki Naruto', tags: ['Konoha', 'Team 7', 'Jinchuriki'], sup: 'Rasengan', lines: ['', 'KO all characters.'] },
      cn: { name: '漩涡鸣人', tags: ['木叶', '第七班', '人柱力'], sup: '螺旋丸', lines: ['', '将所有角色KO。'] },
      tw: { name: '漩渦鳴人', tags: ['木葉', '第七班', '人柱力'], sup: '螺旋丸', lines: ['', '將所有角色KO。'] }
    },
    hinata: {
      name: '日向ヒナタ',
      en: { name: 'Hyuga Hinata', tags: ['Konoha', 'Team 8'], sup: 'Eight Trigrams Vacuum Palm', lines: ['', 'Choose 1 non-EX character and KO it.'] },
      cn: { name: '日向雏田', tags: ['木叶', '第八班'], sup: '八卦空掌', lines: ['', '选择1名EX以外的角色，将其KO。'] },
      tw: { name: '日向雛田', tags: ['木葉', '第八班'], sup: '八卦空掌', lines: ['', '選擇1名EX以外的角色，將其KO。'] }
    },
    kakashi: {
      name: 'はたけカカシ',
      en: { name: 'Hatake Kakashi', tags: ['Konoha', 'Team 7'], sup: 'Raikiri', lines: ['', 'Negate that card. Then lose 1 Life.'] },
      cn: { name: '旗木卡卡西', tags: ['木叶', '第七班'], sup: '雷切', lines: ['', '将那张卡无效化。然后自己的生命减1。'] },
      tw: { name: '旗木卡卡西', tags: ['木葉', '第七班'], sup: '雷切', lines: ['', '將該卡無效化。然後自己的生命減1。'] }
    },
    jiraiya: {
      name: '自来也',
      en: { name: 'Jiraiya', tags: ['Konoha', 'Legendary Sannin'], sup: 'Fire Style: Toad Oil Flame Bullet', lines: ['', 'Choose up to 2 rested characters and KO them.'] },
      cn: { name: '自来也', tags: ['木叶', '传说中的三忍'], sup: '火遁·蛤蟆油炎弹', lines: ['', '最多选择2名休息状态的角色，将其KO。'] },
      tw: { name: '自來也', tags: ['木葉', '傳說中的三忍'], sup: '火遁·蛤蟆油炎彈', lines: ['', '最多選擇2名休息狀態的角色，將其KO。'] }
    },
    minato: {
      name: '波風ミナト',
      en: { name: 'Namikaze Minato', tags: ['Konoha', 'Hokage'], lines: [
        'During your turn, if this card has 10 or more Power, it gains Swift.'
      ] },
      cn: { name: '波风水门', tags: ['木叶', '火影'], lines: [
        '自己的回合中，若此卡力量在10以上，则获得「速攻」。'
      ] },
      tw: { name: '波風水門', tags: ['木葉', '火影'], lines: [
        '自己的回合中，若此卡力量在10以上，則獲得「速攻」。'
      ] }
    },
    bunta: {
      name: 'ガマブン太',
      en: { name: 'Gamabunta', tags: ['Toad', 'Mount Myoboku'], exCond: 'Trash 1 of your characters with 10+ Power', lines: [
        'Cannot be summoned normally.',
        'Trash 1 of your characters with 10+ Power.',
        'Summon 1 non-EX "Uzumaki Naruto", "Jiraiya" or "Namikaze Minato" from your trash.'
      ] },
      cn: { name: '蛤蟆文太', tags: ['蛤蟆', '妙木山'], exCond: '将自己1名力量10以上的角色置入弃牌区', lines: [
        '无法通常登场。',
        '将自己1名力量10以上的角色置入弃牌区。',
        '从弃牌区登场1张EX以外的「漩涡鸣人」「自来也」「波风水门」。'
      ] },
      tw: { name: '蛤蟆文太', tags: ['蛤蟆', '妙木山'], exCond: '將自己1名力量10以上的角色置入棄牌區', lines: [
        '無法通常登場。',
        '將自己1名力量10以上的角色置入棄牌區。',
        '從棄牌區登場1張EX以外的「漩渦鳴人」「自來也」「波風水門」。'
      ] }
    },
    exnaruto: {
      name: 'うずまきナルト', exName: 'うずまきナルト(EX)',
      en: { name: 'Uzumaki Naruto', exName: 'Uzumaki Naruto (EX)', tags: ['Konoha', 'Team 7', 'Jinchuriki'], exCond: 'Trash 1 of your characters and 1 character with 10+ Power', lines: [
        'Cannot be summoned normally.',
        'Trash 1 of your characters and 1 character with 10+ Power.',
        '',
        'Summon up to 1 "Uzumaki Naruto" from your deck or trash with its effect negated.'
      ] },
      cn: { name: '漩涡鸣人', exName: '漩涡鸣人(EX)', tags: ['木叶', '第七班', '人柱力'], exCond: '将自己1名角色和1名力量10以上的角色置入弃牌区', lines: [
        '无法通常登场。',
        '将自己1名角色和1名力量10以上的角色置入弃牌区。',
        '',
        '从卡组或弃牌区最多登场1张「漩涡鸣人」，并使其效果无效。'
      ] },
      tw: { name: '漩渦鳴人', exName: '漩渦鳴人(EX)', tags: ['木葉', '第七班', '人柱力'], exCond: '將自己1名角色和1名力量10以上的角色置入棄牌區', lines: [
        '無法通常登場。',
        '將自己1名角色和1名力量10以上的角色置入棄牌區。',
        '',
        '從牌組或棄牌區最多登場1張「漩渦鳴人」，並使其效果無效。'
      ] }
    },
    S_leader: {
      name: 'うちはサスケ',
      en: { name: 'Uchiha Sasuke', tags: ['Uchiha Clan', 'Taka'], lines: [
        'Once per turn: draw 1 card, then put 1 card from your hand on top of your deck.',
        'From turn 2 onward, rest this card to turn all your Chakra face-up.'
      ] },
      cn: { name: '宇智波佐助', tags: ['宇智波一族', '鹰'], lines: [
        '每回合1次：抽1张卡，然后将1张手牌放到卡组最上方。',
        '第2回合起，将此卡转为休息状态，将自己所有查克拉翻至正面。'
      ] },
      tw: { name: '宇智波佐助', tags: ['宇智波一族', '鷹'], lines: [
        '每回合1次：抽1張卡，然後將1張手牌放到牌組最上方。',
        '第2回合起，將此卡轉為休息狀態，將自己的所有查克拉翻至正面。'
      ] }
    },
    sasuke: {
      name: 'うちはサスケ',
      en: { name: 'Uchiha Sasuke', tags: ['Uchiha Clan'], sup: 'Chidori', lines: ['', 'KO all characters.'] },
      cn: { name: '宇智波佐助', tags: ['宇智波一族'], sup: '千鸟', lines: ['', '将所有角色KO。'] },
      tw: { name: '宇智波佐助', tags: ['宇智波一族'], sup: '千鳥', lines: ['', '將所有角色KO。'] }
    },
    karin: {
      name: '香燐',
      en: { name: 'Karin', tags: ['Taka'], sup: 'Bite Me, Quick!', lines: ['', 'Summon this card and gain 2 Life.'] },
      cn: { name: '香燐', tags: ['鹰'], sup: '快咬我！', lines: ['', '将此卡登场，获得2点生命。'] },
      tw: { name: '香燐', tags: ['鷹'], sup: '快咬我！', lines: ['', '將此卡登場，獲得2點生命。'] }
    },
    suigetsu: {
      name: '鬼灯水月',
      en: { name: 'Hozuki Suigetsu', tags: ['Taka'], sup: 'Hydrification Jutsu', lines: ['', 'Choose 1 character and summon this card. The chosen card is unaffected by the opponent\'s Support effects this turn.'] },
      cn: { name: '鬼灯水月', tags: ['鹰'], sup: '水化之术', lines: ['', '选择1名角色，将此卡登场。被选角色本回合不受对手的支援效果影响。'] },
      tw: { name: '鬼燈水月', tags: ['鷹'], sup: '水化之術', lines: ['', '選擇1名角色，將此卡登場。被選角色本回合不受對手的支援效果影響。'] }
    },
    jugo: {
      name: '重吾',
      en: { name: 'Jugo', tags: ['Taka'], lines: [
        'Reveal the top card of your deck. If it is a non-EX character named "Uchiha Sasuke" or with the "Taka" tag, summon it.'
      ] },
      cn: { name: '重吾', tags: ['鹰'], lines: [
        '公开卡组最上方的卡，若为「宇智波佐助」或「鹰」的EX以外角色，则将其登场。'
      ] },
      tw: { name: '重吾', tags: ['鷹'], lines: [
        '公開牌組最上方的卡，若為「宇智波佐助」或「鷹」的EX以外角色，則將其登場。'
      ] }
    },
    itachi: {
      name: 'うちはイタチ',
      en: { name: 'Uchiha Itachi', tags: ['Uchiha Clan', 'Akatsuki'], lines: [
        'Choose 1 leader or character. Reveal the top card of your deck; if it has the "Uchiha Clan" tag, the chosen card cannot attack during the opponent\'s next turn.'
      ] },
      cn: { name: '宇智波鼬', tags: ['宇智波一族', '晓'], lines: [
        '选择1名领袖或角色。公开卡组最上方的卡，若为「宇智波一族」，则被选卡在对手的下个回合中无法攻击。'
      ] },
      tw: { name: '宇智波鼬', tags: ['宇智波一族', '曉'], lines: [
        '選擇1名領袖或角色。公開牌組最上方的卡，若為「宇智波一族」，則被選卡在對手的下個回合中無法攻擊。'
      ] }
    },
    shisui: {
      name: 'うちはシスイ',
      en: { name: 'Uchiha Shisui', tags: ['Uchiha Clan', 'Konoha'], sup: 'Kotoamatsukami', lines: ['', 'Negate that card. Then, from this turn until the end phase of your next turn, you cannot turn your Chakra face-up.'] },
      cn: { name: '宇智波止水', tags: ['宇智波一族', '木叶'], sup: '别天神', lines: ['', '将那张卡无效化。然后，从本回合起直到自己下个回合的结束阶段，自己不能将查克拉翻至正面。'] },
      tw: { name: '宇智波止水', tags: ['宇智波一族', '木葉'], sup: '別天神', lines: ['', '將該卡無效化。然後，從本回合起直到自己下個回合的結束階段，自己不能將查克拉翻至正面。'] }
    },
    orochimaru: {
      name: '大蛇丸',
      en: { name: 'Orochimaru', tags: ['Legendary Sannin', 'Otogakure'], sup: 'Hidden Shadow Snake Hands', lines: ['', 'Choose up to 2 rested characters and KO them.'] },
      cn: { name: '大蛇丸', tags: ['传说中的三忍', '音隐'], sup: '潜影蛇手', lines: ['', '最多选择2名休息状态的角色，将其KO。'] },
      tw: { name: '大蛇丸', tags: ['傳說中的三忍', '音隱'], sup: '潛影蛇手', lines: ['', '最多選擇2名休息狀態的角色，將其KO。'] }
    },
    sakura: {
      name: '春野サクラ',
      en: { name: 'Haruno Sakura', tags: ['Konoha', 'Team 7'], sup: 'Shannaro!!', lines: ['', 'Choose 1 character and return it to its owner\'s hand.'] },
      cn: { name: '春野樱', tags: ['木叶', '第七班'], sup: '笨蛋!!', lines: ['', '选择1名角色，返回持有者的手牌。'] },
      tw: { name: '春野櫻', tags: ['木葉', '第七班'], sup: '混帳!!', lines: ['', '選擇1名角色，返回持有者的手牌。'] }
    },
    exsasuke: {
      name: 'うちはサスケ', exName: 'うちはサスケ(EX)',
      en: { name: 'Uchiha Sasuke', exName: 'Uchiha Sasuke (EX)', tags: ['Uchiha Clan', 'Taka'], exCond: 'Trash 1 of your characters and 1 "Taka" character', lines: [
        'Cannot be summoned normally.',
        'Trash 1 of your characters and 1 "Taka" character.',
        '',
        'Choose the opponent\'s leader or 1 character; that card cannot attack until the end of the opponent\'s next turn.'
      ] },
      cn: { name: '宇智波佐助', exName: '宇智波佐助(EX)', tags: ['宇智波一族', '鹰'], exCond: '将自己1名角色和1名「鹰」角色置入弃牌区', lines: [
        '无法通常登场。',
        '将自己1名角色和1名「鹰」角色置入弃牌区。',
        '',
        '选择对手的领袖或1名角色，该卡直到对手下个回合结束时无法攻击。'
      ] },
      tw: { name: '宇智波佐助', exName: '宇智波佐助(EX)', tags: ['宇智波一族', '鷹'], exCond: '將自己1名角色和1名「鷹」角色置入棄牌區', lines: [
        '無法通常登場。',
        '將自己1名角色和1名「鷹」角色置入棄牌區。',
        '',
        '選擇對手的領袖或1名角色，該卡直到對手下個回合結束時無法攻擊。'
      ] }
    },
    manda: {
      name: 'マンダ',
      en: { name: 'Manda', tags: ['Snake'], exCond: 'Trash 1 of your characters', lines: [
        'Cannot be summoned normally.',
        'Trash 1 of your characters.',
        'Reveal the top card of your deck. If it is a non-EX character, summon it.'
      ] },
      cn: { name: '万蛇', tags: ['蛇'], exCond: '将自己1名角色置入弃牌区', lines: [
        '无法通常登场。',
        '将自己1名角色置入弃牌区。',
        '公开卡组最上方的卡，若为EX以外的角色，则将其登场。'
      ] },
      tw: { name: '萬蛇', tags: ['蛇'], exCond: '將自己1名角色置入棄牌區', lines: [
        '無法通常登場。',
        '將自己1名角色置入棄牌區。',
        '公開牌組最上方的卡，若為EX以外的角色，則將其登場。'
      ] }
    }
  };

  /* build runtime card loc keyed by language code */
  const cardLocs = {};
  Object.keys(cards).forEach(id => {
    const c = cards[id];
    const base = { name: c.name, exName: c.exName || null };
    const out = { ja: { name: c.name, exName: c.exName || null } };
    ['en', 'cn', 'tw'].forEach(l => {
      out[l] = Object.assign({}, base, c[l]);
    });
    cardLocs[id] = out;
  });

  const timing = {
    oppAttack: { ja: '相手のアタック時', en: 'Opponent Attack', cn: '对手攻击时', tw: '對手攻擊時' },
    quick: { ja: 'クイック', en: 'Quick', cn: '快速', tw: '快速' },
    myMain: { ja: '自分のメイン中', en: 'Your Main Phase', cn: '我方主要阶段', tw: '我方主要階段' },
    onSupport: { ja: 'サポートの発動時', en: 'Support Activation', cn: '支援发动时', tw: '支援發動時' }
  };
  const types = {
    leader: { ja: 'リーダー', en: 'Leader', cn: '领袖', tw: '領袖' },
    char: { ja: 'キャラクター', en: 'Character', cn: '角色', tw: '角色' },
    ex: { ja: 'EXキャラクター', en: 'EX Character', cn: 'EX角色', tw: 'EX角色' }
  };
  const decks = {
    N: { ja: 'ナルトデッキ', en: 'Naruto Deck', cn: '鸣人卡组', tw: '鳴人牌組' },
    S: { ja: 'サスケデッキ', en: 'Sasuke Deck', cn: '佐助卡组', tw: '佐助牌組' }
  };
  const deckColors = {
    N: { ja: '赤', en: 'Red', cn: '红', tw: '紅' },
    S: { ja: '青', en: 'Blue', cn: '蓝', tw: '藍' }
  };
  const deckCatches = {
    N: { ja: 'パワー10を作って、EXで一気に攻める', en: 'Build up to 10 Power, then finish with EX', cn: '做出力量10，用EX一举进攻', tw: '做出力量10，用EX一舉進攻' },
    S: { ja: '相手のアタックを受け止め、EXで返す', en: "Catch the opponent's attacks and strike back with EX", cn: '挡住对手的攻击，用EX反击', tw: '擋住對手的攻擊，用EX反擊' }
  };
  const tags = {
    '木ノ葉': { ja: '木ノ葉', en: 'Konoha', cn: '木叶', tw: '木葉' },
    '第七班': { ja: '第七班', en: 'Team 7', cn: '第七班', tw: '第七班' },
    '人柱力': { ja: '人柱力', en: 'Jinchuriki', cn: '人柱力', tw: '人柱力' },
    '第十班': { ja: '第十班', en: 'Team 10', cn: '第十班', tw: '第十班' },
    '第八班': { ja: '第八班', en: 'Team 8', cn: '第八班', tw: '第八班' },
    '伝説の三忍': { ja: '伝説の三忍', en: 'Legendary Sannin', cn: '传说中的三忍', tw: '傳說中的三忍' },
    '火影': { ja: '火影', en: 'Hokage', cn: '火影', tw: '火影' },
    '蝦蟇': { ja: '蝦蟇', en: 'Toad', cn: '蛤蟆', tw: '蛤蟆' },
    '妙木山': { ja: '妙木山', en: 'Mount Myoboku', cn: '妙木山', tw: '妙木山' },
    'うちは一族': { ja: 'うちは一族', en: 'Uchiha Clan', cn: '宇智波一族', tw: '宇智波一族' },
    '鷹': { ja: '鷹', en: 'Taka', cn: '鹰', tw: '鷹' },
    '蛇': { ja: '蛇', en: 'Snake', cn: '蛇', tw: '蛇' },
    '音隠れ': { ja: '音隠れ', en: 'Otogakure', cn: '音隐', tw: '音隱' },
    '暁': { ja: '暁', en: 'Akatsuki', cn: '晓', tw: '曉' }
  };

  const rules = {
    ja: [
      ['勝ち方', '相手リーダーのLP（初期15）を0にすると勝利。'],
      ['準備', 'デッキ30枚（各カード3枚）・チャクラ5枚・登場カード1枚・手札5枚で開始。後攻プレイヤーのLPは+2の17。'],
      ['引き直し', '対戦開始時（初期手札5枚の配布直後）、先攻・後攻とも1回だけ、5枚まとめて山札に戻してシャッフルし、引き直せる。'],
      ['ターンの流れ', 'リフレッシュ（レストを戻す）→ ドロー（最初のターンは1枚、以降2枚）→ メイン → エンド（HP全回復・効果の終了）。'],
      ['登場', '登場カードをレストして手札のキャラ1枚を登場させる（1ターン1回・場は5枠まで）。'],
      ['サポート', '忍術を持つキャラは裏向きでサポート枠（5枠）にセットできる。チャクラを裏向きにして発動。'],
      ['クイック', 'クイックを持つ忍術は、自分のメイン中や相手のアタック時に応答して発動できる。'],
      ['チェーン', 'アタックや効果の発動に応答して効果を重ねられる。解決順は最後に発動した効果から（逆順）。'],
      ['アタック', '自分の最初のターンはアタック不可。出したターンは【速攻】がないとアタック不可。アタックするとレストになる。効果で「アタックできない」となったカードは、指定されたターンの終了までアタックできない。'],
      ['アタックの相手', '相手リーダーか、相手のレスト状態のキャラ。リーダーならDMG分LPを減らす。キャラならパワーがHP以上でKO。'],
      ['チャクラ', '使ったチャクラは自然に戻らない。第2ターン以降、リーダーをレストにすると全チャクラが表向きになる【回復】。'],
      ['EX', '通常の登場はできない。登場条件を満たすキャラをトラッシュに置いて登場させる。うちはサスケ(EX)は登場時に相手のリーダーかキャラ1体を選び、次の相手ターン終了時までアタック不可にする。']
    ],
    en: [
      ['Win Condition', "Reduce the opponent Leader's LP (starting at 15) to 0 to win."],
      ['Setup', 'Start with a 30-card deck (3 of each card), 5 Chakra, 1 Entry card and a 5-card hand. The second player starts with LP 17 (+2).'],
      ['Redraw', 'At the start of the match (right after the 5-card opening hand), both players may once return all 5 cards to the deck, shuffle and redraw.'],
      ['Turn Flow', 'Refresh (unrest all) → Draw (1 card on the first turn, 2 afterwards) → Main → End (HP fully restored, effects end).'],
      ['Summon', 'Rest the Entry card to summon 1 character from your hand (once per turn, up to 5 field slots).'],
      ['Support', 'Characters with a jutsu can be set face-down in a Support slot (5 slots). Flip Chakra face-down to activate.'],
      ['Quick', 'A jutsu with Quick can be activated in response during your Main phase or the opponent\'s attack.'],
      ['Chain', 'Effects can be stacked in response to an attack or effect. Effects resolve starting from the last one activated (reverse order).'],
      ['Attack', 'You cannot attack on your first turn. A character summoned this turn cannot attack without Swift. Attacking rests the card. A card that "cannot attack" via an effect cannot attack until the end of the specified turn.'],
      ['Attack Target', "The opponent's Leader or a rested opponent character. Against a Leader, reduce LP by DMG. Against a character, KO it if Power is at least HP."],
      ['Chakra', 'Spent Chakra does not return by itself. From turn 2 onward, rest the Leader to turn all Chakra face-up [Recover].'],
      ['EX', 'Cannot be summoned normally. Trash characters that meet the summon condition to summon it. Uchiha Sasuke (EX) chooses the opponent\'s leader or 1 character on summon and makes it unable to attack until the end of the opponent\'s next turn.']
    ],
    cn: [
      ['胜利条件', '将对手领袖的LP（初始15）降为0即获胜。'],
      ['准备', '以卡组30张（每种卡3张）・查克拉5张・登场卡1张・手牌5张开始。后攻玩家的LP+2为17。'],
      ['重抽', '对战开始时（起手5张发完后），先攻・后攻均可使用1次，将5张一起放回卡组洗牌后重新抽取。'],
      ['回合流程', '重置（解除休息）→ 抽卡（第1回合抽1张，之后抽2张）→ 主要阶段 → 结束（HP全部回复・效果结束）。'],
      ['登场', '将登场卡转为休息，从手牌登场1名角色（每回合1次・场上最多5个）。'],
      ['支援', '持有忍术的角色可背面朝上设置到支援区（5个）。将查克拉翻至背面来发动。'],
      ['快速', '拥有快速效果的忍术，可在自己的主要阶段或对手攻击时响应发动。'],
      ['连锁', '可响应攻击或效果发动来叠加效果。结算顺序从最后发动的效果开始（倒序）。'],
      ['攻击', '自己的第1回合无法攻击。登场当回合没有【速攻】无法攻击。攻击后卡牌变为休息。因效果「无法攻击」的卡，在指定回合结束前无法攻击。'],
      ['攻击对象', '对手领袖或休息中的对手角色。攻击领袖按DMG减少LP。攻击角色时力量达到HP以上即KO。'],
      ['查克拉', '使用过的查克拉不会自然恢复。第2回合起，将领袖转为休息可使所有查克拉翻至正面【回复】。'],
      ['EX', '无法通常登场。将满足登场条件的角色置入弃牌区来登场。宇智波佐助(EX)登场时选择对手的领袖或1名角色，使其直到对手下个回合结束无法攻击。']
    ],
    tw: [
      ['勝利條件', '將對手領袖的LP（初始15）降為0即獲勝。'],
      ['準備', '以牌組30張（每種卡3張）・查克拉5張・登場卡1張・手牌5張開始。後攻玩家的LP+2為17。'],
      ['重抽', '對戰開始時（起手5張發完後），先攻・後攻均可使用1次，將5張一起放回牌組洗牌後重新抽取。'],
      ['回合流程', '重置（解除休息）→ 抽卡（第1回合抽1張，之後抽2張）→ 主要階段 → 結束（HP全部回復・效果結束）。'],
      ['登場', '將登場卡轉為休息，從手牌登場1名角色（每回合1次・場上最多5個）。'],
      ['支援', '持有忍術的角色可背面朝上設置到支援區（5個）。將查克拉翻至背面來發動。'],
      ['快速', '擁有快速效果的忍術，可在自己的主要階段或對手攻擊時回應發動。'],
      ['連鎖', '可回應攻擊或效果發動來疊加效果。結算順序從最後發動的效果開始（倒序）。'],
      ['攻擊', '自己的第1回合無法攻擊。登場當回合沒有【速攻】無法攻擊。攻擊後卡牌變為休息。因效果「無法攻擊」的卡，在指定回合結束前無法攻擊。'],
      ['攻擊對象', '對手領袖或休息中的對手角色。攻擊領袖按DMG減少LP。攻擊角色時力量達到HP以上即KO。'],
      ['查克拉', '使用過的查克拉不會自然恢復。第2回合起，將領袖轉為休息可使所有查克拉翻至正面【回復】。'],
      ['EX', '無法通常登場。將滿足登場條件的角色置入棄牌區來登場。宇智波佐助(EX)登場時選擇對手的領袖或1名角色，使其直到對手下個回合結束無法攻擊。']
    ]
  };

  global.NC_I18N = {
    dict: dict,
    cards: cardLocs,
    timing: timing,
    types: types,
    decks: decks,
    deckColors: deckColors,
    deckCatches: deckCatches,
    tags: tags,
    rules: rules
  };
})(window);
