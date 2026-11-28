/**
 * Google Analytics 4. Loads gtag.js only when VITE_GA_MEASUREMENT_ID is set
 * (e.g. G-XXXXXXXXXX), so local dev and forks stay untracked by default.
 */
declare global {
  interface Window {
    dataLayer: unknown[]
  }
}

export function initAnalytics(): void {
  const id = import.meta.env.VITE_GA_MEASUREMENT_ID
  if (!id || import.meta.env.DEV) return

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
  document.head.appendChild(script)

  window.dataLayer = window.dataLayer || []
  // gtag.js requires the `arguments` object, not a rest-param array.
  function gtag(..._args: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments)
  }
  gtag('js', new Date())
  gtag('config', id)
}
