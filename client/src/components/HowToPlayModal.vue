<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.self="onClose"
      @keydown.esc="onClose"
    >
      <div class="modal modal-wide" ref="modalRef" tabindex="-1">
        <h3 :id="titleId">How to play</h3>

        <div class="rules-table">
          <div class="rule-row">
            <div class="step num">01</div>
            <div class="body">ホストがお題を 1 つ決める（例：食べ物、都市、ポケモン）。</div>
          </div>
          <div class="rule-row">
            <div class="step num">02</div>
            <div class="body">両プレイヤーがお題に沿った <b>1〜5 文字のワード</b>を決める（相手には秘密）。</div>
          </div>
          <div class="rule-row">
            <div class="step num">03</div>
            <div class="body">交互に 1 文字を選ぶ。</div>
          </div>
          <div class="rule-row">
            <div class="step num">04</div>
            <div class="body">その文字が自分または相手のワードに含まれていれば、<b>含む側のワードで公開</b>される。</div>
          </div>
          <div class="rule-row">
            <div class="step num">05</div>
            <div class="body">自分のワードが全部公開されたら<b>負け</b>。</div>
          </div>
        </div>

        <p class="hint" style="margin-top: var(--space-md);">
          自分のワードにある文字を選ぶと、自分のマスが公開されて不利になる。<br />
          ひらがな / カタカナの違いは同一文字として判定される。
        </p>

        <div class="modal-actions">
          <button class="primary" @click="onClose" ref="closeBtnRef">閉じる</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch, nextTick, useId } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
})

const emit = defineEmits(['close'])

const titleId = useId()
const modalRef = ref(null)
const closeBtnRef = ref(null)

watch(() => props.open, async (v) => {
  if (v) {
    await nextTick()
    closeBtnRef.value?.focus?.()
  }
})

function onClose() { emit('close') }
</script>
