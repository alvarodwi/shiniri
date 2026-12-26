import { expect, it, vi } from 'vitest'

import { cachedSheetsApi } from '@/stores/authStore'
import { button, openApp, press, says, text } from '@/testing/app'

const EMPTY = 'Nothing cached on this device.'

it('says when nothing is cached', async () => {
  const app = await openApp('/info/data')
  await says(app, EMPTY)
  expect(button(app, 'Refresh all').element.disabled).toBe(true)
})

it('lists the cached tabs, refreshes one, then all', async () => {
  await cachedSheetsApi.getValues('s', "'Profile'!A:A")
  await cachedSheetsApi.getValues('s', "'AllPulls'!A:A")
  const app = await openApp('/info/data')
  await vi.waitFor(() =>
    expect(app.findAll('main li > span').map(text)).toEqual([
      'AllPulls1 h · read 0 min ago · expires in 1 h 0 min',
      'Profile6 h · read 0 min ago · expires in 6 h 0 min',
    ]),
  )
  await press(app, 'Refresh Profile')
  await vi.waitFor(() => expect(text(app)).not.toContain('Profile'))
  expect(text(app)).toContain('AllPulls')
  await press(app, 'Refresh all')
  await says(app, EMPTY)
})
