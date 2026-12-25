import { DOMWrapper, enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, expect, vi } from 'vitest'

// First, so that its check for unexpected requests runs after the app is gone.
import './server'
import './sheet'
import './browser'

import App from '@/App.vue'
import { router } from '@/router'
import { getToken, signOut } from '@/services/google/auth'
import { applyTheme, useTheme } from '@/utils/theme'

/** Opens the whole app at an address, as a browser would, with fresh stores. Signed in, unless told otherwise. */
export async function openApp(path: string, { signedIn = true } = {}) {
  if (signedIn) await getToken({ forceRefresh: true })
  const pinia = createPinia()
  setActivePinia(pinia)
  // Before mounting, or the router starts from the address the last test ended on.
  await router.push(path)
  return mount(App, { attachTo: document.body, global: { plugins: [pinia, router] } })
}

export type App = Awaited<ReturnType<typeof openApp>>

// What the modules and the browser keep. The router forgets where it was once its only app is unmounted.
afterEach(() => {
  signOut()
  localStorage.clear()
  sessionStorage.clear()
  useTheme().theme.value = 'light'
  applyTheme('light')
})
enableAutoUnmount(afterEach)

type Within = Pick<VueWrapper, 'findAll'> | Pick<DOMWrapper<Element>, 'findAll'>

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim()

function named<E extends HTMLElement>(within: Within, selector: string, name: string) {
  const all = within.findAll<E>(selector)
  const nameOf = (e: DOMWrapper<E>) => {
    const read = e.element.cloneNode(true) as E
    for (const hidden of read.querySelectorAll('[aria-hidden=true]')) hidden.remove()
    return tidy(e.attributes('aria-label') ?? read.textContent)
  }
  const found = all.find((e) => nameOf(e) === name)
  if (!found)
    throw new Error(`No ${selector} named "${name}" among: ${all.map(nameOf).join(' | ')}`)
  return found
}

/** A button, link, group or navigation bar by its accessible name. */
export const button = (within: Within, name: string) =>
  named<HTMLButtonElement>(within, 'button', name)
export const link = (within: Within, name: string) => named<HTMLAnchorElement>(within, 'a', name)
export const group = (within: Within, name: string) => named(within, '[role=group]', name)
export const nav = (within: Within, name: string) => named(within, 'nav', name)

export const press = (within: Within, name: string) => button(within, name).trigger('click')

/** The save button of a form page, whatever it reads. */
export const saveButton = (app: App) => app.get<HTMLButtonElement>('.btn-save')
export const canSave = (app: App) => !saveButton(app).element.disabled

/** The input a label is for. */
export function field(within: Within, label: string) {
  const { control } = named<HTMLLabelElement>(within, 'label', label).element
  if (!control) throw new Error(`The label "${label}" has no input`)
  return new DOMWrapper(control as HTMLInputElement)
}

/** What an element says, on one line. Neighbouring elements have no space between them. */
export const text = (e: { text: () => string }) => tidy(e.text())

/** Waits until the page says these words. */
export const says = (within: { text: () => string }, words: string) =>
  vi.waitFor(() => expect(text(within)).toContain(words))

/** The address in the app, with its query. */
export const address = () => location.hash.slice(1)
