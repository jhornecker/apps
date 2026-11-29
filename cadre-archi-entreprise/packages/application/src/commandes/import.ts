import {
  err, ok, LotId as SchemaLotId, schemaIdDuType, typeDepuisId, verifierTransition, TYPES_IMPORTABLES,
  type ErreurMetier, type LotImport, type ObjetId, type ObjetPrepare, type Result, type TypeImportable,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { FabriqueGabarits, LecteurClasseur, ZonePreparation } from '../ports/import.ts'
import { contexteLot, evaluer, lireExistants, preparerObjets, MAX_LIGNES } from '../import/analyse.ts'
import { feuilleDeType } from '../import/gabarits.ts'
import { construire, interpreter } from '../import/interpreter.ts'
import { charger, creerAvecId, enEcriture, preparer, enregistrer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export const TAILLE_MAX_IMPORT = 10 * 1024 * 1024

export type DepsImport = DepsEcriture & {
  preparation: ZonePreparation
  lecteur: LecteurClasseur
  gabarits: FabriqueGabarits
  tailleMaxImport?: number
}

const CLE = /^[a-z]+:\d+$/

const nomAssaini = (nom: string): string => (nom.split(/[\\/]/).pop() ?? '').replace(/[^\w.\- ()]/g, '_').slice(0, 120)

const chargerLot = async (deps: DepsImport, id: string): Promise<Result<LotImport, ErreurCommande>> => {
  const valide = SchemaLotId.safeParse(id)
  if (!valide.success) return err(validation('lot', 'id_invalide'))
  const lot = await deps.preparation.lire(valide.data)
  return lot === undefined ? err({ code: 'objet_introuvable', id }) : ok(lot)
}

const trouver = (lot: LotImport, cle: string): Result<ObjetPrepare, ErreurCommande> => {
  if (!CLE.test(cle)) return err(validation('cle', 'cle_invalide'))
  const objet = lot.objets.find((o) => o.cle === cle)
  return objet === undefined ? err({ code: 'objet_introuvable', id: `${lot.id}/${cle}` }) : ok(objet)
}

const aRevoir = (lot: LotImport, objet: ObjetPrepare): Result<ObjetPrepare, ErreurCommande> =>
  objet.statut === 'a_revoir' ? ok(objet) : err({ code: 'etat_incompatible', id: `${lot.id}/${objet.cle}`, statut: objet.statut })

const remplacer = (lot: LotImport, objet: ObjetPrepare): LotImport => ({ ...lot, objets: lot.objets.map((o) => (o.cle === objet.cle ? objet : o)) })

const prochainIdLot = async (zone: ZonePreparation, annee: string): Promise<string> => {
  let max = 0
  // Les ID viennent des noms (lots illisibles compris) : un lot corrompu n'est jamais réutilisé ni écrasé.
  for (const id of await zone.identifiants()) if (id.startsWith(`IMP-${annee}-`)) max = Math.max(max, Number(/(\d+)$/.exec(id)?.[1] ?? 0))
  return `IMP-${annee}-${String(max + 1).padStart(3, '0')}`
}

/**
 * Dépose un classeur xlsx : lecture en données seules, préparation des objets avec leurs erreurs et doublons.
 * N'écrit RIEN dans le référentiel : le lot reste dans la zone de préparation jusqu'à validation.
 */
export const importerDocuments =
  (deps: DepsImport) =>
  async (entree: { nom: string; contenu: Uint8Array }): Promise<Result<LotImport, ErreurCommande>> => {
    const acces = autoriser(deps, 'importerDocuments')
    if (!acces.ok) return acces
    const fichier = nomAssaini(entree.nom)
    if (!/\.xlsx$/i.test(fichier)) return err({ code: 'import_refuse', raison: 'format' })
    if (entree.contenu.byteLength === 0) return err({ code: 'import_refuse', raison: 'format' })
    if (entree.contenu.byteLength > (deps.tailleMaxImport ?? TAILLE_MAX_IMPORT)) return err({ code: 'import_refuse', raison: 'taille' })
    const classeur = deps.lecteur.lire(entree.contenu)
    if (!classeur.ok) return classeur
    const objets = preparerObjets(classeur.valeur, await lireExistants(deps.depot))
    if (!objets.ok) return objets
    if (objets.valeur.length === 0) return err({ code: 'import_refuse', raison: 'structure' })
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const aujourdhui = deps.horloge.aujourdhui()
      const id = SchemaLotId.parse(await prochainIdLot(deps.preparation, aujourdhui.slice(0, 4)))
      const lot: LotImport = { id, fichier, auteur, deposeLe: aujourdhui, objets: objets.valeur }
      await deps.preparation.creer(lot)
      return ok(lot)
    })
  }

