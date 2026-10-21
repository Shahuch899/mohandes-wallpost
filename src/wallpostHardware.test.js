import test from 'node:test'
import assert from 'node:assert/strict'
import { estimateWallpostHardware } from './wallpostHardware.js'

test('sliding post materials are counted from user-provided quantities', () => {
  const result = estimateWallpostHardware({ slidingPostCount: 3 })
  const quantities = Object.fromEntries(result.items.map((item) => [item.key, item.quantity]))
  assert.equal(quantities.plate_10x20, 3)
  assert.equal(quantities.ssa_10x90, 6)
  assert.equal(quantities.sliding_channel, 3)
})

test('screw and plug option does not also count anchor bolts', () => {
  const result = estimateWallpostHardware({ columnChannelCount: 3, beamChannelCount: 5 })
  const quantities = Object.fromEntries(result.items.map((item) => [item.key, item.quantity]))
  assert.equal(quantities.screw_10x80, 16)
  assert.equal(quantities.wall_plug, 16)
  assert.equal(quantities.anchor_bolt_10x80, 0)
})

test('anchor bolt option does not count screws or plugs', () => {
  const result = estimateWallpostHardware({ columnChannelCount: 2, fastenerType: 'anchorBolt' })
  const quantities = Object.fromEntries(result.items.map((item) => [item.key, item.quantity]))
  assert.equal(quantities.anchor_bolt_10x80, 4)
  assert.equal(quantities.screw_10x80, 0)
  assert.equal(quantities.wall_plug, 0)
})

test('negative and invalid quantities are safely treated as zero', () => {
  const result = estimateWallpostHardware({ slidingPostCount: -2, columnChannelCount: 'bad' })
  assert.equal(result.items.find((item) => item.key === 'plate_10x20').quantity, 0)
  assert.equal(result.items.find((item) => item.key === 'assembly_channel_30cm').quantity, 0)
})
