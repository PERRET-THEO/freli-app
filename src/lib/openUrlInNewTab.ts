type LoadUrl = () => Promise<string | null | undefined>

type OpenUrlInNewTabOptions = {
  /** Texte affiché dans l'onglet le temps d'obtenir l'URL. */
  loadingMessage?: string
}

/** Ouvre un onglet vide tout de suite et y affiche un message d'attente. */
function openPlaceholderTab(message: string): Window | null {
  let tab: Window | null = null
  try {
    tab = window.open('', '_blank')
  } catch {
    return null
  }
  if (!tab) return null
  try {
    // La page ouverte ensuite (Stripe, PDF…) ne pourra pas agir sur Freli.
    tab.opener = null
    const doc = tab.document
    doc.title = message
    // Sans viewport, le texte serait minuscule sur téléphone.
    const viewport = doc.createElement('meta')
    viewport.name = 'viewport'
    viewport.content = 'width=device-width,initial-scale=1'
    doc.head?.appendChild(viewport)
    const text = doc.createElement('p')
    text.textContent = message
    text.style.cssText =
      'margin:40vh 16px 0;text-align:center;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#555'
    ;(doc.body ?? doc.documentElement).appendChild(text)
  } catch {
    // Onglet inaccessible : il sera tout de même redirigé.
  }
  return tab
}

/**
 * Ouvre dans un nouvel onglet une URL qu'il faut d'abord aller chercher (espace Stripe,
 * lien signé d'un document…).
 *
 * Safari, sur iPhone surtout, bloque sans prévenir un onglet ouvert après une attente :
 * l'onglet est donc ouvert immédiatement, au moment du clic, puis envoyé vers l'URL.
 * À appeler directement dans le gestionnaire de clic, avant tout `await`.
 *
 * @returns `true` si l'URL a été ouverte, `false` si aucune URL n'a été obtenue
 * (l'onglet d'attente est alors refermé). Une erreur de `loadUrl` est retransmise.
 */
export async function openUrlInNewTab(
  loadUrl: LoadUrl,
  { loadingMessage = 'Ouverture…' }: OpenUrlInNewTabOptions = {},
): Promise<boolean> {
  const tab = openPlaceholderTab(loadingMessage)

  let url: string | null | undefined
  try {
    url = await loadUrl()
  } catch (error) {
    tab?.close()
    throw error
  }

  if (!url) {
    tab?.close()
    return false
  }

  if (!tab) {
    // Nouvel onglet refusé par le navigateur : on ouvre dans l'onglet actuel plutôt que rien.
    window.open(url, '_self')
    return true
  }
  // Onglet fermé par l'utilisateur pendant l'attente : il a renoncé, on n'insiste pas.
  if (!tab.closed) tab.location.replace(url)
  return true
}
