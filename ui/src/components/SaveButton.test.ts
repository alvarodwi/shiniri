import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import SaveButton from './SaveButton.vue'

import { button, press, text } from '@/testing/app'

const store = (given: { canSave?: boolean; status?: string; error?: string | null }) => ({
  canSave: true,
  status: 'idle',
  error: null,
  save: vi.fn(),
  ...given,
})
type Props = InstanceType<typeof SaveButton>['$props']
const open = (props: Props, attrs = {}) =>
  mount(SaveButton, { props, attrs, slots: { default: 'Save 2 runs' }, attachTo: document.body })
type Bar = ReturnType<typeof open>

/** What a screen reader adds to the button. */
const described = (bar: Bar) => {
  const id = bar.get('.btn-save').attributes('aria-describedby')
  return id && text(bar.get(`[id="${id}"]`))
}
const ctrlEnter = () =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }))

it('saves by click, and by Ctrl or Cmd with Enter from anywhere', async () => {
  const s = store({})
  const bar = open({ store: s, reason: 'Pick a boss.' })
  expect(text(bar)).toBe('Save 2 runs')
  await press(bar, 'Save 2 runs')
  expect(s.save).toHaveBeenCalledTimes(1)
  ctrlEnter()
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', metaKey: true }))
  expect(s.save).toHaveBeenCalledTimes(3)
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }))
  bar.unmount()
  ctrlEnter()
  expect(s.save).toHaveBeenCalledTimes(3)
})

it('says why it cannot save yet', () => {
  const s = store({ canSave: false })
  const bar = open({ store: s, reason: 'Pick a boss.' })
  expect(button(bar, 'Save 2 runs').element.disabled).toBe(true)
  expect(described(bar)).toBe('Pick a boss.')
  ctrlEnter()
  expect(s.save).not.toHaveBeenCalled()
})

it('waits for the sheet before it gives a reason', () => {
  const bar = open({ store: store({ canSave: false, status: 'loading' }), reason: 'Pick a boss.' })
  expect(described(bar)).toBe('Loading the sheet…')
})

it('stays in place while saving, and saves once', async () => {
  const s = store({ canSave: false, status: 'saving' })
  const bar = open({ store: s, reason: 'Pick a boss.' })
  expect(text(bar)).toBe('Saving…')
  expect(button(bar, 'Saving…').element.disabled).toBe(false)
  expect(button(bar, 'Saving…').attributes('aria-busy')).toBe('true')
  await press(bar, 'Saving…')
  await bar.setProps({ store: { ...s, canSave: true } })
  ctrlEnter()
  expect(s.save).not.toHaveBeenCalled()
})

it('shows a failed save in place of any reason or hint, and tries again', async () => {
  const s = store({ status: 'error', error: 'Google said no.' })
  const bar = open({ store: s, reason: 'Pick a boss.', hint: 'Finish run 2 ›' })
  expect(text(bar.get('[role=alert]'))).toBe('Google said no.')
  expect(text(bar)).not.toContain('Finish run 2')
  await press(bar, 'Try again: Save 2 runs')
  expect(s.save).toHaveBeenCalledTimes(1)
})

describe('after a save', () => {
  it('says so', () => {
    expect(described(open({ store: store({}), saved: true }))).toBe('Saved ✓')
  })
  it('adds why the next save has to wait', () => {
    const bar = open({ store: store({ canSave: false }), saved: true, reason: 'Pick a boss.' })
    expect(described(bar)).toBe('Saved ✓ · Pick a boss.')
  })
})

it('offers the way to what is missing', async () => {
  const bar = open({ store: store({ canSave: false }), hint: 'Finish run 2 ›' })
  expect(described(bar)).toBe('Finish run 2 ›')
  await press(bar, 'Finish run 2 ›')
  expect(bar.emitted('hint')).toHaveLength(1)
})

it("points at the page's own ids when it has them", () => {
  const own = open({ store: store({}) }, { 'aria-describedby': 'page-hint' })
  expect(button(own, 'Save 2 runs').attributes('aria-describedby')).toBe('page-hint')
  const reason = open({ store: store({ canSave: false }), reason: 'No.', reasonId: 'why' })
  expect(text(reason.get('#why'))).toBe('No.')
})

it('offers to read the sheet again when that is what failed, not to save again', async () => {
  const load = vi.fn()
  const s = { ...store({ status: 'error', error: 'Google is away.' }), reread: true, load }
  const bar = open({ store: s, hint: 'Finish run 2 ›' })
  expect(text(bar.get('[role=alert]'))).toBe('Google is away.')
  expect(button(bar, 'Save 2 runs').element.disabled).toBe(false)
  await press(bar, 'Read the sheet again')
  expect(load).toHaveBeenCalledExactlyOnceWith()

  const read = vi.fn()
  await bar.setProps({ read })
  await press(bar, 'Read the sheet again')
  expect(read).toHaveBeenCalledTimes(1)
  expect(load).toHaveBeenCalledTimes(1)
})

it('leaves Ctrl and Enter alone while a sheet is open over the form', () => {
  const s = store({})
  open({ store: s })
  const sheet = document.createElement('div')
  sheet.setAttribute('aria-modal', 'true')
  document.body.append(sheet)
  ctrlEnter()
  expect(s.save).not.toHaveBeenCalled()
  sheet.remove()
  ctrlEnter()
  expect(s.save).toHaveBeenCalledTimes(1)
})
