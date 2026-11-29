<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import TapGroup from '@/components/TapGroup.vue'
import { MONTH_NAMES, filterNews, monthsOf, sortNews, yearsOf } from '@/services/news/news'
import type { NewsEntry, NewsKind } from '@/services/news/news'

const route = useRoute()
const router = useRouter()
const base = import.meta.env.BASE_URL

const entries = ref<NewsEntry[]>([])
const loading = ref(true)
const error = ref('')
const kind = ref<NewsKind | ''>('')
const year = ref('')
const month = ref('')

const noteId = computed(() => (typeof route.query.note === 'string' ? route.query.note : ''))
const note = computed(() => entries.value.find((e) => e.id === noteId.value))
const body = ref('')
const noteLoading = ref(false)
const noteError = ref('')

const years = computed(() => yearsOf(entries.value, kind.value))
const months = computed(() => (year.value ? monthsOf(entries.value, kind.value, year.value) : []))
const shown = computed(() =>
  filterNews(entries.value, { kind: kind.value, year: year.value, month: month.value }),
)
const kindOptions = [
  { value: 'patch', label: 'Patch notes' },
  { value: 'dev', label: 'Developer notes' },
]
const yearOptions = computed(() => years.value.map((y) => ({ value: y, label: y })))
// Twelve fixed cells, so the row does not jump around; months with no note stay disabled.
const monthOptions = computed(() =>
  MONTH_NAMES.map((name, i) => {
    const m = String(i + 1).padStart(2, '0')
    return { value: m, label: name.slice(0, 3), disabled: !months.value.includes(m) }
  }),
)

// A tap on the chosen value clears it. A year or kind that drops the chosen month/year clears it too.
const toggle = (r: { value: string }) => (v: string) => (r.value = r.value === v ? '' : v)
const pickKind = toggle(kind as { value: string })
const pickYear = toggle(year)
const pickMonth = toggle(month)
watch([kind, year], () => {
  if (year.value && !years.value.includes(year.value)) year.value = ''
  if (month.value && !months.value.includes(month.value)) month.value = ''
})

const dateLabel = (e: NewsEntry) =>
  e.kind === 'dev' ? `${MONTH_NAMES[Number(e.date.slice(5, 7)) - 1]} ${e.date.slice(0, 4)}` : e.date

async function loadIndex() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetch(`${base}news/index.json`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    entries.value = sortNews((await res.json()) as NewsEntry[])
  } catch (e) {
    error.value = `Could not load the news: ${e instanceof Error ? e.message : String(e)}`
  } finally {
    loading.value = false
  }
}

// The note's text is from the game's site, so it is sanitised before it becomes HTML.
async function loadNote() {
  body.value = ''
  noteError.value = ''
  const id = noteId.value
  if (!id || !note.value) return
  noteLoading.value = true
  try {
    const res = await fetch(`${base}news/${encodeURIComponent(id)}.md`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const [{ marked }, { default: DOMPurify }] = await Promise.all([
      import('marked'),
      import('dompurify'),
    ])
    const html = DOMPurify.sanitize(await marked.parse(await res.text()))
    if (id === noteId.value) body.value = html
  } catch (e) {
    if (id === noteId.value)
      noteError.value = `Could not load the note: ${e instanceof Error ? e.message : String(e)}`
  } finally {
    if (id === noteId.value) noteLoading.value = false
  }
}

const open = (id: string) => router.push({ path: route.path, query: { note: id } })
const close = () => router.push({ path: route.path })

watch([noteId, () => entries.value.length], loadNote)
onMounted(async () => {
  await loadIndex()
  loadNote()
})
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-12" :aria-busy="loading || noteLoading">
    <div class="flex items-center gap-3 py-4">
      <h2 class="page-title">News</h2>
    </div>
    <p v-if="loading" class="ink-soft py-8">Reading the news…</p>
    <p v-if="error" role="alert" class="text-accent-ink py-2">
      {{ error }}
      <button type="button" class="btn-line ml-2" @click="loadIndex().then(loadNote)">Retry</button>
    </p>

    <section v-else-if="noteId && note" aria-label="Note">
      <button type="button" class="btn-line mb-3" @click="close">Back to the list</button>
      <p class="ink-soft text-sm">{{ dateLabel(note) }}</p>
      <p v-if="noteLoading" class="ink-soft py-8">Reading the note…</p>
      <p v-if="noteError" role="alert" class="text-accent-ink py-2">
        {{ noteError }}
        <button type="button" class="btn-line ml-2" @click="loadNote">Retry</button>
      </p>
      <!-- eslint-disable-next-line vue/no-v-html -- sanitised with DOMPurify in loadNote -->
      <article v-else class="note" v-html="body" />
    </section>

    <section v-else-if="!loading" aria-label="Notes">
      <TapGroup
        class="py-1"
        label="Kind"
        :options="kindOptions"
        :selected="kind"
        @pick="pickKind"
      />
      <TapGroup
        v-if="yearOptions.length"
        class="py-1"
        label="Year"
        :options="yearOptions"
        :selected="year"
        :cols="Math.min(yearOptions.length, 6)"
        @pick="pickYear"
      />
      <TapGroup
        v-if="year"
        class="py-1"
        label="Month"
        :options="monthOptions"
        :selected="month"
        :cols="6"
        @pick="pickMonth"
      />
      <p v-if="noteId && !note" role="alert" class="text-accent-ink py-2">
        That note is not in the list.
      </p>
      <p v-if="!shown.length" class="ink-soft py-2 text-sm">No notes.</p>
      <ol v-else>
        <li v-for="e in shown" :key="e.id" class="rule border-b">
          <button
            type="button"
            class="focus flex min-h-11 w-full flex-col gap-0.5 py-3 text-left"
            @click="open(e.id)"
          >
            <span>{{ e.title }}</span>
            <span class="ink-soft text-sm">
              {{ e.kind === 'dev' ? 'Developer note' : 'Patch note' }} · {{ dateLabel(e) }}
            </span>
          </button>
        </li>
      </ol>
    </section>
  </main>
</template>

<style scoped>
.note :deep(h1) {
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0.5rem 0;
}
.note :deep(h2),
.note :deep(h3) {
  font-weight: 700;
  margin: 1rem 0 0.25rem;
}
.note :deep(p) {
  margin: 0.5rem 0;
  overflow-wrap: anywhere;
}
.note :deep(ul),
.note :deep(ol) {
  margin: 0.5rem 0;
  padding-left: 1.25rem;
  list-style: revert;
}
.note :deep(img) {
  max-width: 100%;
  height: auto;
}
.note :deep(table) {
  display: block;
  overflow-x: auto;
}
.note :deep(a) {
  text-decoration: underline;
}
</style>
