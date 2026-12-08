import {
  champSaisie, CibleSaisie, LotIniId, objetVisible, Proposition, STATUTS_LOT, TypeSaisie, typeDepuisId,
  type ChangementNormalise, type Initiative, type LigneSaisie, type Objet, type PrealableSaisie, type Result, type SignalSaisie,
} from '@cadre/domaine'
import { z } from 'zod'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { statutsAtteignablesPour } from '../commandes/changer-statut.ts'
import { budgetActif, extensionsActives, type DepsExtensions } from '../extensions.ts'
import { tousVisibles } from '../requetes/commun.ts'
import { LIMITES_CHAT } from './limites.ts'
import { ValeurSaisie } from './modification/valeur-saisie.ts'
import { lireParametre, visibiliteModele } from './modele/decrire-modele.ts'
import { alertesSaisie } from './modification/alertes.ts'
import { obstacleSaisie } from './modification/gardes.ts'
import { candidatsCodes, candidatsParametre, normaliserValeur, type Normalisee, type RefusValeur } from './modification/normaliser.ts'
import { noteDeChoix, noteDeNormalisation, resoudreValeur } from './correspondance.ts'
import { questionCorrespondance } from './question-correspondance.ts'
import { estInchange, lignesSaisie, planifierSaisie, type CibleChargee } from './modification/planifier.ts'
import type { OutilChat, SortieOutilChat } from './outils-chat.ts'

export { ValeurSaisie } from './modification/valeur-saisie.ts'

/** Entrée de `proposer_modification` : l'objet et les changements **tels que l'utilisateur les a dits** ; le code traduit, vérifie et refuse. */
export const EntreeProposerModification = z.strictObject({
  objet: CibleSaisie,
  changements: z.array(z.strictObject({ champ: z.string().max(60), valeur: ValeurSaisie })).min(1).max(LIMITES_CHAT.changementsSaisie),
  mode: z.enum(['ajouter', 'remplacer']).optional(),
})
export type EntreeProposerModification = z.infer<typeof EntreeProposerModification>


const erreur = (e: { code: string } & Record<string, unknown>): SortieOutilChat => ({ contenu: JSON.stringify({ ok: false, erreur: e }), erreur: true })

const plusMinutes = (instant: string, minutes: number): string => new Date(Date.parse(instant) + minutes * 60_000).toISOString()

/** Un refus de normalisation, rendu au modèle : le code, le champ, et les codes proches ou la question à poser. */
const refus = (champ: string, r: RefusValeur): SortieOutilChat =>
  erreur(r.code === 'valeur_inconnue' ? { code: r.code, champ, proches: r.proches } : r.code === 'precision_requise' ? { code: r.code, champ, ambiguite: r.ambiguite, choix: r.choix } : { code: r.code, champ })

const initiativeDuLot = (lot: string): string => lot.slice(0, lot.lastIndexOf('-L'))

type Chargee = { cible: CibleChargee; objet: Objet }

/**
 * Charge la cible (l'initiative pour un lot) ; `objet_introuvable` si absente **ou masquée par une extension inactive** (comme `lireFiche` :
 * aucun écho), `type_hors_saisie` si ce n'est pas un type de la saisie.
 */
export const chargerCible = async (deps: DepsExtensions & { readonly depot: { lire: (id: never) => Promise<Result<Objet, { code: string }>> } }, id: string): Promise<Chargee | 'type_hors_saisie' | 'objet_introuvable'> => {
  const estLot = LotIniId.safeParse(id).success
  const type = estLot ? 'lot' : typeDepuisId(id)
  const saisie = TypeSaisie.safeParse(type)
  if (!saisie.success) return 'type_hors_saisie'
  const lu = await deps.depot.lire((estLot ? initiativeDuLot(id) : id) as never)
  if (!lu.ok) return 'objet_introuvable'
  if (!objetVisible(lu.valeur as { type: string; typeDecision?: string; typeInstance?: string }, extensionsActives(deps))) return 'objet_introuvable'
  if (!estLot) return { cible: { type: saisie.data, objet: lu.valeur, lot: null }, objet: lu.valeur }
  const ini = lu.valeur
  const lot = ini.type === 'initiative' ? ini.lots.find((l) => l.id === id) : undefined
  return lot === undefined ? 'objet_introuvable' : { cible: { type: 'lot', objet: ini, lot }, objet: ini }
}

/**
 * `proposer_modification` (UX-E13-L1) : n'écrit RIEN. Valide (cible, champs du catalogue visibles), **normalise** les valeurs dites par l'utilisateur,
 * vérifie les droits comme les commandes, refuse les ambiguïtés (`precision_requise`), calcule les lignes « avant → après » et les alertes (domaine),
 * range une proposition `PRO-n` et arrête le tour. Le jeton n'est jamais rendu au modèle ; la confirmation est un geste de l'utilisateur.
 */
