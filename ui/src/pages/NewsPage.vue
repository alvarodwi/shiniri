<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import BackToTop from '@/components/BackToTop.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  MONTH_NAMES,
  filterNews,
  monthsOf,
  sortNews,
  tidyNote,
  yearsOf,
} from '@/services/news/news'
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
const pickKind = toggle(kind)
const pickYear = toggle(year)
const pickMonth = toggle(month)
watch([kind, year], () => {
  if (year.value && !years.value.includes(year.value)) year.value = ''
  if (month.value && !months.value.includes(month.value)) month.value = ''
})

const monthOf = (e: NewsEntry) => MONTH_NAMES[Number(e.date.slice(5, 7)) - 1]
const dateLabel = (e: NewsEntry) =>
  e.kind === 'dev'
    ? `${monthOf(e)} ${e.date.slice(0, 4)}`
    : `${Number(e.date.slice(8))} ${monthOf(e).slice(0, 3)} ${e.date.slice(0, 4)}`
const kindLabel = (e: NewsEntry) => (e.kind === 'dev' ? 'Developer note' : 'Patch note')
const kindIcon = (e: NewsEntry) => (e.kind === 'dev' ? 'i-ph-pen-nib' : 'i-ph-wrench')

// Neighbours in the whole list (newest first), so reading on ignores the filter.
const at = computed(() => entries.value.findIndex((e) => e.id === noteId.value))
const newer = computed(() => (at.value > 0 ? entries.value[at.value - 1] : undefined))
const older = computed(() => (at.value >= 0 ? entries.value[at.value + 1] : undefined))

// The note's section headings, read from the rendered article for the jump list.
const article = useTemplateRef<HTMLElement>('article')
const sections = ref<HTMLElement[]>([])
watch(body, async () => {
  await nextTick()
  sections.value = article.value ? [...article.value.querySelectorAll<HTMLElement>('h4')] : []
})
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const toc = useTemplateRef<HTMLDetailsElement>('toc')
// The list closes first, so the section is measured where it will end up.
async function jump(el: HTMLElement) {
  if (toc.value) toc.value.open = false
  await nextTick()
  el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' })
}

async function loadIndex() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetch(`${base}news/index.json`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    entries.value = sortNews((await res.json()) as NewsEntry[])
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    loading.value = false
  }
}

// Only the last read counts: a slow one can end after its note was closed, or opened again.
let lastRead = 0
// The note's text is from the game's site, so it is sanitised before it becomes HTML.
async function loadNote() {
  const read = ++lastRead
  body.value = ''
  noteError.value = ''
  noteLoading.value = false // a read that no longer counts leaves it on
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
    const html = DOMPurify.sanitize(await marked.parse(tidyNote(await res.text(), note.value.kind)))
    if (read === lastRead) body.value = html
  } catch (e) {
    if (read === lastRead) noteError.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (read === lastRead) noteLoading.value = false
  }
}

// A page that was open across a deploy asks for chunks that are gone: only a reload fetches them.
const staleNote = computed(() => /dynamically imported|module script/i.test(noteError.value))
const retryNote = () => (staleNote.value ? window.location.reload() : loadNote())

const open = (id: string) => router.push({ path: route.path, query: { note: id } })
const close = () => router.push({ path: route.path })

