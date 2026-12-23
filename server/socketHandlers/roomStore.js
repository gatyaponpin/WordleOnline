// WordleBattle のルーム状態をメモリ上で管理する。
// ルームは最大 2 人（ホスト・ゲスト）で、1 試合ずつ進行する。

const rooms = new Map();

// 紛らわしい文字（0/O, 1/I）を除いた 4 文字の大文字英数コード
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 4;
const WORD_MAX_LEN = 5;
const WORD_MIN_LEN = 1;
const NAME_MAX_LEN = 20;
const THEME_MAX_LEN = 30;

// ひらがな→カタカナ（U+3041〜U+3096 を +0x60 シフト）正規化。
// 比較時のみ用いる。表示はユーザー入力のまま。
function normKana(s) {
  return [...s]
    .map((ch) => {
      const code = ch.codePointAt(0);
      if (code >= 0x3041 && code <= 0x3096) return String.fromCodePoint(code + 0x60);
      return ch;
    })
    .join('');
}

function generateRoomCode() {
  // 衝突したら引き直す。コード空間（32^4 = 約100万）が十分広いので実質 1 回
  for (let attempt = 0; attempt < 10; attempt++) {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  throw new Error('ルームコード生成に失敗');
}

function makePlayer(id, name) {
  return { id, name, word: null, reveal: null, ready: false };
}

function createRoom(hostId, hostName) {
  const id = generateRoomCode();
  const room = {
    id,
    hostId,
    state: 'waiting', // waiting | theme | word | playing | finished
    theme: null,
    players: { [hostId]: makePlayer(hostId, hostName) },
    order: [hostId],
    turnIndex: 0,
    picks: [],
    loserId: null,
    winnerId: null,
    endReason: null, // 'normal' | 'draw' | 'disconnect'
    rematchVotes: new Set(),
  };
  rooms.set(id, room);
  return room;
}

function joinRoom(roomId, playerId, name) {
  const room = rooms.get(roomId);
  if (!room) return { error: 'ルームが見つかりません' };
  if (Object.keys(room.players).length >= 2) return { error: 'ルームが満員です' };
  if (room.state !== 'waiting') return { error: 'このルームは既に開始されています' };

  room.players[playerId] = makePlayer(playerId, name);
  room.order.push(playerId);
  room.state = 'theme';
  return { room };
}

function getRoomByPlayer(playerId) {
  for (const room of rooms.values()) {
    if (room.players[playerId]) return room;
  }
  return null;
}

function removePlayer(playerId) {
  const room = getRoomByPlayer(playerId);
  if (!room) return null;

  delete room.players[playerId];
  room.order = room.order.filter((id) => id !== playerId);

  if (room.order.length === 0) {
    rooms.delete(room.id);
    return null;
  }

  // 対戦中に抜けたら、残った側の勝ちで即終了
  if (room.state === 'playing' || room.state === 'word' || room.state === 'theme') {
    room.state = 'finished';
    room.endReason = 'disconnect';
    room.winnerId = room.order[0];
    room.loserId = playerId;
    return room;
  }

  // すでに finished の場合はホスト譲渡だけ
  if (room.hostId === playerId) {
    room.hostId = room.order[0];
  }
  return room;
}

function setTheme(playerId, theme) {
  const room = getRoomByPlayer(playerId);
  if (!room) return { error: 'ルームに所属していません' };
  if (room.hostId !== playerId) return { error: 'お題はホストが設定します' };
  if (room.state !== 'theme') return { error: '今はお題を設定できません' };

  const clean = (theme || '').trim().slice(0, THEME_MAX_LEN);
  if (!clean) return { error: 'お題を入力してください' };

  room.theme = clean;
  room.state = 'word';
  return { room };
}

function submitWord(playerId, word) {
  const room = getRoomByPlayer(playerId);
  if (!room) return { error: 'ルームに所属していません' };
  if (room.state !== 'word') return { error: 'ワード入力フェーズではありません' };

  const player = room.players[playerId];
  const clean = (word || '').trim();
  const chars = [...clean];
  if (chars.length < WORD_MIN_LEN || chars.length > WORD_MAX_LEN) {
    return { error: `ワードは ${WORD_MIN_LEN}〜${WORD_MAX_LEN} 文字で入力してください` };
  }
  // 空白混入禁止
  if (chars.some((c) => /\s/.test(c))) {
    return { error: 'ワードに空白は使えません' };
  }

  player.word = chars.join('');
  player.reveal = chars.map(() => false);
  player.ready = true;

  const all = Object.values(room.players);
  if (all.length === 2 && all.every((p) => p.ready)) {
    room.state = 'playing';
    room.turnIndex = 0; // ホスト先攻
    room.picks = [];
  }
  return { room };
}

function pickLetter(playerId, letter) {
  const room = getRoomByPlayer(playerId);
  if (!room) return { error: 'ルームに所属していません' };
  if (room.state !== 'playing') return { error: '対戦が進行中ではありません' };

  const currentId = room.order[room.turnIndex];
  if (currentId !== playerId) return { error: 'あなたのターンではありません' };

  const chars = [...(letter || '').trim()];
  if (chars.length !== 1) return { error: '1 文字だけ入力してください' };
  const L = chars[0];
  if (/\s/.test(L)) return { error: '空白は選べません' };
  // ひらがな/カタカナの表記ゆれを正規化して重複判定・マッチ判定する
  const Lkey = normKana(L);
  if (room.picks.some((p) => normKana(p.letter) === Lkey)) {
    return { error: 'その文字は既に使われています（ひらがな/カタカナ違いも含む）' };
  }

  const revealedFor = [];
  for (const p of Object.values(room.players)) {
    const wordChars = [...p.word];
    let matched = false;
    for (let i = 0; i < wordChars.length; i++) {
      if (normKana(wordChars[i]) === Lkey) {
        p.reveal[i] = true;
        matched = true;
      }
    }
    if (matched) revealedFor.push(p.id);
  }
  room.picks.push({ by: playerId, letter: L, revealedFor });

  // 勝敗判定（ルール：全文字公開された方が負け）
  const fully = Object.values(room.players).filter((p) => p.reveal.every(Boolean));
  if (fully.length > 0) {
    room.state = 'finished';
    if (fully.length === 2) {
      // 同時決着：引き分け
      room.endReason = 'draw';
      room.loserId = null;
      room.winnerId = null;
    } else {
      room.endReason = 'normal';
      room.loserId = fully[0].id;
      room.winnerId = Object.values(room.players).find((p) => p.id !== fully[0].id).id;
    }
  } else {
    room.turnIndex = (room.turnIndex + 1) % room.order.length;
  }
  return { room };
}

function requestRematch(playerId) {
  const room = getRoomByPlayer(playerId);
  if (!room) return { error: 'ルームに所属していません' };
  if (room.state !== 'finished') return { error: 'まだ対戦が終わっていません' };
  if (Object.keys(room.players).length < 2) return { error: '相手がいません' };

  room.rematchVotes.add(playerId);
  if (room.rematchVotes.size >= 2) {
    room.state = 'theme';
    room.theme = null;
    room.picks = [];
    room.turnIndex = 0;
    room.loserId = null;
    room.winnerId = null;
    room.endReason = null;
    room.rematchVotes = new Set();
    for (const p of Object.values(room.players)) {
      p.word = null;
      p.reveal = null;
      p.ready = false;
    }
  }
  return { room };
}

function publicState(room, forPlayerId) {
  if (!room) return null;

  const players = room.order.map((pid) => {
    const p = room.players[pid];
    if (!p) return null;
    const chars = p.word ? [...p.word] : [];
    const showWord = room.state === 'finished' || pid === forPlayerId;
    const display = chars.map((ch, i) => (showWord || p.reveal?.[i] ? ch : null));
    const revealed = p.reveal ? [...p.reveal] : chars.map(() => false);
    return {
      id: p.id,
      name: p.name,
      ready: p.ready,
      wordLength: chars.length,
      display,
      revealed,
      isHost: pid === room.hostId,
      isYou: pid === forPlayerId,
    };
  }).filter(Boolean);

  return {
    roomId: room.id,
    state: room.state,
    theme: room.theme,
    players,
    turnPlayerId: room.state === 'playing' ? room.order[room.turnIndex] : null,
    picks: room.picks,
    loserId: room.loserId,
    winnerId: room.winnerId,
    endReason: room.endReason,
    hostId: room.hostId,
    youAreHost: forPlayerId === room.hostId,
    youId: forPlayerId,
    rematchVotes: Array.from(room.rematchVotes),
    limits: { wordMax: WORD_MAX_LEN, wordMin: WORD_MIN_LEN, themeMax: THEME_MAX_LEN, nameMax: NAME_MAX_LEN },
  };
}

module.exports = {
  createRoom,
  joinRoom,
  removePlayer,
  getRoomByPlayer,
  setTheme,
  submitWord,
  pickLetter,
  requestRematch,
  publicState,
  NAME_MAX_LEN,
};
