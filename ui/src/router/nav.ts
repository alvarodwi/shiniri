export type NavGroup = {
  key: 'journal' | 'gacha' | 'info' | 'stats'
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
      { to: '/journal/modes', label: 'Modes', icon: 'i-ph-tower-duotone' },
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
      { to: '/info/database', label: 'Database', icon: 'i-ph-database-duotone' },
      { to: '/info/data', label: 'Data', icon: 'i-ph-hard-drives-duotone' },
    ],
  },
  {
    key: 'stats',
    label: 'Stats',
    icon: 'i-ph-chart-bar-duotone',
    to: '/stats/recap',
    links: [
      { to: '/stats/recap', label: 'Recap', icon: 'i-ph-clock-counter-clockwise-duotone' },
      { to: '/stats/random', label: 'Facts', icon: 'i-ph-lightbulb-duotone' },
      { to: '/stats', label: 'Report', icon: 'i-ph-chart-bar-duotone' },
      { to: '/stats/heatmap', label: 'Heatmap', icon: 'i-ph-calendar-dots-duotone' },
    ],
  },
]

export const groupOf = (path: string): NavGroup | null =>
  NAV.find((g) => path === g.to || path === `/${g.key}` || path.startsWith(`/${g.key}/`)) ?? null

// The open sub-page: its own path, else the link the path sits under (a Report section under /stats).
export const linkOf = (group: NavGroup, path: string) =>
  group.links.find((l) => l.to === path) ?? group.links.find((l) => path.startsWith(`${l.to}/`))
