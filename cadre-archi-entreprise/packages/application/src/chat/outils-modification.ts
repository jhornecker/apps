import { CibleSaisie, LotIniId, objetVisible, TypeSaisie, typeDepuisId, type Objet, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { extensionsActives, type DepsExtensions } from '../extensions.ts'
import { LIMITES_CHAT } from './limites.ts'
import { ValeurSaisie } from './modification/valeur-saisie.ts'
import { visibiliteModele } from './modele/decrire-modele.ts'
import { avecProposition, composerProposition, construireModification, erreur, type Chargee } from './modification/construire.ts'
import type { OutilChat } from './outils-chat.ts'

export { ValeurSaisie } from './modification/valeur-saisie.ts'

/** Entrée de `proposer_modification` : l'objet et les changements **tels que l'utilisateur les a dits** ; le code traduit, vérifie et refuse. */
export const EntreeProposerModification = z.strictObject({
  objet: CibleSaisie,
  changements: z.array(z.strictObject({ champ: z.string().max(60), valeur: ValeurSaisie })).min(1).max(LIMITES_CHAT.changementsSaisie),
  mode: z.enum(['ajouter', 'remplacer']).optional(),
})
export type EntreeProposerModification = z.infer<typeof EntreeProposerModification>

const initiativeDuLot = (lot: string): string => lot.slice(0, lot.lastIndexOf('-L'))

/** Lecteur d'objet d'une saisie : `chargerCible`, ou un lecteur qui garde ce qu'il a lu (un aperçu de masse lit chaque objet une fois). */
export type ChargerCible = (deps: Parameters<typeof chargerCible>[0], id: string) => ReturnType<typeof chargerCible>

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
 * Le cœur (normalisation, correspondance, gardes, lignes) est `construireModification`, en mode strict ; `remplir_depuis_source` l'appelle en mode tolérant.
 */
export const proposerModification: OutilChat = {
  nom: 'proposer_modification',
  description:
    "Propose la modification d'un objet existant (initiative, lot, application, décision, NC, capacité, règle, enjeu, gap, instance). N'écrit RIEN : l'utilisateur voit une carte « avant → après » et confirme lui-même. objet : identifiant ; changements : champ du catalogue (voir decrire_type) et valeur telle que l'utilisateur l'a dite (texte, code, montant, trimestre) ; le système traduit et vérifie, et refuse ce qui est ambigu (pose alors la question). Une seule cible par appel : pour plusieurs objets (« toutes ces initiatives »), n'appelle pas cet outil : utilise proposer_masse. Ne rappelle pas l'outil après : attends la confirmation de l'utilisateur.",
  entree: EntreeProposerModification,
  action: 'proposerModification',
  async executer(ctx, brut) {
    const entree = brut as EntreeProposerModification
    const { deps, utilisateur, conversation } = ctx
    if (deps.aleatoire === undefined) return erreur({ code: 'non_configure' })
    if (conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
    const visibilite = visibiliteModele(deps, utilisateur)
    const chargee = await chargerCible(deps, entree.objet)
    if (chargee === 'objet_introuvable') return erreur({ code: 'objet_introuvable' })
    if (chargee === 'type_hors_saisie' || !visibilite.typeVisible(chargee.cible.type)) return erreur({ code: 'type_hors_saisie' })
    const construction = await construireModification({ ctx, chargee, id: entree.objet, changements: entree.changements, mode: entree.mode, tolerant: false })
    if ('sortie' in construction) return construction.sortie
    const c = construction.construite
    const composee = composerProposition(ctx, chargee, entree.objet, c, null)
    if ('sortie' in composee) return composee.sortie
    const p = composee.proposition
    const titre = chargee.cible.lot?.titre ?? chargee.cible.objet.titre
    return {
      contenu: JSON.stringify({
        ok: true,
        donnee: {
          proposition: p.id, objet: { id: entree.objet, titre },
          lignes: c.lignes.map((l) => ({ champ: l.champ, avant: l.avant, apres: l.apres })),
          alertes: c.alertes.map((a) => a.code),
          ...(c.prealables.length === 0 ? {} : { valeurs_creees: c.prealables.map((x) => x.libelle) }),
          consigne: c.prealables.length === 0
            ? "La carte « avant → après » est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Résume en une phrase, termine par « Je confirme ? » et attends."
            : "La carte « avant → après » est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Dis qu'à sa confirmation le système crée d'abord la ou les valeurs listées dans valeurs_creees (le reste de leur paramétrage est à compléter), puis modifie l'objet. Résume en une phrase (« Je crée le portefeuille X, puis je rattache INI-001. »), termine par « Je confirme ? » et attends.",
        },
      }),
      erreur: false,
      blocs: [{ type: 'proposition', proposition: p.id }],
      arreter: true,
      transformer: (conv) => avecProposition(conv, p),
    }
  },
}

export const OUTILS_MODIFICATION: readonly OutilChat[] = [proposerModification]
