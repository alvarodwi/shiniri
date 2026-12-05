<script setup lang="ts">
// A label led by its in-game currency icon; the text stays beside it.
defineProps<{
  currency:
    | 'gems'
    | 'recruit_voucher'
    | 'adv_recruit_voucher'
    | 'social_points'
    | 'gold_mileage'
    | 'silver_mileage'
    | 'union_chip'
    | 'credits'
    | 'battle_data'
    | 'core_dust'
}>()
const base = import.meta.env.BASE_URL
</script>

<template>
  <span class="inline-flex items-center gap-1.5">
    <img :src="`${base}img/items/currencies/${currency}.webp`" alt="" class="sticker-sm size-6" />
    <span><slot /></span>
  </span>
</template>
