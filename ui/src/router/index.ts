import { createRouter, createWebHashHistory } from 'vue-router'

import { NOT_FOUND, REDIRECTS } from './redirects'

import AnomalyPage from '@/pages/AnomalyPage.vue'
import BannersPage from '@/pages/BannersPage.vue'
import CostumesPage from '@/pages/CostumesPage.vue'
import DatabasePage from '@/pages/DatabasePage.vue'
import DataPage from '@/pages/DataPage.vue'
import EquipPage from '@/pages/EquipPage.vue'
import FactsPage from '@/pages/FactsPage.vue'
import GachaHeatmapPage from '@/pages/GachaHeatmapPage.vue'
import GearPage from '@/pages/GearPage.vue'
import LogPage from '@/pages/LogPage.vue'
import ModesPage from '@/pages/ModesPage.vue'
import NewsPage from '@/pages/NewsPage.vue'
import OutpostPage from '@/pages/OutpostPage.vue'
import PullsPage from '@/pages/PullsPage.vue'
import RaidPage from '@/pages/RaidPage.vue'
import RecapPage from '@/pages/RecapPage.vue'
import SpendingPage from '@/pages/SpendingPage.vue'
import StatsGroupPage from '@/pages/StatsGroupPage.vue'
import StatsPage from '@/pages/StatsPage.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    ...Object.entries(REDIRECTS).map(([path, redirect]) => ({ path, redirect })),
    { path: '/journal/anomaly', component: AnomalyPage },
    { path: '/journal/gear', component: GearPage },
    { path: '/journal/equip', component: EquipPage },
    { path: '/journal/outpost', component: OutpostPage },
    { path: '/journal/raid', component: RaidPage },
    { path: '/journal/modes', component: ModesPage },
    { path: '/gacha/pulls', component: PullsPage },
    { path: '/gacha/spending', component: SpendingPage },
    { path: '/gacha/costumes', component: CostumesPage },
    { path: '/gacha/banners', component: BannersPage },
    { path: '/stats/recap', component: RecapPage },
    { path: '/stats/random', component: FactsPage },
    { path: '/stats/heatmap', component: GachaHeatmapPage },
    { path: '/stats', component: StatsPage },
    { path: '/stats/:group', component: StatsGroupPage },
    { path: '/info/news', component: NewsPage },
    { path: '/info/log', component: LogPage },
    { path: '/info/database', component: DatabasePage },
    { path: '/info/data', component: DataPage },
    NOT_FOUND,
  ],
})
