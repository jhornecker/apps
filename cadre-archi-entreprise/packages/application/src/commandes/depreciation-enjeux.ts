import {
  avecDepreciation, err, estActif, estResultatActif, liensBloquantSuppression, MAX_RESULTATS_CLES, MotifDepreciation, nouvelleDepreciation, ok, resultatDeprecie, resultatRetabli, resultatsActifs, sansDepreciation,
  type EnjId, type Enjeu, type Result,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { empreinteObjet } from './empreinte.ts'
import { plafondStrategiques } from './referentiel.ts'
import { charger, ecrireObjet, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// UX-E42 (LLD docs/lld/depreciation.md) : un enjeu ou un résultat clé se déprécie avec un motif, se rétablit, et ne se supprime que s'il n'est rattaché
// à rien (RG-DEP-11 à 13). Les droits sont ceux de l'écriture des enjeux : l'architecte (administrateur).

/** Choix demandé pour les opérationnels actifs d'un stratégique qu'on déprécie (RG-DEP-09). */
export type ChoixOperationnels = { mode: 'deprecier' } | { mode: 'rattacher'; vers: EnjId }

export type EntreeDeprecierEnjeu = { id: EnjId; motif: string; empreinte?: string | undefined; operationnels?: ChoixOperationnels | undefined }
export type EntreeRetablirEnjeu = { id: EnjId; motif?: string | undefined; empreinte?: string | undefined }
export type EntreeSupprimerEnjeu = { id: EnjId; motif: string; empreinte?: string | undefined }
export type EntreeDeprecierResultatCle = { enjeu: EnjId; resultat: string; motif: string }
export type EntreeRetablirResultatCle = { enjeu: EnjId; resultat: string; motif?: string | undefined }

const lireMotif = (motif: string | undefined, requis: boolean): Result<string | null, ErreurCommande> => {
  if (motif === undefined || motif.trim() === '') return requis ? err(validation('motif', 'motif_requis')) : ok(null)
  const lu = MotifDepreciation.safeParse(motif)
  return lu.success ? ok(lu.data) : err(validation('motif', 'trop_long'))
}

const etatDeprecie = (e: Enjeu): ErreurCommande => ({ code: 'etat_incompatible', id: e.id, statut: e.statut })

/** L'enjeu à jour (l'empreinte, si donnée, doit être celle du fichier lu). */
const chargerEnjeu = async (deps: DepsEcriture, id: string, empreinte: string | undefined): Promise<Result<Enjeu, ErreurCommande>> => {
  const lu = await charger(deps.depot, id, 'enjeu')
  if (!lu.ok) return lu
  if (empreinte !== undefined && empreinte !== empreinteObjet(lu.valeur)) return err({ code: 'conflit_modification', id: lu.valeur.id })
  return lu
}

/** Opérationnels qui répondent au stratégique, actifs ou non. */
const operationnelsDe = async (deps: DepsEcriture, strategique: string): Promise<readonly Enjeu[]> =>
  (await deps.depot.lister('enjeu'))
    .filter((o): o is Enjeu => o.type === 'enjeu' && o.niveau === 'operationnel' && o.liens.some((l) => l.type === 'repond_a' && l.cible === strategique))
    .toSorted((a, b) => a.id.localeCompare(b.id))

/** RG-DEP-09 : les opérationnels actifs d'un stratégique déprécié sont dépréciés avec lui (`cascade`) ou rattachés à un autre stratégique actif. */
const traiterOperationnels = async (deps: DepsEcriture, strategique: Enjeu, actifs: readonly Enjeu[], choix: ChoixOperationnels, auteur: string, motif: string): Promise<Result<null, ErreurCommande>> => {
  if (choix.mode === 'rattacher') {
    if (choix.vers === strategique.id) return err(validation('operationnels.vers', 'repond_a_hors_strategique'))
    const vers = await charger(deps.depot, choix.vers, 'enjeu')
    if (!vers.ok) return vers
    if (vers.valeur.niveau !== 'strategique') return err(validation('operationnels.vers', 'repond_a_hors_strategique'))
    if (!estActif(vers.valeur)) return err(validation('operationnels.vers', 'cible_depreciee'))
  }
  for (const o of actifs) {
    const candidat = choix.mode === 'rattacher'
      ? { ...o, liens: o.liens.map((l) => (l.type === 'repond_a' && l.cible === strategique.id ? { ...l, cible: choix.vers } : l)) }
      : avecDepreciation(o, nouvelleDepreciation(deps.horloge.aujourdhui(), auteur, motif, strategique.id))
    const ecrit = await enregistrer(deps, candidat, auteur, noteAction(choix.mode === 'rattacher' ? 'rattacherEnjeu' : 'deprecierEnjeu', { motif }))
    if (!ecrit.ok) return ecrit
  }
  return ok(null)
}

/**
 * Déprécie un enjeu (RG-DEP-01 à 03, 09, 16) : motif obligatoire, statut `deprecie` (le statut d'avant est gardé pour « Rétablir »), résultats clés actifs emportés (`cascade`). Un stratégique qui a encore des
 * opérationnels actifs exige un choix (`choix_operationnels_requis` sinon) : les déprécier aussi, ou les rattacher à un autre stratégique actif.
 */
export const deprecierEnjeu =
  (deps: DepsEcriture) =>
  async (entree: EntreeDeprecierEnjeu): Promise<Result<Enjeu, ErreurCommande>> => {
    const acces = autoriser(deps, 'deprecierEnjeu', entree.id)
    if (!acces.ok) return acces
    const motif = lireMotif(entree.motif, true)
    if (!motif.ok) return motif
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lu = await chargerEnjeu(deps, entree.id, entree.empreinte)
      if (!lu.ok) return lu
      const enjeu = lu.valeur
      if (!estActif(enjeu)) return err(etatDeprecie(enjeu))
      const texte = motif.valeur ?? ''
      if (enjeu.niveau === 'strategique') {
        const actifs = (await operationnelsDe(deps, enjeu.id)).filter(estActif)
        if (actifs.length > 0) {
          if (entree.operationnels === undefined) return err({ code: 'choix_operationnels_requis', id: enjeu.id, operationnels: actifs.map((o) => o.id) })
          const traite = await traiterOperationnels(deps, enjeu, actifs, entree.operationnels, auteur, texte)
          if (!traite.ok) return traite
        }
      }
      const ecrit = await enregistrer(deps, avecDepreciation(enjeu, nouvelleDepreciation(deps.horloge.aujourdhui(), auteur, texte)), auteur, noteAction('deprecierEnjeu', { motif: texte }))
      return ecrit.ok ? ok(ecrit.valeur as Enjeu) : ecrit
    })
  }

