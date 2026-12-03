export type NavGroup = {
  key: 'journal' | 'gacha' | 'info' | 'facts' | 'stats'
  label: string
  to: string
  icon: string
  links: { to: string; label: string; icon: string }[]
}

export const NAV: NavGroup[] = [
  {
    key: 'journal',
    label: 'Journal',
    icon: 'i-ph-notebook-duotone',
    to: '/journal/anomaly',
    links: [
      { to: '/journal/anomaly', label: 'Anomaly', icon: 'i-ph-warning-diamond-duotone' },
      { to: '/journal/gear', label: 'Gear', icon: 'i-ph-sword-duotone' },
      { to: '/journal/equip', label: 'Equip', icon: 'i-ph-shield-duotone' },
      { to: '/journal/level', label: 'Level', icon: 'i-ph-chart-line-up-duotone' },
      { to: '/journal/outpost', label: 'Outpost', icon: 'i-ph-buildings-duotone' },
      { to: '/journal/raid', label: 'Raid', icon: 'i-ph-crosshair-duotone' },
    ],
  },
  {
    key: 'gacha',
    label: 'Gacha',
    icon: 'i-ph-sparkle-duotone',
    to: '/gacha/pulls',
    links: [
      { to: '/gacha/pulls', label: 'Pulls', icon: 'i-ph-ticket-duotone' },
      { to: '/gacha/costumes', label: 'Costumes', icon: 'i-ph-t-shirt-duotone' },
      { to: '/gacha/banners', label: 'Banners', icon: 'i-ph-flag-banner-duotone' },
      { to: '/gacha/spending', label: 'Spending', icon: 'i-ph-coins-duotone' },
    ],
  },
  {
    key: 'info',
    label: 'Info',
    icon: 'i-ph-info-duotone',
    to: '/info/news',
    links: [
      { to: '/info/news', label: 'News', icon: 'i-ph-newspaper-duotone' },
      { to: '/info/log', label: 'Log', icon: 'i-ph-scroll-duotone' },
    ],
  },
  { key: 'facts', label: 'Facts', icon: 'i-ph-lightbulb-duotone', to: '/facts', links: [] },
  { key: 'stats', label: 'Stats', icon: 'i-ph-chart-bar-duotone', to: '/stats', links: [] },
]

export const groupOf = (path: string): NavGroup | null =>
  NAV.find((g) => path === g.to || path.startsWith(`/${g.key}/`)) ?? null
