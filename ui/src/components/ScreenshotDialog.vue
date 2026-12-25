<script setup lang="ts" generic="T">
import { onBeforeUnmount, ref } from 'vue'

import PrintViewer from '@/components/PrintViewer.vue'
import StickyNote from '@/components/StickyNote.vue'
import type { Pixels } from '@/services/screenshot/pixels'

// Takes a game screenshot by drop, paste or file pick and hands it to `reader`; a good read closes
// the dialog, a bad one (a string, the reason) stays with it and fills nothing.
const props = defineProps<{
  reader: (img: Pixels) => T | string
  // The screen asked for, as in "Drag the <screen> screenshot here".
  screen: string
  // What a read fills.
  fills: string
}>()
const emit = defineEmits<{ read: [read: T] }>()

const viewer = ref<InstanceType<typeof PrintViewer> | null>(null)
const error = ref('')
const reading = ref(false)
const over = ref(false)

async function take(file: File | null | undefined) {
  if (!file?.type.startsWith('image/')) {
    error.value = 'That is not an image.'
    return
  }
  reading.value = true
  error.value = ''
  try {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()
    const result = props.reader(ctx.getImageData(0, 0, canvas.width, canvas.height))
    if (typeof result === 'string') error.value = result
    else {
      emit('read', result)
      viewer.value?.close()
    }
  } catch {
    error.value = 'Could not open that image.'
  } finally {
    reading.value = false
  }
}

// Clearing the input lets the same file be picked again after a failed read.
function pick(e: Event) {
  const input = e.target as HTMLInputElement
  void take(input.files?.[0])
  input.value = ''
}

const onPaste = (e: ClipboardEvent) =>
  take([...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/')))

function open() {
  error.value = ''
  viewer.value?.open()
  window.addEventListener('paste', onPaste)
}
const stop = () => window.removeEventListener('paste', onPaste)
onBeforeUnmount(stop)

defineExpose({ open })
</script>

<template>
  <PrintViewer ref="viewer" label="Read a screenshot" @close="stop">
    <StickyNote class="viewer-keep viewer-print flex flex-col gap-3">
      <h3 class="field-label pt-1">Read a screenshot</h3>
      <label
        class="rule-ink flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-[3px] border border-dashed p-4 text-center text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ink)]"
        :class="over && 'tap-pick'"
        @dragover.prevent="over = true"
        @dragleave="over = false"
        @drop.prevent="((over = false), take($event.dataTransfer?.files[0]))"
      >
        <span v-if="reading" role="status">Reading…</span>
        <span v-else>
          Drag the {{ screen }} screenshot here or paste it.
          <span class="underline underline-offset-3">Or pick a picture.</span>
        </span>
        <input type="file" accept="image/*" class="sr-only" @change="pick" />
      </label>
      <p class="ink-soft text-xs">{{ fills }}</p>
      <p v-if="error" role="alert" class="text-accent-ink text-sm">{{ error }}</p>
    </StickyNote>
  </PrintViewer>
</template>
