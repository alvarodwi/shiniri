import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import PrintTile from './PrintTile.vue'

it('tries the art again when it is given another file', async () => {
  const tile = mount(PrintTile, { props: { src: '/gone.webp', fallback: 'Rapi', tilt: {} } })
  await tile.get('img').trigger('error')
  expect(tile.text()).toBe('Rapi')
  await tile.setProps({ src: '/here.webp' })
  expect(tile.get('img').attributes('src')).toBe('/here.webp')
  expect(tile.text()).toBe('')
})
