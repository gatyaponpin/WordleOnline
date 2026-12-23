<template>
  <div v-if="!room" class="spinner-wrap" aria-live="polite">
    <span class="spinner" aria-hidden="true"></span>
    <span>ゲーム情報を取得中…</span>
  </div>

  <div v-else>
    <!-- Head -->
    <header class="game-head">
      <div class="theme-stamp">
        <small>Theme</small>
        <h2 class="theme-word">{{ room.theme }}</h2>
      </div>
      <div class="game-head-right">
        <div style="text-align: right;">
          <small>Room</small>
          <div class="room-mini">
            <span class="sr-only">{{ room.roomId.split('').join(' ') }}</span>
            <span aria-hidden="true">{{ room.roomId }}</span>
          </div>
        </div>
        <button
          type="button"
          class="ghost"
          @click="howToOpen = true"
          style="font-size: var(--text-sm); padding: var(--space-xs) var(--space-sm);"
        >
          How to play
        </button>
      </div>
    </header>

    <!-- Turn indicator -->
    <div
      v-if="room.state === 'playing'"
      :class="['turn-bar', isMyTurn ? 'mine' : 'theirs']"
      aria-live="polite"
    >
      <template v-if="isMyTurn">Your turn · 1 文字を選ぶ</template>
      <template v-else>{{ turnPlayerName }}'s turn</template>
    </div>

    <div class="game-body">
    <!-- Board -->
    <div class="board">
      <PlayerBoard
        v-for="p in orderedPlayers"
        :key="p.id"
        :player="p"
        :is-turn="room.state === 'playing' && room.turnPlayerId === p.id"
        :is-loser="room.state === 'finished' && room.loserId === p.id"
      />
    </div>

    <!-- Pick sheet (only when playing) -->
    <section v-if="room.state === 'playing'" class="pick-sheet" aria-labelledby="pick-heading">
      <!-- Last pick -->
      <div
        v-if="latestPick"
        :class="['last-pick', latestPick.kind]"
        role="status"
        aria-live="polite"
      >
        <span class="tag">{{ latestPick.kind === 'hit' ? 'HIT' : 'MISS' }}</span>
        <span>
          <b>{{ latestPick.byName }}</b>
          が <span class="letter">{{ latestPick.letter }}</span>
          を選択 → {{ latestPick.message }}
        </span>
      </div>

      <div class="sheet-title">
        <h2 id="pick-heading">Pick a letter</h2>
        <span class="num">P</span>
      </div>

      <form class="pick-form" @submit.prevent="pick">
        <div class="pick-field">
          <label class="field-label" :for="letterId">
            Letter · 1 文字
          </label>
          <input
            :id="letterId"
            type="text"
            v-model="letterInput"
            :disabled="!isMyTurn"
            placeholder=""
            maxlength="2"
            @input="trimToOne"
            autocomplete="off"
            spellcheck="false"
            inputmode="text"
            :aria-label="isMyTurn ? '選ぶ 1 文字' : '相手のターン中'"
          />
        </div>
        <button type="submit" class="primary" :disabled="!canPick">
          Call it
        </button>
      </form>

      <div class="log-head">
        <h3>Plays</h3>
        <span class="count">{{ room.picks.length }} letter{{ room.picks.length === 1 ? '' : 's' }}</span>
      </div>

      <ul class="pick-log" aria-label="手番の履歴（新しい順）">
        <li
          v-for="pk in reversedPicks"
          :key="pk.letter + pk.by"
          :class="['pick-log-item', pk.revealedFor.length > 0 ? 'hit' : 'miss']"
        >
          <span class="pick-log-letter" aria-hidden="true">{{ pk.letter }}</span>
          <span class="pick-log-text">
            <b>{{ playerName(pk.by) }}</b>
            <span class="sr-only">が「{{ pk.letter }}」を選択。</span>
            · {{ pickResultText(pk) }}
          </span>
          <span class="tag" :class="pk.revealedFor.length > 0 ? 'ready' : ''">
            {{ pk.revealedFor.length > 0 ? 'HIT' : 'MISS' }}
          </span>
        </li>
        <li v-if="room.picks.length === 0" style="padding: var(--space-md); color: var(--color-muted); font-size: var(--text-sm);">
          まだ 1 手も打たれていない。
        </li>
      </ul>
    </section>

    <!-- Result -->
    <section
      v-if="room.state === 'finished'"
      :class="['result-band', resultClass]"
      aria-labelledby="result-heading"
    >

      <h2
        id="result-heading"
        class="result-label"
        aria-live="assertive"
      >
        {{ resultLabel }}
      </h2>

      <p class="result-sub" v-if="room.endReason === 'disconnect'">
        相手が退出した。あなたの勝ち。
      </p>
      <p class="result-sub" v-else-if="room.endReason === 'draw'">
        両者のワードが同時に全公開された。
      </p>

      <div class="result-words" v-if="room.endReason !== 'disconnect'">
        <div v-for="p in room.players" :key="p.id" class="result-words-row">
          <span class="who">{{ p.name }}</span>
          <span class="word">{{ p.display.join('') }}</span>
        </div>
      </div>

      <div class="row center" style="margin-top: var(--space-lg); justify-content: center;">
        <button
          v-if="canRematch"
          class="primary"
          style="white-space: nowrap;"
          @click="rematch"
          :disabled="iVotedRematch"
          :aria-busy="iVotedRematch"
        >
          {{ iVotedRematch ? 'Waiting…' : 'Rematch' }}
        </button>
        <button class="ghost" @click="requestLeave">Leave room</button>
      </div>

      <p
        v-if="otherVotedRematch && !iVotedRematch"
        class="hint"
        role="status"
        aria-live="polite"
        style="margin-top: var(--space-md); color: inherit;"
      >
        相手は再戦を希望している。
      </p>
    </section>
    </div>

    <ConfirmModal
      :open="leaveConfirmOpen"
      title="Leave room"
      confirm-text="抜ける"
      cancel-text="キャンセル"
      confirm-kind="danger"
      @confirm="doLeave"
      @cancel="leaveConfirmOpen = false"
    />

    <HowToPlayModal :open="howToOpen" @close="howToOpen = false" />
  </div>
