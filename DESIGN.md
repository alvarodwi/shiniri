---
name: Shiniri
description: A shopfront for logging NIKKE progress: glass-white pages (graphite after dark), brass rules and selections, and a vermilion shop-sign button for Save.
colors:
  glass: "#f3f6f8"
  graphite: "#151a20"
  fascia: "#161b21"
  pick-on-paper: "#8f6410"
  pick-on-graphite: "#e3b347"
  seal: "#c23a24"
  seal-edge: "#8e2514"
  seal-text: "#fff6e6"
  gold-on-paper: "#8f6410"
  gold-on-graphite: "#e3b347"
  error-on-paper: "#b3301c"
  error-on-graphite: "#ff9078"
  accent: "#d48275"
typography:
  display:
    fontFamily: "Zen Maru Gothic, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "0.025em"
  wordmark:
    fontFamily: "Zen Maru Gothic, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: "Zen Kaku Gothic New, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
  title:
    fontFamily: "Zen Kaku Gothic New, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.4
  label:
    fontFamily: "Zen Kaku Gothic New, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  none: "0px"
  seal: "6px"
  coin: "9999px"
spacing:
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  button-seal:
    backgroundColor: "{colors.seal}"
    textColor: "{colors.seal-text}"
    rounded: "{rounded.seal}"
    height: "48px"
  button-seal-disabled:
    backgroundColor: "{colors.seal}"
    textColor: "{colors.seal-text}"
  header-shell:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.graphite}"
  coin-icon:
    textColor: "{colors.gold-on-paper}"
    rounded: "{rounded.coin}"
    size: "28px"
  tap-selected:
    backgroundColor: "{colors.pick-on-paper}"
    textColor: "#ffffff"
    height: "44px"
  btn-line:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.graphite}"
    height: "44px"
  cell-picked:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.graphite}"
---

# Design System: Shiniri

<!-- impeccable:design-map -->
Name: Shiniri
Colors: primary: seal #c23a24; secondary: gold-on-paper #8f6410; neutral: glass #f3f6f8; primary: seal-edge #8e2514; primary: seal-text #fff6e6; secondary: gold-on-graphite #e3b347 (+7 more in the sidecar)
Fonts: Zen Maru Gothic (display, wordmark); Zen Kaku Gothic New (body, title, label)
Spacing: sm 8px, md 12px, lg 16px
Radius: none 0px, seal 6px, coin 9999px
North Star: "The Storefront"
Rules:
- The Sign Is The Action Rule. Vermilion marks the one primary action.
- The Brass Is Structure Rule. Gold draws rules, rings and the active item.
- The Swap Rule. Dark mode swaps glass and graphite through the `paper` / `ink` shortcuts and flips `--gold` and `--err`.
- The Signboard Rule. Zen Maru Gothic names things (the app, a page).
- The Tabular Rule. Numeric inputs use tabular figures so columns of counts line up.
- The Chop Rule. Weight comes from a thicker border edge, never from a drop shadow.
- The Full Row Rule. Every input, select and picker button fills its row; a related pair splits the row evenly.
Don't:
- Don't use Zen Maru Gothic for labels, inputs or running text.
- Don't add drop shadows, blur or gradients for depth; use a border edge.
- Don't use vermilion as decoration, for a selected state, or on more than one primary action per screen.
- Don't introduce a third page color in dark mode.
- Don't list logged history on form pages; that belongs to a future dashboard.
Do:
- Do use the `paper`, `ink`, `ink-soft`, `rule`, `rule-ink`, `focus`, `press`, `tap-pick`, `btn-line`, `input-line`, `btn-save`, `savebar` and `page-title` shortcuts from `uno.config.ts`, and `TapGroup` for any row of choices.
- Do keep touch targets at 44px or more and Save at 48px.
- Do keep pages sparse: one column, labels above inputs.
- Do keep every element inside the column on desktop: anything `fixed` offsets from the column edge (`right-[max(1rem,calc(50%_-_17rem))]`), never the viewport edge.
- Do honor `prefers-reduced-motion`, and keep text beside every icon in the markup.
- Do check any new color in both themes; gold and error have separate light and dark values.
Full: .impeccable/design-full.md (read a section when you need its detail)
