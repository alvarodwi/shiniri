// Old flat paths keep working for bookmarks. Each old form path lands on Pulls with that form.
export const REDIRECTS: Record<string, string> = {
  '/': '/journal/anomaly',
  '/anomaly': '/journal/anomaly',
  '/gear': '/journal/gear',
  '/level': '/journal/outpost?tab=level',
  '/journal/level': '/journal/outpost?tab=level',
  '/solo-raid': '/journal/raid?view=solo',
  '/journal/solo-raid': '/journal/raid?view=solo',
  '/spending': '/gacha/spending',
  '/costumes': '/gacha/costumes',
  '/social': '/gacha/pulls?form=social',
  '/event': '/gacha/pulls?form=event',
  '/ordinary': '/gacha/pulls?form=ordinary',
  '/mold': '/gacha/pulls?form=mold',
  '/exchange': '/gacha/pulls?form=exchange',
  '/extra': '/gacha/pulls?form=extra',
  '/log': '/info/log',
  '/info': '/info/news',
  '/special': '/journal/anomaly',
  '/facts': '/stats/random',
  '/stats/pinned': '/stats/random',
  '/journal/recap': '/stats/recap',
  '/gacha/recap': '/stats/recap',
  '/stats/gacha-heatmap': '/stats/heatmap',
}

// Any other hash path lands on the default page instead of rendering blank.
export const NOT_FOUND = { path: '/:pathMatch(.*)*', redirect: REDIRECTS['/'] }
