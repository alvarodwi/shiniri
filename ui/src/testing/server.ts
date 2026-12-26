import { afterEach, beforeEach, expect } from 'vitest'

// The site's own server for a test file: importing this replaces fetch. Google Sheets is faked in sheet.ts instead.

const SHIPPED = {
  '/api/token': { token: 'test-token', expiresIn: 3600 },
  '/banners.json': [],
  '/bosses.json': {},
  '/news/index.json': [],
}

let answers = new Map<string, () => Response | Promise<Response>>()

/** Answers an address with this JSON for the rest of the test. */
export const serve = (path: string, body: unknown) =>
  void answers.set(path, () => Response.json(body))

/** Answers an address with this text, such as a note's Markdown, for the rest of the test. */
export const serveText = (path: string, body: string) =>
  void answers.set(path, () => new Response(body))

let releases: (() => void)[] = []
/** Keeps an address waiting for its answer until the function this returns is called, or the test ends. */
export function hold(path: string) {
  const found = answers.get(path)
  if (!found) throw new Error(`No answer to hold for ${path}`)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  answers.set(path, () => held.then(found))
  releases.push(release)
  return release
}

/** Refuses an address with this status for the rest of the test. */
export const refuse = (path: string, status: number) =>
  void answers.set(path, () => new Response(null, { status }))

let requests: string[] = []
/** How many times this test asked for an address. */
export const asked = (path: string) => requests.filter((r) => r === path).length

// A page may catch the error of a request it should not have sent. So they are kept, to fail the test.
let unexpected: string[] = []
const waiting = new Set<Promise<Response>>()
// Kept from before a test fakes the timers.
const later = globalThis.setTimeout

async function answer(input: RequestInfo | URL): Promise<Response> {
  const url = new URL(input instanceof Request ? input.url : input, location.href)
  const path = url.origin === location.origin ? url.pathname + url.search : url.href
  requests.push(path)
  // Never at once, so a page's loading state is there to see.
  await new Promise((resolve) => later(resolve, 0))
  const found = answers.get(path)
  if (found) return found()
  unexpected.push(path)
  throw new TypeError(`No answer for ${path} in this test`)
}

globalThis.fetch = (input) => {
  const reply = answer(input)
  waiting.add(reply)
  const done = () => waiting.delete(reply)
  reply.then(done, done)
  return reply
}

beforeEach(() => {
  requests = []
  answers = new Map()
  for (const [path, body] of Object.entries(SHIPPED)) serve(path, body)
})

afterEach(async () => {
  for (const release of releases) release()
  releases = []
  // What a test left on its way would count against the next one. An answer can lead to another request.
  do {
    await Promise.allSettled(waiting)
    await new Promise((resolve) => later(resolve, 0))
  } while (waiting.size)
  const found = unexpected
  unexpected = []
  expect(found, 'Requests the test has no answer for').toEqual([])
})
