import { nomPersonneDesignee, ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { decisionsEnAttente } from './decisions-en-attente.ts'
import { nomsDesDesignees } from './noms.ts'

export type DepsExportSlideDecisions = DepsRequete & { rendu: RenduDocuments }

const MAX_CARTES = 4
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Nom du fichier : `decisions-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideDecisions = (date: string): string => `decisions-${date}.pptx`

/** Premier paragraphe du corps markdown, sans titres ni emphase, borné à la place de la carte. */
export const resumeCorps = (corps: string): string => {
  const paragraphe = corps.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p !== '' && !p.startsWith('#')) ?? ''
  const brut = paragraphe.replace(/[*_`>]/g, '').replace(/\s+/g, ' ').trim()
  return brut.length > 300 ? `${brut.slice(0, 299)}…` : brut
}

/**
 * Export pptx de la slide Décisions : les **décisions en attente** (statut proposé), les plus anciennes d'abord, quatre cartes au plus (borne du service).
 * Même lecture que l'écran Décisions (`decisionsEnAttente`, mêmes droits) : attente en jours, initiative bloquée ; le décideur et le texte viennent de la
 * décision elle-même. Codes neutres (statut), le service les traduit. Faits calculés par le code, aucune IA ; rien n'est écrit.
 */
export const exporterSlideDecisions =
  (deps: DepsExportSlideDecisions) =>
  async (): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideDecisions')
    if (!acces.ok) return acces
    const lecture = await decisionsEnAttente(deps)({ groupe: 'enjeu' })
    if (!lecture.ok) return lecture
    // Un ADR de plusieurs enjeux figure dans chacun : une seule carte par ADR.
    const vus = new Set<string>()
    const attente = lecture.valeur.flatMap((g) => g.adrs).filter((a) => (vus.has(a.adr) ? false : (vus.add(a.adr), true)))
      .toSorted((a, b) => b.attenteJours - a.attenteJours || a.adr.localeCompare(b.adr))
      .slice(0, MAX_CARTES)
    const decisions = new Map((await tousVisibles(deps, 'decision')).map((d) => [d.id as string, d]))
    const noms = await nomsDesDesignees(deps, [...decisions.values()].map((d) => d.decideur))
    const date = deps.horloge.aujourdhui()
    const faits: DonneesSlideObjet = {
      type: 'decisions',
      date,
      contenu: {
        titre: 'Décisions en attente',
        cartes: attente.flatMap((a) => {
          const d = decisions.get(a.adr)
          return d === undefined ? [] : [{
            titre: COURT(a.titre), statut: d.statut, texte: resumeCorps(d.corps), decideur: COURT(nomPersonneDesignee(d.decideur, noms) ?? ''), reference: d.id,
            bloque: a.bloquant ? a.initiative : null, attente_jours: a.attenteJours,
          }]
        }),
      },
    }
    const rendu = await deps.rendu.slideObjet(faits)
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideDecisions(date), contenu: rendu.valeur })
  }
