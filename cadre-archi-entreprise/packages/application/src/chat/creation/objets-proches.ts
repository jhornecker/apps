import { initiativesProchesDuCandidat, titresProchesDuCandidat, type ObjetPropose } from '@cadre/domaine'
import { tousVisibles } from '../../requetes/commun.ts'
import type { DepsChat } from '../deps.ts'
import type { Index } from '../../ports/index-objets.ts'

// Doublons à la création (rejeu du 15 décembre, point 10) : avant de proposer une initiative ou une application, le code cherche les objets proches et les donne à l'agent, avec leurs
// métadonnées. Les initiatives passent par le service de rapprochement (mêmes poids et même seuil que l'écran des doublons : applications, enjeux, gaps, portefeuille, sponsor, mots) ;
// les applications par les mots communs du titre. Rien n'est écrit ; le calcul n'est jamais fait par le modèle.

export type ObjetProche = {
  readonly cle: string
  readonly propose: string
  readonly id: string
  readonly type: 'initiative' | 'application'
  readonly titre: string
  readonly statut: string
  /** Métadonnées utiles pour décider : portefeuille, sponsor ou porteur, domaine. */
  readonly metadonnees: Readonly<Record<string, string>>
  readonly proximite?: 'tres' | 'peu'
  readonly score?: number
  /** Raisons du rapprochement (code et éléments communs) ou mots communs du titre. */
  readonly raisons: readonly { readonly code: string; readonly elements: readonly string[] }[]
}

const texte = (v: unknown): string => (typeof v === 'string' ? v : '')
const texteOuNul = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

/** Les objets existants proches de chaque initiative ou application proposée (vide si rien ne l'est). */
export const objetsProches = async (deps: DepsChat & { index: Index }, objets: readonly ObjetPropose[]): Promise<readonly ObjetProche[]> => {
  const sortie: ObjetProche[] = []
  const aInitiatives = objets.filter((o) => o.type === 'initiative')
  const aApplications = objets.filter((o) => o.type === 'application')
  if (aInitiatives.length > 0) {
    const existantes = await tousVisibles(deps, 'initiative')
    const doublons = existantes.map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille ?? null, sponsor: i.sponsor ?? null, liens: i.liens, lots: [] as { statut: string; liens: { type: string; cible: string }[] }[] }))
    for (const o of aInitiatives) {
      const candidat = { titre: texte(o.champs['titre']), portefeuille: texteOuNul(o.champs['portefeuille']), sponsor: texteOuNul(o.champs['sponsor']), liens: o.liens.map((l) => ({ type: l.type, cible: l.cible, attributs: {} })), lots: [] }
      for (const p of initiativesProchesDuCandidat(candidat as never, doublons as never)) {
        const e = existantes.find((x) => x.id === p.id)
        if (e === undefined) continue
        sortie.push({
          cle: o.cle, propose: candidat.titre, id: e.id, type: 'initiative', titre: e.titre, statut: e.statut,
          metadonnees: { ...(e.portefeuille == null ? {} : { portefeuille: e.portefeuille }), ...(e.sponsor == null ? {} : { sponsor: e.sponsor }) },
          proximite: p.proximite, score: p.score, raisons: p.raisons.map((r) => ({ code: r.code, elements: r.elements })),
        })
      }
    }
  }
  if (aApplications.length > 0) {
    const existantes = await tousVisibles(deps, 'application')
    for (const o of aApplications) {
      const titre = texte(o.champs['titre'])
      for (const p of titresProchesDuCandidat(titre, existantes)) {
        const e = existantes.find((x) => x.id === p.id)
        if (e === undefined) continue
        sortie.push({
          cle: o.cle, propose: titre, id: e.id, type: 'application', titre: e.titre, statut: e.statut,
          metadonnees: { ...(e.domaine == null ? {} : { domaine: String(e.domaine) }) },
          raisons: [{ code: 'mots_proches', elements: p.motsCommuns }],
        })
      }
    }
  }
  return sortie
}
