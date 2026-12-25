import { CAMPAIGN_TAB, TOWER_TAB } from '@/config/sheets'
import {
  benchedLongest,
  biggestOverkill,
  biggestUnderdog,
  SLOT_NAMES,
  busiest,
  chapterNumbers,
  clearLine,
  clearRange,
  clears,
  countClears,
  debuts,
  differentNikkes,
  favouriteDuo,
  favouriteNikke,
  favouriteTeam,
  longestSitting,
  longestWall,
  loyalTeam,
  newestRecruit,
  nikkeClears,
  nikkeFilter,
  nikkesIn,
  outing,
  passengers,
  story,
  timed,
  underdogCount,
  underdogShare,
  underdogs,
  within,
} from '@/services/stats/clears'
import type { Clear } from '@/services/stats/clears'
import type { Columns, Fact, Filter, Values } from '@/services/stats/facts'
import {
  formatCount,
  formatDate,
  formatDuration,
  formatPercent,
  formatPlural,
} from '@/services/stats/format'
import { dateFields, inRange } from '@/services/stats/ranges'
import { addDays, best, count, entry, firstMax, reply } from '@/services/stats/rules'
import { DAILY_LIMIT, MAKERS, OPEN } from '@/services/tower/rotation'

const TRIBE = 'Tribe'
const ANY_MAKER = 'any manufacturer tower'

const all = (cols: Columns) => clears(cols, 'Tower')
const campaign = (cols: Columns) => clears(cols, 'Campaign')
const inGroup = (list: Clear[], group: string) =>
  list.filter((c) => (group === ANY_MAKER ? MAKERS.includes(c.mode) : c.mode === group))
const pick = (cols: Columns, { group, range }: Values, today: string) =>
  within(inGroup(all(cols), group), range, today)
const bossPick = (cols: Columns, values: Values, today: string) =>
  pick(cols, values, today).filter((c) => c.boss)

// The first clear that reached the floor in that tower.
const reached = (list: Clear[], tower: string, floor: number) =>
  timed(list).find((c) => c.mode === tower && c.floor >= floor)
const highest = (list: Clear[], tower: string) =>
  Math.max(0, ...list.filter((c) => c.mode === tower).map((c) => c.floor))
// 25, 50, ... up to `top`.
const steps = (top: number) => Array.from({ length: Math.floor(top / 25) }, (_, i) => (i + 1) * 25)

// Time between consecutive 25-floor milestones of one tower.
function milestone(list: Clear[], tower: string, sign: 1 | -1) {
  const spans = steps(highest(list, tower)).flatMap((floor) => {
    const from = reached(list, tower, floor - 25)
    const to = reached(list, tower, floor)
    return floor > 25 && from && to ? [{ ms: to.at - from.at, floor }] : []
  })
  return best(
    spans,
    (s) => sign * s.ms,
    (s) => `${formatDuration(s.ms)} (${tower} ${s.floor - 25}F to ${s.floor}F)`,
  )
}

// Clears per manufacturer tower, in the order each was first seen, so ties go to the earliest row.
function climbed(list: Clear[]) {
  const order = [...new Set([...list.map((c) => c.mode), ...MAKERS])]
  return order
    .filter((m) => MAKERS.includes(m))
    .map((tower) => ({ tower, floors: list.filter((c) => c.mode === tower).length }))
}
function extremeClimb(cols: Columns, { range }: Values, today: string, sign: 1 | -1) {
  const list = climbed(within(all(cols), range, today))
  if (!list.some((t) => t.floors)) return reply(null)
  return best(
    list,
    (t) => sign * t.floors,
    (t) => `${t.tower} (${formatPlural(t.floors, 'floor')})`,
  )
}

