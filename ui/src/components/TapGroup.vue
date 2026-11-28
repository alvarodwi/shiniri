<script setup lang="ts">
// One row of tap choices, so every picker shares a look. The parent owns the state: `selected`
// says what is on (one value or several) and `pick` reports a tap; toggling is the parent's call.
//   icon  the icon alone at 44px (a class)
//   chip  a 44px square with a 20px icon for filter rows
//   text  the label alone, bold when on
// Game glyphs are white, so they invert on paper and again on the selected fill in dark mode;
// A `label` slot (given the option) replaces the text, for a label that carries its own icon.
// `color` marks an icon that is already coloured and must never invert.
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
    variant?: 'icon' | 'chip' | 'text'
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
const cell = (o: TapOption) => [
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
    :class="variant === 'chip' ? 'flex gap-1' : 'grid gap-1'"
    :style="
      variant === 'chip'
        ? undefined
        : { gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }
    "
  >
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      :aria-label="variant === 'icon' || variant === 'chip' ? o.label : undefined"
      :title="variant === 'icon' || variant === 'chip' ? o.label : undefined"
      :aria-pressed="isOn(o.value)"
      :disabled="o.disabled"
      :class="cell(o)"
      @click="emit('pick', o.value)"
    >
      <img
        v-if="o.icon"
        :src="o.icon"
        alt=""
        :class="variant === 'chip' ? 'size-5 object-contain' : 'size-6 object-contain'"
      />
      <slot v-else name="label" :option="o">{{ o.label }}</slot>
    </button>
  </div>
</template>
