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
</script>

<template>
  <div class="paper ink rule mx-auto flex min-h-dvh max-w-xl flex-col md:border-x">
    <header class="paper ink rule border-b">
      <div class="flex h-14 items-center gap-2.5 pr-1 pl-3">
        <!-- Yan's toolbar avatar: one of her three places (DESIGN.md, Toolbar and Yan). -->
        <span
          v-if="auth.signedIn"
          class="relative size-10 shrink-0 overflow-hidden rounded-full bg-[var(--well)]"
          aria-hidden="true"
        >
          <img
            :src="`${base}img/yan-default.webp`"
            alt=""
            width="3196"
            height="2576"
            class="pointer-events-none absolute top-[-3px] left-[-44px] w-[118px] max-w-none select-none"
          />
        </span>
        <h1 class="text-xl leading-none font-semibold">Shiniri</h1>
        <span class="font-shop ink-soft text-sm" lang="ja">新入り</span>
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
        class="rule flex gap-x-3.5 overflow-x-auto border-t px-4 [scrollbar-width:none]"
      >
        <RouterLink
          v-for="link in group.links"
          :key="link.to"
          :to="link.to"
          class="focus flex min-h-11 items-center border-b-[1.5px] text-[0.9375rem] whitespace-nowrap"
          :class="
            route.path === link.to
              ? 'ink border-[var(--ink)] font-semibold'
              : 'ink-soft border-transparent'
          "
        >
          {{ link.label }}
        </RouterLink>
      </nav>
    </header>
    <component :is="MockBanner" v-if="MockBanner" />

    <RouterView v-if="auth.signedIn" />

    <main v-else class="flex flex-1 flex-col justify-center gap-6 px-4 py-8">
      <img
        :src="`${base}img/yan-burst-smile.webp`"
        alt="Yan, the merchant, smiling behind her red fan"
        width="5607"
        height="2874"
        class="sticker mx-auto w-full max-w-md"
        style="--tilt: -4deg"
      />
      <div class="pb-[env(safe-area-inset-bottom)]">
        <p class="font-shop text-center text-[2rem] leading-snug">
          Welcome,
          <span lang="ja"
            >「<ruby
              >新入り<rt class="ink-soft font-[Literata] text-sm tracking-wide">rookie</rt></ruby
            >」</span
          >
        </p>
        <button class="btn-save mt-5" :disabled="auth.busy" @click="auth.signIn()">
          {{ auth.busy ? 'Signing in…' : 'Enter' }}
        </button>
        <p v-if="auth.error" role="alert" class="text-accent-ink mt-3">{{ auth.error }}</p>
      </div>
    </main>
  </div>
</template>
