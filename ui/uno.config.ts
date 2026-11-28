import { defineConfig, presetAttributify, presetIcons, presetWind3 } from 'unocss'

// The Storefront: glass-white paper and graphite ink swap in dark mode, while the header stays a
// graphite fascia, with brass gold rules and a vermilion shop-sign button. Colours that must change
// per theme (gold, error) are CSS variables from src/styles/shop.css.
export default defineConfig({
  content: { pipeline: { include: [/\.(vue|[jt]sx?)($|\?)/] } },
  presets: [
    presetWind3({ dark: 'class' }),
    presetAttributify(),
    presetIcons({ scale: 1.1, warn: true }),
  ],
  theme: {
    colors: {
      glass: '#f3f6f8',
      graphite: '#151a20',
      fascia: '#161b21',
      seal: '#c23a24',
      gold: 'var(--gold)',
      accent: { DEFAULT: '#d48275', ink: 'var(--err)' },
    },
    fontFamily: { shop: '"Zen Maru Gothic", system-ui, sans-serif' },
  },
  shortcuts: {
    paper: 'bg-glass dark:bg-graphite',
    ink: 'text-graphite dark:text-glass',
    'ink-soft': 'text-graphite/75 dark:text-glass/75',
    rule: 'border-graphite/20 dark:border-glass/20',
    'rule-ink': 'border-graphite/70 dark:border-glass/70',
    focus:
      'outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-seal dark:focus-visible:outline-gold',
    // An outlined 44px text button (Stats).
    'btn-line': 'focus press rule-ink min-h-11 border px-3 text-sm',
    // A 44px text input, select or date field.
    'input-line': 'focus rule-ink paper min-h-11 border px-2',
    press:
      'transition-transform duration-150 ease-out active:translate-y-px motion-reduce:transition-none',
    // A selected tap or toggle: the seal colour.
    'tap-on': 'bg-seal text-glass border-seal',
    // A selected tap in brass; vermilion is kept for Save.
    'tap-pick': 'bg-[var(--pick)] text-[var(--pick-ink)] border-[var(--pick)]',
    // The vermilion seal that every Save and sign-in uses.
    'btn-save':
      'focus mx-auto block min-h-12 w-full max-w-xl rounded-md border-2 border-b-5 border-[#8e2514] bg-seal font-semibold tracking-wide text-[#fff6e6] transition-transform duration-150 active:translate-y-[3px] active:border-b-2 disabled:opacity-45 motion-reduce:transition-none',
    'page-title': 'font-shop text-2xl font-normal tracking-wide border-b-2 border-gold pb-1',
    savebar: 'paper fixed inset-x-0 bottom-0 mx-auto max-w-xl border-t-2 border-gold px-4 py-3',
  },
})
