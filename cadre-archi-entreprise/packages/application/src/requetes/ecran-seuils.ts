import {
  ajouterMois, fusionnerSeuils, Instant, ok, SEUILS_NOTATION_PAR_DEFAUT, SeuilsNotation, type ModificationSeuils, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { DepsCycleDeVie } from '../commandes/synchroniser-technologies.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { Geste } from './notation-ecrans-sorties.ts'
import { geste } from './notation-parc.ts'
import { etatSeuils, notationDe, type DepsSeuilsNotation } from './notation.ts'

// Paramétrage des seuils de la notation (EPIC Q12, maquette 08) : écran (seuils, défauts, droits, historique lisible) et aperçu de l'effet
// sur le parc avant d'enregistrer. Le serveur compte ; le front affiche.

export const CleSeuil = z.enum(['adequationMax', 'utilisateursHaute', 'utilisateursMoyenne', 'delaiRevueMois', 'horizonFinSupportMois', 'synchronisationAuto'])
export type CleSeuil = z.infer<typeof CleSeuil>
const Valeur = z.union([z.number(), z.boolean()])

export const EcranSeuils = z.strictObject({
  seuils: SeuilsNotation,
  defauts: SeuilsNotation,
  source: z.enum(['fichier', 'defaut']),
  erreur: z.string().nullable(),
  /** Réservé à l'architecte (maquette 08) ; les autres rôles lisent. */
  modifier: Geste,
  /** Interrupteur endoflife.date : verrouillé par le déploiement (`CADRE_ENDOFLIFE=inactif`), dernier passage. */
  synchronisation: z.strictObject({ verrouille: z.boolean(), derniere: Instant.nullable() }),
  /** Chaque enregistrement : qui, quand, motif, anciennes et nouvelles valeurs (la plus récente d'abord). */
  historique: z.array(z.strictObject({
    le: Instant, par: z.string(), motif: z.string().nullable(), changements: z.array(z.strictObject({ cle: CleSeuil, avant: Valeur, apres: Valeur })),
  })),
})
export type EcranSeuils = z.infer<typeof EcranSeuils>

export const EffetSeuils = z.strictObject({
  haute: z.number().int(), moyenne: z.number().int(), basse: z.number().int(),
  /** Applications notées dont l'adéquation est au-dessus du seuil : sans priorité de refonte. */
  sansPriorite: z.number().int(),
  /** Revue dépassée (signal `revue_planifiee`). */
  aRevoir: z.number().int(),
  /** Fin de support atteinte ou dans l'horizon. */
  finProche: z.number().int(),
})
export type EffetSeuils = z.infer<typeof EffetSeuils>

export const ApercuSeuils = z.strictObject({
  actuel: EffetSeuils,
  /** Effet des seuils saisis ; `null` si la saisie est refusée (voir `erreur`). */
  apercu: EffetSeuils.nullable(),
  /** Écart de l'aperçu à l'actuel, indicateur par indicateur (« n (+d) » de la maquette 08) ; `null` avec l'aperçu. */
  ecart: EffetSeuils.nullable(),
  erreur: z.strictObject({ chemin: z.string(), detail: z.string() }).nullable(),
})
export type ApercuSeuils = z.infer<typeof ApercuSeuils>

const valeurs = (s: SeuilsNotation): Record<CleSeuil, number | boolean> => ({
  adequationMax: s.prioriteRefonte.adequationMax, utilisateursHaute: s.prioriteRefonte.utilisateursHaute, utilisateursMoyenne: s.prioriteRefonte.utilisateursMoyenne,
  delaiRevueMois: s.delaiRevueMois, horizonFinSupportMois: s.horizonFinSupportMois, synchronisationAuto: s.synchronisationAuto,
})

/** Historique lisible : chaque modification comparée à la précédente (la plus ancienne aux défauts du domaine). */
export const historiqueSeuils = (modifications: readonly ModificationSeuils[]): EcranSeuils['historique'] =>
  modifications.map((m, i) => {
    const avant = valeurs(modifications[i + 1]?.seuils ?? SEUILS_NOTATION_PAR_DEFAUT)
    const apres = valeurs(m.seuils)
    return { le: m.le, par: m.par, motif: m.motif, changements: CleSeuil.options.filter((c) => avant[c] !== apres[c]).map((cle) => ({ cle, avant: avant[cle], apres: apres[cle] })) }
  })

export const lireEcranSeuils =
  (deps: DepsRequete & DepsSeuilsNotation & DepsCycleDeVie) =>
  async (): Promise<Result<EcranSeuils, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireEcranSeuils')
    if (!acces.ok) return acces
    const etat = await etatSeuils(deps)
    const journal = (await deps.journalSynchronisation?.lire()) ?? { dernier: null, erreur: null }
    return ok({
      seuils: etat.seuils, defauts: SEUILS_NOTATION_PAR_DEFAUT, source: etat.source, erreur: etat.erreur,
      modifier: deps.seuilsNotation === undefined ? { permis: false, raison: 'desactivee' } : geste(acces.valeur, 'modifierSeuilsNotation'),
      synchronisation: { verrouille: deps.sourceCycleDeVie?.actif !== true, derniere: journal.dernier?.le ?? null },
      historique: historiqueSeuils(etat.modifications),
    })
  }

