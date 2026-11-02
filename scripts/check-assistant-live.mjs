import assert from 'node:assert/strict'

const baseUrl = new URL(process.env.BASE_URL || 'https://mohandes-wallpost.pages.dev')
const response = await fetch(new URL('/api/assistant', baseUrl), {
  method: 'POST',
  cache: 'no-store',
  signal: AbortSignal.timeout(60_000),
  headers: {
    Origin: baseUrl.origin,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
  body: JSON.stringify({
    messages: [{ role: 'user', content: 'فقط با یک واژه سلام کن.' }],
  }),
})

let data
try {
  data = await response.json()
} catch {
  throw new Error(`Assistant smoke test returned non-JSON HTTP ${response.status}`)
}

assert.equal(response.status, 200, `Assistant HTTP ${response.status}: ${data?.message || 'request failed'}`)
assert.equal(data?.ok, true, `Assistant returned ok=false: ${data?.code || 'NO_CODE'} — ${data?.message || 'no message'}`)
assert.equal(typeof data.answer, 'string', 'Assistant response did not include a text answer')
assert.ok(data.answer.trim(), 'Assistant returned an empty answer')

console.log(`PASS: live Workers AI assistant responded using model ${data.model || 'configured model'}.`)
