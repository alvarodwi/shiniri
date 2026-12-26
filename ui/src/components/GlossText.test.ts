import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import GlossText from './GlossText.vue'

import { button, press, text } from '@/testing/app'

const RANK = "The viewer's final standing in a season"
const SEASON = 'One Solo Raid or Union Raid event.'

it('opens the meaning of a game term on a tap, one at a time', async () => {
  const app = mount(GlossText, { props: { text: 'Best rank per season so far' } })
  expect(text(app)).toBe('Best rank per season so far')
  expect(app.find('[role=note]').exists()).toBe(false)

  await press(app, 'rank')
  expect(text(app.get('[role=note]'))).toContain(RANK)
  expect(button(app, 'rank').attributes('aria-expanded')).toBe('true')
  await press(app, 'season')
  expect(text(app.get('[role=note]'))).toContain(SEASON)
  expect(button(app, 'rank').attributes('aria-expanded')).toBe('false')
  await press(app, 'season')
  expect(app.find('[role=note]').exists()).toBe(false)
})

it('only shows the meaning on hover where a tap would be in the way', () => {
  const app = mount(GlossText, { props: { text: 'Best rank', hover: true } })
  expect(text(app)).toBe('Best rank')
  expect(app.find('button').exists()).toBe(false)
  expect(app.get('[title]').attributes('title')).toContain(RANK)
})
