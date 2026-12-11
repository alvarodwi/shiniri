import { defineConfig, presetAttributify, presetIcons, presetWind3 } from 'unocss'

// The Annotated Paperback (DESIGN.md): a cream page that turns sepia at night, ink and pencil text,
// field groups on sticky notes and one vermilion Save. Every colour is a CSS variable from
// src/styles/app.css, so a `.note` can re-point them and the same shortcuts draw in note ink.
export default defineConfig({
  content: { pipeline: { include: [/\.(vue|[jt]sx?)($|\?)/] } },
  presets: [
    presetWind3({ dark: 'class' }),
    presetAttributify(),
    presetIcons({ scale: 1.1, warn: true }),
  ],
  theme: {
    colors: {
      // Fixed cream and sepia (the day and night --page), for the few places that want one regardless of theme.
      cream: '#f7f3ea',
      sepia: '#1e1a16',
      seal: 'var(--seal)',
      accent: { DEFAULT: '#f2b8c6', ink: 'var(--err)' },
    },
    fontFamily: {
      display: '"Zen Old Mincho", Literata, serif',
      hand: '"Klee One", Literata, serif',
    },
  },
  shortcuts: {
    paper: 'bg-[var(--page)]',
    ink: 'text-[var(--ink)]',
    'ink-soft': 'text-[var(--pencil)]',
    rule: 'border-[var(--rule)]',
    // A control's edge: 3:1 on the page and on every note.
    'rule-ink': 'border-[var(--line)]',
    focus:
      'outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]',
    // An outlined 44px text button (Stats).
    'btn-line': 'focus press rule-ink min-h-11 rounded-[3px] border px-3 text-sm',
    // A 44px text input, select or date field.
    'input-line': 'focus rule-ink ink min-h-11 rounded-[3px] border bg-[var(--field)] px-2',
    press:
      'transition-transform duration-150 ease-out active:translate-y-px motion-reduce:transition-none',
    // A selected tap or toggle: ink fill (note ink on a note).
    'tap-pick': 'bg-[var(--pick)] text-[var(--pick-ink)] border-[var(--pick)]',
    // The vermilion seal that every Save and sign-in uses. Disabled, it's the seal's dashed outline, not yet stamped.
    'btn-save':
      'focus mx-auto block min-h-12 w-full max-w-xl rounded-md border-2 border-seal bg-seal text-lg font-semibold text-[var(--seal-text)] transition-transform duration-150 active:translate-y-px disabled:border-dashed disabled:bg-transparent disabled:text-seal motion-reduce:transition-none',
    'page-title': 'font-display text-[2rem] font-semibold leading-tight',
    // Running head: group name and date above a chapter title.
    'running-head': 'ink-soft text-xs uppercase tracking-[0.14em]',
    savebar:
      'paper rule flex flex-col gap-2 fixed inset-x-0 bottom-0 mx-auto max-w-xl px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:border-x',
    // Note pastels, in page order (DESIGN.md, Colors: Notes). Use them through StickyNote.
    'note-yellow': 'bg-[var(--note-yellow)]',
    'note-pink': 'bg-[var(--note-pink)]',
    'note-mint': 'bg-[var(--note-mint)]',
    'note-blue': 'bg-[var(--note-blue)]',
    'note-apricot': 'bg-[var(--note-apricot)]',
  },
})
