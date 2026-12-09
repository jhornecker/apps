import { finRetenue, moisJusqua, type NotationApplication, type Technologie } from '@cadre/domaine'
import type { SignalEcran } from './notation-ecrans-sorties.ts'

// Signaux « à revoir » prêts à afficher (UX-E10-L4, audit M3) : le front n'a ni référence brute (« TEC-001:22 ») à découper, ni mois à compter.

const versionCitee = (ref: string | null, technologies: readonly Technologie[]) => {
  if (ref === null) return null
  const [id, cycle] = ref.split(':')
  const technologie = technologies.find((t) => t.id === id)
  const version = technologie?.versions.find((v) => v.cycle === cycle)
  return technologie === undefined || version === undefined ? null : { technologie, version }
}

/** « Java 11 » pour la référence « TEC-008:11 » ; `null` si elle ne désigne pas une version connue (repli sur la fiche). */
export const libelleVersion = (ref: string | null, technologies: readonly Technologie[]): string | null => {
  const citee = versionCitee(ref, technologies)
  return citee === null ? null : `${citee.technologie.titre} ${citee.version.cycle}`
}

/**
 * Motifs de revue d'une notation, enrichis : technologie et version en clair, fin retenue (celle de l'application pour `fin_support`,
 * celle de la version pour `referentiel_techno`) et mois entiers qui restent jusqu'à elle.
 */
export const signauxEcran = (n: NotationApplication, technologies: readonly Technologie[], aujourdhui: string): SignalEcran[] =>
  n.revue.motifs.map((s) => {
    if (s.motif !== 'fin_support' && s.motif !== 'referentiel_techno') return { ...s, objet: null, fin: null, dansMois: null }
    const citee = versionCitee(s.ref, technologies)
    const fin = s.motif === 'fin_support' ? (n.finDeSupport?.le ?? null) : citee === null ? null : finRetenue(citee.version)
    return {
      ...s,
      objet: libelleVersion(s.ref, technologies),
      fin,
      dansMois: fin === null || fin < aujourdhui ? null : moisJusqua(aujourdhui, fin),
    }
  })
