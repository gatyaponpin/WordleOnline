<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.self="onCancel"
      @keydown.esc="onCancel"
    >
      <div class="modal" ref="modalRef" tabindex="-1">
        <h3 :id="titleId">{{ title }}</h3>
        <p v-if="message" class="modal-sub">{{ message }}</p>
        <div class="modal-actions">
          <button class="ghost" @click="onCancel" ref="cancelBtnRef">{{ cancelText }}</button>
          <button :class="confirmKind === 'danger' ? 'danger' : 'primary'" @click="onConfirm">
            {{ confirmText }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch, nextTick, useId } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
  message: { type: String, default: '' },
  confirmText: { type: String, default: 'OK' },
  cancelText: { type: String, default: 'キャンセル' },
  confirmKind: { type: String, default: 'primary' },
})

const emit = defineEmits(['confirm', 'cancel'])

const titleId = useId()
const modalRef = ref(null)
const cancelBtnRef = ref(null)

watch(() => props.open, async (v) => {
  if (v) {
    await nextTick()
    cancelBtnRef.value?.focus?.()
  }
})

function onConfirm() { emit('confirm') }
function onCancel() { emit('cancel') }
</script>