/** Corrige des cellules d'un objet à revoir ; erreurs et doublons du lot sont réévalués. */
export const corrigerObjetImporte =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string; corrections: Record<string, string> }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'corrigerObjetImporte', entree.lot)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const trouve = trouver(lot.valeur, entree.cle)
      if (!trouve.ok) return trouve
      const objet = aRevoir(lot.valeur, trouve.valeur)
      if (!objet.ok) return objet
      const colonnes = new Set(feuilleDeType(objet.valeur.type).colonnes.map((c) => c.cle))
      for (const [colonne, valeur] of Object.entries(entree.corrections)) {
        if (!colonnes.has(colonne)) return err(validation(`corrections.${colonne}`, 'colonne_inconnue'))
        if (valeur.length > 20_000) return err(validation(`corrections.${colonne}`, 'trop_long'))
      }
      const corrige = { ...objet.valeur, brut: { ...objet.valeur.brut, ...entree.corrections } }
      const objets = lot.valeur.objets.map((o) => (o.cle === corrige.cle ? corrige : o))
      const contexte = contexteLot(objets)
      const existants = await lireExistants(deps.depot)
      const reevalues = objets.map((o) => (o.statut === 'a_revoir' ? { ...o, ...evaluer(o.cle, o.type, o.brut, contexte, existants) } : o))
      await deps.preparation.ecrire({ ...lot.valeur, objets: reevalues })
      return ok(reevalues.find((o) => o.cle === corrige.cle) ?? corrige)
    })
  }

const ERREUR_INTEGRATION = (erreurs: readonly ObjetPrepare['erreurs'][number][]): ErreurMetier | undefined => {
  const [premiere] = erreurs
  return premiere === undefined ? undefined : validation(premiere.colonne, premiere.code)
}

const stable = (o: object): string => JSON.stringify({ ...o, modifieLe: '', modifiePar: '' })

/**
 * Intègre un objet préparé dans le référentiel. À appeler sous le verrou d'écriture. Reprise : si l'objet existe déjà,
 * à l'identique et de la même main (l'écriture du lot a échoué après la sienne), il est simplement marqué intégré.
 */
const integrer = async (
  deps: DepsImport, lot: LotImport, objet: ObjetPrepare, auteur: string, persister = true,
): Promise<Result<LotImport, ErreurCommande>> => {
  const etat = aRevoir(lot, objet)
  if (!etat.ok) return etat
  const lu = interpreter(objet.type, objet.brut)
  const refus = ERREUR_INTEGRATION(lu.erreurs)
  if (refus !== undefined) return err(refus)
  const aujourdhui = deps.horloge.aujourdhui()
  const candidat = construire(objet.type, lu.id, lu.champs, lu.liens, { creeLe: aujourdhui, creePar: auteur, modifieLe: aujourdhui, modifiePar: auteur })
  let ecrit = await creerAvecId(deps, lu.id, candidat, auteur)
  if (!ecrit.ok && ecrit.erreur.code === 'objet_deja_existant') {
    const existant = await deps.depot.lire(lu.id as ObjetId)
    const prepare = await preparer(deps, candidat, auteur)
    if (existant.ok && prepare.ok && existant.valeur.creePar === auteur && stable(existant.valeur) === stable(prepare.valeur)) ecrit = ok(existant.valeur)
  }
  if (!ecrit.ok) return ecrit
  const suite = remplacer(lot, { ...objet, statut: 'valide', integreAvec: ecrit.valeur.id })
  if (persister) await deps.preparation.ecrire(suite)
  return ok(suite)
}

/** Valide un objet préparé : il entre dans le référentiel (jamais en écrasant un objet existant). */
export const validerObjetImporte =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerObjetImporte', entree.lot)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const objet = trouver(lot.valeur, entree.cle)
      if (!objet.ok) return objet
      const suite = await integrer(deps, lot.valeur, objet.valeur, acces.valeur.id)
      if (!suite.ok) return suite
      return ok(suite.valeur.objets.find((o) => o.cle === entree.cle) ?? objet.valeur)
    })
  }

export type ResultatValidationLot = {
  readonly integres: readonly string[]
  readonly refuses: ReadonlyArray<{ readonly cle: string; readonly erreur: ErreurCommande }>
}

