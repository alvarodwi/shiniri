import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ALL_PULLS_TAB,
  ANOMALY_TAB,
  EVENT_TAB,
  EXCHANGE_TAB,
  EXTRA_TAB,
  GEAR_TAB,
  MOLD_TAB,
  ORDINARY_TAB,
  PROFILE_TAB,
  SOCIAL_TAB,
  SPENDING_TAB,
} from '@/config/sheets'
import { useSheetsApi } from '@/stores/authStore'
import { button, group, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { reduceMotion } from '@/testing/browser'
import { away, costumes, failing, fillSheet, nikkes, rows } from '@/testing/sheet'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T05:00:00Z') })
  reduceMotion()
})
afterEach(() => void vi.useRealTimers())

type Seed = Parameters<typeof fillSheet>
/** Every tab the two recaps read, empty unless given. */
function seed(...tabs: Seed) {
  const all = [
    PROFILE_TAB,
    ANOMALY_TAB,
    GEAR_TAB,
    SOCIAL_TAB,
    EVENT_TAB,
    ORDINARY_TAB,
    MOLD_TAB,
    EXCHANGE_TAB,
    EXTRA_TAB,
    ALL_PULLS_TAB,
    SPENDING_TAB,
  ].map((spec) => rows(spec))
  return fillSheet(...all, costumes(), nikkes(), ...tabs)
}

/** The page of the open tab. The other one is kept, out of the page. */
const panel = (app: App) => app.get('[role=tabpanel]')
const note = (app: App) => panel(app).get('section.note')
/** Each section of the note with its lines, or what it says without any. */
const ledger = (app: App) =>
  Object.fromEntries(
    note(app)
      .findAll('section')
      .map((s) => {
        const lines = s.findAll('li').map(text)
        return [text(s.get('h3')), lines.length ? lines : text(s.get('p'))]
      }),
  )
const headline = (app: App) => text(note(app).get('[aria-hidden=true]'))
const remark = (app: App) => text(note(app).get('.remark'))
const span = (app: App) =>
  group(panel(app), 'Recap span')
    .findAll('button')
    .filter((b) => b.attributes('aria-pressed') === 'true')
    .map(text)
/** The file of the picture beside each line of the note that has one, by the line's label. */
const pictures = (app: App) =>
  Object.fromEntries(
    note(app)
      .findAll('li')
      .filter((li) => li.find('img').exists())
      .map((li) => [
        text(li.get('span.flex > span')),
        /([^/]+)\.\w+$/.exec(li.get('img').attributes('src')!)![1],
      ]),
  )
const strip = (app: App, label: string) => panel(app).get(`section[aria-label="${label}"]`)
const openGacha = async (app: App) => {
  await press(app, 'Gacha')
  await vi.waitFor(() => expect(panel(app).find('[role=status]').exists()).toBe(false))
}
const open = async (...tabs: Seed) => {
  const api = seed(...tabs)
  const app = await openApp('/stats/recap')
  await vi.waitFor(() => expect(panel(app).find('[role=status]').exists()).toBe(false))
  return { api, app }
}

const PROFILE = rows(
  PROFILE_TAB,
  {
    date: '2026-11-10',
    level: 400,
    hardCampaign: '9-1',
    tribeTower: 90,
    elysionTower: 100,
    recyclePersonal: 200,
    credits: 1000,
    paidGems: 2000,
    freeGems: 100,
    goldMileage: 50,
  },
  {
    date: '2026-12-10',
    level: 405,
    hardCampaign: '10-1',
    tribeTower: 99,
    elysionTower: 110,
    recyclePersonal: 210,
    credits: 1000,
    paidGems: 1000,
    freeGems: 500,
    goldMileage: 100,
  },
  {
    date: '2026-12-18',
    level: 408,
    hardCampaign: '10-5',
    tribeTower: 102,
    elysionTower: 111,
    recyclePersonal: 210,
    credits: 1000,
    paidGems: 1000,
    freeGems: 800,
    goldMileage: 100,
  },
)
/** Two snapshots a week apart, with nothing changed between them. */
const STILL = rows(
  PROFILE_TAB,
  { date: '2026-12-10', level: 405, tribeTower: 99 },
  { date: '2026-12-17', level: 405, tribeTower: 99 },
)

