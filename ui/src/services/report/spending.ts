import type { GroupDef } from '@/services/report/types'

// Rupiah first, USD in brackets: the facts already word it that way.
export const SPENDING: GroupDef = {
  id: 'spending',
  title: 'Spending',
  blocks: [
    {
      title: 'Money by purchase type',
      bar: true,
      total: { label: 'Total', fact: 'spending-total', values: { type: 'any type' } },
      lines: [{ label: '', fact: 'spending-total', each: 'type' }],
    },
    {
      lines: [
        { label: 'Purchases', fact: 'spending-count', values: { type: 'any type' } },
        { label: 'Priciest purchase', fact: 'spending-priciest', values: { type: 'any type' } },
        { label: 'Priciest month', fact: 'spending-worst-month' },
        { label: 'Longest restraint', fact: 'spending-dry-spell', values: { type: 'any type' } },
        { label: 'Pass lapses', fact: 'spending-pass-lapse' },
        { label: 'Costume money', fact: 'spending-costume-total' },
        { label: 'Average costume price', fact: 'spending-costume-average' },
        { label: 'Top NIKKE by spend', fact: 'spending-victim' },
        { label: 'Daily cost', fact: 'spending-daily' },
      ],
    },
  ],
}
