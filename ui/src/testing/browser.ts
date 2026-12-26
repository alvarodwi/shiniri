import type { Window as HappyWindow } from 'happy-dom'
import { afterEach, vi } from 'vitest'
import { nextTick } from 'vue'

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

/** Brings the page back into view, as when the app is opened again. */
export async function comeBack() {
  const see = (state: DocumentVisibilityState) => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
    document.dispatchEvent(new Event('visibilitychange'))
    return nextTick()
  }
  await see('hidden')
  await see('visible')
}

/** Turns the user's wish for reduced motion on, or off again before the test ends. */
export function reduceMotion(on = true) {
  const { device } = (window as unknown as HappyWindow).happyDOM.settings
  device.prefersReducedMotion = on ? 'reduce' : 'no-preference'
}

// DOMPurify needs two things happy-dom gets wrong. Without them it stops at the first element and lets scripts through.
const nodeName = Object.getOwnPropertyDescriptor(Node.prototype, 'nodeName')!
Object.defineProperty(Node.prototype, 'nodeName', {
  ...nodeName,
  // DOMPurify reads it through Node, where happy-dom's is blank.
  get(this: Node) {
    if (this instanceof Element) return this.tagName
    if (this instanceof Text) return '#text'
    return this instanceof Comment ? '#comment' : (nodeName.get!.call(this) as string)
  },
})
// An iterator goes on from the node before when the one it is at is removed. happy-dom's ends there.
HTMLDocument.prototype.createNodeIterator = function (root, show = NodeFilter.SHOW_ALL, filter) {
  const walker = this.createTreeWalker(root, show, filter)
  let before = root
  let started = false
  const nextNode = () => {
    if (!started) {
      started = true
      if (show & (1 << (root.nodeType - 1))) return root
    }
    if (!root.contains(walker.currentNode)) walker.currentNode = before
    before = walker.currentNode
    return walker.nextNode()
  }
  return { nextNode } as NodeIterator
}

afterEach(() => {
  reduceMotion(false)
  vi.restoreAllMocks()
  document.documentElement.scrollTop = 0
})
