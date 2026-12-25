import { afterEach, vi } from 'vitest'

// What happy-dom leaves out: it has no layout, so every element sits at the top of the screen.

/** Stacks a list: whatever is measured sits below all elements that match, each this many pixels high. */
export const stack = (selector: string, height: number) =>
  vi
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockImplementation(
      () => new DOMRect(0, document.querySelectorAll(selector).length * height - window.scrollY),
    )

/** Scrolls the page, or a panel, as a thumb would. */
export function scroll(top: number, panel?: HTMLElement) {
  if (panel) panel.scrollTop = top
  else document.documentElement.scrollTop = top
  ;(panel ?? window).dispatchEvent(new Event('scroll'))
}

afterEach(() => {
  vi.restoreAllMocks()
  document.documentElement.scrollTop = 0
})
