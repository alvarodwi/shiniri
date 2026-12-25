import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import TapGroup from './TapGroup.vue'

import { button, group, press } from '@/testing/app'

const OPTIONS = [
  { value: 'a', label: 'Attacker', icon: '/a.webp' },
  { value: 'd', label: 'Defender', dim: true },
  { value: 's', label: 'Supporter', disabled: true },
]

describe.each(['box', 'underline', 'glyph'] as const)('as %s', (variant) => {
  const open = (selected: string | string[] | null) =>
    mount(TapGroup, {
      props: { options: OPTIONS, selected, label: 'Class', variant },
      attachTo: document.body,
    })

  it('says which choices are on, one or several', async () => {
    const app = open('d')
    const on = () =>
      OPTIONS.filter((_, i) => app.findAll('button')[i].attributes('aria-pressed') === 'true').map(
        (o) => o.label,
      )
    expect(group(app, 'Class').exists()).toBe(true)
    expect(on()).toEqual(['Defender'])
    await app.setProps({ selected: ['a', 's'] })
    expect(on()).toEqual(['Attacker', 'Supporter'])
    await app.setProps({ selected: null })
    expect(on()).toEqual([])
  })

  it('reports a tap and leaves the choice to its page', async () => {
    const app = open('d')
    await app.findAll('button')[0].trigger('click')
    await press(app, 'Defender')
    expect(app.emitted('pick')).toEqual([['a'], ['d']])
    expect(button(app, 'Defender').attributes('aria-pressed')).toBe('true')
  })

  it('can be reached by keyboard, except a disabled choice', () => {
    const app = open(null)
    const reached = app.findAll('button').map(({ element }) => {
      element.focus()
      return document.activeElement === element
    })
    expect(reached).toEqual([true, true, false])
  })
})
