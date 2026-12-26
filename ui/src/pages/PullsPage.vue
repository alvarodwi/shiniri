<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ChapterTabs from '@/components/ChapterTabs.vue'
import EventPage from '@/pages/EventPage.vue'
import ExchangePage from '@/pages/ExchangePage.vue'
import MoldsPage from '@/pages/MoldsPage.vue'
import OrdinaryPage from '@/pages/OrdinaryPage.vue'
import OtherPage from '@/pages/OtherPage.vue'
import SocialPage from '@/pages/SocialPage.vue'
import { PULL_FORMS, parseForm, readLastForm, rememberForm } from '@/services/gacha/pullForms'
import type { PullFormKey } from '@/services/gacha/pullForms'
import { useEventStore } from '@/stores/eventStore'
import { useExchangeStore } from '@/stores/exchangeStore'
import { useMoldsStore } from '@/stores/moldsStore'
import { useOrdinaryStore } from '@/stores/ordinaryStore'
import { useOtherStore } from '@/stores/otherStore'
import { useSocialStore } from '@/stores/socialStore'

const pages = {
  social: SocialPage,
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

const options = computed(() =>
  PULL_FORMS.map((f) => ({ value: f.key, label: f.label, dirty: stores[f.key].isDirty })),
)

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

// KeepAlive holds every form's draft, so a switch keeps it; a dot on the tab says it is waiting.
function pick(key: PullFormKey) {
  if (key === current.value) return
  current.value = key
  rememberForm(key)
}

// The same bookmark opened while Pulls is already on screen only changes the query.
watch(
  () => parseForm(route.query.form),
  (form) => {
    if (!form) return
    pick(form)
    router.replace({ query: {} })
  },
)
</script>

<template>
  <main>
    <header class="mx-auto flex max-w-xl flex-col px-4 pt-4">
      <p class="running-head">Gacha</p>
      <ChapterTabs
        id="pulls"
        label="Pull form"
        :options="options"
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
