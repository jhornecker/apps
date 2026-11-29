/**
 * Fusionne les fichiers de langue : `locales/<langue>/<rubrique>.json` devient l'espace `<rubrique>.*`.
 * Ajouter une rubrique = ajouter un fichier, sans toucher au code.
 */
type Arbre = { [cle: string]: string | Arbre }

const fichiers = import.meta.glob<Arbre>('../locales/*/*.json', { eager: true, import: 'default' })

export const LANGUE_PAR_DEFAUT = 'fr' as const
export type Langue = typeof LANGUE_PAR_DEFAUT

export const construireMessages = (sources: Record<string, Arbre>): Record<string, Arbre> => {
  const messages: Record<string, Arbre> = {}
  for (const [chemin, contenu] of Object.entries(sources)) {
    const morceaux = /locales\/([a-z]{2})\/([a-z_]+)\.json$/.exec(chemin)
    const langue = morceaux?.[1]
    const rubrique = morceaux?.[2]
    if (langue === undefined || rubrique === undefined) continue
    messages[langue] = { ...messages[langue], [rubrique]: contenu }
  }
  return messages
}

export const messages = construireMessages(fichiers)