/** Valide plusieurs objets d'un lot, dans l'ordre des dépendances ; chaque refus est rapporté sans arrêter les autres. */
export const validerObjetsImportes =
  (deps: DepsImport) =>
  async (entree: { lot: string; cles: readonly string[] }): Promise<Result<ResultatValidationLot, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerObjetsImportes', entree.lot)
    if (!acces.ok) return acces
    if (entree.cles.length > MAX_LIGNES) return err(validation('cles', 'trop_de_cles'))
    return enEcriture(async () => {
      const chargee = await chargerLot(deps, entree.lot)
      if (!chargee.ok) return chargee
      let lot = chargee.valeur
      const ordre = (t: TypeImportable): number => TYPES_IMPORTABLES.indexOf(t)
      const demandes = [...new Set(entree.cles)].flatMap((cle) => lot.objets.filter((o) => o.cle === cle))
      const inconnues = [...new Set(entree.cles)].filter((cle) => !lot.objets.some((o) => o.cle === cle))
      const integres: string[] = []
      const refuses: Array<{ cle: string; erreur: ErreurCommande }> = inconnues.map((cle) => ({ cle, erreur: { code: 'objet_introuvable', id: `${lot.id}/${cle}` } }))
      for (const o of demandes.sort((a, b) => ordre(a.type) - ordre(b.type) || a.ligne - b.ligne)) {
        const courant = lot.objets.find((x) => x.cle === o.cle) ?? o
        const suite = await integrer(deps, lot, courant, acces.valeur.id, false)
        if (suite.ok) {
          lot = suite.valeur
          integres.push(o.cle)
          // Le lot est réécrit par paquets, pas à chaque objet : une reprise après panne est idempotente (voir `integrer`).
          if (integres.length % 100 === 0) await deps.preparation.ecrire(lot)
        } else refuses.push({ cle: o.cle, erreur: suite.erreur })
      }
      if (integres.length > 0) await deps.preparation.ecrire(lot)
      return ok({ integres, refuses })
    })
  }

/** Rejette un objet préparé : il n'entrera pas dans le référentiel. */
export const rejeterObjetImporte =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'rejeterObjetImporte', entree.lot)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const trouve = trouver(lot.valeur, entree.cle)
      if (!trouve.ok) return trouve
      const objet = aRevoir(lot.valeur, trouve.valeur)
      if (!objet.ok) return objet
      const rejete = { ...objet.valeur, statut: 'rejete' as const }
      await deps.preparation.ecrire(remplacer(lot.valeur, rejete))
      return ok(rejete)
    })
  }

/**
 * Fusionne un objet préparé dans un objet existant du même type : les champs renseignés dans le fichier remplacent
 * ceux de l'objet, les autres restent ; les liens manquants sont ajoutés, aucun n'est retiré. Une règle modifiée gagne une version.
 */
export const fusionnerObjetImporte =
  (deps: DepsImport) =>
  async (entree: { lot: string; cle: string; avec: string }): Promise<Result<ObjetPrepare, ErreurCommande>> => {
    const acces = autoriser(deps, 'fusionnerObjetImporte', entree.lot)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const lot = await chargerLot(deps, entree.lot)
      if (!lot.ok) return lot
      const trouve = trouver(lot.valeur, entree.cle)
      if (!trouve.ok) return trouve
      const objet = aRevoir(lot.valeur, trouve.valeur)
      if (!objet.ok) return objet
      if (!schemaIdDuType(objet.valeur.type).safeParse(entree.avec).success || typeDepuisId(entree.avec) !== objet.valeur.type) {
        return err(validation('avec', 'type_different'))
      }
      const lu = interpreter(objet.valeur.type, objet.valeur.brut)
      // Une cellule vide laisse le champ de l'objet existant en l'état : « requis » ne s'applique pas à une fusion.
      const refus = ERREUR_INTEGRATION(lu.erreurs.filter((e) => e.code !== 'requis'))
      if (refus !== undefined) return err(refus)
      const existant = await charger(deps.depot, entree.avec, objet.valeur.type)
      if (!existant.ok) return existant
      const cible = existant.valeur
      // Mêmes verrous que les commandes directes : une règle retirée, une initiative close ou abandonnée ne se modifient plus.
      const final = cible.type === 'regle' ? refuserSiFinal(cible, ['retiree']) : cible.type === 'initiative' ? refuserSiFinal(cible, ['cloturee', 'abandonnee']) : ok(null)
      if (!final.ok) return final
      // La ligne du fichier désigne l'objet qu'elle fusionne : un autre ID (donc une autre famille de règle) est refusé.
      if (lu.id !== cible.id) return err(validation('id', 'id_different'))
      if (typeof lu.champs['statut'] === 'string' && lu.champs['statut'] !== cible.statut) {
        const passage = verifierTransition(cible.type, cible.statut, lu.champs['statut'])
        if (!passage.ok) return passage
      }
      const liens = [...cible.liens, ...lu.liens.filter((n) => !cible.liens.some((l) => l.type === n.type && l.cible === n.cible))]
      const fusion = { ...cible, ...lu.champs, liens }
      const essai = await preparer(deps, fusion, auteur)
      if (!essai.ok) return essai
      if (stable(essai.valeur) !== stable(cible)) {
        const final = cible.type === 'regle' && fusion.type === 'regle' ? { ...fusion, version: cible.version + 1, origine: 'architecte' } : fusion
        const ecrit = await enregistrer(deps, final, auteur)
        if (!ecrit.ok) return ecrit
      }
      const fusionne = { ...objet.valeur, statut: 'fusionne' as const, integreAvec: entree.avec as ObjetId }
      await deps.preparation.ecrire(remplacer(lot.valeur, fusionne))
      return ok(fusionne)
    })
  }
