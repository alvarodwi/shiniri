import type { GroupDef } from '@/services/report/types'

const any = { boss: 'any boss' }
export const ANOMALY: GroupDef = {
  id: 'anomaly',
  title: 'Anomaly',
  blocks: [
    {
      title: 'Runs by boss',
      bar: true,
      total: 'sum',
      lines: [{ label: '', fact: 'anomaly-runs', each: 'boss' }],
    },
    {
      title: 'Gear drops by manufacturer',
      bar: true,
      lines: [{ label: '', fact: 'anomaly-manufacturer-share', values: any, each: 'manufacturer' }],
    },
    {
      lines: [
        { label: 'Anomaly runs', fact: 'anomaly-runs', values: any },
        {
          label: 'Module drop runs',
          fact: 'anomaly-module-runs',
          values: { ...any, size: 'any size' },
        },
        { label: 'Gear drop rate', fact: 'anomaly-gear-rate', values: any },
        { label: 'Modules per run', fact: 'anomaly-modules-per-run', values: any },
        { label: 'Best module day', fact: 'anomaly-best-day', values: any },
        { label: 'Zero module days', fact: 'anomaly-zero-days' },
      ],
    },
  ],
}