type OpenDay = { tower: string; day: string; count: number }
// Each chosen tower's open days in range, from its first clear to yesterday.
function openDays(cols: Columns, { maker, range }: Values, today: string): OpenDay[][] {
  const match = inRange(range, today)
  const list = timed(all(cols))
  const towers = maker && maker !== ANY_MAKER ? [maker] : MAKERS
  return towers.map((tower) => {
    const counts = new Map<string, number>()
    for (const c of list) if (c.mode === tower) counts.set(c.day, (counts.get(c.day) ?? 0) + 1)
    const days: OpenDay[] = []
    const first = [...counts.keys()][0]
    for (let day = first; day && day < today; day = addDays(day, 1))
      if (OPEN[tower].includes(new Date(day).getUTCDay()) && match(day))
        days.push({ tower, day, count: counts.get(day) ?? 0 })
    return days
  })
}
// Open days as rows, newest first.
const openRows = (days: OpenDay[]) =>
  [...days]
    .sort((a, b) => b.day.localeCompare(a.day))
    .map((d) => entry(formatDate(d.day), d.tower, formatPlural(d.count, 'clear')))
const full = (d: OpenDay) => d.count >= DAILY_LIMIT
const idle = (d: OpenDay) => d.count === 0

// The longest run of open days of one tower that all match.
function openStreak(towers: OpenDay[][], match: (d: OpenDay) => boolean, maker: string) {
  const runs = towers.flatMap((days) => {
    const found: OpenDay[][] = [[]]
    for (const d of days)
      if (match(d)) found[found.length - 1].push(d)
      else found.push([])
    return found.filter((r) => r.length)
  })
  runs.sort((a, b) => a[0].day.localeCompare(b[0].day))
  if (!runs.length) return count(0)
  return best(
    runs,
    (r) => r.length,
    (r) =>
      `${formatPlural(r.length, 'open day')} (${maker === ANY_MAKER ? `${r[0].tower}, ` : ''}from ${formatDate(r[0].day)})`,
  )
}

function cleanSweeps(cols: Columns, values: Values, today: string) {
  const list = timed(all(cols))
  const starts = MAKERS.map((m) => list.find((c) => c.mode === m)?.day)
  if (starts.some((day) => !day)) return count(0)
  const start = (starts as string[]).sort((a, b) => a.localeCompare(b)).at(-1)!
  const towers = openDays(cols, { range: values.range }, today)
  const sundays = new Map<string, number>() // Sunday → towers cleared in full
  for (const d of towers.flat())
    if (d.day >= start && new Date(d.day).getUTCDay() === 0 && full(d))
      sundays.set(d.day, (sundays.get(d.day) ?? 0) + 1)
  const swept = [...sundays].filter(([, n]) => n === MAKERS.length).map(([day]) => day)
  return count(
    swept.length,
    swept
      .sort((a, b) => a.localeCompare(b))
      .reverse()
      .map(formatDate),
  )
}

// Both tabs' clears in range.
const both = (cols: Columns, { range }: Values, today: string) => ({
  tower: within(all(cols), range, today),
  campaign: within(campaign(cols), range, today),
})
const shareWith = (list: Clear[], nikke: string) =>
  list.filter((c) => c.team.includes(nikke)).length / list.length
const percent = (share: number) => `${Math.round(share * 100)}%`

// The deepest underdog win, as a share of the recommended CP.
const deepest = (list: Clear[]) => firstMax(underdogs(list), (c) => (c.rec - c.cp) / c.rec)
const depth = (c: Clear) => (c.rec - c.cp) / c.rec

