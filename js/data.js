/* ============================================================
   NARUTO カードゲーム 体験ファンGAME — カードデータ
   出典: NARUTO速報「海外体験会のデモデッキ全22種」/ 公式サイト公開 SAMPLE 画像
   非公式のファン制作です。
   ============================================================ */
(function (global) {
  'use strict';

  const IMG = 'assets/cards/';

  // sup.t : oppAttack = 相手のアタック時 / quick = クイック / myMain = 自分のメイン中 / onSupport = サポートの発動時
  const CARDS = {
    /* ============ ナルトデッキ（赤） ============ */
    N_leader: {
      id: 'N_leader', no: 'N-001', deck: 'N', type: 'leader', name: 'うずまきナルト', kana: 'うずまきなると',
      img: 'leader_naruto.webp', dmg: 1, pow: 3, life: 15, tags: ['木ノ葉', '第七班', '人柱力'],
      lines: [
        { k: '起動メイン', t: 'チャクラ1枚を裏向きにし、キャラ1枚を選ぶ。そのキャラはこのターン中、パワー+3。' },
        { k: '回復', t: '第2ターン以降、このカードをレストにし、チャクラをすべて表向きにする。' }
      ]
    },
    shikamaru: {
      id: 'shikamaru', no: 'N-008', deck: 'N', type: 'char', name: '奈良シカマル', kana: 'ならしかまる',
      img: 'shikamaru.webp', dmg: 1, pow: 6, hp: 4, tags: ['木ノ葉', '第十班'],
      sup: { n: '影真似の術', c: 1, t: 'oppAttack', self: true },
      lines: [
        { k: 'サポート', sup: '影真似の術', c: 1 },
        { k: '相手のアタック時', t: 'このカードを登場させ、そのアタックを止める。' }
      ]
    },
    ino: {
      id: 'ino', no: 'N-011', deck: 'N', type: 'char', name: '山中いの', kana: 'やまなかいの',
      img: 'ino.webp', dmg: 2, pow: 5, hp: 8, tags: ['木ノ葉', '第十班'],
      lines: [
        { k: '起動メイン', t: 'ターン1回：自分の場に奈良シカマルと秋道チョウジがいるなら、いの・シカマル・チョウジはこのターン中、「速攻」とパワー+5／ダメージ+1を得る。' }
      ]
    },
    choji: {
      id: 'choji', no: '', deck: 'N', type: 'char', name: '秋道チョウジ', kana: 'あきみちちょうじ',
      img: 'choji.webp', dmg: 1, pow: 7, hp: 3, tags: ['木ノ葉', '第十班'],
      sup: { n: '倍化の術', c: 1, t: 'quick', self: true },
      lines: [
        { k: 'サポート', sup: '倍化の術', c: 1, quick: true },
        { k: 'クイック', t: 'キャラ1枚を選び、このカードを登場させる。選んだカードのパワーはこのターン中2倍。' }
      ]
    },
    naruto: {
      id: 'naruto', no: 'N-004', deck: 'N', type: 'char', name: 'うずまきナルト', kana: 'うずまきなると',
      img: 'naruto.webp', dmg: 1, pow: 5, hp: 4, tags: ['木ノ葉', '第七班', '人柱力'],
      sup: { n: '螺旋丸', c: 2, t: 'myMain' },
      lines: [
        { k: 'サポート', sup: '螺旋丸', c: 2 },
        { k: '自分のメイン中', t: 'キャラすべてをKOする。' }
      ]
    },
    hinata: {
      id: 'hinata', no: '', deck: 'N', type: 'char', name: '日向ヒナタ', kana: 'ひゅうがひなた',
      img: 'hinata.webp', dmg: 1, pow: 5, hp: 5, tags: ['木ノ葉', '第八班'],
      sup: { n: '八卦空掌', c: 1, t: 'oppAttack' },
      lines: [
        { k: 'サポート', sup: '八卦空掌', c: 1 },
        { k: '相手のアタック時', t: 'EX以外のキャラ1枚を選び、KOする。' }
      ]
    },
    kakashi: {
      id: 'kakashi', no: 'K-039', deck: 'N', type: 'char', name: 'はたけカカシ', kana: 'はたけかかし',
      img: 'kakashi.webp', dmg: 1, pow: 7, hp: 4, tags: ['木ノ葉', '第七班'],
      sup: { n: '雷切', c: 1, t: 'onSupport' },
      lines: [
        { k: 'サポート', sup: '雷切', c: 1 },
        { k: 'サポートの発動時', t: 'そのカードを無効にする。その後、自分のライフを1減らす。' }
      ]
    },
    jiraiya: {
      id: 'jiraiya', no: 'N-006', deck: 'N', type: 'char', name: '自来也', kana: 'じらいや',
      img: 'jiraiya.webp', dmg: 1, pow: 7, hp: 4, tags: ['木ノ葉', '伝説の三忍'],
      sup: { n: '火遁・蝦蟇油炎弾', c: 2, t: 'oppAttack' },
      lines: [
        { k: 'サポート', sup: '火遁・蝦蟇油炎弾', c: 2 },
        { k: '相手のアタック時', t: 'レスト状態のキャラを2枚まで選び、KOする。' }
      ]
    },
    minato: {
      id: 'minato', no: 'N-007', deck: 'N', type: 'char', name: '波風ミナト', kana: 'なみかぜみなと',
      img: 'minato.webp', dmg: 2, pow: 8, hp: 8, tags: ['木ノ葉', '火影'],
      lines: [
        { k: '常時', t: '自分のターン中、このカードのパワーが10以上なら「速攻」を得る。' }
      ]
    },
    bunta: {
      id: 'bunta', no: 'N-005', deck: 'N', type: 'ex', name: 'ガマブン太', kana: 'がまぶんた',
      img: 'gamabunta.webp', dmg: 2, pow: 10, hp: 8, tags: ['蝦蟇', '妙木山'],
      ex: { cond: '自分のパワー10以上のキャラ1枚をトラッシュに置く', need: ['pow10'] },
      lines: [
        { k: '常時', t: '通常の登場はできない。' },
        { k: '登場条件', t: '自分のパワー10以上のキャラ1枚をトラッシュに置く。' },
        { k: '登場時', t: 'トラッシュから、EX以外の「うずまきナルト」「自来也」「波風ミナト」を1枚登場させる。' }
      ]
    },
    exnaruto: {
      id: 'exnaruto', no: '', deck: 'N', type: 'ex', name: 'うずまきナルト', exName: 'うずまきナルト(EX)', kana: 'うずまきなるとEX',
      img: 'naruto_ex.webp', dmg: 3, pow: 11, hp: 10, rush: true, tags: ['木ノ葉', '第七班', '人柱力'],
      ex: { cond: '自分のキャラ1枚と、パワー10以上のキャラ1枚をトラッシュに置く', need: ['char', 'pow10'] },
      lines: [
        { k: '常時', t: '通常の登場はできない。' },
        { k: '登場条件', t: '自分のキャラ1枚と、パワー10以上のキャラ1枚をトラッシュに置く。' },
        { k: '速攻' },
        { k: '登場時', t: 'デッキかトラッシュから「うずまきナルト」を1枚まで、効果を無効にして登場させる。' }
      ]
    },

    /* ============ サスケデッキ（青） ============ */
    S_leader: {
      id: 'S_leader', no: 'N-012', deck: 'S', type: 'leader', name: 'うちはサスケ', kana: 'うちはさすけ',
      img: 'leader_sasuke.webp', dmg: 1, pow: 3, life: 15, tags: ['うちは一族', '鷹'],
      lines: [
        { k: '起動メイン', t: 'ターン1回：カードを1枚引き、手札1枚をデッキの上に置く。' },
        { k: '回復', t: '第2ターン以降、このカードをレストにし、チャクラをすべて表向きにする。' }
      ]
    },
    sasuke: {
      id: 'sasuke', no: 'N-015', deck: 'S', type: 'char', name: 'うちはサスケ', kana: 'うちはさすけ',
      img: 'sasuke.webp', dmg: 1, pow: 4, hp: 5, tags: ['うちは一族'],
      sup: { n: '千鳥', c: 2, t: 'myMain' },
      lines: [
        { k: 'サポート', sup: '千鳥', c: 2 },
        { k: '自分のメイン中', t: 'キャラすべてをKOする。' }
      ]
    },
    karin: {
      id: 'karin', no: 'N-010', deck: 'S', type: 'char', name: '香燐', kana: 'かりん',
      img: 'karin.webp', dmg: 1, pow: 4, hp: 6, tags: ['鷹'],
      sup: { n: '早く噛んで！', c: 1, t: 'oppAttack', self: true },
      lines: [
        { k: 'サポート', sup: '早く噛んで！', c: 1 },
        { k: '相手のアタック時', t: 'このカードを登場させ、ライフを2得る。' }
      ]
    },
    suigetsu: {
      id: 'suigetsu', no: 'N-021', deck: 'S', type: 'char', name: '鬼灯水月', kana: 'ほおずきすいげつ',
      img: 'suigetsu.webp', dmg: 1, pow: 5, hp: 5, tags: ['鷹'],
      sup: { n: '水化の術', c: 1, t: 'quick', self: true },
      lines: [
        { k: 'サポート', sup: '水化の術', c: 1, quick: true },
        { k: 'クイック', t: 'キャラ1枚を選び、このカードを登場させる。選んだカードはこのターン中、相手のサポート効果を受けない。' }
      ]
    },
    jugo: {
      id: 'jugo', no: 'N-019', deck: 'S', type: 'char', name: '重吾', kana: 'じゅうご',
      img: 'jugo.webp', dmg: 2, pow: 9, hp: 7, tags: ['鷹'],
      lines: [
        { k: 'アタック時', t: 'デッキの一番上を公開し、それが「うちはサスケ」か「鷹」のEX以外のキャラなら登場させる。' }
      ]
    },
    itachi: {
      id: 'itachi', no: 'N-013', deck: 'S', type: 'char', name: 'うちはイタチ', kana: 'うちはいたち',
      img: 'itachi.webp', dmg: 2, pow: 8, hp: 8, tags: ['うちは一族', '暁'],
      lines: [
        { k: '登場時', t: 'リーダーかキャラ1枚を選ぶ。デッキの一番上を公開し、それが「うちは一族」なら、選んだカードは相手の次のターン中アタックできない。' }
      ]
    },
    shisui: {
      id: 'shisui', no: 'N-016', deck: 'S', type: 'char', name: 'うちはシスイ', kana: 'うちはしすい',
      img: 'shisui.webp', dmg: 1, pow: 5, hp: 6, tags: ['うちは一族', '木ノ葉'],
      sup: { n: '別天神', c: 1, t: 'onSupport' },
      lines: [
        { k: 'サポート', sup: '別天神', c: 1 },
        { k: 'サポートの発動時', t: 'そのカードを無効にする。その後、このターンから次の自分のターンのエンドフェイズまで、自分はチャクラを表向きにできない。' }
      ]
    },
    orochimaru: {
      id: 'orochimaru', no: '', deck: 'S', type: 'char', name: '大蛇丸', kana: 'おろちまる',
      img: 'orochimaru.webp', dmg: 1, pow: 4, hp: 7, tags: ['伝説の三忍', '音隠れ'],
      sup: { n: '潜影蛇手', c: 2, t: 'oppAttack' },
      lines: [
        { k: 'サポート', sup: '潜影蛇手', c: 2 },
        { k: '相手のアタック時', t: 'レスト状態のキャラを2枚まで選び、KOする。' }
      ]
    },
    sakura: {
      id: 'sakura', no: 'N-020', deck: 'S', type: 'char', name: '春野サクラ', kana: 'はるのさくら',
      img: 'sakura.webp', dmg: 2, pow: 6, hp: 4, tags: ['木ノ葉', '第七班'],
      sup: { n: 'しゃーんなろー!!', c: 1, t: 'oppAttack' },
      lines: [
        { k: 'サポート', sup: 'しゃーんなろー!!', c: 1 },
        { k: '相手のアタック時', t: 'キャラ1枚を選び、持ち主の手札に戻す。' }
      ]
    },
    exsasuke: {
      id: 'exsasuke', no: 'N-014', deck: 'S', type: 'ex', name: 'うちはサスケ', exName: 'うちはサスケ(EX)', kana: 'うちはさすけEX',
      img: 'sasuke_ex.webp', dmg: 3, pow: 10, hp: 11, rush: true, tags: ['うちは一族', '鷹'],
      ex: { cond: '自分のキャラ1枚と「鷹」のキャラ1枚をトラッシュに置く', need: ['char', 'taka'] },
      lines: [
        { k: '常時', t: '通常の登場はできない。' },
        { k: '登場条件', t: '自分のキャラ1枚と「鷹」のキャラ1枚をトラッシュに置く。' },
        { k: '速攻' },
        { k: '登場時', t: '相手のリーダーかキャラ1体を選び、次の相手ターン終了時まで、そのカードはアタックできない。' }
      ]
    },
    manda: {
      id: 'manda', no: 'N-022', deck: 'S', type: 'ex', name: 'マンダ', kana: 'まんだ',
      img: 'manda.webp', dmg: 2, pow: 8, hp: 10, tags: ['蛇'],
      ex: { cond: '自分のキャラ1枚をトラッシュに置く', need: ['char'] },
      lines: [
        { k: '常時', t: '通常の登場はできない。' },
        { k: '登場条件', t: '自分のキャラ1枚をトラッシュに置く。' },
        { k: '登場時', t: 'デッキの一番上を公開し、それがEX以外のキャラなら登場させる。' }
      ]
    }
  };

  const DECKS = {
    N: {
      key: 'N', name: 'ナルトデッキ', color: '赤', leader: 'N_leader',
      catch: 'パワー10を作って、EXで一気に攻める',
      list: ['shikamaru', 'ino', 'choji', 'naruto', 'hinata', 'kakashi', 'jiraiya', 'minato', 'bunta', 'exnaruto'],
      chakraImg: 'chakra_n.webp'
    },
    S: {
      key: 'S', name: 'サスケデッキ', color: '青', leader: 'S_leader',
      catch: '相手のアタックを受け止め、EXで返す',
      list: ['sasuke', 'karin', 'suigetsu', 'jugo', 'itachi', 'shisui', 'orochimaru', 'sakura', 'exsasuke', 'manda'],
      chakraImg: 'chakra_s.webp'
    }
  };

  const TIMING_LABEL = {
    oppAttack: '相手のアタック時',
    quick: 'クイック',
    myMain: '自分のメイン中',
    onSupport: 'サポートの発動時'
  };

  const TYPE_LABEL = { leader: 'リーダー', char: 'キャラクター', ex: 'EXキャラクター' };

  global.NC = global.NC || {};
  global.NC.CARDS = CARDS;
  global.NC.DECKS = DECKS;
  global.NC.IMG = IMG;
  global.NC.TIMING_LABEL = TIMING_LABEL;
  global.NC.TYPE_LABEL = TYPE_LABEL;
  global.NC.SUPPORT_IMG = {
    chakraBack: 'back_orange.webp',
    cardBack: 'back_black.webp',
    entry: 'entry_n.webp'
  };
  global.NC.rulesText = [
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
  ];
})(window);
