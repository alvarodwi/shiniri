<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useId } from 'vue'

// The form pages' save button and everything that belongs beside it: why Save is dead, the save
// error, "Saving…". Extra attributes (aria-describedby for a page's own hint) fall through to the
// button; the slot is the idle label; `reason` is shown while Save is disabled and the store
// can't say why itself.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  store: {
    canSave: boolean
    status: string
    error?: string | null
    save: () => unknown
    // The error is of a read, or is mended by one: offer that, not another save.
    reread?: boolean
    load?: () => unknown
  }
  // How to read the sheet again, when it isn't the store's `load`.
  read?: () => unknown
  reason?: string
  // The last save landed: say so here, since the page's receipt note can sit under this bar.
  saved?: boolean
  // Style `reason` as a problem to fix rather than a neutral note.
  problem?: boolean
  // Lets a page point a field's aria-describedby at the reason.
  reasonId?: string
  // A way on from a dead Save: a link above the button that the page answers with `@hint`
  // (jump to the missing piece). Hidden while an error shows.
  hint?: string
}>()
const emit = defineEmits<{ hint: [] }>()

const saving = computed(() => props.store.status === 'saving')
const unread = computed(() => !!props.store.reread && !!props.store.error)
const failed = computed(
  () => props.store.status === 'error' && !!props.store.error && !unread.value,
)
const readAgain = () => void (props.read ?? props.store.load)?.()
// While saving the button stays solid and enabled (aria-busy), so the seal doesn't "unstamp" and
// keyboard focus stays; the store ignores a second save.
const blocked = computed(() => !props.store.canSave && !saving.value)
const why = computed(() =>
  !blocked.value || props.store.error
    ? ''
    : props.store.status === 'loading'
      ? 'Loading the sheet…'
      : (props.reason ?? ''),
)
const reasonId = props.reasonId ?? useId()
const hintId = useId()
const showHint = computed(() => !!props.hint && !props.store.error)

function save() {
  if (!saving.value) props.store.save()
}

// Ctrl/Cmd+Enter saves from anywhere on the page, but not from under a sheet that still picks for it.
function onKey(e: KeyboardEvent) {
  if (document.querySelector('[aria-modal=true]')) return
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && props.store.canSave) save()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div>
    <p v-if="store.error" role="alert" class="text-accent-ink pb-2 text-center text-sm">
      {{ store.error }}
    </p>
    <p v-if="unread" class="pb-2 text-center">
      <button
        type="button"
        class="focus ink relative px-2 text-sm underline decoration-dotted underline-offset-4 after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']"
        @click="readAgain"
      >
        Read the sheet again
      </button>
    </p>
    <!-- The receipt note sits at the end of the page, where this bar can cover it: say it here too. -->
    <p
      v-if="!store.error && (why || saved)"
      :id="reasonId"
      class="pb-2 text-center text-sm"
      :class="problem ? 'text-accent-ink' : 'ink-soft'"
    >
      <template v-if="saved">Saved ✓<template v-if="why"> · </template></template>{{ why }}
    </p>
    <p v-if="showHint" class="text-center">
      <button
        :id="hintId"
        type="button"
        class="focus ink relative px-2 text-sm underline decoration-dotted underline-offset-4 after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']"
        @click="emit('hint')"
      >
        {{ hint }}
      </button>
    </p>
    <button
      v-bind="$attrs"
      type="button"
      class="btn-save"
      :class="{ 'cursor-progress': saving }"
      :disabled="blocked"
      :aria-busy="saving || undefined"
      :aria-describedby="
        why || saved
          ? reasonId
          : showHint
            ? hintId
            : ($attrs['aria-describedby'] as string | undefined)
      "
      @click="save"
    >
      <template v-if="saving">Saving…</template>
      <template v-else>
        <template v-if="failed">Try again: </template>
        <slot />
      </template>
    </button>
  </div>
</template>
