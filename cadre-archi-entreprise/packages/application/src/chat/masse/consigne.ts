import { CHAMPS_GENERIQUES, champMassable, champSaisie, ConsigneChamp, decrireRegle, RegleMasse, ValeurSaisie, type PrealableSaisie, type SignalSaisie, type TypeMasse, type TypeObjet, type ValeurNormalisee } from '@cadre/domaine'
import { z } from 'zod'
import { resoudreValeur } from '../correspondance.ts'
import { statutsDuType } from '../contexte-page.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { AMBIGUITES } from '../modele/libelles-modele.ts'
import { lireParametre, visibiliteModele } from '../modele/decrire-modele.ts'
import { erreur, refus } from '../modification/construire.ts'
import { candidatsCodes, candidatsParametre, normaliserValeur } from '../modification/normaliser.ts'
import type { ContexteOutilChat, SortieOutilChat } from '../outils-chat.ts'
import { chargerCible, type ChargerCible } from '../outils-modification.ts'
import { questionCorrespondance } from '../question-correspondance.ts'

/**
 * Un changement de la consigne, **tel que l'utilisateur l'a dit** : une valeur fixe (comme `proposer_modification`) ou une règle (« +10 % », « décale d'un
 * trimestre »). Exactement un des deux par changement, sinon `regle_hors_champ` (contrôlé par `normaliserConsigne`) ; les bornes de `pct` et de `trimestres`
 * sont celles de `RegleMasse` (sinon `hors_echelle`).
 */
export const ChangementMasse = z.strictObject({
  champ: z.string().max(60),
  /** Valeur fixe telle que l'utilisateur l'a dite ; absente pour une règle. */
  valeur: ValeurSaisie.optional(),
  /** Règle : « +10 % », « −5 % » (pct) ; « décale d'un trimestre » (trimestres). */
  regle: z.discriminatedUnion('genre', [
    z.strictObject({ genre: z.literal('pourcentage'), pct: z.number(), nature: z.enum(['capex', 'opex', 'toutes']).optional() }),
    z.strictObject({ genre: z.literal('decalage'), trimestres: z.number().int() }),
  ]).optional(),
})
export type ChangementMasse = z.infer<typeof ChangementMasse>

/** La consigne d'une masse telle que le modèle la donne : 3 changements au plus (`LIMITES_CHAT.champsMasse`). */
export const EntreeConsigne = z.strictObject({
  changements: z.array(ChangementMasse).min(1).max(LIMITES_CHAT.champsMasse),
  mode: z.enum(['ajouter', 'remplacer']).optional(),
})
export type EntreeConsigne = z.infer<typeof EntreeConsigne>

/** Le segment compte-t-il une initiative qui a déjà des sous-enveloppes ? Alors « ajouter ou remplacer » est une question (L1, appliquée une fois pour tout le segment). */
const segmentChiffre = async (ctx: ContexteOutilChat, ids: readonly string[], charger: ChargerCible): Promise<boolean> => {
  for (const id of ids) {
    const c = await charger(ctx.deps, id)
    if (typeof c !== 'string' && c.objet.type === 'initiative' && c.objet.sousEnveloppes.length > 0) return true
  }
  return false
}

/** Choix d'une question sur la nature : ceux de L1, plus `toutes` (masse seulement : « les budgets » de toutes natures). */
const CHOIX_NATURE = [...AMBIGUITES.nature_sous_enveloppe.choix, { code: 'toutes', libelle: 'toutes les sous-enveloppes' }]

/**
 * RG-SEG-02, 09, 10 : normalise la consigne **une fois** pour tout le segment. Catalogue **visible** de l'utilisateur et `champMassable` (`champ_inconnu`,
 * `champ_hors_masse`, `champ_en_double`, `regle_hors_champ`) ; valeur fixe normalisée par `normaliserValeur` ; mots génériques (`CHAMPS_GENERIQUES` : « les budgets »)
 * et ambiguïtés connues : `precision_requise` (une pour le segment, `nature_sous_enveloppe` avec le choix `toutes` pour un pourcentage) ; valeur inconnue :
 * `resoudreValeur`, sinon `questionCorrespondance` avec `occurrences = nombreLignes` (« « Digital » : 12 lignes »). Rend la consigne, les préalables
 * (`creer_portefeuille`) et les infos, ou la sortie d'outil qui arrête le tour. `ids` (les lignes du segment) ne sert qu'à savoir si l'une a déjà un chiffrage, `charger` à relire les objets par le même lecteur que `lignesMasse` (un objet n'est lu qu'une fois par aperçu).
 */
