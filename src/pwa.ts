import { useSyncExternalStore } from 'react'

/** Chrome's offer to install the site. Not in TypeScript's own types. */
type InstallPrompt = Event & { prompt: () => Promise<unknown> }

let offer: InstallPrompt | null = null
const listeners = new Set<() => void>()
const setOffer = (next: InstallPrompt | null) => {
  offer = next
  listeners.forEach((listener) => listener())
}

// Chrome offers once, early on, so it is caught here and used when asked.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  setOffer(event as InstallPrompt)
})
window.addEventListener('appinstalled', () => setOffer(null))

// Not while developing, where it would get in the way of live reloads.
if ('serviceWorker' in navigator && (import.meta as unknown as { env: { PROD: boolean } }).env.PROD) {
  navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Offline page unavailable:', error))
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** How this visitor can install the site: a button, by hand on an iPhone, or not at all. */
export function useInstall() {
  const current = useSyncExternalStore(subscribe, () => offer)
  const installed = window.matchMedia('(display-mode: standalone)').matches
  const iphone = /iPhone|iPad/.test(navigator.userAgent)
  return {
    way: installed ? null : current ? ('button' as const) : iphone ? ('by-hand' as const) : null,
    install: async () => {
      await current?.prompt()
      setOffer(null)
    },
  }
}