describe('the Journal recap', () => {
  const LOGS = [
    rows(
      ANOMALY_TAB,
      { date: '2026-12-01', modules: 5 },
      { date: '2026-12-12', modules: 2 },
      { date: '2026-12-13', modules: 1 },
    ),
    rows(GEAR_TAB, { date: '2026-12-12', source: 'Manufacturer Arms' }),
  ]

  it('shows what a week changed, then a month', async () => {
    seed(PROFILE, ...LOGS)
    const app = await openApp('/stats/recap')
    expect(text(panel(app))).toBe('Reading the sheet…')
    await vi.waitFor(() => expect(span(app)).toEqual(['Week']))
    expect(headline(app)).toBe('4')
    expect(remark(app)).toBe('4 floors, 10 to 18 Dec 2026')
    expect(ledger(app)).toEqual({
      Account: ['+3Account levelnow 408'],
      Stages: [
        '10-1 → 10-5Hard campaign',
        '+3floorsTribe towernow 102',
        '+1floorElysion towernow 111',
      ],
      'Recycle room and outpost': 'No change',
      Resources: 'No change',
      'Gear and modules': ['+3Modules', '+1Manufacturer Arms'],
    })
    expect(pictures(app)).toEqual({
      'Elysion tower': 'icn_corp_elysion',
      Modules: 'custom_modules',
    })

    await press(panel(app), 'Month')
    expect(span(app)).toEqual(['Month'])
    expect(headline(app)).toBe('23')
    expect(remark(app)).toBe('23 floors, 10 Nov 2026 to 18 Dec 2026')
    expect(ledger(app)).toEqual({
      Account: ['+8Account levelnow 408'],
      Stages: [
        '9-1 → 10-5Hard campaign',
        '+12floorsTribe towernow 102',
        '+11floorsElysion towernow 111',
      ],
      'Recycle room and outpost': ['+10Personalnow 210'],
      Resources: 'No change',
      'Gear and modules': ['+8Modules', '+1Manufacturer Arms'],
    })
  })

  it('puts its picture beside each line', async () => {
    const { app } = await open(
      rows(
        PROFILE_TAB,
        {
          date: '2026-12-10',
          credits: 1,
          battleData: 1,
          coreDust: 1,
          recyclePersonal: 1,
          recycleAttacker: 1,
          pilgrimTower: 1,
        },
        {
          date: '2026-12-17',
          credits: 2,
          battleData: 2,
          coreDust: 2,
          recyclePersonal: 2,
          recycleAttacker: 2,
          pilgrimTower: 2,
        },
      ),
    )
    expect(pictures(app)).toEqual({
      'Pilgrim tower': 'icn_corp_pilgrim',
      Personal: 'recycle_console',
      Attacker: 'attacker_console',
      Credits: 'credits',
      'Battle data': 'battle_data',
      'Core dust': 'core_dust',
    })
  })

  it('calls a single floor a floor', async () => {
    const { app } = await open(
      rows(
        PROFILE_TAB,
        { date: '2026-12-10', tribeTower: 99 },
        { date: '2026-12-17', tribeTower: 100 },
      ),
    )
    expect(remark(app)).toBe('1 floor, 10 to 17 Dec 2026')
  })

  it('shows what went down', async () => {
    const { app } = await open(
      rows(
        PROFILE_TAB,
        { date: '2026-12-10', tribeTower: 100, credits: 5000 },
        { date: '2026-12-17', tribeTower: 99, credits: 2000 },
      ),
    )
    expect(remark(app)).toBe('-1 floor, 10 to 17 Dec 2026')
    expect(ledger(app)).toMatchObject({
      Stages: ['−1floorTribe towernow 99'],
      Resources: ['−3,000Creditsnow 2,000'],
    })
  })

  it('calls a week without any change quiet', async () => {
    const { app } = await open(STILL)
    expect(headline(app)).toBe('0')
    expect(remark(app)).toBe('A quiet week. 10 to 17 Dec 2026')
    expect(ledger(app)['Gear and modules']).toBe('None')
    await press(panel(app), 'Month')
    expect(remark(app)).toBe('A quiet month. 10 to 17 Dec 2026')
  })

  it.each([
    ['nothing', rows(PROFILE_TAB)],
    ['a single day', rows(PROFILE_TAB, { date: '2026-12-10', level: 405 })],
  ])('needs two daily snapshots, not %s', async (_, profile) => {
    const { app } = await open(profile)
    expect(text(panel(app))).toBe('Needs two daily snapshots')
  })

  it('says that the sheet cannot be read, and tries again', async () => {
    const api = seed(PROFILE)
    useSheetsApi({ ...api, batchGetValues: away })
    const app = await openApp('/stats/recap')
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toContain('⚠️Google is away.'))
    useSheetsApi(api)
    await press(panel(app), 'Retry')
    expect(text(panel(app))).toBe('Reading the sheet…')
    await vi.waitFor(() => expect(remark(app)).toContain('4 floors'))
    expect(app.find('[role=alert]').exists()).toBe(false)
  })
})

