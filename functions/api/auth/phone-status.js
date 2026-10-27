import { isSameOrigin, jsonResponse } from '../../_shared/auth.js'
import { currentVerifiedPhone } from '../../_shared/phone-verification.js'

export async function onRequestGet({ request, env }) {
  if (!isSameOrigin(request)) return jsonResponse({ ok: false, message: 'مبدأ درخواست معتبر نیست.' }, 403)
  const verified = await currentVerifiedPhone(request, env)
  if (!verified) return jsonResponse({ ok: true, verified: false })

  const digits = verified.phone || ''
  const masked = digits.length >= 7 ? `${digits.slice(0, 4)}***${digits.slice(-3)}` : ''
  return jsonResponse({ ok: true, verified: true, phone: masked, role: verified.role })
}