</template>

<script setup>
import { ref, computed, watch, useId } from 'vue'
import { useRouter } from 'vue-router'
import socket from '../socket'
import { state } from '../store'
import PlayerBoard from '../components/PlayerBoard.vue'
import ConfirmModal from '../components/ConfirmModal.vue'
import HowToPlayModal from '../components/HowToPlayModal.vue'

const router = useRouter()
const letterId = useId()

const room = computed(() => state.roomState)
const letterInput = ref('')
const leaveConfirmOpen = ref(false)
const howToOpen = ref(false)

watch(room, (r) => {
  if (!r) router.push('/')
}, { immediate: true })

const orderedPlayers = computed(() => {
  if (!room.value) return []
  const you = room.value.players.find((p) => p.isYou)
  const opp = room.value.players.find((p) => !p.isYou)
  return [you, opp].filter(Boolean)
})

const isMyTurn = computed(() => {
  if (!room.value || room.value.state !== 'playing') return false
  const me = room.value.players.find((p) => p.isYou)
  return me && room.value.turnPlayerId === me.id
})

const turnPlayerName = computed(() => playerName(room.value?.turnPlayerId))

const canPick = computed(() => {
  if (!isMyTurn.value) return false
  const chars = [...letterInput.value.trim()]
  if (chars.length !== 1) return false
  if (room.value.picks.some((p) => p.letter === chars[0])) return false
  return true
})

const canRematch = computed(() => {
  if (!room.value || room.value.state !== 'finished') return false
  return room.value.players.length === 2 && room.value.endReason !== 'disconnect'
})

const iVotedRematch = computed(() => {
  const me = room.value?.players.find((p) => p.isYou)
  return me ? room.value?.rematchVotes.includes(me.id) : false
})

const otherVotedRematch = computed(() => {
  const opp = room.value?.players.find((p) => !p.isYou)
  return opp ? room.value?.rematchVotes.includes(opp.id) : false
})

const resultLabel = computed(() => {
  if (!room.value) return ''
  const me = room.value.players.find((p) => p.isYou)
  if (!me) return ''
  if (room.value.endReason === 'draw') return 'DRAW'
  if (room.value.loserId === me.id) return 'YOU LOSE'
  if (room.value.winnerId === me.id) return 'YOU WIN'
  return ''
})

const resultClass = computed(() => {
  if (room.value?.endReason === 'draw') return 'draw'
  if (resultLabel.value === 'YOU WIN') return 'win'
  if (resultLabel.value === 'YOU LOSE') return 'lose'
  return ''
})

const reversedPicks = computed(() => (room.value ? [...room.value.picks].reverse() : []))

const latestPick = computed(() => {
  if (!room.value || room.value.picks.length === 0) return null
  const pk = room.value.picks[room.value.picks.length - 1]
  const hit = pk.revealedFor.length > 0
  return {
    byName: playerName(pk.by),
    letter: pk.letter,
    kind: hit ? 'hit' : 'miss',
    message: hit
      ? `${pk.revealedFor.map(playerName).join(' / ')} のマスを公開`
      : 'どちらのワードにも含まれていなかった（空振り）',
  }
})

function trimToOne() {
  const chars = [...letterInput.value]
  if (chars.length > 1) letterInput.value = chars[0]
}

function pick() {
  if (!canPick.value) return
  const L = [...letterInput.value.trim()][0]
  socket.emit('pick-letter', { letter: L })
  letterInput.value = ''
}

function rematch() { socket.emit('rematch') }

function requestLeave() { leaveConfirmOpen.value = true }
function doLeave() {
  socket.emit('leave-room')
  leaveConfirmOpen.value = false
  router.push('/')
}

function playerName(id) {
  return room.value?.players.find((p) => p.id === id)?.name || '?'
}

function pickResultText(pk) {
  if (pk.revealedFor.length === 0) {
    return 'どちらのワードにもなし'
  }
  const names = pk.revealedFor.map(playerName).join(' と ')
  return `${names} のワードで公開`
}
</script>
