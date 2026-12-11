// Weekdays (0 = Sunday) on which each manufacturer tower is open.
export const OPEN: Record<string, number[]> = {
  Elysion: [2, 5, 0],
  Missilis: [3, 6, 0],
  Tetra: [4, 1, 0],
  Pilgrim: [3, 0],
}
export const MAKERS = Object.keys(OPEN)
// Clears a manufacturer tower allows on each open day; each clear climbs one floor.
export const DAILY_LIMIT = 3

// The highest floor each tower has, as of the 2026-10-29 patch. The game raises both by 100 about
// every three months: bump by hand then. Tribe's cap stays 100 above the manufacturer towers'.
export const FLOOR_CAP = { maker: 1550, tribe: 1650 }
