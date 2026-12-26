<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import ChapterTabs from '@/components/ChapterTabs.vue'
import RaidRushPage from '@/pages/RaidRushPage.vue'
import SoloRaidPage from '@/pages/SoloRaidPage.vue'
import UnionRaidPage from '@/pages/UnionRaidPage.vue'
import { allowSwitch } from '@/services/gacha/pullForms'
import { RAID_VIEWS, parseView, readLastView, rememberView } from '@/services/unionRaid/raidView'
import type { RaidViewKey } from '@/services/unionRaid/raidView'
import { useSoloRaidStore } from '@/stores/soloRaidStore'

const OPTIONS = RAID_VIEWS.map((v) => ({ value: v.key, label: v.label }))
const solo = useSoloRaidStore()

const route = useRoute()
const router = useRouter()
// An old bookmark (/#/solo-raid) arrives as ?view=solo: open it once, then drop the query.
const fromBookmark = parseView(route.query.view)
const current = ref<RaidViewKey>(fromBookmark ?? readLastView())
if (fromBookmark) {
  rememberView(fromBookmark)
  router.replace({ query: {} })
}

// Only Solo has input, so only leaving Solo can lose any.
function pick(key: RaidViewKey) {
  if (key === current.value) return
  if (current.value === 'solo') {
    if (!allowSwitch(solo.isDirty, (m) => window.confirm(m))) return
    solo.discard()
  }
  current.value = key
  rememberView(key)
}

// A Rush line opens its season on the Solo tab.
const focus = ref<{ season: number } | null>(null)
function openSeason(season: number) {
  pick('solo')
  focus.value = { season }
}

// The same bookmark opened while Raid is already on screen only changes the query.
watch(
  () => parseView(route.query.view),
  (view) => {
    if (!view) return
    pick(view)
    router.replace({ query: {} })
  },
)
</script>

<template>
  <main>
    <header class="flex flex-col px-4 pt-4">
      <p class="running-head">Journal</p>
      <h2 class="sr-only">Raid</h2>
      <ChapterTabs
        id="raid"
        label="Raid"
        :options="OPTIONS"
        :selected="current"
        @pick="pick($event as RaidViewKey)"
      />
    </header>
    <div :id="`raid-panel-${current}`" role="tabpanel" :aria-labelledby="`raid-tab-${current}`">
      <KeepAlive>
        <SoloRaidPage v-if="current === 'solo'" :focus="focus" />
        <RaidRushPage v-else-if="current === 'rush'" @open="openSeason" />
        <UnionRaidPage v-else />
      </KeepAlive>
    </div>
  </main>
</template>
