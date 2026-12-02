import type { GroupDef } from '@/services/report/types'

const campaign = { mode: 'any mode' }
const tower = { group: 'any manufacturer tower' }
export const MODES: GroupDef = {
  id: 'modes',
  title: 'Modes',
  blocks: [
    {
      title: 'Campaign: clears by NIKKE',
      bar: true,
      total: 'sum',
      lines: [
        { label: '', fact: 'campaign-nikke-clears', values: campaign, each: 'nikke', top: 5 },
      ],
    },
    {
      title: 'Campaign',
      lines: [
        { label: 'Stages cleared', fact: 'campaign-stage-count', values: campaign },
        { label: 'Busiest day', fact: 'campaign-busiest-day', values: campaign },
        { label: 'Fastest chapter', fact: 'campaign-fastest-chapter', values: campaign },
        { label: 'Slowest chapter', fact: 'campaign-slowest-chapter', values: campaign },
        { label: 'Longest wall', fact: 'campaign-longest-wall', values: campaign },
        { label: 'Different NIKKEs', fact: 'campaign-different-nikkes', values: campaign },
        { label: 'Favourite NIKKE', fact: 'campaign-favourite-nikke', values: campaign },
        { label: 'Favourite team', fact: 'campaign-favourite-team', values: campaign },
        { label: 'Boss favourite', fact: 'campaign-boss-favourite', values: campaign },
      ],
    },
    {
      title: 'Tower: clears by NIKKE',
      bar: true,
      total: 'sum',
      lines: [{ label: '', fact: 'tower-nikke-clears', values: tower, each: 'nikke', top: 5 }],
    },
    {
      title: 'Tower',
      lines: [
        { label: 'Floors cleared', fact: 'tower-floor-count', values: tower },
        { label: 'Fastest 25 floors', fact: 'tower-fastest-milestone' },
        { label: 'Tribe wall', fact: 'tower-tribe-wall' },
        { label: 'Full days', fact: 'tower-full-days' },
        { label: 'Idle days', fact: 'tower-idle-days' },
        { label: 'Full streak', fact: 'tower-full-streak' },
        { label: 'Clean sweeps', fact: 'tower-clean-sweeps' },
        { label: 'Favourite NIKKE', fact: 'tower-favourite-nikke' },
        { label: 'Specialist', fact: 'tower-specialist' },
      ],
    },
  ],
}
