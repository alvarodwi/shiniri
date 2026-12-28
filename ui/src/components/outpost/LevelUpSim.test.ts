import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import LevelUpSim from './LevelUpSim.vue'

import { LEVEL_TAB } from '@/config/sheets'
import { cleanCounts, type Latest, type Mode, type Rates } from '@/services/outpost/outpost'
import { useLevelStore } from '@/stores/levelStore'
import { field, group, press, text } from '@/testing/app'
import { fillSheet, rows } from '@/testing/sheet'

const TODAY = '2026-12-20'
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) })
  setActivePinia(createPinia())
})
afterEach(() => void vi.useRealTimers())

const LATEST: Latest = {
  outpostLevel: 5,
  synchroLevel: 102,
  stock: { date: '2026-12-19', have: { credits: 5000, battleData: 5000, coreDust: 150 } },
}
// Every level from 100 to 109 costs the same.
const COSTS = new Map<number, Rates>(
  Array.from({ length: 10 }, (_, i) => [
    100 + i,
    { credits: 1000, battleData: 2000, coreDust: 100 },
  ]),
)
// One 1H box gives 960 credits, 1,740 battle data or 174 core dust.
const RATES: Rates = { credits: 10, battleData: 20, coreDust: 2 }
const COUNTS = cleanCounts({ coreDust: { 1: 1 }, battleData: { 1: 1 }, growth: { 1: 1 } })

// Two days a level, up to level 100 on 10 December.
const LEVELS = [
  { synchroLevel: 90, date: '2026-11-20' },
  { synchroLevel: 100, date: '2026-12-10' },
]

async function open(
  props: Partial<{
    latest: Latest
    costs: typeof COSTS
    rates: Rates | undefined
    mode: Mode
  }> = {},
  levels: { synchroLevel: number; date: string }[] = LEVELS,
) {
  fillSheet(rows(LEVEL_TAB, ...levels))
  await useLevelStore().load()
  const sim = mount(LevelUpSim, {
    props: {
      latest: LATEST,
      costs: COSTS,
      rates: RATES,
      counts: COUNTS,
      mode: 'hand' as Mode,
      'onUpdate:mode': (mode: Mode) => sim.setProps({ mode }),
      ...props,
    },
    attachTo: document.body,
  })
  return sim
}
type Sim = Awaited<ReturnType<typeof open>>

/** The answer, under the note that asks for the goal. */
const answer = (sim: Sim) => text(sim.findAll('section[aria-label=Goal]')[1])
const pace = (sim: Sim) => text(sim.get('section[aria-label=Pace]'))
const working = (sim: Sim) =>
  sim.findAll('details table tr').map((tr) => tr.findAll('th, td').map(text))
const spend = (sim: Sim, mode: string) => press(group(sim, 'Resources to use'), mode)
const goal = (sim: Sim) => field(sim, 'Goal level')

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('the goal', () => {
  it('is out of reach with what is in hand, and names the boxes that would cover it', async () => {
    const sim = await open()
    expect(text(sim)).toContain("You're at synchro level 102.")
    // The next milestone, until another goal is typed.
    expect(goal(sim).element.value).toBe('105')
    expect(answer(sim)).toContain('Level105')
    expect(answer(sim)).toContain('Short on Core Dust and Battle Data.')
    expect(answer(sim)).toContain(
      'What you have now gets you to level 103 (+1).Core Dust runs out first.',
    )
    expect(answer(sim)).toContain('Core Dust150≈ 1 1H box')
    expect(answer(sim)).toContain('Battle Data1,000≈ 1 1H box')
    expect(answer(sim)).toContain('Credits covered.')
    expect(working(sim)).toEqual([
      ['Resource', 'Need', 'In hand'],
      ['Core Dust', '300', '150'],
      ['Battle Data', '6,000', '5,000'],
      ['Credits', '3,000', '5,000'],
    ])

    await goal(sim).setValue('108')
    expect(answer(sim)).toContain('Short on all three.')
    expect(answer(sim)).toContain('Core Dust450≈ 3 1H boxes')
    expect(answer(sim)).not.toContain('covered.')
  })

  it('comes within reach with the boxes, and further with the funds', async () => {
    const sim = await open()
    await spend(sim, '+ Boxes')
    expect(answer(sim)).toContain('You have enough.')
    expect(answer(sim)).toContain('What you have with the boxes gets you to level 105 (+3).')
    expect(answer(sim)).toContain(
      'All covered, with 24 Core Dust, 740 Battle Data, 2,000 Credits to spare.',
    )
    expect(working(sim)[1]).toEqual(['Core Dust', '300', '150', '174'])

    await spend(sim, '+ Funds')
    expect(answer(sim)).toContain('What you have with boxes and funds gets you to level 106 (+4).')
    expect(working(sim).slice(0, 2)).toEqual([
      ['Resource', 'Need', 'In hand', 'Boxes', 'Funds'],
      ['Core Dust', '300', '150', '174', '174'],
    ])
    await goal(sim).setValue('107')
    expect(answer(sim)).toContain('Core Dust2≈ 1 more 1H box')
  })

  it('says when there is nothing to work out', async () => {
    const sim = await open()
    await goal(sim).setValue('')
    expect(answer(sim)).toContain('Type a goal level above.')
    await goal(sim).setValue('102')
    expect(answer(sim)).toContain('Already at level 102.')
    await goal(sim).setValue('111')
    expect(text(sim.get('[role=alert]'))).toBe(
      "The level table has no cost row for every level before 111, so the total can't be worked out.",
    )
    expect(sim.find('details table').exists()).toBe(false)
    // What you have still goes somewhere.
    expect(answer(sim)).toContain('What you have now gets you to level 103 (+1).')
  })

  it('is remembered, until it is cleared', async () => {
    const sim = await open()
    await goal(sim).setValue('108')
    sim.unmount()
    const again = await open()
    expect(goal(again).element.value).toBe('108')
    await goal(again).setValue('')
    again.unmount()
    expect(goal(await open()).element.value).toBe('105')
  })

  it('takes whole levels only, up to 9999', async () => {
    const sim = await open()
    for (const name of ['Goal level', 'Synchro level']) {
      const level = field(sim, name)
      await level.setValue('104')
      await level.setValue('104.5')
      expect(level.element.value, name).toBe('104')
      await level.setValue('123456')
      expect(level.element.value, name).toBe('9999')
    }
  })

  it('counts boxes as nothing without the outpost rates', async () => {
    const sim = await open({ rates: undefined, mode: 'funds' })
    expect(text(sim)).toContain('No outpost rates, so boxes and funds count as nothing')
    expect(working(sim)[1]).toEqual(['Core Dust', '300', '150', '0', '0'])
    expect(answer(sim)).not.toContain('1H')
  })
})

