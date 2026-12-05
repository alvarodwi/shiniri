<script setup lang="ts">
// One row of tap choices, so every picker shares a look. The parent owns the state: `selected`
// says what is on (one value or several) and `pick` reports a tap; toggling is the parent's call.
//   icon  the icon alone at 44px (a class)
//   text  the label alone, bold when on
//   box   a bare word or numeral; the picked one is stuck on as an ink label sticker
//   underline  a bare word underlined in pencil when picked: no room needed round it (a label line)
//   glyph a faded die-cut icon sticker lying flat; the picked one peels up in full ink (gear maker and class)
// `box` and `glyph` pack tight from the left (or into `cols` columns); the rest share the row evenly.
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
    variant?: 'icon' | 'text' | 'box' | 'underline' | 'glyph'
    cols?: number
  }>(),
  { variant: 'text', cols: undefined },
)
const emit = defineEmits<{ pick: [value: string] }>()

const isOn = (v: string) =>
  Array.isArray(props.selected) ? props.selected.includes(v) : props.selected === v

const BASE: Record<string, string> = {
  icon: 'rule grid min-h-11 place-items-center',
  text: 'rule grid min-h-11 place-items-center text-sm',
}
// Paper variants: bare until picked, then a label sticker, a pencil underline or a lifted glyph.
const PENCIL: Record<string, string> = {
  box: 'tap-pencil tap-word tap-label-cell',
  underline: 'tap-pencil tap-word',
  glyph: 'tap-pencil tap-glyph-cell',
}
const iconOnly = ['icon', 'glyph'].includes(props.variant)
const packed = ['box', 'glyph'].includes(props.variant)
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
      packed && !cols
        ? 'flex flex-wrap gap-1'
        : variant === 'underline'
          ? 'grid gap-x-4'
          : 'grid gap-1'
    "
    :style="
      packed && !cols
        ? undefined
        : {
            // Words keep their own width (a long one never wraps); the rest share the row evenly.
            gridTemplateColumns: `repeat(${cols ?? options.length}, ${packed || variant === 'underline' ? 'auto' : 'minmax(0, 1fr)'})`,
            justifyContent: 'start',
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
          variant === 'glyph' ? 'size-7 object-contain' : 'size-6 object-contain',
          o.color ? variant === 'glyph' && 'tap-color' : 'tap-glyph',
        ]"
        :style="variant === 'glyph' ? stickerStyle(i) : undefined"
      />
      <span v-else-if="variant === 'box'" class="tap-label" :style="stickerStyle(i)">
        <slot name="label" :option="o">{{ o.label }}</slot>
      </span>
      <slot v-else name="label" :option="o">{{ o.label }}</slot>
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
