<template>
  <div class="home-split">
    <!-- Left: Hero + How to play -->
    <div class="home-side">
      <section class="hero" aria-labelledby="hero-head">
        <div>
          <div class="hero-ribbon" aria-hidden="true">
            <div class="ribbon-row">
              <div class="ribbon-cell blue">W</div>
              <div class="ribbon-cell"></div>
              <div class="ribbon-cell"></div>
              <div class="ribbon-cell"></div>
              <div class="ribbon-cell"></div>
            </div>
            <div class="ribbon-row">
              <div class="ribbon-cell"></div>
              <div class="ribbon-cell"></div>
              <div class="ribbon-cell yellow">O</div>
              <div class="ribbon-cell"></div>
              <div class="ribbon-cell"></div>
            </div>
          </div>
          <h1 id="hero-head" class="hero-head">Letter duel<br />for two.</h1>
          <p class="hero-sub">
            お題を決め、お互いが秘密のワードを握る。1 文字ずつ公開し合い、先に全部めくられた方が負け。
          </p>
        </div>
      </section>

      <div class="row" style="justify-content: flex-start; margin-top: var(--space-md);">
        <button class="ghost" @click="howToOpen = true" type="button">
          How to play
        </button>
      </div>
    </div>

    <HowToPlayModal :open="howToOpen" @close="howToOpen = false" />

    <!-- Right: Name + Tabs -->
    <div class="home-main">
      <section class="sheet" aria-labelledby="name-heading">
        <div class="sheet-title">
          <h2 id="name-heading" class="sr-only">あなたの名前</h2>
        </div>
        <div class="field-grid">
          <div class="field">
            <label class="field-label" :for="nameId">あなたの名前</label>
            <input
              :id="nameId"
              type="text"
              v-model="name"
              placeholder="例: アリス"
              maxlength="20"
              autocomplete="nickname"
              inputmode="text"
            />
            <p class="hint">対戦相手に表示される名前です</p>
          </div>
        </div>
      </section>

      <section class="tab-section" aria-labelledby="start-heading">
        <h2 id="start-heading" class="sr-only">ゲーム開始</h2>
        <div class="tab-bar" role="tablist" aria-label="ゲーム開始の方法">
          <button
            class="tab"
            :class="{ active: activeTab === 'create' }"
            role="tab"
            type="button"
            :aria-selected="activeTab === 'create'"
            :tabindex="activeTab === 'create' ? 0 : -1"
            aria-controls="tab-create"
            id="tab-create-btn"
            @click="activeTab = 'create'"
            @keydown.right.prevent="activeTab = 'join'"
            @keydown.left.prevent="activeTab = 'join'"
          >
            New room
          </button>
          <button
            class="tab"
            :class="{ active: activeTab === 'join' }"
            role="tab"
            type="button"
            :aria-selected="activeTab === 'join'"
            :tabindex="activeTab === 'join' ? 0 : -1"
            aria-controls="tab-join"
            id="tab-join-btn"
            @click="activeTab = 'join'"
            @keydown.right.prevent="activeTab = 'create'"
            @keydown.left.prevent="activeTab = 'create'"
          >
            Join by code
          </button>
          <div class="tab-underline" :class="`pos-${activeTab}`" aria-hidden="true"></div>
        </div>

        <div
          v-show="activeTab === 'create'"
          id="tab-create"
          role="tabpanel"
          aria-labelledby="tab-create-btn"
          class="tab-panel"
        >
          <div class="row spaced" style="margin-top: var(--space-md);">
            <button
              class="primary"
              @click="createRoom"
              :disabled="!state.connected"
              :aria-busy="!state.connected"
            >
              Create room
            </button>
          </div>
        </div>

        <div
          v-show="activeTab === 'join'"
          id="tab-join"
          role="tabpanel"
          aria-labelledby="tab-join-btn"
          class="tab-panel"
        >
          <div class="field-grid">
            <div class="field">
              <label class="field-label" :for="codeId">Room code</label>
              <input
                :id="codeId"
                type="text"
                v-model="code"
                placeholder="A B C D"
                maxlength="4"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                inputmode="latin"
                aria-describedby="code-help"
                class="code-input"
                style="letter-spacing: 0.4em; text-align: center; font-family: var(--font-display); font-weight: 700; font-size: var(--text-lg); line-height: 1.1;"
              />
              <p id="code-help" class="hint">4 文字の大文字英数</p>
            </div>
          </div>
          <div class="row spaced" style="margin-top: var(--space-md);">
            <button
              class="primary"
              @click="joinRoom"
              :disabled="!state.connected || upperCode.length !== 4"
            >
              Join room
            </button>
          </div>
        </div>

        <p v-if="formError" class="hint" role="alert" style="color: var(--color-accent-2-deep); margin-top: var(--space-sm);">
          {{ formError }}
        </p>
      </section>

      <div v-if="!state.connected" class="spinner-wrap" aria-live="polite">
        <span class="spinner" aria-hidden="true"></span>
        <span>サーバーに接続中…</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, useId } from 'vue'
import socket from '../socket'
import { state } from '../store'
import HowToPlayModal from '../components/HowToPlayModal.vue'

const nameId = useId()
const codeId = useId()

const name = ref(state.myName || '')
const rawCode = ref('')
const formError = ref('')
const activeTab = ref('create')
const howToOpen = ref(false)

const code = computed({
  get: () => rawCode.value,
  set: (v) => { rawCode.value = (v || '').toUpperCase() },
})

const upperCode = computed(() => rawCode.value.trim().toUpperCase())

onMounted(() => {
  const saved = localStorage.getItem('wb_name')
  if (saved && !name.value) name.value = saved
})

function validateName() {
  const clean = name.value.trim()
  if (!clean) {
    formError.value = '名前を入力してください。'
    return null
  }
  formError.value = ''
  return clean
}

function createRoom() {
  const clean = validateName()
  if (!clean) return
  state.myName = clean
  localStorage.setItem('wb_name', clean)
  socket.emit('create-room', { name: clean })
}

function joinRoom() {
  const clean = validateName()
  if (!clean) return
  if (upperCode.value.length !== 4) {
    formError.value = '4 文字のコードを入力してください。'
    return
  }
  state.myName = clean
  localStorage.setItem('wb_name', clean)
  socket.emit('join-room', { name: clean, roomId: upperCode.value })
}
</script>