export const normaliserConsigne = async (
  ctx: ContexteOutilChat, type: TypeMasse, entree: EntreeConsigne, nombreLignes: number, ids: readonly string[] = [], charger: ChargerCible = chargerCible,
): Promise<{ readonly consigne: ConsigneChamp[]; readonly prealables: PrealableSaisie[]; readonly infos: SignalSaisie[] } | { readonly sortie: SortieOutilChat }> => {
  const { deps, utilisateur, conversation } = ctx
  const visibilite = visibiliteModele(deps, utilisateur)
  const consigne: ConsigneChamp[] = []
  const prealables: PrealableSaisie[] = []
  const infos: SignalSaisie[] = []
  const vus = new Set<string>()
  const ajouter = (c: ConsigneChamp): boolean => {
    const valide = ConsigneChamp.safeParse(c)
    if (!valide.success) return false
    consigne.push(valide.data)
    infos.push(decrireRegle(valide.data))
    return true
  }
  for (const c of entree.changements) {
    const generique = CHAMPS_GENERIQUES[type]?.[c.champ]
    if (generique !== undefined) return { sortie: refus(c.champ, { code: 'precision_requise', ambiguite: generique, choix: AMBIGUITES[generique].choix }) }
    const champ = champSaisie(type, c.champ)
    if (champ === undefined || !visibilite.champVisible(type, champ)) return { sortie: erreur({ code: 'champ_inconnu', champ: c.champ }) }
    if (vus.has(c.champ)) return { sortie: erreur({ code: 'champ_en_double', champ: c.champ }) }
    vus.add(c.champ)
    const massable = champMassable(champ)
    if (massable.length === 0) return { sortie: erreur({ code: 'champ_hors_masse', champ: c.champ }) }
    // Exactement un de `valeur` et `regle`.
    if ((c.valeur === undefined) === (c.regle === undefined)) return { sortie: erreur({ code: 'regle_hors_champ', champ: c.champ }) }
    if (c.regle !== undefined) {
      if (!massable.includes(c.regle.genre) || (c.regle.genre === 'pourcentage' && champ.genre !== 'sous_enveloppes' && c.regle.nature !== undefined)) {
        return { sortie: erreur({ code: 'regle_hors_champ', champ: c.champ }) }
      }
      if (c.regle.genre === 'pourcentage' && champ.genre === 'sous_enveloppes' && c.regle.nature === undefined) {
        return { sortie: refus(c.champ, { code: 'precision_requise', ambiguite: 'nature_sous_enveloppe', choix: CHOIX_NATURE }) }
      }
      const regle = RegleMasse.safeParse(c.regle.genre === 'pourcentage' ? { genre: 'pourcentage', pct: c.regle.pct, nature: c.regle.nature ?? null } : { genre: 'decalage', trimestres: c.regle.trimestres })
      if (!regle.success || !ajouter({ champ: c.champ, regle: regle.data, valeur: null })) return { sortie: refus(c.champ, { code: 'hors_echelle' }) }
      continue
    }
    const parametre = champ.parametre === null ? [] : await lireParametre({ ...deps, visibilite }, champ.parametre)
    const options = {
      valeursParametre: parametre,
      valeursStatut: champ.genre === 'statut' || champ.champ === 'statut' ? statutsDuType(type as TypeObjet) : undefined,
      mode: entree.mode,
      sousEnveloppesExistantes: champ.genre === 'sous_enveloppes' ? await segmentChiffre(ctx, ids, charger) : false,
    }
    const valeur = c.valeur ?? null
    let normalisee = normaliserValeur(champ, valeur, options)
    const dit = typeof valeur === 'string' ? valeur : typeof valeur === 'number' ? String(valeur) : null
    // Valeur inconnue d'une liste : jamais devinée (RG-COR-02). Une seule question pour tout le segment ; le choix déjà retenu s'applique.
    if (!normalisee.ok && normalisee.erreur.code === 'valeur_inconnue' && normalisee.erreur.famille !== null && dit !== null && dit.trim() !== '') {
      const { famille } = normalisee.erreur
      const resolu = resoudreValeur(conversation, { type, champ: c.champ, brut: dit })
      if (resolu === 'refusee') {
        infos.push({ code: 'valeur_ecartee', parametres: { champ: c.champ, brut: dit.trim().slice(0, 200) } })
        continue
      }
      if (resolu === undefined) {
        const candidats = champ.genre === 'code_parametre' ? candidatsParametre(parametre) : candidatsCodes(champ.genre === 'statut' ? 'statut' : champ.champ, champ.genre === 'statut' ? (options.valeursStatut ?? []) : (champ.valeurs ?? []))
        return { sortie: await questionCorrespondance(ctx, { type, champ: c.champ, brut: dit, famille, parametre: champ.parametre, objet: { type, id: null, titre: null }, candidats, occurrences: nombreLignes }) }
      }
      const creee = resolu.prealable === null ? [] : [{ code: resolu.prealable.code, libelle: resolu.prealable.libelle }]
      normalisee = normaliserValeur(champ, resolu.code, { ...options, valeursParametre: [...parametre, ...creee] })
      if (normalisee.ok && resolu.prealable !== null) {
        if (!prealables.some((x) => x.code === resolu.prealable?.code)) prealables.push(resolu.prealable)
        infos.push({ code: 'valeur_creee', parametres: { champ: c.champ, libelle: resolu.prealable.libelle } }, { code: 'portefeuille_a_completer', parametres: {} })
      }
    }
    if (!normalisee.ok) return { sortie: refus(c.champ, normalisee.erreur) }
    infos.push(...normalisee.valeur.infos)
    const fixe: ValeurNormalisee = normalisee.valeur.valeur
    if (!ajouter({ champ: c.champ, regle: { genre: 'valeur' }, valeur: fixe })) return { sortie: refus(c.champ, { code: 'valeur_invalide' }) }
  }
  // Toutes les valeurs ont été laissées telles quelles à la demande de l'utilisateur : rien à proposer.
  if (consigne.length === 0) return { sortie: erreur({ code: 'rien_a_modifier' }) }
  return { consigne, prealables, infos }
}