/**
 * Rétablit un enjeu dans son statut d'avant (RG-DEP-02, 08, 10, 16) : stratégique refusé au plafond (`maximum_strategiques_atteint`) ; ses opérationnels emportés par sa dépréciation
 * reviennent avec lui. Opérationnel refusé sous un stratégique encore déprécié (`strategique_deprecie`).
 */
export const retablirEnjeu =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetablirEnjeu): Promise<Result<Enjeu, ErreurCommande>> => {
    const acces = autoriser(deps, 'retablirEnjeu', entree.id)
    if (!acces.ok) return acces
    const motif = lireMotif(entree.motif, false)
    if (!motif.ok) return motif
    const auteur = acces.valeur.id
    const note = noteAction('retablirEnjeu', motif.valeur === null ? {} : { motif: motif.valeur })
    // Le plafond se lit avant de prendre le verrou (non réentrant), comme à la création.
    const avant = await charger(deps.depot, entree.id, 'enjeu')
    if (!avant.ok) return avant
    if (avant.valeur.niveau === 'strategique' && !estActif(avant.valeur)) {
      const plafond = await plafondStrategiques(deps)
      if (!plafond.ok) return plafond
    }
    return enEcriture(async () => {
      const lu = await chargerEnjeu(deps, entree.id, entree.empreinte)
      if (!lu.ok) return lu
      const enjeu = lu.valeur
      if (estActif(enjeu)) return err(etatDeprecie(enjeu))
      if (enjeu.niveau === 'operationnel') {
        const parent = enjeu.liens.find((l) => l.type === 'repond_a')
        const lu2 = parent === undefined ? undefined : await deps.depot.lire(parent.cible)
        if (lu2?.ok === true && lu2.valeur.type === 'enjeu' && !estActif(lu2.valeur)) return err(validation('liens', 'strategique_deprecie'))
      }
      const ecrit = await enregistrer(deps, sansDepreciation(enjeu), auteur, note)
      if (!ecrit.ok) return ecrit
      if (enjeu.niveau === 'strategique') {
        for (const o of (await operationnelsDe(deps, enjeu.id)).filter((x) => !estActif(x) && x.depreciation?.cascade === enjeu.id)) {
          const remis = await enregistrer(deps, sansDepreciation(o), auteur, note)
          if (!remis.ok) return remis
        }
      }
      return ok(ecrit.valeur as Enjeu)
    })
  }

/**
 * Supprime un enjeu rattaché à rien (RG-DEP-11 à 13) : aucun lien entrant (gap, initiative, opérationnel même déprécié, décision…) ni sortant, hors le
 * `repond_a` d'une feuille opérationnelle ; ses résultats clés partent avec lui. Sinon `enjeu_rattache`, avec les liens à défaire. La dernière version
 * (avec le motif) reste dans l'historique.
 */
