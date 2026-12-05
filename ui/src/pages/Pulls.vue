<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ChapterTabs from '@/components/ChapterTabs.vue'
import EventPage from '@/pages/Event.vue'
import ExchangePage from '@/pages/Exchange.vue'
import MoldsPage from '@/pages/Molds.vue'
import OrdinaryPage from '@/pages/Ordinary.vue'
import OtherPage from '@/pages/Other.vue'
import Social from '@/pages/Social.vue'
import {
  PULL_FORMS,
  allowSwitch,
  parseForm,
  readLastForm,
  rememberForm,
} from '@/services/gacha/pullForms'
import type { PullFormKey } from '@/services/gacha/pullForms'
import { useEventStore } from '@/stores/eventStore'
import { useExchangeStore } from '@/stores/exchangeStore'
import { useMoldsStore } from '@/stores/moldsStore'
import { useOrdinaryStore } from '@/stores/ordinaryStore'
import { useOtherStore } from '@/stores/otherStore'
import { useSocialStore } from '@/stores/socialStore'

const FORM_OPTIONS = PULL_FORMS.map((f) => ({ value: f.key, label: f.label }))

const pages = {
  social: Social,
  event: EventPage,
  ordinary: OrdinaryPage,
  mold: MoldsPage,
  exchange: ExchangePage,
  extra: OtherPage,
}
const stores = {
  social: useSocialStore(),
  event: useEventStore(),
  ordinary: useOrdinaryStore(),
  mold: useMoldsStore(),
  exchange: useExchangeStore(),
  extra: useOtherStore(),
}

const route = useRoute()
const router = useRouter()
// An old bookmark (/#/mold) arrives as ?form=mold: open that form once, then drop the query so a
// reload goes back to the remembered one.
const fromBookmark = parseForm(route.query.form)
const current = ref<PullFormKey>(fromBookmark ?? readLastForm())
if (fromBookmark) {
  rememberForm(fromBookmark)
  router.replace({ query: {} })
}

function pick(key: PullFormKey) {
  if (key === current.value) return
  const leaving = stores[current.value]
  if (allowSwitch(leaving.isDirty, (m) => window.confirm(m))) {
    leaving.discard() // confirmed: the old input must not come back, or Save would write it
    current.value = key
    rememberForm(key)
  }
}
</script>

<template>
  <main>
    <header class="mx-auto flex max-w-xl flex-col px-4 pt-4">
      <p class="running-head">Gacha</p>
      <ChapterTabs
        id="pulls"
        label="Pull form"
        :options="FORM_OPTIONS"
        :selected="current"
        @pick="pick($event as PullFormKey)"
      />
    </header>
    <div :id="`pulls-panel-${current}`" role="tabpanel" :aria-labelledby="`pulls-tab-${current}`">
      <KeepAlive>
        <component :is="pages[current]" />
      </KeepAlive>
    </div>
  </main>
</template>
