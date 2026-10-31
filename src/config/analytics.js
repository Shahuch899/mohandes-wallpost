const EVENT_ENDPOINT = '/api/events'

export function trackSiteEvent(event, properties = {}) {
  if (!['quote_add', 'plan_submit', 'contact_click', 'whatsapp_click'].includes(event)) return
  try {
    fetch(EVENT_ENDPOINT, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, properties }),
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Analytics failures must never block customer actions.
  }
}
