<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import TapGroup from '@/components/TapGroup.vue'
import SoloRaid from '@/pages/SoloRaid.vue'
import UnionRaid from '@/pages/UnionRaid.vue'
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
</script>

<template>
  <main>
    <TapGroup
      class="mx-auto max-w-xl px-4 pt-4"
      label="Raid"
      :options="OPTIONS"
      :selected="current"
      @pick="pick($event as RaidViewKey)"
    />
    <KeepAlive>
      <SoloRaid v-if="current === 'solo'" />
      <UnionRaid v-else />
    </KeepAlive>
  </main>
</template>
