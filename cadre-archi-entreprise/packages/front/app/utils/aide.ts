import { rubriqueDeRoute } from '~/utils/menu'

/** Modes d'emploi des pages : un fichier de texte (markdown) par rubrique dans `app/aide/<cle>.md`, `defaut.md` à défaut. */
const textes = import.meta.glob<string>('../aide/*.md', { eager: true, query: '?raw', import: 'default' })

const parCle = (): Record<string, string> => {
  const r: Record<string, string> = {}
  for (const [chemin, texte] of Object.entries(textes)) {
    const cle = /\/([a-z_]+)\.md$/.exec(chemin)?.[1]
    if (cle !== undefined) r[cle] = texte
  }
  return r
}
const TEXTES = parCle()

/** Mode d'emploi de la rubrique, ou le texte par défaut. */
export const texteAide = (cleRubrique: string | undefined): string => (cleRubrique === undefined ? undefined : TEXTES[cleRubrique]) ?? TEXTES['defaut'] ?? ''
export const clesAide = (): string[] => Object.keys(TEXTES).filter((c) => c !== 'defaut')

/** Rubrique d'aide d'une adresse : l'arbitrage n'a plus d'adresse propre (`/budget?etape=arbitrage`), il garde son mode d'emploi. */
export const cleAide = (chemin: string, etape: unknown): string | undefined => {
  const cle = rubriqueDeRoute(chemin)?.cle
  return cle === 'budget' && etape === 'arbitrage' ? 'arbitrage' : cle
}
