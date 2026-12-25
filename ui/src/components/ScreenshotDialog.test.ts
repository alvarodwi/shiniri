import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import ScreenshotDialog from './ScreenshotDialog.vue'

import type { Pixels } from '@/services/screenshot/pixels'
import { says, text } from '@/testing/app'
import { choose, picture } from '@/testing/images'

const image = (width: number) =>
  picture({ width, height: 1, data: new Uint8Array(width * 4).fill(255) })
const NOTES = new File(['notes'], 'notes.txt', { type: 'text/plain' })
const BROKEN = new File(['broken'], 'broken.png', { type: 'image/png' })

/** Opens a dialog whose reader wants an image 2 pixels wide, and answers with its first pixel. */
function open() {
  const reader = vi.fn((img: Pixels) => (img.width === 2 ? img.data[0] : 'Not that screen.'))
  const dialog = mount(ScreenshotDialog<number>, {
    props: { reader, screen: 'Total Reward', fills: 'Fills the counts.' },
    attachTo: document.body,
  })
  dialog.vm.open()
  return { dialog, reader }
}
type Dialog = ReturnType<typeof open>['dialog']

const isOpen = (dialog: Dialog) => dialog.get('dialog').element.open
const refusal = (dialog: Dialog) => text(dialog.get('[role=alert]'))

const pick = (dialog: Dialog, file: File) =>
  choose(dialog.get<HTMLInputElement>('input[type=file]'), file)
const drop = (dialog: Dialog, ...files: File[]) =>
  dialog.get('label').trigger('drop', { dataTransfer: { files } })
function paste(...files: File[]) {
  const event = Object.assign(new Event('paste'), { clipboardData: { files } })
  window.dispatchEvent(event)
}

const WAYS = {
  pick,
  drop,
  paste: async (dialog: Dialog, file: File) => {
    paste(file)
    await dialog.vm.$nextTick()
  },
}

it.each(Object.entries(WAYS))('reads an image given by %s, then closes', async (_, give) => {
  const { dialog } = open()
  expect(isOpen(dialog)).toBe(true)
  expect(text(dialog)).toContain('Drag the Total Reward screenshot here or paste it.')
  expect(text(dialog)).toContain('Fills the counts.')

  await give(dialog, image(2))
  expect(text(dialog.get('[role=status]'))).toBe('Reading…')
  await vi.waitFor(() => expect(isOpen(dialog)).toBe(false))
  expect(dialog.emitted('read')).toEqual([[255]])
  expect(dialog.find('[role=status]').exists()).toBe(false)
})

it.each(Object.entries(WAYS))('says why an image given by %s fills nothing', async (_, give) => {
  const { dialog, reader } = open()
  await give(dialog, NOTES)
  expect(refusal(dialog)).toBe('That is not an image.')
  await give(dialog, BROKEN)
  await says(dialog, 'Could not open that image.')
  expect(reader).not.toHaveBeenCalled()
  await give(dialog, image(3))
  await says(dialog, 'Not that screen.')

  expect(isOpen(dialog)).toBe(true)
  expect(dialog.emitted('read')).toBeUndefined()

  // The next try starts clean.
  await give(dialog, image(2))
  expect(dialog.find('[role=alert]').exists()).toBe(false)
  await vi.waitFor(() => expect(dialog.emitted('read')).toHaveLength(1))
})

it('says a paste or a drop without a file holds no image', async () => {
  const { dialog } = open()
  paste()
  await says(dialog, 'That is not an image.')
  dialog.vm.open()
  await vi.waitFor(() => expect(dialog.find('[role=alert]').exists()).toBe(false))
  await drop(dialog)
  expect(refusal(dialog)).toBe('That is not an image.')
})

it('takes the image out of a paste of several files', async () => {
  const { dialog } = open()
  paste(NOTES, image(2))
  await vi.waitFor(() => expect(dialog.emitted('read')).toEqual([[255]]))
})

it('lets the same file be picked again', async () => {
  const { dialog } = open()
  const input = dialog.get<HTMLInputElement>('input[type=file]').element
  const cleared = vi.spyOn(input, 'value', 'set')
  await pick(dialog, BROKEN)
  expect(cleared).toHaveBeenCalledWith('')
})

it('keeps the browser from opening a dropped file itself', () => {
  const { dialog } = open()
  // Without this on both, the browser never drops here but leaves the app for the image.
  for (const type of ['dragover', 'drop']) {
    const event = new Event(type, { bubbles: true, cancelable: true })
    dialog.get('label').element.dispatchEvent(event)
    expect(event.defaultPrevented, type).toBe(true)
  }
})

it('takes a paste only while it is open', async () => {
  const { dialog, reader } = open()
  dialog.get('dialog').element.close()
  paste(image(2))
  await new Promise((resolve) => setTimeout(resolve))
  expect(reader).not.toHaveBeenCalled()

  dialog.vm.open()
  dialog.unmount()
  paste(image(2))
  await new Promise((resolve) => setTimeout(resolve))
  expect(reader).not.toHaveBeenCalled()
})
