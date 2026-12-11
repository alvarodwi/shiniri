import { createRouter, createWebHashHistory } from 'vue-router'

import { NOT_FOUND, REDIRECTS } from './redirects'

import Anomaly from '@/pages/Anomaly.vue'
import Banners from '@/pages/Banners.vue'
import Costumes from '@/pages/Costumes.vue'
import Data from '@/pages/Data.vue'
import Database from '@/pages/Database.vue'
import Equip from '@/pages/Equip.vue'
import Facts from '@/pages/Facts.vue'
import GachaHeatmap from '@/pages/GachaHeatmap.vue'
import Gear from '@/pages/Gear.vue'
import Level from '@/pages/Level.vue'
import Log from '@/pages/Log.vue'
import Modes from '@/pages/Modes.vue'
import News from '@/pages/News.vue'
import Outpost from '@/pages/Outpost.vue'
import Pulls from '@/pages/Pulls.vue'
import Raid from '@/pages/Raid.vue'
import Recap from '@/pages/Recap.vue'
import SpendingPage from '@/pages/Spending.vue'
import Stats from '@/pages/Stats.vue'
import StatsGroup from '@/pages/StatsGroup.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    ...Object.entries(REDIRECTS).map(([path, redirect]) => ({ path, redirect })),
    { path: '/journal/anomaly', component: Anomaly },
    { path: '/journal/gear', component: Gear },
    { path: '/journal/equip', component: Equip },
    { path: '/journal/level', component: Level },
    { path: '/journal/outpost', component: Outpost },
    { path: '/journal/raid', component: Raid },
    { path: '/journal/modes', component: Modes },
    { path: '/gacha/pulls', component: Pulls },
    { path: '/gacha/spending', component: SpendingPage },
    { path: '/gacha/costumes', component: Costumes },
    { path: '/gacha/banners', component: Banners },
    { path: '/stats/recap', component: Recap },
    { path: '/stats/random', component: Facts },
    { path: '/stats/heatmap', component: GachaHeatmap },
    { path: '/stats', component: Stats },
    { path: '/stats/:group', component: StatsGroup },
    { path: '/info/news', component: News },
    { path: '/info/log', component: Log },
    { path: '/info/database', component: Database },
    { path: '/info/data', component: Data },
    NOT_FOUND,
  ],
})
