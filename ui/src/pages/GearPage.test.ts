import { expect, it, vi } from 'vitest'

import { useGearStore } from '@/stores/gearStore'
import { group, openApp, text } from '@/testing/app'

it('folds a finished card, opens the next one and counts progress', async () => {
  const app = await openApp('/journal/gear')
  useGearStore().setCount(2)
  await app.vm.$nextTick()
  const first = () => app.get('#gear-card-0')
  const edit = () => first().find('[aria-label^="Edit Item 1"]')
  expect(text(first())).not.toContain('Pick the')

  for (const part of ['slot', 'manufacturer', 'class'])
    await group(app, `Item 1 Gear ${part}`).get('button').trigger('click')
  await vi.waitFor(() => expect(edit().exists()).toBe(true))
  expect(text(app)).toContain('Finish item 2 ›')

  await edit().trigger('click')
  expect(edit().exists()).toBe(false)
})
