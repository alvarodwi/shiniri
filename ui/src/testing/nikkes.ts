import type { Nikke } from '@/services/nikke/nikkeDatabase'

/** A Nikke as the app reads it, for a component that takes them: a plain Elysion SSR unless told otherwise. */
export const nikke = (name: string, more: Partial<Nikke> = {}): Nikke => ({
  nameCode: name,
  name,
  rarity: 'SSR',
  manufacturer: 'ELYSION',
  class: 'Attacker',
  burst: 'Step3',
  element: 'Fire',
  weapon: 'AR',
  resourceId: '10',
  releaseDate: '2022-11-04',
  limited: false,
  overspec: false,
  ...more,
})
