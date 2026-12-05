<script setup lang="ts">
// One row of tap choices, so every picker shares a look. The parent owns the state: `selected`
// says what is on (one value or several) and `pick` reports a tap; toggling is the parent's call.
//   icon  the icon alone at 44px (a class)
//   chip  a 44px square with a 20px icon for filter rows
//   text  the label alone, bold when on
//   ring  a bare numeral; the picked one gets a pencil circle drawn round it (a short count)
//   box   a bare word; the picked one gets a pencil box drawn round it (names too long for a ring)
//   underline  a bare word underlined in pencil when picked: no room needed round it (a label line)
//   glyph a bare icon in ink; the picked one peels up as a die-cut sticker (gear maker and class)
// Game glyphs are white, so they invert on paper and again on the selected fill in dark mode;
// A `label` slot (given the option) replaces the text, for a label that carries its own icon.
// `color` marks an icon that is already coloured and must never invert.
import { stickerStyle } from '@/utils/sticker'

export type TapOption = {
  value: string
  label: string
  icon?: string
  color?: boolean
  disabled?: boolean
  dim?: boolean
}

const props = withDefaults(
  defineProps<{
    options: readonly TapOption[]
    selected: string | readonly string[] | null
    label: string
    variant?: 'icon' | 'chip' | 'text' | 'ring' | 'box' | 'underline' | 'glyph'
    cols?: number
  }>(),
  { variant: 'text', cols: undefined },
)
const emit = defineEmits<{ pick: [value: string] }>()

const isOn = (v: string) =>
  Array.isArray(props.selected) ? props.selected.includes(v) : props.selected === v

const BASE: Record<string, string> = {
  icon: 'rule grid min-h-11 place-items-center',
  chip: 'rule grid size-11 place-items-center',
  text: 'rule grid min-h-11 place-items-center text-sm',
}
// Pencil variants: no box until picked, then a hand-drawn mark (SVG below).
const PENCIL: Record<string, string> = {
  ring: 'tap-pencil tap-ring',
  box: 'tap-pencil tap-box',
  underline: 'tap-pencil tap-box',
  glyph: 'tap-pencil tap-glyph-cell',
}
const iconOnly = ['icon', 'chip', 'glyph'].includes(props.variant)
const cell = (o: TapOption) =>
  PENCIL[props.variant]
    ? ['focus', PENCIL[props.variant], o.dim && !isOn(o.value) ? 'opacity-35' : '']
    : boxed(o)
const boxed = (o: TapOption) => [
  'focus press border',
  BASE[props.variant],
  isOn(o.value)
    ? `tap-pick ${props.variant === 'text' ? 'font-semibold' : ''} ${o.color ? '' : 'dark:[&_img]:invert'}`
    : o.color
      ? ''
      : '[&_img]:invert dark:[&_img]:invert-0',
  o.dim && !isOn(o.value) ? 'opacity-35' : '',
  'disabled:opacity-45',
]
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    :class="
      variant === 'chip' ? 'flex gap-1' : variant === 'underline' ? 'grid gap-x-4' : 'grid gap-1'
    "
    :style="
      variant === 'chip'
        ? undefined
        : {
            // Words keep their own width (a long one never wraps); the rest share the row evenly.
            gridTemplateColumns: `repeat(${cols ?? options.length}, ${variant === 'box' || variant === 'underline' ? 'auto' : 'minmax(0, 1fr)'})`,
          }
    "
  >
    <button
      v-for="(o, i) in options"
      :key="o.value"
      type="button"
      :aria-label="iconOnly ? o.label : undefined"
      :title="iconOnly ? o.label : undefined"
      :aria-pressed="isOn(o.value)"
      :disabled="o.disabled"
      :class="cell(o)"
      @click="emit('pick', o.value)"
    >
      <img
        v-if="o.icon"
        :src="o.icon"
        alt=""
        :class="[
          variant === 'chip'
            ? 'size-5 object-contain'
            : variant === 'glyph'
              ? 'size-7 object-contain'
              : 'size-6 object-contain',
          o.color ? variant === 'glyph' && 'tap-color' : 'tap-glyph',
        ]"
        :style="variant === 'glyph' ? stickerStyle(i) : undefined"
      />
      <slot v-else name="label" :option="o">{{ o.label }}</slot>
      <svg
        v-if="variant === 'ring' && isOn(o.value)"
        class="tap-mark tap-ring-mark"
        viewBox="0 0 60 44"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M14 9 C24 3 44 4 52 13 C59 21 55 35 41 39 C27 43 9 39 6 28 C3 18 11 9 24 6" />
      </svg>
      <svg
        v-if="variant === 'box' && isOn(o.value)"
        class="tap-mark tap-box-mark"
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M6 4 C30 2 70 3 96 5 C98 15 97 27 95 37 C68 39 32 38 4 36 C2 26 3 14 5 3 L14 2" />
      </svg>
      <svg
        v-if="variant === 'underline' && isOn(o.value)"
        class="tap-mark chapter-mark"
        viewBox="0 0 100 8"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M3 5 C18 3 38 6 58 4.5 C74 3.5 88 5.5 97 3" />
      </svg>
    </button>
  </div>
</template>
