<template>
  <div v-if="!room" class="spinner-wrap" aria-live="polite">
    <span class="spinner" aria-hidden="true"></span>
    <span>ルーム情報を取得中…</span>
  </div>

  <div v-else>
    <!-- Step strip: 3 ステップの進行表（全幅） -->
    <div class="step-strip" aria-label="セットアップの進行">
      <div :class="['step-cell', stepClass('waiting')]">
        <div class="step-no">STEP 01</div>
        <div class="step-label">Gather</div>
      </div>
      <div :class="['step-cell', stepClass('theme')]">
        <div class="step-no">STEP 02</div>
        <div class="step-label">Theme</div>
      </div>
      <div :class="['step-cell', stepClass('word')]">
        <div class="step-no">STEP 03</div>
        <div class="step-label">Word</div>
      </div>
    </div>

    <div class="setup-split">
      <!-- Left: Room code + Players -->
      <div class="setup-side">
        <section class="sheet" aria-labelledby="code-heading">
          <div class="sheet-title">
            <h2 id="code-heading">Room code</h2>
            <span class="num">C01</span>
          </div>

          <div class="room-code-print" aria-label="ルームコード">
            <span class="sr-only">{{ room.roomId.split('').join(' ') }}</span>
            <span aria-hidden="true">{{ room.roomId }}</span>
          </div>

          <div class="row spaced" style="margin-top: var(--space-md); justify-content: space-between;">
            <p class="hint" style="margin: 0;">このコードを相手に伝えて参加してもらう。</p>
            <button class="ghost" style="white-space: nowrap;" @click="copyCode">
              {{ copied ? 'Copied' : 'Copy code' }}
            </button>
          </div>
        </section>

        <section class="sheet" aria-labelledby="players-heading">
          <div class="sheet-title">
            <h2 id="players-heading">Players</h2>
            <span class="num">{{ room.players.length }} / 2</span>
          </div>

          <ul class="players-row">
            <li v-for="p in room.players" :key="p.id">
              <span style="font-family: var(--font-display); font-weight: 700; text-transform: uppercase;">
                {{ p.name }}
              </span>
              <span class="player-tag">
                <span v-if="p.isYou" class="tag you">You</span>
                <span v-if="p.isHost" class="tag host">Host</span>
                <span v-if="room.state === 'word' && p.ready" class="tag ready">Ready</span>
              </span>
            </li>
          </ul>
        </section>
      </div>

      <!-- Right: Current phase + Leave -->
      <div class="setup-main">
        <section v-if="room.state === 'waiting'" class="sheet">
          <div class="sheet-title">
            <h2>Waiting for a rival</h2>
            <span class="num">…</span>
          </div>
          <div class="spinner-wrap" aria-live="polite">
            <span class="spinner" aria-hidden="true"></span>
            <span>相手がコードを入力すると次のステップに進む。</span>
          </div>
        </section>

        <section v-if="room.state === 'theme'" class="sheet" aria-labelledby="theme-heading">
          <div class="sheet-title">
            <h2 id="theme-heading">Set the theme</h2>
            <span class="num">02</span>
          </div>

          <template v-if="room.youAreHost">
            <p class="hint">
              ホスト権限：お題を自由入力する（例：食べ物、都市、ポケモン）。
            </p>
            <div class="field-grid" style="margin-top: var(--space-sm);">
              <div class="field">
                <label class="field-label" :for="themeId">Theme</label>
                <input
                  :id="themeId"
                  type="text"
                  v-model="themeInput"
                  placeholder="例: 食べ物"
                  :maxlength="room.limits?.themeMax || 30"
                  @keyup.enter="submitTheme"
                  inputmode="text"
                />
              </div>
            </div>
            <div class="row" style="margin-top: var(--space-md);">
              <button class="primary" @click="submitTheme" :disabled="!themeInput.trim()">
                Set theme
              </button>
            </div>
          </template>
          <template v-else>
            <div class="spinner-wrap" aria-live="polite">
              <span class="spinner" aria-hidden="true"></span>
              <span>ホストがお題を決めている…</span>
            </div>
          </template>
        </section>

        <section v-if="room.state === 'word'" class="sheet" aria-labelledby="word-heading">
          <div class="sheet-title">
            <h2 id="word-heading">Pick your word</h2>
            <span class="num">03</span>
          </div>

          <div
            style="display: grid; grid-template-columns: auto 1fr; gap: var(--space-sm) var(--space-md); padding-block: var(--space-sm) var(--space-md); border-bottom: var(--rule-hair) solid var(--color-rule);"
          >
            <span class="field-label">Theme</span>
            <span style="font-family: var(--font-display); font-weight: 700; text-transform: uppercase;">
              {{ room.theme }}
            </span>
            <span class="field-label">Length</span>
            <span>{{ wordMin }} / {{ wordMax }} 文字</span>
          </div>

          <template v-if="!youReady">
            <div class="field-grid" style="margin-top: var(--space-sm);">
              <div class="field">
                <label class="field-label" :for="wordId">
                  Word · 相手には見えない（{{ wordLen }} / {{ wordMax }}）
                </label>
                <input
                  :id="wordId"
                  type="text"
                  v-model="wordInput"
                  placeholder="ワードを入力"
                  :maxlength="wordMax"
                  @keyup.enter="submitWord"
                  autocomplete="off"
                  spellcheck="false"
                  inputmode="text"
                  :aria-invalid="wordInput.length > 0 && !isValidWord"
                />
              </div>
            </div>
            <div class="row" style="margin-top: var(--space-md);">
              <button class="primary" @click="submitWord" :disabled="!isValidWord">
                Lock it in
              </button>
            </div>
          </template>
          <template v-else>
            <div
              :class="allReady ? 'turn-bar mine' : 'spinner-wrap'"
              aria-live="polite"
              style="margin-top: var(--space-md);"
            >
              <span v-if="!allReady" class="spinner" aria-hidden="true"></span>
              <span v-if="allReady">まもなく対戦開始…</span>
              <span v-else>ワードを登録した。相手を待つ…</span>
            </div>
          </template>
        </section>

        <div class="row right">
          <button class="ghost" @click="requestLeave">Leave room</button>
        </div>
      </div>
    </div>

    <ConfirmModal
      :open="leaveConfirmOpen"
      title="Leave room"
      message="現在の対戦状況は失われる。"
      confirm-text="抜ける"
      cancel-text="キャンセル"
      confirm-kind="danger"
      @confirm="doLeave"
      @cancel="leaveConfirmOpen = false"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, useId } from 'vue'
