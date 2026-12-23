<template>
  <section
    :class="['player-box', { 'is-you': player.isYou, 'is-turn': isTurn, 'is-loser': isLoser }]"
    :aria-label="ariaLabel"
  >
    <header class="player-header">
      <div class="player-name">{{ player.name }}</div>
      <div class="player-tag">
        <span v-if="player.isYou" class="tag you">You</span>
        <span v-if="player.isHost" class="tag host">Host</span>
        <span v-if="isTurn" class="tag turn">Turn</span>
      </div>
    </header>

    <div class="cells" role="list" :aria-label="`${player.name} のワード`">
      <div
        v-for="(ch, i) in player.display"
        :key="i"
        :class="cellClass(i)"
        role="listitem"
        :aria-label="cellAriaLabel(i, ch)"
      >
        <span aria-hidden="true">{{ cellText(i, ch) }}</span>
      </div>
    </div>

    <p class="reveal-count">
      {{ revealedCount }} / {{ player.wordLength }} revealed
    </p>
  </section>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  player: { type: Object, required: true },
  isTurn: { type: Boolean, default: false },
  isLoser: { type: Boolean, default: false },
})

const revealedCount = computed(() => (props.player.revealed || []).filter(Boolean).length)

const ariaLabel = computed(() => {
  const who = props.player.isYou ? 'あなた' : '相手'
  const parts = [`${who}のパネル（${props.player.name}）`, `${revealedCount.value} / ${props.player.wordLength} 文字公開`]
  if (props.isTurn) parts.push('ターン中')
  if (props.isLoser) parts.push('敗北')
  return parts.join('、')
})

function cellClass(i) {
  const revealed = !!props.player.revealed?.[i]
  if (revealed) return ['cell', 'revealed']
  if (props.player.isYou) return ['cell', 'own']
  return ['cell', 'hidden']
}

function cellText(i, ch) {
  const revealed = !!props.player.revealed?.[i]
  if (revealed || props.player.isYou) return ch
  return ''
}

function cellAriaLabel(i, ch) {
  const revealed = !!props.player.revealed?.[i]
  const pos = `${i + 1}文字目`
  if (revealed) return `${pos}、${ch}（公開済み）`
  if (props.player.isYou) return `${pos}、${ch}（まだ非公開）`
  return `${pos}、未公開`
}
</script>
