<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import ChapterTabs from '@/components/ChapterTabs.vue'
import { formsOf } from '@/services/log/entries'
import { hasMore, type LogSection, useLogStore } from '@/stores/logStore'
import { useNearBottom } from '@/utils/nearBottom'

const store = useLogStore()
const activeName = computed(() => store.active)
const active = computed(() => store.sections.find((s) => s.name === activeName.value)!)
// One form filter per sheet (kept in the store), so switching tabs keeps each one's choice. '' is all forms.
const form = computed(() => store.picked[activeName.value] ?? '')
const forms = computed(() => formsOf(activeName.value, active.value.entries))
// CLI actions only appear once a chunk carrying them loads, so they get their own group.
const appForms = computed(() => forms.value.filter((f) => !f.startsWith('cli-')))
const cliForms = computed(() => forms.value.filter((f) => f.startsWith('cli-')))
const shown = computed(() =>
  form.value ? active.value.entries.filter((e) => e.form === form.value) : active.value.entries,
)
// Saves read like a diary: a running head per day (savedAt is 'YYYY-MM-DD HH:MM:SS' WIB), newest first.
const days = computed(() => {
  const out: { day: string; entries: LogSection['entries'] }[] = []
  for (const e of shown.value) {
    const d = e.savedAt.slice(0, 10)
    if (out.at(-1)?.day === d) out.at(-1)!.entries.push(e)
    else out.push({ day: d, entries: [e] })
  }
  return out
})
const tabs = computed(() => store.sections.map((s) => ({ value: s.name, label: s.name })))
// A hand-edited savedAt that isn't a date shows as written.
function dayLabel(d: string) {
  const t = new Date(`${d}T00:00`)
  return Number.isNaN(t.getTime())
    ? d
    : t.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
}
const pick = (f: string) => (store.picked[activeName.value] = f)
const sentinel = ref<HTMLElement | null>(null)

function select(name: string) {
  store.active = name
  void store.open(name)
}

// A failed first read has nothing loaded yet, so Retry opens instead of paging.
const retry = () =>
  active.value.loaded ? store.more(active.value.name) : store.open(active.value.name)

function refresh() {
  store.reset()
  void store.open(activeName.value)
}

// A sentinel that is still near after a chunk lands loads the next chunk too. A failed chunk waits
// for Retry instead. Another form or sheet can bring the sentinel near without a scroll.
const check = useNearBottom(sentinel, () => {
  if (!active.value.busy && !active.value.error) void store.more(activeName.value)
})
watch([activeName, form, () => active.value.busy, () => active.value.error], () => nextTick(check))

onMounted(() => store.open(activeName.value))
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-16" :aria-busy="active.busy">
    <div class="flex items-center gap-3 pt-2">
      <h2 class="page-title">Log</h2>
      <button
        type="button"
        class="btn-tape focus ml-auto disabled:opacity-45"
        :disabled="active.busy"
        @click="refresh"
      >
        <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>
        {{ active.busy && !active.loaded ? 'Reading…' : 'Refresh' }}
      </button>
    </div>
    <ChapterTabs id="log" label="Audit log" :options="tabs" :selected="activeName" @pick="select" />
    <p class="sr-only" aria-live="polite">
      {{ active.busy ? `Reading the ${active.name} audit log` : '' }}
    </p>

    <section
      :id="`log-panel-${activeName}`"
      role="tabpanel"
      :aria-labelledby="`log-tab-${activeName}`"
      class="pt-4"
    >
      <div class="flex items-baseline gap-3 py-2">
        <label class="flex min-w-0 flex-1 items-baseline gap-3 text-sm">
          <span class="field-label">Form</span>
          <select
            class="input-line min-w-0 flex-1"
            :value="form"
            @change="pick(($event.target as HTMLSelectElement).value)"
          >
            <option value="">All forms</option>
            <optgroup v-if="appForms.length" label="App">
              <option v-for="f in appForms" :key="f" :value="f">{{ f }}</option>
            </optgroup>
            <optgroup v-if="cliForms.length" label="CLI">
              <option v-for="f in cliForms" :key="f" :value="f">{{ f }}</option>
            </optgroup>
          </select>
        </label>
        <!-- A kept filter is easy to forget; this says it is on and clears it in one tap. -->
        <button v-if="form" type="button" class="btn-line text-sm" @click="pick('')">
          Show all
        </button>
      </div>
      <div v-if="active.error" role="alert" class="py-2">
        <p class="text-accent-ink">Couldn't read the audit log. Try again.</p>
        <p class="ink-soft text-sm break-words">{{ active.error }}</p>
        <button type="button" class="btn-tape focus mt-3" @click="retry">Retry</button>
      </div>
      <p v-else-if="active.loaded && !active.entries.length" class="ink-soft py-2">No saves yet.</p>
      <p v-else-if="form && !shown.length && hasMore(active)" class="ink-soft py-2">
        Looking for {{ form }}…
      </p>
      <p
        v-else-if="active.loaded && form && !shown.length && !hasMore(active)"
        class="ink-soft py-2"
      >
        No {{ form }} saves.
      </p>
      <!-- A diary of saves: each day a running head, each save a contents line whose leaders run
           to the time it landed, its rows and ranges pencilled under it. -->
      <section v-for="d in days" :key="d.day" class="pt-6">
        <h3 class="running-head text-center">
          <span aria-hidden="true">— </span>{{ dayLabel(d.day) }}<span aria-hidden="true"> —</span>
        </h3>
        <ol class="mt-1 flex flex-col">
          <li v-for="(entry, i) in d.entries" :key="i" class="py-2.5">
            <span class="save-line">
              <span class="min-w-0 font-bold">{{ entry.form.replace(/^cli-/, '') }}</span>
              <span class="leader" aria-hidden="true" />
              <time :datetime="entry.savedAt" class="whitespace-nowrap tabular-nums">
                {{ entry.savedAt.slice(11, 16) || entry.savedAt }}
              </time>
            </span>
            <span class="ink-soft block text-sm break-all italic tabular-nums">
              {{ entry.form.startsWith('cli-') ? 'CLI · ' : '' }}{{ entry.rows }}
              {{ entry.rows === '1' ? 'row' : 'rows' }} · {{ entry.ranges }}
            </span>
          </li>
        </ol>
      </section>
      <p v-if="active.busy && active.loaded" class="ink-soft py-3 text-sm">Reading…</p>
      <p
        v-else-if="active.loaded && !hasMore(active) && shown.length"
        class="ink-soft py-6 text-center text-sm italic"
      >
        End of the log.
      </p>
      <div v-if="hasMore(active)" ref="sentinel" class="h-1" aria-hidden="true"></div>
    </section>
  </main>
</template>

<style scoped>
/* A contents line: the leaders sit on the last line of a name that wraps. */
.save-line {
  display: flex;
  align-items: last baseline;
  gap: 0.375rem;
  font-size: 1.0625rem;
  line-height: 1.35;
}
.leader {
  flex: 1;
  min-width: 1rem;
  border-bottom: 2px dotted var(--line);
  translate: 0 -0.3em;
}
</style>
