import { DecisionId, err, InstanceId, ok, seanceConvient, sujetAdmis, sujetDeDecision, type Decision, type Lien, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { extensionsActives } from '../extensions.ts'
import { objetVisible } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, ecrireObjet, enEcriture, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { DECISION_EN_COURS, inscriptionOuverte, prochainOrdre, refusSeanceFermee, refusSeanceNeConvientPas, suivreSeanceDeLaPorte } from './seances-points.ts'

// Inscrire une décision à une séance (UX-E35-P2, LLD parcours-portes-serveur § 4.1) : ajoute un point en dernier sans toucher aux autres ni au statut de la séance
// (`validerOrdreDuJour` valide la liste entière). Une porte inscrite change aussi la séance de sa revue, dans la même écriture.

export const EntreeInscrireDecision = z.strictObject({
  revue: InstanceId,
  decision: DecisionId,
  dureeMin: z.number().int().min(1).max(1440).optional(),
})
export type EntreeInscrireDecision = z.input<typeof EntreeInscrireDecision>

const invalide = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', e.issues[0]?.message ?? 'invalide')

/**
 * Refus : rôle (architecte), séance ni planifiée ni à l'ordre du jour validé, décision rendue, décision déjà inscrite à une séance sans issue (`deja_inscrite` : on replanifie),
 * séance qui ne convient pas (type d'instance de la décision, règle de la revue pour une porte). Le point arrive en dernier ; le statut de la séance ne change pas.
 */
export const inscrireDecision =
  (deps: DepsEcriture) =>
  async (entree: EntreeInscrireDecision): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeInscrireDecision.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const acces = autoriser(deps, 'inscrireDecision', e.revue)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const seance = await charger(deps.depot, e.revue, 'instance')
      if (!seance.ok) return seance
      const fermee = refusSeanceFermee(deps, seance.valeur)
      if (fermee !== null) return err(fermee)
      const lue = await charger(deps.depot, e.decision, 'decision')
      if (!lue.ok) return lue
      const decision = lue.valeur
      if (!objetVisible({ type: decision.type, typeDecision: decision.typeDecision }, extensionsActives(deps))) return err({ code: 'objet_introuvable', id: decision.id })
      if (!DECISION_EN_COURS(decision)) return err({ code: 'etat_incompatible', id: decision.id, statut: decision.statut })
      if (inscriptionOuverte(decision) !== undefined) return err(validation('decision', 'deja_inscrite'))
      const iniPorte = await suivreSeanceDeLaPorte(deps, decision, seance.valeur, auteur)
      if (!iniPorte.ok) return iniPorte
      const estPorte = decision.typeDecision === 'porte' && decision.liens.some((l) => l.type === 'franchit')
      if (!estPorte && !seanceConvient(decision, seance.valeur)) return err(refusSeanceNeConvientPas())
      // Chaque comité n'accepte que ses sujets (UX-E39, LLD § 2.6) : demandes budgétaires et portes au comité d'investissement, avis et ADR en revue d'architecture, rien au comité MEP.
      if (!sujetAdmis(seance.valeur.typeInstance, sujetDeDecision(decision))) return err(validation('decision', 'sujet_non_admis'))
      const lien: Lien = { type: 'inscrit_a', cible: seance.valeur.id, ordre: await prochainOrdre(deps, seance.valeur.id), dureeMin: e.dureeMin ?? null, issue: null }
      const preparee = await preparer(deps, { ...decision, liens: [...decision.liens, lien] }, auteur)
      if (!preparee.ok) return preparee
      // Tout est préparé avant la première écriture : l'initiative (séance de la revue) d'abord, puis la décision.
      if (iniPorte.valeur !== null) {
        const i = await ecrireObjet(deps, iniPorte.valeur, auteur)
        if (!i.ok) return i
      }
      const ecrit = await ecrireObjet(deps, preparee.valeur, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
