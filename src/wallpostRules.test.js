import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateWallpostRules, estimateAssemblyChannels, WALLPOST_RULES_VERSION } from './wallpostRules.js'

test('rule thresholds are strict greater-than checks', () => {
  assert.equal(evaluateWallpostRules({ lengthM: 4.5 }).middlePost, false)
  assert.equal(evaluateWallpostRules({ lengthM: 4.51 }).middlePost, true)
  assert.equal(evaluateWallpostRules({ heightM: 3.5 }).horizontalPost, false)
  assert.equal(evaluateWallpostRules({ heightM: 3.51 }).horizontalPost, true)
})

test('invalid and missing dimensions do not trigger dimensions-based rules', () => {
  const result = evaluateWallpostRules({ lengthM: 'not a number', heightM: 0 })
  assert.equal(result.lengthM, null)
  assert.equal(result.heightM, null)
  assert.equal(result.middlePost, false)
  assert.equal(result.horizontalPost, false)
})

test('free ends and openings are reflected in the rule summary', () => {
  const result = evaluateWallpostRules({ hasFreeEnd: true, openingCount: 2 })
  assert.equal(result.endPost, true)
  assert.equal(result.openingEdgePosts, true)
  assert.equal(result.openingCount, 2)
})

test('channel estimate preserves user examples as approximate quantities', () => {
  assert.deepEqual(estimateAssemblyChannels(3, 'column'), {
    count: 3, pieceLengthCm: 30, totalLengthM: 0.9, mode: 'column',
    note: 'برآورد تقریبی با فرض حدود یک قطعه در هر متر؛ ابتدا/انتها، بازشوها و جزئیات واقعی اتصال هنوز مدل نشده‌اند. برای سفارش یا اجرا، تعداد را قطعی تلقی نکن.',
  })
  assert.equal(estimateAssemblyChannels(6, 'beam').count, 6)
  assert.equal(estimateAssemblyChannels(6, 'beam').pieceLengthCm, 20)
  assert.equal(estimateAssemblyChannels(0), null)
})

test('rules are explicitly versioned as user-supplied draft', () => {
  assert.match(WALLPOST_RULES_VERSION, /user-rules-draft/)
})
