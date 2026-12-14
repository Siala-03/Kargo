const KEY = 'kagoline-source'

/**
 * Which ad, link or QR code brought this visitor, such as "facebook / magerwa".
 * Links say so with ?src=magerwa-flyer or the usual utm_ tags.
 */
function arrivedFrom(): string {
  const params = new URLSearchParams(window.location.search)
  const tags = ['src', 'utm_source', 'utm_campaign', 'utm_content', 'utm_term'].map((k) => params.get(k)?.trim())
  if (params.has('gclid') && !tags.some(Boolean)) tags.push('google ad')
  if (params.has('fbclid') && !tags.some(Boolean)) tags.push('facebook')
  const named = tags.filter(Boolean).join(' / ')
  if (named) return named
  try {
    const from = new URL(document.referrer)
    return from.origin === window.location.origin ? '' : from.hostname
  } catch {
    return ''
  }
}

// Kept for the visit, as people often look around before filling in a form.
let source = arrivedFrom().slice(0, 200)
try {
  if (source) sessionStorage.setItem(KEY, source)
  else source = sessionStorage.getItem(KEY) ?? ''
} catch {
  // Storage can be blocked. The first page's answer is still used.
}

export const visitSource = () => source || undefined
