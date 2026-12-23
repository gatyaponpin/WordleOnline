<template>
  <div class="app">
    <nav class="nav" aria-label="グローバル">
      <button class="wordmark" @click="requestHome" aria-label="ホームに戻る">
        WORDLEBATTLE
      </button>
      <span class="nav-tag" aria-label="バージョン">01 · v1</span>
    </nav>

    <div
      v-if="state.error"
      class="notice"
      role="alert"
      aria-live="assertive"
    >
      {{ state.error }}
    </div>

    <main class="main">
      <router-view />
    </main>

    <footer class="foot">
      <span>1V1 WORD DUEL</span>
      <span>LOCAL BUILD · V1</span>
    </footer>

    <ConfirmModal
      :open="confirmOpen"
      title="ルームを抜ける"
      message="現在の対戦状況は失われます。"
      confirm-text="抜ける"
      cancel-text="キャンセル"
      confirm-kind="danger"
      @confirm="doGoHome"
      @cancel="confirmOpen = false"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { state } from './store'
import socket from './socket'
import ConfirmModal from './components/ConfirmModal.vue'

const router = useRouter()
const confirmOpen = ref(false)

function requestHome() {
  if (state.roomState) {
    confirmOpen.value = true
    return
  }
  router.push('/')
}

function doGoHome() {
  socket.emit('leave-room')
  confirmOpen.value = false
  router.push('/')
}
</script>