const group: Filter = {
  id: 'group',
  label: 'Tower',
  options: [TRIBE, ANY_MAKER, ...MAKERS],
}
const maker: Filter = { id: 'maker', label: 'Tower', options: [ANY_MAKER, ...MAKERS] }
const tower: Filter = { id: 'tower', label: 'Tower', options: [TRIBE, ...MAKERS] }
const floor: Filter = {
  id: 'floor',
  label: 'Floor',
  options: (cols) => steps(Math.max(0, ...all(cols).map((c) => c.floor))).map(String),
}
const raceFloor: Filter = {
  ...floor,
  options: (cols) => steps(Math.min(...MAKERS.map((m) => highest(all(cols), m)))).map(String),
}
const modeNH: Filter = { id: 'mode', label: 'Mode', options: ['Normal', 'Hard'] }
const chapter: Filter = {
  id: 'chapter',
  label: 'Chapter',
  options: (cols) => chapterNumbers(campaign(cols)),
}
const nikke = nikkeFilter(all)
const anyNikke = nikkeFilter((cols) => [...campaign(cols), ...all(cols)])
const range = clearRange('Tower')
const bothRange = clearRange('Campaign', 'Tower')

const reads = (...columns: string[]) => [{ tab: TOWER_TAB, columns }]
const bothReads = (towerColumns: string[], campaignColumns: string[]) => [
  { tab: TOWER_TAB, columns: towerColumns },
  { tab: CAMPAIGN_TAB, columns: campaignColumns },
]
const teamReads = reads('mode', 'date', ...SLOT_NAMES)
const floorTeamReads = reads('mode', 'floor', 'date', ...SLOT_NAMES)
const cpReads = reads('mode', 'floor', 'date', 'recommendedCp', 'teamCp')
const floorReads = reads('mode', 'floor', 'date')
const dayReads = reads('mode', 'date')

