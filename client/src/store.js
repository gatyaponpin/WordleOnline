import { reactive } from 'vue'
import socket from './socket'
import router from './router'

export const state = reactive({
  roomState: null,
  error: '',
  myName: '',
  connected: false,
})

let errorTimer = null
function showError(msg) {
  state.error = msg
  if (errorTimer) clearTimeout(errorTimer)
  errorTimer = setTimeout(() => { state.error = '' }, 4000)
}

socket.on('connect', () => {
  state.connected = true
})
socket.on('disconnect', () => {
  state.connected = false
  state.roomState = null
  if (router.currentRoute.value.path !== '/') router.push('/')
})

socket.on('room-state', (payload) => {
  state.roomState = payload
  state.error = ''
  const s = payload.state
  const current = router.currentRoute.value.path
  if (s === 'waiting' || s === 'theme' || s === 'word') {
    if (current !== '/setup') router.push('/setup')
  } else if (s === 'playing' || s === 'finished') {
    if (current !== '/game') router.push('/game')
  }
})

socket.on('room-error', (payload) => {
  showError(payload?.message || 'エラーが発生しました')
})

export function clearRoomState() {
  state.roomState = null
}

export function emitError(msg) {
  showError(msg)
}