// A note opens at its top; closing it returns to where the list was.
let listY = 0
watch(noteId, (id, prev) => {
  if (id && !prev) listY = window.scrollY
  nextTick(() => window.scrollTo(0, id ? 0 : listY))
})
watch([noteId, () => entries.value.length], loadNote)
onMounted(loadIndex) // the watch above then reads the note
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-24" :aria-busy="loading || noteLoading">
    <div class="flex items-center gap-3 py-4">
      <h2 class="page-title">News</h2>
      <button
        v-if="noteId && note"
        type="button"
        class="focus press ink-soft ml-auto flex min-h-11 items-center gap-1.5 px-1 text-sm"
        @click="close"
      >
        <span class="i-ph-arrow-left" aria-hidden="true" />
        All news
      </button>
    </div>
    <p v-if="loading" class="ink-soft py-8">Reading the news…</p>
    <div v-if="error" role="alert" class="py-2">
      <p class="text-accent-ink">Couldn't read the news. Try again.</p>
      <p class="ink-soft text-sm break-words">{{ error }}</p>
      <button type="button" class="btn-tape focus mt-3" @click="loadIndex">Try again</button>
    </div>

    <section v-else-if="noteId && note" aria-label="Note">
      <header class="pt-2 pb-5">
        <h3 class="font-display text-2xl leading-snug text-balance">{{ note.title }}</h3>
        <p class="ink-soft mt-2 flex items-center gap-1.5 text-sm">
          <span :class="kindIcon(note)" aria-hidden="true" />
          {{ kindLabel(note) }} ·
          <time :datetime="note.date">{{ dateLabel(note) }}</time>
        </p>
      </header>
      <details v-if="sections.length > 2" ref="toc" class="mb-6">
        <summary
          class="focus flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold underline decoration-[var(--pencil)] decoration-2 underline-offset-4"
        >
          <span class="i-ph-list-bullets" aria-hidden="true" />
          In this note
        </summary>
        <ol class="py-1">
          <li v-for="(s, i) in sections" :key="i" class="rule border-b border-dotted">
            <button
              type="button"
              class="focus min-h-11 w-full py-2 text-left text-sm"
              @click="jump(s)"
            >
              {{ s.textContent }}
            </button>
          </li>
        </ol>
      </details>
      <p v-if="noteLoading" class="ink-soft py-8">Reading the note…</p>
      <div v-if="noteError" role="alert" class="py-2">
        <p class="text-accent-ink">Couldn't read the note. Try again.</p>
        <p class="ink-soft text-sm break-words">{{ noteError }}</p>
        <button type="button" class="btn-tape focus mt-3" @click="retryNote">
          {{ staleNote ? 'Reload' : 'Try again' }}
        </button>
      </div>
      <!-- eslint-disable-next-line vue/no-v-html -- sanitised with DOMPurify in loadNote -->
      <article v-else ref="article" class="prose" v-html="body" />
      <!-- Neighbours as contents lines: the title, leaders, the date at the right edge. -->
      <nav v-if="!noteLoading" aria-label="Other notes" class="mt-12 flex flex-col">
        <button
          v-for="[e, label, icon] in [
            [newer, 'Newer', 'i-ph-arrow-left'],
            [older, 'Older', 'i-ph-arrow-right'],
          ] as const"
          v-show="e"
          :key="label"
          type="button"
          class="focus press min-h-11 w-full py-2.5 text-left"
          @click="e && open(e.id)"
        >
          <span class="ink-soft flex items-center gap-1 text-sm italic">
            <span :class="icon" aria-hidden="true" />
            {{ label }}
          </span>
          <span class="contents-line">
            <span class="min-w-0 font-bold">{{ e?.title }}</span>
            <span class="leader" aria-hidden="true" />
            <span class="whitespace-nowrap tabular-nums">{{ e && dateLabel(e) }}</span>
          </span>
        </button>
        <button type="button" class="btn-tape focus mt-6 self-center" @click="close">
          All news
        </button>
      </nav>
      <BackToTop />
    </section>

    <section v-else-if="!loading" aria-label="Notes">
      <TapGroup
        class="py-1"
        label="Kind"
        variant="box"
        :options="kindOptions"
        :selected="kind"
        @pick="pickKind"
      />
      <TapGroup
        v-if="yearOptions.length"
        class="py-1"
        label="Year"
        variant="box"
        :options="yearOptions"
        :selected="year"
        :cols="Math.min(yearOptions.length, 6)"
        @pick="pickYear"
      />
      <TapGroup
        v-if="year"
        class="py-1"
        label="Month"
        variant="box"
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
            <span class="ink-soft text-sm"> {{ kindLabel(e) }} · {{ dateLabel(e) }} </span>
          </button>
        </li>
      </ol>
    </section>
  </main>
</template>

<style scoped>
/* A contents line: the leaders sit on the last line of a title that wraps. */
.contents-line {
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
.prose {
  line-height: 1.7;
  overflow-wrap: break-word;
}
.prose > :deep(:first-child) {
  margin-top: 0;
}
/* Sections open like a chapter: the mincho a step above body, no rule under it. */
.prose :deep(h2),
.prose :deep(h3),
.prose :deep(h4) {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.35;
  text-wrap: balance;
  margin: 2.5rem 0 0.75rem;
  scroll-margin-top: 1rem;
}
.prose :deep(h5) {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.4;
  text-wrap: balance;
  margin: 1.75rem 0 0.25rem;
}
/* Fine print: smaller and in pencil, its circled rules hung under it. No bar down the side. */
.prose :deep(blockquote) {
  margin: 0.75rem 0;
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--pencil);
}
.prose :deep(blockquote p) {
  margin: 0.375rem 0;
}
.prose :deep(blockquote ul) {
  margin: 0.375rem 0;
  padding-left: 1.25rem;
  list-style: none;
}
.prose :deep(blockquote li) {
  text-indent: -1.25rem;
  padding-left: 1.25rem;
}
.prose :deep(blockquote li > p) {
  margin: 0;
}
.prose :deep(p) {
  margin: 0.75rem 0;
}
.prose :deep(strong) {
  font-weight: 700;
}
.prose :deep(ul),
.prose :deep(ol) {
  margin: 0.75rem 0;
  padding-left: 1.25rem;
  list-style: revert;
}
.prose :deep(li) {
  margin: 0.25rem 0;
}
.prose :deep(li::marker) {
  color: var(--pencil);
}
.prose :deep(img) {
  max-width: 100%;
  height: auto;
  margin: 1rem 0;
  border: 1px solid var(--rule);
}
.prose :deep(table) {
  display: block;
  overflow-x: auto;
  border-collapse: collapse;
  margin: 1rem 0;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}
.prose :deep(th),
.prose :deep(td) {
  border: 1px solid var(--rule);
  padding: 0.375rem 0.5rem;
  text-align: left;
}
.prose :deep(hr) {
  margin: 2rem 0;
  border-top: 1px solid var(--rule);
}
.prose :deep(a) {
  text-decoration: underline;
  text-decoration-color: var(--ink);
  text-underline-offset: 3px;
}
</style>