describe('what you have', () => {
  const edit = (sim: Sim) => sim.findAll('details').at(-1)!

  it('comes from Profile and can be typed over', async () => {
    const sim = await open()
    expect(text(edit(sim).get('summary'))).toContain('Profile snapshot, 2026-12-19')
    expect(edit(sim).attributes('open')).toBeUndefined()
    await field(sim, 'Core Dust in hand').setValue('300')
    await field(sim, 'Battle Data in hand').setValue('6000')
    expect(answer(sim)).toContain('You have enough.')
    await field(sim, 'Synchro level').setValue('104')
    expect(text(sim)).toContain("You're at synchro level 104.")
    expect(answer(sim)).toContain('gets you to level 107 (+3).')
  })

  it('is asked for when Profile holds none', async () => {
    const sim = await open({ latest: { outpostLevel: null, synchroLevel: null, stock: null } })
    expect(edit(sim).attributes('open')).toBeDefined()
    expect(text(sim)).toContain('No snapshot has all three currencies')
    expect(text(sim)).toContain('No synchro level logged in Profile.')
    expect(goal(sim).element.value).toBe('')
    expect(sim.findAll('section[aria-label=Goal]')).toHaveLength(1)
    expect(sim.find('section[aria-label=Pace]').exists()).toBe(false)

    await goal(sim).setValue('101')
    await field(sim, 'Synchro level').setValue('100')
    expect(answer(sim)).toContain('Short on all three.')
    expect(answer(sim)).toContain('Core Dust100≈')
    expect(answer(sim)).toContain('What you have now leaves you at level 100.')
    expect(pace(sim)).toContain('1 level: 2.00 days')
  })
})