export const supprimerEnjeu =
  (deps: DepsEcriture) =>
  async (entree: EntreeSupprimerEnjeu): Promise<Result<{ id: EnjId }, ErreurCommande>> => {
    const acces = autoriser(deps, 'supprimerEnjeu', entree.id)
    if (!acces.ok) return acces
    const motif = lireMotif(entree.motif, true)
    if (!motif.ok) return motif
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lu = await chargerEnjeu(deps, entree.id, entree.empreinte)
      if (!lu.ok) return lu
      const enjeu = lu.valeur
      const entrants = (await deps.index.liensEntrants(enjeu.id)).map((e) => ({ type: e.lien.type, id: e.source as string }))
      const bloquants = liensBloquantSuppression(enjeu, entrants)
      if (bloquants.length > 0) return err({ code: 'enjeu_rattache', id: enjeu.id, liens: bloquants })
      const note = await ecrireObjet(deps, { ...enjeu, modifieLe: deps.horloge.aujourdhui(), modifiePar: auteur }, auteur, noteAction('supprimerEnjeu', { motif: motif.valeur ?? '' }))
      if (!note.ok) return note
      const supprime = await deps.depot.supprimer(enjeu.id, auteur)
      if (!supprime.ok) return supprime
      await deps.index.retirer(enjeu.id)
      return ok({ id: enjeu.id })
    })
  }

const surResultat = async (
  deps: DepsEcriture,
  usecase: 'deprecierResultatCle' | 'retablirResultatCle',
  entree: { enjeu: string; resultat: string; motif?: string | undefined },
  transformer: (e: Enjeu, jour: string, auteur: string, motif: string | null) => Result<Enjeu, ErreurCommande>,
): Promise<Result<Enjeu, ErreurCommande>> => {
  const acces = autoriser(deps, usecase, entree.enjeu)
  if (!acces.ok) return acces
  const motif = lireMotif(entree.motif, usecase === 'deprecierResultatCle')
  if (!motif.ok) return motif
  const auteur = acces.valeur.id
  return enEcriture(async () => {
    const lu = await charger(deps.depot, entree.enjeu, 'enjeu')
    if (!lu.ok) return lu
    if (!lu.valeur.resultatsCles.some((r) => r.id === entree.resultat)) return err({ code: 'objet_introuvable', id: entree.resultat })
    const apres = transformer(lu.valeur, deps.horloge.aujourdhui(), auteur, motif.valeur)
    if (!apres.ok) return apres
    const ecrit = await enregistrer(deps, apres.valeur, auteur, noteAction(usecase, motif.valeur === null ? {} : { motif: motif.valeur }))
    return ecrit.ok ? ok(ecrit.valeur as Enjeu) : ecrit
  })
}

/** Déprécie un résultat clé (RG-DEP-04, 05) : il sort de la progression, du plafond de 5 et du Flash ; il reste lisible dans la fenêtre de l'enjeu. */
export const deprecierResultatCle =
  (deps: DepsEcriture) =>
  async (entree: EntreeDeprecierResultatCle): Promise<Result<Enjeu, ErreurCommande>> =>
    surResultat(deps, 'deprecierResultatCle', entree, (e, jour, auteur, motif) => {
      if (!estActif(e)) return err(validation('enjeu', 'parent_deprecie'))
      const r = e.resultatsCles.find((x) => x.id === entree.resultat)
      if (r === undefined || !estResultatActif(r)) return err(validation('resultat', 'deja_deprecie'))
      const d = nouvelleDepreciation(jour, auteur, motif ?? '')
      return ok({ ...e, resultatsCles: e.resultatsCles.map((x) => (x.id === entree.resultat ? resultatDeprecie(x, d) : x)) })
    })

/** Rétablit un résultat clé : refusé sous un enjeu déprécié (`parent_deprecie`) ou si l'enjeu a déjà 5 résultats clés actifs. */
export const retablirResultatCle =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetablirResultatCle): Promise<Result<Enjeu, ErreurCommande>> =>
    surResultat(deps, 'retablirResultatCle', entree, (e) => {
      if (!estActif(e)) return err(validation('enjeu', 'parent_deprecie'))
      const r = e.resultatsCles.find((x) => x.id === entree.resultat)
      if (r === undefined || estResultatActif(r)) return err(validation('resultat', 'deja_actif'))
      if (resultatsActifs(e).length >= MAX_RESULTATS_CLES) return err(validation('resultatsCles', 'maximum_resultats_cles'))
      return ok({ ...e, resultatsCles: e.resultatsCles.map((x) => (x.id === entree.resultat ? resultatRetabli(x) : x)) })
    })
