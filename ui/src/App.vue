<script setup lang="ts">
import { computed, defineAsyncComponent, watch } from 'vue'
import { useRoute } from 'vue-router'

import { NAV, groupOf, linkOf } from '@/router/nav'
import { readCache, useAuthStore } from '@/stores/authStore'
import { useTheme } from '@/utils/theme'

const auth = useAuthStore()
const { theme, toggle: toggleTheme } = useTheme()
const route = useRoute()
const version = __APP_VERSION__
const base = import.meta.env.BASE_URL
// Loaded only in mock mode, so builds don't carry the banner either.
const MockBanner = __MOCK__
  ? defineAsyncComponent(() => import('@/components/MockBanner.vue'))
  : null
const staleAge = computed(() => {
  const at = readCache.staleReadAt.value
  return at === null ? null : Math.max(1, Math.round((Date.now() - at) / 3600000))
})
// The stale line belongs to the page whose read hit the limit.
watch(
  () => route.path,
  () => (readCache.staleReadAt.value = null),
)
const group = computed(() => groupOf(route.path))
const openLink = computed(() => group.value && linkOf(group.value, route.path))
</script>

<template>
  <div class="book paper ink rule mx-auto flex min-h-dvh max-w-xl flex-col md:border-x">
    <!-- Desktop: the book's ribbon, peeking out above the top edge (DESIGN.md, the desk). -->
    <span class="book-ribbon" aria-hidden="true" />
    <header class="paper ink rule border-b">
      <div class="flex h-14 items-center gap-2.5 pr-1 pl-3">
        <!-- Yan's toolbar avatar, a die-cut head sticker: one of her three places (DESIGN.md). -->
        <img
          v-if="auth.signedIn"
          :src="`${base}img/yan-head.webp`"
          alt=""
          width="200"
          height="192"
          class="sticker toolbar-yan"
        />
        <h1 class="text-xl leading-none font-semibold">Shiniri</h1>
        <span class="font-display ink-soft text-sm" lang="ja">新入り</span>
        <span class="ink-soft hidden text-xs tabular-nums sm:inline">v{{ version }}</span>
        <div class="ml-auto flex items-center">
          <button
            type="button"
            :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
            class="focus press flex min-h-11 min-w-11 items-center justify-center text-lg"
            @click="toggleTheme()"
          >
            <span
              :class="theme === 'dark' ? 'i-ph-sun-duotone' : 'i-ph-moon-duotone'"
              aria-hidden="true"
            />
          </button>
          <button
            v-if="auth.signedIn"
            type="button"
            aria-label="Sign out"
            class="focus press flex min-h-11 min-w-11 items-center justify-center text-lg"
            @click="auth.signOut()"
          >
            <span class="i-ph-sign-out-duotone" aria-hidden="true" />
          </button>
        </div>
      </div>
      <nav
        v-if="auth.signedIn"
        aria-label="Main"
        class="grid px-1"
        :style="{ gridTemplateColumns: `repeat(${NAV.length}, minmax(0, 1fr))` }"
      >
        <RouterLink
          v-for="g in NAV"
          :key="g.key"
          :to="g.to"
          :aria-current="group?.key === g.key ? 'true' : undefined"
          class="focus flex min-h-11 items-center justify-center text-[0.9375rem] whitespace-nowrap"
          :class="
            group?.key === g.key ? 'ink font-semibold italic' : 'ink-soft hover:text-[var(--ink)]'
          "
        >
          {{ g.label }}
        </RouterLink>
      </nav>
      <nav
        v-if="auth.signedIn && group?.links.length"
        aria-label="Section"
        class="rule flex [scrollbar-width:none] gap-x-3.5 overflow-x-auto border-t px-4"
      >
        <RouterLink
          v-for="link in group.links"
          :key="link.to"
          :to="link.to"
          :aria-current="openLink === link ? 'true' : undefined"
          class="focus flex min-h-11 min-w-11 items-center justify-center border-b-[1.5px] text-[0.9375rem] whitespace-nowrap"
          :class="
            openLink === link
              ? 'ink border-[var(--ink)] font-semibold'
              : 'ink-soft border-transparent'
          "
        >
          {{ link.label }}
        </RouterLink>
      </nav>
    </header>
    <component :is="MockBanner" v-if="MockBanner" />

    <p v-if="staleAge !== null" class="ink-soft px-4 pt-2 text-sm italic" role="status">
      Google's rate limit hit: from cache, {{ staleAge }} h old.
    </p>

    <RouterView v-if="auth.signedIn" />

    <main v-else class="signin">
      <img
        :src="`${base}img/yan-burst-smile.webp`"
        alt="Yan, the merchant, smiling behind her red fan"
        width="5607"
        height="2874"
        class="sticker signin-art"
      />
      <div class="signin-title">
        <p class="font-display">
          <span class="signin-welcome ink-soft">Welcome,</span>
          <span class="signin-kanji" lang="ja"
            >「<ruby>新入り<rt>rookie</rt></ruby
            >」</span
          >
        </p>
        <button class="btn-save mt-6" :disabled="auth.busy" @click="auth.signIn()">
          {{ auth.busy ? 'Signing in…' : 'Enter' }}
        </button>
        <p v-if="auth.error" role="alert" class="text-accent-ink mt-3">{{ auth.error }}</p>
      </div>
    </main>
  </div>
</template>