export const proposerModification: OutilChat = {
  nom: 'proposer_modification',
  description:
    "Propose la modification d'un objet existant (initiative, lot, application, décision, NC, capacité, règle, enjeu, gap, instance). N'écrit RIEN : l'utilisateur voit une carte « avant → après » et confirme lui-même. objet : identifiant ; changements : champ du catalogue (voir decrire_type) et valeur telle que l'utilisateur l'a dite (texte, code, montant, trimestre) ; le système traduit et vérifie, et refuse ce qui est ambigu (pose alors la question). Une seule cible par appel : pour plusieurs objets, refuse et demande de procéder un objet à la fois (jamais en masse). Ne rappelle pas l'outil après : attends la confirmation de l'utilisateur.",
  entree: EntreeProposerModification,
  action: 'proposerModification',
  async executer(ctx, brut) {
    const entree = brut as EntreeProposerModification
    const { deps, utilisateur, conversation } = ctx
    const aleatoire = deps.aleatoire
    if (aleatoire === undefined) return erreur({ code: 'non_configure' })
    if (conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
    const visibilite = visibiliteModele(deps, utilisateur)
    const chargee = await chargerCible(deps, entree.objet)
    if (chargee === 'objet_introuvable') return erreur({ code: 'objet_introuvable' })
    if (chargee === 'type_hors_saisie' || !visibilite.typeVisible(chargee.cible.type)) return erreur({ code: 'type_hors_saisie' })
    const { cible } = chargee
    const vus = new Set<string>()
    const changements: ChangementNormalise[] = []
    const infos: SignalSaisie[] = []
    const prealables: PrealableSaisie[] = []
    const notes = new Map<string, SignalSaisie>()
    let ecartes = 0
    const initiative: Initiative | null = cible.objet.type === 'initiative' ? cible.objet : null
    for (const c of entree.changements) {
      const champ = champSaisie(cible.type, c.champ)
      if (champ === undefined || !visibilite.champVisible(cible.type, champ)) return erreur({ code: 'champ_inconnu', champ: c.champ })
      if (vus.has(c.champ)) return erreur({ code: 'champ_en_double', champ: c.champ })
      vus.add(c.champ)
      const parametre = champ.parametre === null ? [] : await lireParametre({ ...deps, visibilite }, champ.parametre)
      const options = {
        valeursParametre: parametre,
        valeursStatut: champ.genre === 'statut' || champ.champ === 'statut' ? (cible.lot !== null ? [...STATUTS_LOT] : statutsAtteignablesPour(cible.objet, utilisateur)) : undefined,
        mode: entree.mode,
        sousEnveloppesExistantes: initiative !== null && initiative.sousEnveloppes.length > 0,
      }
      let normalisee: Result<Normalisee, RefusValeur> = normaliserValeur(champ, c.valeur, options)
      const dit = typeof c.valeur === 'string' ? c.valeur : typeof c.valeur === 'number' ? String(c.valeur) : null
      // Valeur inconnue d'une liste : jamais devinée, jamais rendue au modèle comme une erreur (RG-COR-02). Le choix déjà retenu par l'utilisateur
      // s'applique ; sinon le code pose la question et arrête le tour.
      if (!normalisee.ok && normalisee.erreur.code === 'valeur_inconnue' && normalisee.erreur.famille !== null && dit !== null && dit.trim() !== '') {
        const { famille } = normalisee.erreur
        const resolu = resoudreValeur(conversation, { type: cible.type, champ: c.champ, brut: dit })
        if (resolu === 'refusee') {
          ecartes++
          infos.push({ code: 'valeur_ecartee', parametres: { champ: c.champ, brut: dit.trim().slice(0, 200) } })
          continue
        }
        if (resolu === undefined) {
          const candidats = champ.genre === 'code_parametre' ? candidatsParametre(parametre) : candidatsCodes(champ.genre === 'statut' ? 'statut' : champ.champ, champ.genre === 'statut' ? (options.valeursStatut ?? []) : (champ.valeurs ?? []))
          return questionCorrespondance(ctx, { type: cible.type, champ: c.champ, brut: dit, famille, parametre: champ.parametre, objet: { type: cible.type, id: entree.objet, titre: (cible.lot?.titre ?? cible.objet.titre).slice(0, 500) }, candidats })
        }
        const creee = resolu.prealable === null ? [] : [{ code: resolu.prealable.code, libelle: resolu.prealable.libelle }]
        normalisee = normaliserValeur(champ, resolu.code, { ...options, valeursParametre: [...parametre, ...creee] })
        if (normalisee.ok && resolu.prealable !== null) {
          if (!prealables.some((x) => x.code === resolu.prealable?.code)) prealables.push(resolu.prealable)
        }
        if (normalisee.ok) notes.set(c.champ, noteDeChoix(dit, resolu))
      }
      if (!normalisee.ok) return refus(c.champ, normalisee.erreur)
      const lue = noteDeNormalisation(normalisee.valeur.infos)
      if (lue.note !== null) notes.set(c.champ, lue.note)
      infos.push(...lue.infos)
      changements.push({ champ: c.champ, valeur: normalisee.valeur.valeur })
    }
    if (prealables.length > 0) infos.push({ code: 'portefeuille_a_completer', parametres: {} })
    // Toutes les valeurs ont été laissées telles quelles à la demande de l'utilisateur : rien à proposer.
    if (changements.length === 0 && ecartes > 0) return erreur({ code: 'rien_a_modifier' })
    // Rien ne change : pas de proposition.
    const utiles = changements.filter((c) => {
      const champ = champSaisie(cible.type, c.champ)
      return champ === undefined || !estInchange(champ, c, cible)
    })
    if (utiles.length === 0) return erreur({ code: 'deja_a_cette_valeur' })
    for (const c of utiles) {
      const champ = champSaisie(cible.type, c.champ)
      if (champ === undefined) continue
      const vers = typeof c.valeur === 'string' ? c.valeur : null
      const obstacle = await obstacleSaisie(deps, utilisateur, cible, champ.commande, champ.champ, vers)
      if (obstacle !== null) return erreur({ code: obstacle, champ: c.champ })
    }
    const maintenant = deps.horloge.maintenant()
    const taux = initiative !== null && budgetActif(deps) ? ([...(await tousVisibles(deps, 'exercice'))].sort((a, b) => b.annee - a.annee)[0]?.accompagnementExternePct ?? null) : null
    const lignes: readonly LigneSaisie[] = lignesSaisie(cible, utiles, taux, notes)
    const { alertes, infos: infosCalcul } = await alertesSaisie(deps, cible, utiles, ctx.donneesLues)
    const n = conversation.propositions.reduce((m, p) => Math.max(m, Number(/(\d+)$/.exec(p.id)?.[1] ?? 0)), 0) + 1
    const titre = cible.lot?.titre ?? cible.objet.titre
    const candidate = {
      id: `PRO-${String(n)}`, jeton: aleatoire.jeton(24), creeLe: maintenant, expireLe: plusMinutes(maintenant, LIMITES_CHAT.propositionValiditeMin),
      statut: 'en_attente' as const, fondeeSurDonnees: ctx.donneesLues, objets: [], synthese: [], resultat: [], erreur: null, collecte: null, prealables,
      modification: {
        cible: entree.objet, type: cible.type, titre, empreinte: empreinteObjet(chargee.objet), changements: utiles, lignes: [...lignes],
        alertes, infos: [...infos, ...infosCalcul].slice(0, 10), bilan: [],
      },
    }
    const valide = Proposition.safeParse(candidate)
    if (!valide.success) return erreur({ code: 'proposition_invalide' })
    const p = valide.data
    // Le plan n'est calculé qu'à la confirmation (sur l'objet relu) ; ici on s'assure qu'il existe pour chaque champ.
    if (planifierSaisie(cible, utiles).length === 0) return erreur({ code: 'champ_inconnu' })
    return {
      contenu: JSON.stringify({
        ok: true,
        donnee: {
          proposition: p.id, objet: { id: entree.objet, titre },
          lignes: lignes.map((l) => ({ champ: l.champ, avant: l.avant, apres: l.apres })),
          alertes: alertes.map((a) => a.code),
          ...(prealables.length === 0 ? {} : { valeurs_creees: prealables.map((x) => x.libelle) }),
          consigne: prealables.length === 0
            ? "La carte « avant → après » est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Résume en une phrase, termine par « Je confirme ? » et attends."
            : "La carte « avant → après » est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Dis qu'à sa confirmation le système crée d'abord la ou les valeurs listées dans valeurs_creees (le reste de leur paramétrage est à compléter), puis modifie l'objet. Résume en une phrase (« Je crée le portefeuille X, puis je rattache INI-001. »), termine par « Je confirme ? » et attends.",
        },
      }),
      erreur: false,
      blocs: [{ type: 'proposition', proposition: p.id }],
      arreter: true,
      transformer: (conv) => ({ ...conv, propositions: [...conv.propositions.map((x) => (x.statut === 'en_attente' ? { ...x, statut: 'remplacee' as const } : x)), p] }),
    }
  },
}

export const OUTILS_MODIFICATION: readonly OutilChat[] = [proposerModification]
