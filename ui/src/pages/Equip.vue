<script setup lang="ts">
import { onMounted } from 'vue'

import { useEquipStore } from '@/stores/equipStore'

const store = useEquipStore()

onMounted(() => store.load())
</script>

<template>
  <main class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <h2 class="page-title pt-4">Equip</h2>
    <p class="ink-soft text-sm">
      Gear haul against what your NIKKEs wear. Unused is the gear outside the game; a negative
      number is gear worn but never logged.
    </p>

    <p v-if="store.status === 'loading'" class="ink-soft py-8">Reading the sheet…</p>
    <p v-else-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <p v-else-if="store.loaded && !store.rows.length" class="ink-soft py-8">Nothing logged yet.</p>
    <table v-else-if="store.rows.length" class="w-full text-left text-sm">
      <thead>
        <tr class="field-label">
          <th scope="col">Gear</th>
          <th scope="col" class="text-right">Haul</th>
          <th scope="col" class="text-right">Worn</th>
          <th scope="col" class="text-right">Unused</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in store.rows" :key="`${r.manufacturer}-${r.class}-${r.slot}`">
          <td>{{ r.manufacturer }} {{ r.class }} {{ r.slot }}</td>
          <td class="text-right">{{ r.haul }}</td>
          <td class="text-right">{{ r.equipped }}</td>
          <td class="text-right" :class="{ 'text-accent-ink': r.unused < 0 }">{{ r.unused }}</td>
        </tr>
      </tbody>
    </table>
  </main>
</template>
