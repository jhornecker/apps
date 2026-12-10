import { ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, tousVisibles, type DepsRequete } from './commun.ts'

export type DepsExportSlideReglesEcart = DepsRequete & { rendu: RenduDocuments }

/** Borne du service de rendu : 20 écarts par slide. */
const MAX_LIGNES = 20
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Nom du fichier : `regles-en-ecart-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideReglesEcart = (date: string): string => `regles-en-ecart-${date}.pptx`

/**
 * Faits de la slide « Règles en écart » : **les non-conformités en cours** (ouverte, acceptée, en remédiation ; les levées sont closes),
 * avec la règle violée, l'objet concerné, la gravité, l'ADR qui accepte l'écart et l'échéance. Les plus graves d'abord, puis par identifiant.
 * Codes neutres (gravité, état), le service les traduit. L'échéance de la NC est reprise telle quelle, jamais déduite.
 */
export const exporterSlideReglesEcart =
  (deps: DepsExportSlideReglesEcart) =>
  async (): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideReglesEcart')
    if (!acces.ok) return acces
    const [ncs, regles, initiatives, applications, decisions] = await Promise.all([
      tousVisibles(deps, 'nc'), tous(deps.index, 'regle'), tous(deps.index, 'initiative'), tous(deps.index, 'application'), tousVisibles(deps, 'decision'),
    ])
    const titres = new Map<string, string>([...regles, ...initiatives, ...applications].map((o) => [o.id, o.titre]))
    const gravite = { majeure: 0, moyenne: 1, mineure: 2 } as const
    const enCours = ncs.filter((n) => n.statut !== 'levee').toSorted((a, b) => gravite[a.gravite] - gravite[b.gravite] || a.id.localeCompare(b.id))
    const lignes = enCours.slice(0, MAX_LIGNES).map((n) => {
      const regle = n.liens.find((l) => l.type === 'viole')?.cible
      const objet = n.liens.find((l) => l.type === 'concerne')?.cible
      const adr = decisions.find((d) => d.liens.some((l) => l.type === 'accepte' && l.cible === n.id))
      return {
        regle: COURT(regle === undefined ? n.titre : `${regle} · ${titres.get(regle) ?? n.titre}`),
        objet: COURT(objet === undefined ? '—' : (titres.get(objet) ?? objet)),
        gravite: n.gravite,
        decision: adr?.id ?? null,
        echeance: n.echeance,
        etat: n.statut,
      }
    })
    const date = deps.horloge.aujourdhui()
    const faits: DonneesSlideObjet = { type: 'regles_ecart', date, contenu: { titre: 'Règles en écart', lignes } }
    const rendu = await deps.rendu.slideObjet(faits)
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideReglesEcart(date), contenu: rendu.valeur })
  }