type Entry = Omit<Fact, 'category'>
const ENTRIES: Entry[] = [
  {
    id: 'tower-favourite-nikke',
    title: 'Tower favourite NIKKE',
    question: 'Which NIKKE have I cleared the most floors with in {group} {range}?',
    filters: [group, range],
    reads: teamReads,
    compute: (c, v, today) => favouriteNikke(pick(c, v, today), 'floor'),
  },
  {
    id: 'tower-nikke-clears',
    title: 'Tower NIKKE clears',
    question: 'How many floors have I cleared with {nikke} in {group} {range}?',
    filters: [nikke, group, range],
    reads: teamReads,
    compute: (c, v, today) => nikkeClears(pick(c, v, today), v.nikke),
  },
  {
    id: 'tower-first-outing',
    title: 'Tower first outing',
    question: 'When did I first clear a floor with {nikke} in {group} {range}?',
    filters: [nikke, group, range],
    reads: floorTeamReads,
    compute: (c, v, today) => outing(pick(c, v, today), v.nikke, 'first'),
  },
  {
    id: 'tower-last-outing',
    title: 'Tower last outing',
    question: 'When did I last clear a floor with {nikke} in {group} {range}?',
    filters: [nikke, group, range],
    reads: floorTeamReads,
    compute: (c, v, today) => outing(pick(c, v, today), v.nikke, 'last'),
  },
  {
    id: 'tower-favourite-team',
    title: 'Tower favourite team',
    question: 'Which five have I used the most in {group} {range}?',
    filters: [group, range],
    reads: teamReads,
    compute: (c, v, today) => favouriteTeam(pick(c, v, today), 'floor'),
  },
  {
    id: 'tower-favourite-duo',
    title: 'Tower favourite duo',
    question: 'Which two NIKKEs have I used together most in {group} {range}?',
    filters: [group, range],
    reads: teamReads,
    compute: (c, v, today) => favouriteDuo(pick(c, v, today), 'floor'),
  },
  {
    id: 'tower-different-nikkes',
    title: 'Tower different NIKKEs',
    question: 'How many different NIKKEs have I cleared floors with in {group} {range}?',
    filters: [group, range],
    reads: teamReads,
    compute: (c, v, today) => differentNikkes(pick(c, v, today)),
  },
  {
    id: 'tower-loyal-team',
    title: 'Tower loyal team',
    question:
      "What is the most floors in a row I've cleared with the same five in {group} {range}?",
    filters: [group, range],
    reads: floorTeamReads,
    compute: (c, v, today) => loyalTeam(pick(c, v, today), 'floor'),
  },
  {
    id: 'tower-benched-longest',
    title: 'Tower benched longest',
    question: 'Which NIKKE have I left unused the longest in {group} {range}?',
    filters: [group, range],
    reads: teamReads,
    compute: (c, v, today) => benchedLongest(pick(c, v, today)),
  },
  {
    id: 'tower-newest-recruit',
    title: 'Tower newest recruit',
    question: 'Which NIKKE most recently made a debut in {group} {range}?',
    filters: [group, range],
    reads: floorTeamReads,
    compute: (c, v, today) => newestRecruit(inGroup(all(c), v.group), v.range, today),
  },
  {
    id: 'tower-biggest-underdog',
    title: 'Tower biggest underdog',
    question: 'How far under the recommended CP have I won in {group} {range}?',
    filters: [group, range],
    reads: cpReads,
    compute: (c, v, today) => biggestUnderdog(pick(c, v, today)),
  },
  {
    id: 'tower-biggest-overkill',
    title: 'Tower biggest overkill',
    question: 'How far over the recommended CP have I been in {group} {range}?',
    filters: [group, range],
    reads: cpReads,
    compute: (c, v, today) => biggestOverkill(pick(c, v, today)),
  },
  {
    id: 'tower-underdog-share',
    title: 'Tower underdog share',
    question: 'What % of my clears in {group} {range} were under the recommended CP?',
    filters: [group, range],
    reads: reads('mode', 'floor', 'date', 'recommendedCp', 'teamCp'),
    compute: (c, v, today) => underdogShare(pick(c, v, today)),
  },
  {
    id: 'tower-passengers',
    title: 'Tower passengers',
    question: 'How many floors have I cleared with a level 1 NIKKE in the team in {group} {range}?',
    filters: [group, range],
    reads: reads('mode', 'floor', 'date', 'synchroLevel'),
    compute: (c, v, today) => passengers(pick(c, v, today)),
  },
  {
    id: 'tower-floor-count',
    title: 'Floor count',
    question: 'How many floors have I cleared in {group} {range}?',
    filters: [group, range],
    reads: floorReads,
    compute: (c, v, today) => countClears(pick(c, v, today)),
  },
  {
    id: 'tower-busiest-day',
    title: 'Tower busiest day',
    question: "What is the most floors I've cleared in one day in {group} {range}?",
    filters: [group, range],
    reads: dayReads,
    compute: (c, v, today) =>
      busiest(
        pick(c, v, today),
        (d) => `${formatPlural(d.list.length, 'floor')} on ${formatDate(d.day)}`,
      ),
  },
  {
    id: 'tower-longest-sitting',
    title: 'Tower longest sitting',
    question: "What is the most floors I've cleared without a 30-minute break in {group} {range}?",
    filters: [group, range],
    reads: dayReads,
    compute: (c, v, today) => longestSitting(pick(c, v, today), 'floor'),
  },
  {
    id: 'tower-boss-favourite',
    title: 'Tower boss favourite',
    question: 'Which NIKKE have I beaten the most boss floors with in {group} {range}?',
    filters: [group, range],
    reads: floorTeamReads,
    compute: (c, v, today) => favouriteNikke(bossPick(c, v, today), 'boss', 'bosses'),
  },
  {
    id: 'tower-underdog-bosses',
    title: 'Tower underdog bosses',
    question: 'How many boss floors have I beaten under the recommended CP in {group} {range}?',
    filters: [group, range],
    reads: cpReads,
    compute: (c, v, today) => underdogCount(bossPick(c, v, today)),
  },
  {
    id: 'tower-boss-marathon',
    title: 'Tower boss marathon',
    question: "What is the most boss floors I've beaten in one day in {group} {range}?",
    filters: [group, range],
    reads: floorReads,
    compute: (c, v, today) =>
      busiest(
        bossPick(c, v, today),
        (d) => `${formatPlural(d.list.length, 'boss floor')} on ${formatDate(d.day)}`,
      ),
  },
  {
    id: 'tower-floor-date',
    title: 'Floor date',
    question: 'When did I reach floor {floor} of {tower}?',
    filters: [tower, floor],
    reads: floorReads,
    compute: (c, v) => {
      const clear = reached(all(c), v.tower, Number(v.floor))
      return clear ? reply(formatDate(clear.day), [clearLine(clear)]) : reply(null)
    },
  },
  {
    id: 'tower-fastest-milestone',
    title: 'Fastest 25 floors',
    question: "What is the fastest I've climbed 25 floors of {tower}?",
    filters: [tower],
    reads: floorReads,
    compute: (c, v) => milestone(all(c), v.tower, -1),
  },
  {
    id: 'tower-slowest-milestone',
    title: 'Slowest 25 floors',
    question: 'What is the longest 25 floors of {tower} have taken me?',
    filters: [tower],
    reads: floorReads,
    compute: (c, v) => milestone(all(c), v.tower, 1),
  },
  {
    id: 'tower-tribe-wall',
    title: 'Tribe wall',
    question: "What is the longest I've gone between two Tribe clears {range}?",
    filters: [range],
    reads: floorReads,
    compute: (c, v, today) => longestWall(pick(c, { ...v, group: TRIBE }, today)),
  },
  {
    id: 'tower-floor-race',
    title: 'Floor race',
    question:
      'Which manufacturer tower reached floor {floor} first, and how far behind was the last?',
    filters: [raceFloor],
    reads: floorReads,
    compute: (c, v) => {
      const list = all(c)
      const arrivals = MAKERS.flatMap((m) => reached(list, m, Number(v.floor)) ?? [])
      if (arrivals.length < MAKERS.length) return reply(null)
      arrivals.sort((a, b) => a.at - b.at)
      const [first, last] = [arrivals[0], arrivals[arrivals.length - 1]]
      return reply(
        `${first.mode} (${last.mode} last, ${formatDuration(last.at - first.at)} behind)`,
        arrivals.map((a) => clearLine(a)),
      )
    },
  },
  {
    id: 'tower-focus',
    title: 'Tower focus',
    question: 'Which manufacturer tower did I climb the most {range}?',
    filters: [range],
    reads: dayReads,
    compute: (c, v, today) => extremeClimb(c, v, today, 1),
  },
  {
    id: 'tower-neglect',
    title: 'Tower neglect',
    question: 'Which manufacturer tower did I climb the least {range}?',
    filters: [range],
    reads: dayReads,
    compute: (c, v, today) => extremeClimb(c, v, today, -1),
  },
  {
    id: 'tower-lead',
    title: 'Tower lead',
    question: 'Which manufacturer tower ended up highest {range}, and by how much over the lowest?',
    filters: [range],
    reads: floorReads,
    compute: (c, v, today) => {
      const end = dateFields(v.range, today)[1]
      const list = timed(all(c)).filter((s) => s.day <= end)
      // equal heights: the tower that got there first goes first
      const floors = MAKERS.map((m) => {
        const floor = highest(list, m)
        return { tower: m, floor, at: reached(list, m, floor)?.at ?? 0 }
      }).sort((a, b) => b.floor - a.floor || a.at - b.at)
      const [top, ...rest] = floors
      if (!top.floor) return reply(null)
      const bottom = rest.find((f) => f.floor === rest[rest.length - 1].floor)!
      const lead = formatPlural(top.floor - bottom.floor, 'floor')
      return reply(
        `${top.tower} ${top.floor}F (${lead} over ${bottom.tower})`,
        floors.map((f) => `${f.tower} ${f.floor}F`),
      )
    },
  },
  {
    id: 'tower-full-days',
    title: 'Full days',
    question: 'On how many open days of {maker} did I use all three clears {range}?',
    filters: [maker, range],
    reads: dayReads,
    compute: (c, v, today) => {
      const days = openDays(c, v, today).flat()
      if (!days.length) return reply(null)
      const used = days.filter(full).length
      return {
        ...reply(
          `${formatCount(used)} of ${formatPlural(days.length, 'open day')} (${formatPercent(used, days.length)}%)`,
          openRows(days),
        ),
        quantity: used,
      }
    },
  },
  {
    id: 'tower-idle-days',
    title: 'Idle days',
    question: 'How many open days of {maker} have passed without a clear {range}?',
    filters: [maker, range],
    reads: dayReads,
    compute: (c, v, today) => {
      const days = openDays(c, v, today).flat().filter(idle)
      return count(days.length, openRows(days))
    },
  },
  {
    id: 'tower-full-streak',
    title: 'Full streak',
    question: 'What is my longest run of full open days of {maker} {range}?',
    filters: [maker, range],
    reads: dayReads,
    compute: (c, v, today) => openStreak(openDays(c, v, today), full, v.maker),
  },
  {
    id: 'tower-clean-sweeps',
    title: 'Clean sweeps',
    question: 'On how many Sundays did I clear all twelve floors {range}?',
    filters: [range],
    reads: dayReads,
    compute: cleanSweeps,
  },
  {
    id: 'tower-longest-break',
    title: 'Longest break',
    question: 'What is the most open days of {maker} in a row without a clear {range}?',
    filters: [maker, range],
    reads: dayReads,
    compute: (c, v, today) => openStreak(openDays(c, v, today), idle, v.maker),
  },
  {
    id: 'tower-meanwhile-tribe',
    title: 'Meanwhile in Tribe',
    question: 'What Tribe floor was I on when I beat {mode} chapter {chapter}?',
    filters: [modeNH, chapter],
    reads: bothReads(['mode', 'floor', 'date'], ['mode', 'chapter', 'stageName', 'date']),
    compute: (c, v) => {
      const boss = timed(campaign(c)).find(
        (s) => s.mode === v.mode && s.chapter === Number(v.chapter) && s.boss,
      )
      if (!boss) return reply(null)
      const floor = highest(
        all(c).filter((s) => s.at <= boss.at),
        TRIBE,
      )
      return floor
        ? reply(`${TRIBE} ${floor}F (${formatDate(boss.day)})`, [clearLine(boss)])
        : reply(null)
    },
  },
  {
    id: 'tower-biggest-push',
    title: 'Biggest push',
    question: "What is the most stages and floors I've cleared in one day {range}?",
    filters: [bothRange],
    reads: bothReads(['date'], ['date']),
    compute: (c, v, today) => {
      const sides = both(c, v, today)
      return busiest([...sides.campaign, ...sides.tower], (d) => {
        const floors = sides.tower.filter((s) => s.day === d.day).length
        const split = `${formatPlural(d.list.length - floors, 'stage')}, ${formatPlural(floors, 'floor')}`
        return `${formatCount(d.list.length)} on ${formatDate(d.day)} (${split})`
      })
    },
  },
  {
    id: 'tower-specialist',
    title: 'Tower specialist',
    question: 'Which NIKKE do I use far more in towers than in the campaign {range}?',
    filters: [bothRange],
    reads: bothReads(['date', ...SLOT_NAMES], ['date', ...SLOT_NAMES]),
    compute: (c, v, today) => {
      const sides = both(c, v, today)
      if (!sides.tower.length || !sides.campaign.length) return reply(null)
      const gaps = nikkesIn(sides.tower).map((nikke) => ({
        nikke,
        tower: shareWith(sides.tower, nikke),
        campaign: shareWith(sides.campaign, nikke),
      }))
      return best(
        gaps.filter((g) => g.tower > g.campaign),
        (g) => g.tower - g.campaign,
        (g) =>
          `${g.nikke} (${percent(g.tower)} of tower clears, ${percent(g.campaign)} of campaign)`,
      )
    },
  },
  {
    id: 'tower-exclusives',
    title: 'Tower exclusives',
    question: 'How many NIKKEs have I used in towers but never in the campaign {range}?',
    filters: [bothRange],
    reads: bothReads(['date', ...SLOT_NAMES], ['date', ...SLOT_NAMES]),
    compute: (c, v, today) => {
      const sides = both(c, v, today)
      const used = new Set(nikkesIn(sides.campaign))
      const only = nikkesIn(sides.tower).filter((n) => !used.has(n))
      return reply(formatCount(only.length), only)
    },
  },
  {
    id: 'tower-first-deployment',
    title: 'First deployment',
    question: 'Did {nikke} debut in the campaign or a tower, and when?',
    filters: [anyNikke],
    reads: bothReads(
      ['mode', 'floor', 'date', ...SLOT_NAMES],
      ['mode', 'stageName', 'date', ...SLOT_NAMES],
    ),
    compute: (c, v) => {
      const sides = [
        { where: 'Campaign', clear: debuts(campaign(c)).get(v.nikke) },
        { where: 'Tower', clear: debuts(all(c)).get(v.nikke) },
      ].flatMap(({ where, clear }) => (clear ? [{ where, clear }] : []))
      return best(
        sides,
        (s) => -s.clear.at,
        (s) => `${s.where}, ${formatDate(s.clear.day)} (${s.clear.name})`,
      )
    },
  },
  {
    id: 'tower-braver-mode',
    title: 'Braver mode',
    question: 'Have I won further under the recommended CP in the campaign or in a tower {range}?',
    filters: [bothRange],
    reads: bothReads(
      ['mode', 'floor', 'date', 'recommendedCp', 'teamCp'],
      ['mode', 'stageName', 'date', 'recommendedCp', 'teamCp'],
    ),
    compute: (c, v, today) => {
      const sides = both(c, v, today)
      const found = [
        { where: 'Campaign', other: 'in a tower', best: deepest(story(sides.campaign)) },
        { where: 'Tower', other: 'in the campaign', best: deepest(sides.tower) },
      ]
      // deeper first; equal depths go to the earlier clear
      const [a, b] = found.sort(
        (x, y) =>
          (y.best ? depth(y.best) : 0) - (x.best ? depth(x.best) : 0) ||
          (x.best?.at ?? 0) - (y.best?.at ?? 0),
      )
      if (!a.best) return reply(null)
      const rest = b.best ? percent(depth(b.best)) : 'none'
      const rows = [a, b].flatMap((f) =>
        f.best ? [entry(f.where, clearLine(f.best), `${percent(depth(f.best))} under`)] : [],
      )
      const tie = !!b.best && depth(b.best) === depth(a.best)
      return reply(
        `${a.where} (${percent(depth(a.best))} under, ${rest} ${a.other})`,
        rows,
        tie ? rows : [],
      )
    },
  },
  {
    id: 'tower-double-breakthrough',
    title: 'Double breakthrough',
    question: 'On how many days did I beat both a campaign boss and a boss floor {range}?',
    filters: [bothRange],
    reads: bothReads(['floor', 'date'], ['stageName', 'date']),
    compute: (c, v, today) => {
      const sides = both(c, v, today)
      const days = (list: Clear[]) => new Set(list.filter((s) => s.boss).map((s) => s.day))
      const floors = days(sides.tower)
      const shared = [...days(sides.campaign)].filter((d) => floors.has(d))
      return reply(
        formatCount(shared.length),
        shared
          .sort((a, b) => a.localeCompare(b))
          .reverse()
          .map(formatDate),
      )
    },
  },
]

export const TOWER_FACTS: Fact[] = ENTRIES.map((fact) => ({ ...fact, category: 'Modes' }))
