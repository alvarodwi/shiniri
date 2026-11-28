<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import TapGroup from '@/components/TapGroup.vue'
import EventPage from '@/pages/Event.vue'
import MoldsPage from '@/pages/Molds.vue'
import OrdinaryPage from '@/pages/Ordinary.vue'
import OtherPage from '@/pages/Other.vue'
import Social from '@/pages/Social.vue'
import SpareBodyPage from '@/pages/SpareBody.vue'
import {
  PULL_FORMS,
  allowSwitch,
  parseForm,
  readLastForm,
  rememberForm,
} from '@/services/gacha/pullForms'
import type { PullFormKey } from '@/services/gacha/pullForms'
import { useEventStore } from '@/stores/eventStore'
import { useMoldsStore } from '@/stores/moldsStore'
import { useOrdinaryStore } from '@/stores/ordinaryStore'
import { useOtherStore } from '@/stores/otherStore'
import { useSocialStore } from '@/stores/socialStore'
import { useSpareBodyStore } from '@/stores/spareBodyStore'

const FORM_OPTIONS = PULL_FORMS.map((f) => ({ value: f.key, label: f.label }))

const pages = {
  social: Social,
  event: EventPage,
  ordinary: OrdinaryPage,
  mold: MoldsPage,
  exchange: SpareBodyPage,
  extra: OtherPage,
}
const stores = {
  social: useSocialStore(),
  event: useEventStore(),
  ordinary: useOrdinaryStore(),
  mold: useMoldsStore(),
  exchange: useSpareBodyStore(),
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
    <TapGroup
      class="mx-auto max-w-xl px-4 pt-4"
      label="Pull form"
      :options="FORM_OPTIONS"
      :selected="current"
      :cols="3"
      @pick="pick($event as PullFormKey)"
    />
    <KeepAlive>
      <component :is="pages[current]" />
    </KeepAlive>
  </main>
</template>