describe('the pace', () => {
  const level = (sim: Sim) => field(sim, 'Level to look up')
  const date = (sim: Sim) => field(sim, 'Date to look up')
  /** The lookup row: its level, its date and the days from today. */
  const row = (sim: Sim) => [
    level(sim).element.value,
    date(sim).element.value,
    text(sim.findAll('section[aria-label=Pace] tr').at(-1)!.findAll('td').at(-1)!),
  ]

  it('dates the goal in the goal note', async () => {
    const sim = await open()
    await goal(sim).setValue('110')
    expect(answer(sim)).toContain('Around 30 Dec at your pace.What you have now')
    await goal(sim).setValue('115')
    expect(answer(sim)).toContain('Around 9 Jan 2027 at your pace.')
    await goal(sim).setValue('103')
    expect(answer(sim)).toContain('Around 16 Dec at your pace, overdue by 4 days.')
    await goal(sim).setValue('400')
    expect(answer(sim)).toContain('Level 400 is too far out to guess.')
    await goal(sim).setValue('')
    expect(answer(sim)).not.toContain('pace')
  })

  it('leaves the date out of the goal note while the level log loads', async () => {
    const sim = await open({}, [])
    const log = useLevelStore()
    log.status = 'loading'
    await sim.vm.$nextTick()
    expect(answer(sim)).toContain('Short on')
    expect(answer(sim)).not.toMatch(/pace|level log/)
    expect(pace(sim)).toBe('PaceReading the level log…')
    fillSheet(rows(LEVEL_TAB, ...LEVELS))
    await log.load()
    await vi.waitFor(() => expect(answer(sim)).toContain('at your pace'))
  })

  it('lists the levels ahead under the verdict and the average', async () => {
    const sim = await open()
    expect(pace(sim)).toContain('3 behind pace.')
    expect(pace(sim)).toContain('Last logged: 100 on 10 Dec')
    expect(pace(sim)).toContain('5 levels take you 10.00 days on average')
    expect(pace(sim)).toContain('1 level: 2.00 days')
    const table = sim
      .findAll('section[aria-label=Pace] tr')
      .map((tr) => tr.findAll('th, td').map(text))
    expect(table[0]).toEqual(['+Levels ahead', 'Level', 'Date', 'Days from today'])
    expect(table[1]).toEqual(['1', '101', '12 Dec', '-8'])
    expect(table[6]).toEqual(['21', '121', '21 Jan 2027', '32'])
    expect(table).toHaveLength(13)
    expect(pace(sim)).not.toContain('stock')
  })

  it('says when you are on or ahead of it', async () => {
    const sim = await open()
    const synchro = field(sim, 'Synchro level')
    await synchro.setValue('105')
    expect(pace(sim)).toContain('Right on pace.')
    await synchro.setValue('107')
    expect(pace(sim)).toContain('About 2 ahead of pace.')
  })

  it('looks up a level or a date, and remembers the one entered last', async () => {
    const sim = await open()
    expect(row(sim)).toEqual(['120', '2027-01-19', '30'])
    await level(sim).setValue('110')
    expect(row(sim)).toEqual(['110', '2026-12-30', '10'])
    await date(sim).setValue('2026-12-31')
    expect(row(sim)).toEqual(['110', '2026-12-31', '11'])
    sim.unmount()
    const again = await open()
    expect(row(again)).toEqual(['110', '2026-12-31', '11'])
    await level(again).setValue('150')
    again.unmount()
    expect(row(await open())).toEqual(['150', '2027-03-20', '90'])
  })

  it('names the range for a level or date out of it', async () => {
    const sim = await open()
    const range = 'Type a level from 101 to 300, or pick a day from today up to 14 Jan 2028.'
    expect(pace(sim)).not.toContain(range)
    expect(level(sim).attributes()).toMatchObject({ min: '101', max: '300' })
    expect(date(sim).attributes()).toMatchObject({ min: TODAY, max: '2028-01-14' })
    for (const typed of ['100', '301', '']) {
      await level(sim).setValue(typed)
      expect(row(sim), typed).toEqual([typed, '', ''])
      expect(pace(sim), typed).toContain(range)
    }
    for (const picked of ['2026-12-19', '2028-01-15', '']) {
      await date(sim).setValue(picked)
      expect(row(sim), picked).toEqual(['', picked, ''])
      expect(pace(sim), picked).toContain(range)
    }
  })

  it('starts over once the remembered date has passed or its level is logged', async () => {
    const usual = ['120', '2027-01-19', '30']
    const remember = async (put: (sim: Sim) => Promise<unknown>) => {
      const sim = await open()
      await put(sim)
      sim.unmount()
    }
    await remember((sim) => date(sim).setValue('2026-12-19'))
    expect(row(await open())).toEqual(usual)
    await remember((sim) => level(sim).setValue('105'))
    const later = [...LEVELS, { synchroLevel: 105, date: '2026-12-20' }]
    // 105 on 20 December is still two days a level.
    expect(row(await open({}, later))).toEqual(['120', '2027-01-19', '30'])
  })

  it('starts over when the remembered level turns out logged after the note opened', async () => {
    localStorage.setItem('shiniri.outpost.paceLookup', '95')
    const sim = await open({}, [])
    fillSheet(rows(LEVEL_TAB, ...LEVELS))
    await useLevelStore().load()
    await vi.waitFor(() => expect(row(sim)).toEqual(['120', '2027-01-19', '30']))
  })

  it('moves on when the page comes back on another day', async () => {
    const sim = await open()
    await level(sim).setValue('110')
    setVisibility('hidden')
    vi.setSystemTime(new Date('2026-12-24T12:00:00Z'))
    await sim.vm.$nextTick()
    expect(row(sim)[2]).toBe('10')
    setVisibility('visible')
    await vi.waitFor(() => expect(row(sim)[2]).toBe('6'))
    expect(pace(sim)).toContain('5 behind pace.')
  })

  it('needs two level-ups', async () => {
    expect(pace(await open({}, LEVELS.slice(0, 1)))).toBe('PaceLog two level-ups to see a pace.')
  })
})