describe('the count of the headline', () => {
  it('counts up to its figure, and starts over for another one', async () => {
    seed(
      rows(
        PROFILE_TAB,
        { date: '2026-11-10', level: 400, tribeTower: 0 },
        { date: '2026-12-10', level: 400, tribeTower: 100 },
        { date: '2026-12-18', level: 401, tribeTower: 100 },
      ),
    )
    reduceMotion(false)
    const app = await openApp('/stats/recap')
    await vi.waitFor(() => expect(remark(app)).toContain('0 floors'))
    vi.useFakeTimers({
      toFake: ['Date', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'],
    })
    const pass = (ms: number) => {
      vi.advanceTimersByTime(ms)
      return app.vm.$nextTick()
    }

    await press(panel(app), 'Month')
    expect(headline(app)).toBe('0')
    expect(remark(app)).toContain('100 floors')
    await pass(200)
    const early = Number(headline(app))
    expect(early).toBeGreaterThan(0)
    expect(early).toBeLessThan(100)
    await pass(700)
    expect(headline(app)).toBe('100')

    // Back and forth, faster than it counts.
    await press(panel(app), 'Week')
    await press(panel(app), 'Month')
    await pass(100)
    await press(panel(app), 'Week')
    await pass(1000)
    expect(headline(app)).toBe('0')

    // A frame can carry a time from just before the count began.
    vi.spyOn(window, 'requestAnimationFrame').mockImplementationOnce((tick) => {
      tick(performance.now() - 16)
      return 0
    })
    await press(panel(app), 'Month')
    expect(headline(app)).toBe('0')
  })
})

describe('the Gacha recap', () => {
  const PULLS = [
    rows(SOCIAL_TAB, { date: '2026-12-12', pulls: 10, totalSsr: 1 }),
    rows(EVENT_TAB, { date: '2026-12-13', gems: 300, pulls: 1, totalSsr: 0 }),
    rows(ORDINARY_TAB, { date: '2026-11-20', tickets: 5, pulls: 5, totalSsr: 1 }),
    rows(EXCHANGE_TAB, { date: '2026-12-14', nikke: 'Anis', source: 'Gold Mileage' }),
    rows(MOLD_TAB, { date: '2026-12-14', moldType: 'Purple Mold', pulls: 3, totalSsr: 1 }),
  ]
  const GOT = [
    nikkes({ nikke: 'Rapi' }, { nikke: 'Anis' }, { nikke: 'Noah', resourceId: '' }),
    rows(
      ALL_PULLS_TAB,
      { date: '2026-11-20', nikke: 'Neon', copy: 2 },
      { date: '2026-12-12', nikke: 'Anis', copy: 3 },
      { date: '2026-12-12', nikke: 'Rapi', copy: 1 },
      { date: '2026-12-13', nikke: 'Rapi', copy: 2 },
      { date: '2026-12-13', nikke: 'Noah', copy: 1 },
    ),
  ]
  const bought = (date: string, nikke: string, priceUsd: number) => ({
    date,
    packageName: `${nikke} Costume`,
    type: 'Costume',
    priceIdr: priceUsd * 10_000,
    priceUsd,
  })
  const BOUGHT = [
    rows(
      SPENDING_TAB,
      bought('2026-12-12', 'Rapi', 10),
      bought('2026-12-13', 'Noah', 20),
      bought('2026-12-14', 'Mystery', 30),
      bought('2026-12-15', 'Anis', 40),
    ),
    costumes(
      {
        nikke: 'Rapi',
        costumeName: 'Classic Vacation',
        image: 'character/mi/mi_c010_01_s.webp',
        releaseDate: '2026-12-01',
      },
      { nikke: 'Noah', costumeName: 'Bunny', releaseDate: '2026-12-01' },
      {
        nikke: 'Anis',
        costumeName: 'Sparkling Summer',
        image: 'character/mi/mi_c011_01_s.webp',
        releaseDate: '2026-12-01',
      },
    ),
  ]
  const names = (app: App, label: string) =>
    strip(app, label)
      .findAll('li')
      .map((li) => {
        const img = li.find('img')
        return (img.exists() ? `[${img.attributes('alt')}]` : '') + text(li)
      })

  it('shows what a week changed, then a month', async () => {
    const { app } = await open(PROFILE, ...PULLS)
    await openGacha(app)
    expect(span(app)).toEqual(['Week'])
    expect(headline(app)).toBe('11')
    expect(remark(app)).toBe('11 pulls, 10 to 18 Dec 2026')
    expect(ledger(app)).toEqual({
      'Gems and vouchers': ['+300Gemsnow 1,800', '−300Gems spent'],
      Mileage: ['0Gold mileagenow 100', '−200Gold mileage spent'],
      'Molds opened': ['3Purple Molds opened'],
      // The other three towers have no floor in Profile.
      Shards: ['+1Elysion shardsnow 123'],
      Pulls: [
        '1SSR from Social, 10 pulls',
        '0SSR from Event, 1 pull',
        '1SSR from molds, 3 opened',
        '1Copy from Gold Mileage',
      ],
      Spending: 'None',
    })
    expect(pictures(app)).toEqual({
      Gems: 'gems',
      'Gems spent': 'gems',
      'Gold mileage': 'gold_mileage',
      'Gold mileage spent': 'gold_mileage',
      'Purple Molds opened': 'purple_mold',
      'Elysion shards': 'elysion_mold',
    })

    await press(panel(app), 'Month')
    expect(headline(app)).toBe('16')
    expect(remark(app)).toBe('16 pulls, 10 Nov 2026 to 18 Dec 2026')
    expect(ledger(app)['Gems and vouchers']).toEqual([
      '−300Gemsnow 1,800',
      '−300Gems spent',
      '−5Recruit vouchers spent',
    ])
  })

  it('puts its picture beside vouchers, mileage and shards', async () => {
    const { app } = await open(
      rows(
        PROFILE_TAB,
        { date: '2026-12-10', recruitVouchers: 1, advRecruitVouchers: 1, silverMileage: 1 },
        { date: '2026-12-17', recruitVouchers: 2, advRecruitVouchers: 2, silverMileage: 2 },
      ),
      rows(
        MOLD_TAB,
        { date: '2026-12-14', moldType: 'HQ Mold', pulls: 9, totalSsr: 4 },
        { date: '2026-12-15', moldType: 'HQ Perfect Mold', pulls: 1, totalSsr: 1 },
      ),
    )
    await openGacha(app)
    expect(pictures(app)).toEqual({
      'Recruit vouchers': 'recruit_voucher',
      'Advanced recruit vouchers': 'adv_recruit_voucher',
      'Silver mileage': 'silver_mileage',
      'HQ Molds opened': 'hq_mold',
      'HQ Perfect Mold opened': 'perfect_hq_mold',
      'HQ shards': 'perfect_hq_mold',
      'HQ shards spent': 'perfect_hq_mold',
    })
    // Five busts of 12 shards each came in, and one Perfect mold of 50 went out.
    expect(ledger(app)).toMatchObject({
      'Molds opened': ['9HQ Molds opened', '1HQ Perfect Mold opened'],
      Shards: ['+10HQ shardsnow 12', '−50HQ shards spent'],
    })
  })

  it('shares the period with the Journal', async () => {
    const { app } = await open(PROFILE)
    await press(panel(app), 'Month')
    await openGacha(app)
    expect(button(app, 'Gacha').attributes('aria-controls')).toBe(panel(app).attributes('id'))
    expect(panel(app).attributes('aria-labelledby')).toBe(button(app, 'Gacha').attributes('id'))
    expect(span(app)).toEqual(['Month'])
    expect(text(strip(app, 'Nikke obtained'))).toBe('Nikke obtained None this month')
    await press(panel(app), 'Week')
    expect(text(strip(app, 'Nikke obtained'))).toBe('Nikke obtained None this week')
    await press(app, 'Journal')
    expect(span(app)).toEqual(['Week'])
    expect(remark(app)).toContain('4 floors')
  })

  it('calls a single pull a pull', async () => {
    const { app } = await open(
      STILL,
      rows(EVENT_TAB, { date: '2026-11-01', pulls: 1 }, { date: '2026-12-13', pulls: 1 }),
    )
    await openGacha(app)
    expect(remark(app)).toBe('1 pull, 10 to 17 Dec 2026')
  })

  it('calls a week without any change quiet', async () => {
    const { app } = await open(STILL)
    await openGacha(app)
    expect(headline(app)).toBe('0')
    expect(remark(app)).toBe('A quiet week. 10 to 17 Dec 2026')
    expect(ledger(app)).toEqual({
      'Gems and vouchers': 'No change',
      Mileage: 'No change',
      'Molds opened': 'None',
      Shards: 'No change',
      Pulls: 'None',
      Spending: 'None',
    })
    expect(text(strip(app, 'Costumes'))).toBe('Costumes None this week')
  })

  it('shows the Nikkes obtained, new ones first, with their copies', async () => {
    const { app } = await open(PROFILE, ...GOT)
    await openGacha(app)
    // Noah has no art number, so her name stands in.
    expect(names(app, 'Nikke obtained')).toEqual(['[Rapi]×2 NEW', 'Noah NEW', '[Anis]'])
    await press(panel(app), 'Month')
    expect(names(app, 'Nikke obtained')).toEqual(['[Rapi]×2 NEW', 'Noah NEW', 'Neon', '[Anis]'])
  })

  it('shows the name of a Nikke whose portrait fails to load', async () => {
    const { app } = await open(PROFILE, ...GOT)
    await openGacha(app)
    await strip(app, 'Nikke obtained').get('img[alt=Rapi]').trigger('error')
    expect(names(app, 'Nikke obtained')).toEqual(['Rapi ×2 NEW', 'Noah NEW', '[Anis]'])
  })

  it('shows the costumes bought, with their art or without', async () => {
    const { app } = await open(PROFILE, ...BOUGHT)
    await openGacha(app)
    expect(names(app, 'Costumes')).toEqual([
      '[Rapi, Classic Vacation]Classic Vacation',
      'Bunny',
      'Mystery Costume · Rp300,000 ($30.00)',
      '[Anis, Sparkling Summer]Sparkling Summer',
    ])
    expect(text(strip(app, 'Costumes'))).not.toContain('missing')
    await strip(app, 'Costumes').findAll('img')[1].trigger('error')
    expect(names(app, 'Costumes')[0]).toBe('[Rapi, Classic Vacation]Classic Vacation')
    expect(names(app, 'Costumes')[3]).toBe('Sparkling Summer')
  })

  it('lists the purchases with their total', async () => {
    const { app } = await open(
      PROFILE,
      rows(SPENDING_TAB, bought('2026-12-12', 'Rapi', 10), {
        date: '2026-12-13',
        packageName: '30-day supply',
        type: 'Monthly Pass',
        priceIdr: 50_000,
        priceUsd: 5,
      }),
    )
    await openGacha(app)
    expect(ledger(app).Spending).toEqual([
      'Rp150,000 ($15.00)Total, 2 purchases',
      'Rp100,000 ($10.00)Costume',
      'Rp50,000 ($5.00)Monthly Pass',
      'Rp100,000 ($10.00)Rapi Costume',
    ])
  })

  it('does without the art when its tabs cannot be read', async () => {
    const api = seed(PROFILE, ...GOT, ...BOUGHT)
    useSheetsApi(failing(failing(api, 'CostumeDatabase'), 'NikkeDatabase'))
    const app = await openApp('/stats/recap')
    await openGacha(app)
    expect(names(app, 'Nikke obtained')).toEqual(['Rapi ×2 NEW', 'Noah NEW', 'Anis'])
    expect(text(strip(app, 'Costumes'))).toContain(
      'Costume art is missing: the CostumeDatabase tab could not be read.',
    )
    expect(names(app, 'Costumes')[0]).toBe('Rapi Costume · Rp100,000 ($10.00)')
  })

  it('says nothing of missing art without a costume to show', async () => {
    const api = seed(PROFILE)
    useSheetsApi(failing(api, 'CostumeDatabase'))
    const app = await openApp('/stats/recap')
    await openGacha(app)
    expect(text(strip(app, 'Costumes'))).toBe('Costumes None this week')
  })

  it('needs two daily snapshots', async () => {
    const { app } = await open(...PULLS)
    await openGacha(app)
    expect(text(panel(app))).toBe('Needs two daily snapshots')
  })

  it('can fail on its own, and be tried again', async () => {
    const api = seed(PROFILE, ...PULLS)
    useSheetsApi(failing(api, 'Social'))
    const app = await openApp('/stats/recap')
    await says(app, '4 floors')
    await press(app, 'Gacha')
    expect(text(panel(app))).toBe('Reading the sheet…')
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toContain('⚠️Google is away.'))
    useSheetsApi(api)
    await press(panel(app), 'Retry')
    expect(text(panel(app))).toBe('Reading the sheet…')
    await vi.waitFor(() => expect(remark(app)).toContain('11 pulls'))
    expect(button(app, 'Gacha').attributes('aria-selected')).toBe('true')
  })
})
