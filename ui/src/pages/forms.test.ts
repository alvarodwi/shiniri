import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ALL_PULLS_TAB,
  ANOMALY_TAB,
  EVENT_TAB,
  EXCHANGE_TAB,
  EXTRA_TAB,
  FURNACE_TAB,
  GEAR_TAB,
  LEVEL_TAB,
  MOLD_TAB,
  ORDINARY_TAB,
  OVERCORE_TAB,
  PROFILE_TAB,
  ROSTER_LOG_TAB,
  SOCIAL_TAB,
  SOLO_RAID_TAB,
  SPENDING_TAB,
} from '@/config/sheets'
import { router } from '@/router'
import { useAnomalyStore } from '@/stores/anomalyStore'
import { useEventStore } from '@/stores/eventStore'
import { useExchangeStore } from '@/stores/exchangeStore'
import { useGearStore } from '@/stores/gearStore'
import { useLevelStore } from '@/stores/levelStore'
import { useMoldsStore } from '@/stores/moldsStore'
import { useOrdinaryStore } from '@/stores/ordinaryStore'
import { useOtherStore } from '@/stores/otherStore'
import { useSocialStore } from '@/stores/socialStore'
import { useSoloRaidStore } from '@/stores/soloRaidStore'
import { useSpendingStore } from '@/stores/spendingStore'
import { field, group, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { comeBack } from '@/testing/browser'
import { fillSheet, nikkes, rows } from '@/testing/sheet'

// What every form does the same, whatever it logs.

const at = (time: string) => vi.setSystemTime(new Date(time))
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  // 20 December in the game and in WIB.
  at('2026-12-20T12:00:00Z')
  fillSheet(
    ...[SOCIAL_TAB, EVENT_TAB, ORDINARY_TAB, MOLD_TAB, EXCHANGE_TAB, EXTRA_TAB, OVERCORE_TAB].map(
      (tab) => rows(tab),
    ),
    ...[ALL_PULLS_TAB, ROSTER_LOG_TAB, PROFILE_TAB, SPENDING_TAB, SOLO_RAID_TAB].map((tab) =>
      rows(tab),
    ),
    ...[ANOMALY_TAB, GEAR_TAB, FURNACE_TAB].map((tab) => rows(tab)),
    rows(LEVEL_TAB, { synchroLevel: 100, date: '2026-12-10' }),
    nikkes({ nikke: 'Rapi' }),
  )
})
afterEach(() => void vi.useRealTimers())

const notes = (app: App) => field(app, 'Notes').setValue('keep me')
const FORMS = [
  ['Social', '/gacha/pulls?form=social', useSocialStore, notes],
  ['Event', '/gacha/pulls?form=event', useEventStore, notes],
  ['Ordinary', '/gacha/pulls?form=ordinary', useOrdinaryStore, notes],
  ['Mold', '/gacha/pulls?form=mold', useMoldsStore, notes],
  ['Exchange', '/gacha/pulls?form=exchange', useExchangeStore, notes],
  ['Extra', '/gacha/pulls?form=extra', useOtherStore, notes],
  ['Spending', '/gacha/spending', useSpendingStore, notes],
  ['Solo Raid', '/journal/raid?view=solo', useSoloRaidStore, notes],
  ['Level', '/journal/outpost?tab=level', useLevelStore, notes],
  [
    'Gear',
    '/journal/gear',
    useGearStore,
    (app: App) => press(group(app, 'Item 1 Gear class'), 'Attacker'),
  ],
  [
    'Anomaly',
    '/journal/anomaly',
    useAnomalyStore,
    (app: App) => press(group(app.get('section[aria-label="Run 1"]'), 'Modules'), '3'),
  ],
] as const

async function open(path: string) {
  const app = await openApp(path)
  await vi.waitFor(() => {
    app.get('main input[type=date], #outpost-panel-level button.underline')
    expect(text(app)).not.toContain('Reading the sheet…')
  })
  return app
}
const visible = (app: App) => app.find<HTMLInputElement>('main input[type=date]')
/** The date as the form shows it. The Level tab keeps today's as a line. */
const shown = (app: App) =>
  visible(app).exists()
    ? visible(app).element.value
    : /Logged for (.*?)\./.exec(text(app))?.[1].replace(/^(\d+) Dec (\d+)$/, '$2-12-$1')
const STALE = 'This is for 20 Dec 2026. A new day has started since.'

describe.each(FORMS)('%s', (_, path, useStore, fill) => {
  it('moves on to the new day while it is empty', async () => {
    const app = await open(path)
    expect(shown(app)).toBe('2026-12-20')
    at('2026-12-21T12:00:00Z')
    await comeBack()
    expect(shown(app)).toBe('2026-12-21')
    expect(text(app)).not.toContain('A new day has started')
  })

  it('keeps the date of input from before the reset, and says so', async () => {
    const app = await open(path)
    await fill(app)
    at('2026-12-21T12:00:00Z')
    await comeBack()
    expect(shown(app)).toBe('2026-12-20')
    await says(app, STALE)
    await press(app, 'Use today')
    expect(shown(app)).toBe('2026-12-21')
    expect(text(app)).not.toContain('A new day has started')
  })

  it('closes its fields while it saves', async () => {
    const app = await open(path)
    const closed = () => app.get('main input, main .underline').element.closest('[inert]')
    expect(closed()).toBeNull()
    useStore().status = 'saving'
    await comeBack()
    expect(closed()).not.toBeNull()
  })
})

it('keeps a date picked by hand until the next reset', async () => {
  const app = await open('/journal/gear')
  await field(app, 'Date').setValue('2026-12-18')
  await comeBack()
  expect(shown(app)).toBe('2026-12-18')
  // Also over a look at another page.
  await router.push('/journal/equip')
  await router.push('/journal/gear')
  expect(shown(app)).toBe('2026-12-18')

  at('2026-12-21T12:00:00Z')
  await router.push('/journal/equip')
  await router.push('/journal/gear')
  expect(shown(app)).toBe('2026-12-21')
})

it('goes by the calendar day in WIB on Spending', async () => {
  const app = await open('/gacha/spending')
  // Past midnight in WIB, before the reset.
  at('2026-12-20T18:00:00Z')
  await comeBack()
  expect(shown(app)).toBe('2026-12-21')
})

it('does not move the date under a save that is on its way', async () => {
  const app = await open('/journal/gear')
  useGearStore().status = 'saving'
  at('2026-12-21T12:00:00Z')
  await comeBack()
  expect(shown(app)).toBe('2026-12-20')
  useGearStore().status = 'saved'
  await comeBack()
  expect(shown(app)).toBe('2026-12-21')
})