export type EntreeApercuSeuils = { [K in Exclude<CleSeuil, 'synchronisationAuto'>]?: string | undefined }

/** Seuils saisis (chaînes de la requête) → saisie partielle de `fusionnerSeuils` ; une valeur non entière reste telle quelle et sera refusée. */
const saisie = (e: EntreeApercuSeuils): unknown => {
  const n = (v: string | undefined): unknown => (v === undefined || v === '' ? undefined : /^-?\d+$/.test(v) ? Number(v) : v)
  return {
    prioriteRefonte: { adequationMax: n(e.adequationMax), utilisateursHaute: n(e.utilisateursHaute), utilisateursMoyenne: n(e.utilisateursMoyenne) },
    delaiRevueMois: n(e.delaiRevueMois), horizonFinSupportMois: n(e.horizonFinSupportMois),
  }
}

/** Effet de seuils sur le parc (maquette 08) : priorités de refonte, revues dépassées, fins de support proches. */
export const effetSeuils = (notations: readonly ReturnType<typeof notationDe>[], seuils: SeuilsNotation, aujourdhui: string): EffetSeuils => {
  const e = { haute: 0, moyenne: 0, basse: 0, sansPriorite: 0, aRevoir: 0, finProche: 0 }
  const horizon = ajouterMois(aujourdhui, seuils.horizonFinSupportMois)
  for (const n of notations) {
    if (n.prioriteRefonte !== null) e[n.prioriteRefonte]++
    else if (n.adequation.retenue !== null) e.sansPriorite++
    if (n.revue.motifs.some((m) => m.motif === 'revue_planifiee')) e.aRevoir++
    if (n.finDeSupport !== null && (n.finDeSupport.atteinte || (n.finDeSupport.le !== null && n.finDeSupport.le <= horizon))) e.finProche++
  }
  return e
}

const ecartEffets = (a: EffetSeuils, b: EffetSeuils): EffetSeuils => ({
  haute: a.haute - b.haute, moyenne: a.moyenne - b.moyenne, basse: a.basse - b.basse,
  sansPriorite: a.sansPriorite - b.sansPriorite, aRevoir: a.aRevoir - b.aRevoir, finProche: a.finProche - b.finProche,
})

/** Aperçu de l'effet des seuils saisis, avant d'enregistrer (maquette 08). Tout rôle reconnu (lecture). */
export const apercuSeuilsNotation =
  (deps: DepsRequete & DepsSeuilsNotation) =>
  async (entree: EntreeApercuSeuils = {}): Promise<Result<ApercuSeuils, ErreurCommande>> => {
    const acces = autoriser(deps, 'apercuSeuilsNotation')
    if (!acces.ok) return acces
    const [applications, initiatives, technologies, evaluations, regles, etat] = await Promise.all([
      tous(deps.index, 'application'), tous(deps.index, 'initiative'), tous(deps.index, 'technologie'), tous(deps.index, 'evaluation'), tous(deps.index, 'regle'), etatSeuils(deps),
    ])
    const aujourdhui = deps.horloge.aujourdhui()
    const effet = (seuils: SeuilsNotation): EffetSeuils =>
      effetSeuils(applications.map((a) => notationDe(a, initiatives, aujourdhui, seuils, technologies, evaluations, regles)), seuils, aujourdhui)
    const fusion = fusionnerSeuils(etat.seuils, saisie(entree))
    const actuel = effet(etat.seuils)
    const apercu = fusion.ok ? effet(fusion.valeur) : null
    return ok({
      actuel,
      apercu,
      ecart: apercu === null ? null : ecartEffets(apercu, actuel),
      erreur: fusion.ok ? null : { chemin: fusion.erreur.code === 'validation' ? fusion.erreur.chemin : '', detail: fusion.erreur.code === 'validation' ? fusion.erreur.detail : 'valeur_invalide' },
    })
  }

