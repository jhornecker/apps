import { err, InstanceId, nomPersonneDesignee, ok, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DonneesSlideObjet, RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { nomsDesDesignees } from './noms.ts'

export type DepsExportSlideInstance = DepsRequete & { rendu: RenduDocuments }

const MAX_SUJETS = 14
const COURT = (v: string): string => (v.length > 120 ? `${v.slice(0, 119)}…` : v)

/** Nom du fichier : `instance-<id>-<date>.pptx` (photographie du jour ; rien n'est stocké, le fichier part dans la réponse). */
export const nomExportSlideInstance = (id: string, date: string): string => `instance-${id}-${date}.pptx`

/**
 * Export pptx de la slide d'une instance (revue) : **le même ordre du jour que le pack de revue** (ADR inscrits dans leur ordre, puis initiatives
 * traitées), le décideur de chaque ADR, la répartition des décisions par état, la validation de l'ordre du jour, l'envoi du pack et les actions
 * encore à suivre. Codes neutres, le service les traduit. Faits calculés par le code, aucune IA ; rien n'est écrit.
 */
export const exporterSlideInstance =
  (deps: DepsExportSlideInstance) =>
  async (entree: { revue: string }): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideInstance')
    if (!acces.ok) return acces
    const id = InstanceId.safeParse(entree.revue)
    if (!id.success) return err({ code: 'validation', chemin: 'revue', detail: 'id_invalide' })
    const lu = await deps.index.lire(id.data)
    if (lu?.type !== 'instance') return err({ code: 'objet_introuvable', id: entree.revue })
    const decisions = await tousVisibles(deps, 'decision')
    const inscrits = decisions.flatMap((d) => {
      const lien = d.liens.find((l) => l.type === 'inscrit_a' && l.cible === lu.id)
      return lien?.type === 'inscrit_a' ? [{ adr: d, ordre: lien.ordre ?? 0, duree: lien.dureeMin }] : []
    }).toSorted((a, b) => a.ordre - b.ordre || a.adr.id.localeCompare(b.adr.id))
    const noms = await nomsDesDesignees(deps, inscrits.map((i) => i.adr.decideur))
    const sujets: Record<string, unknown>[] = inscrits.map((i) => ({
      sujet: COURT(`${i.adr.id} · ${i.adr.titre}`), type: 'decision', duree_min: i.duree ?? null, porteur: COURT(nomPersonneDesignee(i.adr.decideur, noms) ?? ''), etat: i.adr.statut,
    }))
    for (const l of lu.liens) {
      if (l.type !== 'traite') continue
      const ini = await deps.index.lire(l.cible)
      if (ini !== undefined) sujets.push({ sujet: COURT(`${ini.id} · ${ini.titre}`), type: 'initiative' })
    }
    const parEtat = new Map<string, number>()
    for (const i of inscrits) parEtat.set(i.adr.statut, (parEtat.get(i.adr.statut) ?? 0) + 1)
    const date = deps.horloge.aujourdhui()
    const faits: DonneesSlideObjet = {
      type: 'instance',
      date,
      contenu: {
        titre: COURT(lu.titre),
        instance: COURT(lu.organe ?? lu.typeInstance),
        date: lu.date,
        duree_min: lu.dureeMin,
        membres: lu.membres.length,
        sujets: sujets.slice(0, MAX_SUJETS),
        issues: [...parEtat].map(([statut, nombre]) => ({ statut, nombre })),
        ordre_du_jour_valide_le: lu.ordreDuJourValideLe,
        pack_envoye_le: lu.packEnvoyeLe,
        actions_a_suivre: lu.actions.filter((a) => a.statut === 'a_faire').length,
      },
    }
    const rendu = await deps.rendu.slideObjet(faits)
    if (!rendu.ok) return rendu
    return ok({ nom: nomExportSlideInstance(lu.id, date), contenu: rendu.valeur })
  }
