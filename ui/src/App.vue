<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'

import { NAV, groupOf } from '@/router/nav'
import { useAuthStore } from '@/stores/authStore'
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
const group = computed(() => groupOf(route.path))
// The Facts page carries its own Yan art.
const showYan = computed(() => auth.signedIn && group.value?.key !== 'facts')
</script>

<template>
  <div class="paper ink rule mx-auto flex min-h-dvh max-w-xl flex-col md:border-x">
    <header class="paper ink border-gold border-b-2">
      <!-- The fascia stays graphite in both themes, so its colours are fixed, not the theme's. -->
      <div class="fascia bg-fascia text-glass">
        <div
          class="mx-auto flex max-w-xl items-center gap-4 overflow-hidden px-4"
          :class="showYan ? 'h-24' : 'h-16'"
        >
          <div v-if="showYan" class="relative -ml-4 h-full w-28 shrink-0" aria-hidden="true">
            <img
              :src="`${base}img/yan-default.webp`"
              alt=""
              width="3196"
              height="2576"
              class="pointer-events-none absolute top-0 left-[-7rem] h-52 w-auto max-w-none select-none"
            />
          </div>
          <div class="flex min-w-0 flex-col gap-1">
            <h1 class="shop-title text-[2rem] leading-none">Shiniri</h1>
            <span class="text-sm whitespace-nowrap text-[#e3b347]"
              ><span lang="ja">新入り</span>
              <span class="text-glass/60 text-xs">v{{ version }}</span></span
            >
          </div>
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
          class="mx-auto grid max-w-xl px-2"
          :style="{ gridTemplateColumns: `repeat(${NAV.length}, minmax(0, 1fr))` }"
        >
          <RouterLink
            v-for="g in NAV"
            :key="g.key"
            :to="g.to"
            :aria-current="group?.key === g.key ? 'true' : undefined"
            class="focus press flex min-h-11 items-center justify-center gap-1.5 border-b-3 text-sm whitespace-nowrap"
            :class="
              group?.key === g.key
                ? 'border-[#e3b347] font-semibold text-[#e3b347]'
                : 'text-glass/80 hover:text-glass border-transparent'
            "
          >
            <span :class="g.icon" aria-hidden="true" />
            {{ g.label }}
          </RouterLink>
        </nav>
      </div>
      <nav
        v-if="auth.signedIn && group?.links.length"
        aria-label="Section"
        class="mx-auto flex max-w-xl flex-wrap gap-x-4 px-4"
      >
        <RouterLink
          v-for="link in group.links"
          :key="link.to"
          :to="link.to"
          class="focus flex min-h-11 items-center gap-1.5 border-b-2 text-sm whitespace-nowrap"
          :class="
            route.path === link.to ? 'border-gold font-semibold' : 'ink-soft border-transparent'
          "
        >
          <span :class="link.icon" aria-hidden="true" />
          {{ link.label }}
        </RouterLink>
      </nav>
    </header>
    <component :is="MockBanner" v-if="MockBanner" />

    <RouterView v-if="auth.signedIn" />

    <main v-else class="flex flex-1 flex-col">
      <div class="relative min-h-72 flex-1" style="background: var(--banner)">
        <img
          :src="`${base}img/yan-burst-smile.webp`"
          alt="Yan, the merchant, smiling behind her red fan"
          width="5607"
          height="2874"
          class="absolute inset-0 h-full w-full object-cover object-[50%_25%]"
        />
      </div>
      <div
        class="paper border-gold relative -mt-4 border-t-4 px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <p class="shop-title text-2xl leading-snug">
          Welcome,
          <span class="text-gold font-bold" lang="ja"
            >「<ruby
              >新入り<rt
                class="ink-soft [font-family:'Zen_Kaku_Gothic_New',system-ui,sans-serif] text-sm font-semibold tracking-wide"
                >rookie</rt
              ></ruby
            >」</span
          >
        </p>
        <button class="btn-save mt-4" :disabled="auth.busy" @click="auth.signIn()">
          {{ auth.busy ? 'Signing in…' : 'Enter' }}
        </button>
        <p v-if="auth.error" role="alert" class="text-accent-ink mt-3">{{ auth.error }}</p>
      </div>
    </main>
  </div>
</template>