import { useRouter } from 'vue-router'
import socket from '../socket'
import { state } from '../store'
import ConfirmModal from '../components/ConfirmModal.vue'

const router = useRouter()

const themeId = useId()
const wordId = useId()

const room = computed(() => state.roomState)
const themeInput = ref('')
const wordInput = ref('')
const copied = ref(false)
const leaveConfirmOpen = ref(false)

const you = computed(() => room.value?.players.find((p) => p.isYou))
const youReady = computed(() => !!you.value?.ready)
const allReady = computed(
  () => room.value?.players.length === 2 && room.value.players.every((p) => p.ready)
)

const wordMin = computed(() => room.value?.limits?.wordMin || 1)
const wordMax = computed(() => room.value?.limits?.wordMax || 5)

const wordLen = computed(() => [...wordInput.value.trim()].length)
const isValidWord = computed(() => {
  const n = wordLen.value
  return n >= wordMin.value && n <= wordMax.value && !/\s/.test(wordInput.value.trim())
})

watch(() => room.value?.state, (s) => {
  if (s === 'word') wordInput.value = ''
  if (s === 'theme') themeInput.value = ''
})

watch(room, (r) => {
  if (!r) router.push('/')
}, { immediate: true })

function stepClass(target) {
  if (!room.value) return ''
  const s = room.value.state
  const order = ['waiting', 'theme', 'word']
  const ti = order.indexOf(target)
  const ci = order.indexOf(s)
  if (ci === -1) return ''
  if (ti === ci) return 'active'
  if (ti < ci) return 'done'
  return ''
}

function submitTheme() {
  const t = themeInput.value.trim()
  if (!t) return
  socket.emit('set-theme', { theme: t })
}

function submitWord() {
  if (!isValidWord.value) return
  socket.emit('submit-word', { word: wordInput.value.trim() })
}

function requestLeave() { leaveConfirmOpen.value = true }
function doLeave() {
  socket.emit('leave-room')
  leaveConfirmOpen.value = false
  router.push('/')
}

function copyCode() {
  const code = room.value?.roomId
  if (!code) return
  navigator.clipboard?.writeText(code).then(() => {
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  })
}
</script>
