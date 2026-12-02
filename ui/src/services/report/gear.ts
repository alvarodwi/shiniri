import type { GroupDef } from '@/services/report/types'

const any = { source: 'any source' }
export const GEAR: GroupDef = {
  id: 'gear',
  title: 'Gear',
  blocks: [
    {
      title: 'Pieces by manufacturer',
      bar: true,
      lines: [{ label: '', fact: 'gear-manufacturer-share', values: any, each: 'manufacturer' }],
    },
    {
      title: 'Pieces by class',
      bar: true,
      lines: [{ label: '', fact: 'gear-class-share', values: any, each: 'class' }],
    },
    {
      lines: [
        { label: 'Gear obtained', fact: 'gear-pieces' },
        { label: 'Top gear piece', fact: 'gear-top-piece' },
        { label: 'Pieces sacrificed', fact: 'furnace-sacrificed' },
        { label: 'Furnace attempts', fact: 'furnace-attempts' },
        { label: 'Favourite furnace target', fact: 'furnace-top-target' },
      ],
    },
  ],
}
