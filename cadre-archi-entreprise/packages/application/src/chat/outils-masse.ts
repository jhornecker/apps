import { numeroFinal, Proposition, type LigneMasse, type SignalSaisie } from '@cadre/domaine'
import { z } from 'zod'
import { alertesMasse } from './masse/alertes-masse.ts'
import { EntreeConsigne, normaliserConsigne } from './masse/consigne.ts'
import { lignesMasse } from './masse/lignes.ts'
import { EntreeSegment, resoudreSegment, type RefusSegment } from './masse/segment.ts'
import { LIMITES_CHAT } from './limites.ts'
import { visibiliteModele } from './modele/decrire-modele.ts'
import { avecProposition, erreur } from './modification/construire.ts'
import type { ContexteOutilChat, OutilChat, SortieOutilChat } from './outils-chat.ts'
import { chargerCible, type ChargerCible } from './outils-modification.ts'

/** Entrée de `proposer_masse` : le **segment** et la **consigne** tels que l'utilisateur les a dits ; le code résout, calcule chaque ligne et vérifie les droits. */
export const EntreeProposerMasse = z.strictObject({ segment: EntreeSegment, ...EntreeConsigne.shape })
export type EntreeProposerMasse = z.infer<typeof EntreeProposerMasse>

/**
 * `proposer_masse` (UX-E13-L4) : n'écrit RIEN. Résout le segment (`resoudreSegment`), normalise la consigne (`normaliserConsigne`), calcule chaque ligne
 * (`lignesMasse`) et les alertes agrégées (`alertesMasse`), range une proposition `PRO-n` (jeton, 30 minutes ; les propositions en attente deviennent `remplacee`)
 * et arrête le tour. Le résultat rendu au modèle ne contient que des **comptes et des codes** : aucun identifiant, aucun titre, aucune valeur de ligne.
 */
export const proposerMasse: OutilChat = {
  nom: 'proposer_masse',
  description:
    "Prépare la mise à jour en masse de plusieurs objets d'un même type (« toutes ces initiatives », « les initiatives du portefeuille X », « INI-004, INI-007 et INI-009 »). N'écrit RIEN : l'utilisateur voit une carte avec le segment, la consigne, le total et le tableau « avant → après » de chaque ligne, et confirme lui-même. segment : `page` quand l'utilisateur parle de la liste qu'il voit, `filtre` quand il décrit le segment (type et filtres de l'écran Liste), `liste` quand il nomme les identifiants dans sa phrase (50 au plus) ; ne liste jamais les objets toi-même. changements : le champ du catalogue (voir decrire_type) et, soit la valeur telle que l'utilisateur l'a dite, soit une règle (`pourcentage` : « +10 % », `decalage` : « décale d'un trimestre ») ; le système résout le segment, calcule chaque ligne et vérifie les droits, et refuse ce qui est ambigu (pose alors la question). Ne rappelle pas l'outil après : attends la confirmation de l'utilisateur.",
  entree: EntreeProposerMasse,
  action: 'proposerMasse',
  async executer(ctx, brut) {
    const entree = brut as EntreeProposerMasse
    const { deps, utilisateur, conversation } = ctx
    if (deps.aleatoire === undefined) return erreur({ code: 'non_configure' })
    if (conversation.propositions.length >= 100) return erreur({ code: 'trop_de_propositions' })
    const segment = await resoudreSegment(ctx, entree.segment)
    if (!segment.ok) return sortieRefusSegment(segment.erreur)
    const { ids } = segment.valeur
    const type = segment.valeur.segment.type
    if (!visibiliteModele(deps, utilisateur).typeVisible(type)) return erreur({ code: 'type_hors_masse' })
    // Un aperçu lit chaque objet **une fois** : la consigne (chiffrage existant) et les lignes partagent le même lecteur ; rien n'est écrit entre les deux.
    const charger = chargerUneFois()
    const normalisee = await normaliserConsigne(ctx, type, { changements: entree.changements, mode: entree.mode }, ids.length, ids, charger)
    if ('sortie' in normalisee) return normalisee.sortie
    const { lignes, disparus } = await lignesMasse(deps, utilisateur, ids, normalisee.consigne, charger)
    if (lignes.length === 0) return erreur({ code: 'segment_vide' })
    const comptes = comptesDeLignes(lignes)
    journaliser(deps, comptes)
    // Rien à écrire : pas de carte (un « oui » n'aurait rien à confirmer) ; les comptes et les raisons (codes) sont rendus au modèle.
    if (comptes.modifiees === 0) {
      return erreur({ code: 'rien_a_modifier', ...comptes, raisons: [...new Set(lignes.flatMap((l) => (l.raison === null ? [] : [l.raison])))] })
    }
    const calcul = await alertesMasse(deps, type, lignes, ctx.donneesLues)
    const disparues: SignalSaisie[] = disparus > 0 ? [{ code: 'objets_disparus', parametres: { nombre: disparus } }] : []
    const infos = [...normalisee.infos, ...disparues, ...calcul.infos].slice(0, 10)
    const maintenant = deps.horloge.maintenant()
    const n = conversation.propositions.reduce((m, p) => Math.max(m, numeroFinal(p.id)), 0) + 1
    const valide = Proposition.safeParse({
      id: `PRO-${String(n)}`, jeton: deps.aleatoire.jeton(24), creeLe: maintenant, expireLe: new Date(Date.parse(maintenant) + LIMITES_CHAT.propositionValiditeMin * 60_000).toISOString(),
      statut: 'en_attente', fondeeSurDonnees: ctx.donneesLues, objets: [], synthese: [], resultat: [], erreur: null, collecte: null, modification: null, creation: null,
      prealables: normalisee.prealables,
      masse: { origine: { genre: 'segment', segment: segment.valeur.segment, consigne: normalisee.consigne }, lignes, comptes, alertes: calcul.alertes, infos, traitees: 0, bilan: null },
    })
    if (!valide.success) return erreur({ code: 'proposition_invalide' })
    const p = valide.data
    return {
      // Le modèle ne reçoit que des comptes et des codes : aucun identifiant, aucun titre, aucune valeur de ligne.
      contenu: JSON.stringify({
        ok: true,
        donnee: {
          proposition: p.id, segment: { type, nombre: comptes.lignes }, comptes, champs: normalisee.consigne.map((c) => c.champ), alertes: calcul.alertes.map((a) => a.code),
          ...(normalisee.prealables.length === 0 ? {} : { valeurs_creees: normalisee.prealables.map((x) => x.libelle) }),
          consigne: normalisee.prealables.length === 0
            ? "La carte est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Résume en une phrase : le segment, la consigne, le total (modifiées, inchangées, refusées) et les alertes ; termine par « J'applique ? » et attends."
            : "La carte est affichée à l'utilisateur ; rien n'est modifié tant qu'il n'a pas confirmé. Dis qu'à sa confirmation le système crée d'abord la ou les valeurs listées dans valeurs_creees (le reste de leur paramétrage est à compléter), puis met à jour les lignes. Résume en une phrase : le segment, la consigne, le total et les alertes ; termine par « J'applique ? » et attends.",
        },
      }),
      erreur: false,
      blocs: [{ type: 'proposition', proposition: p.id }],
      arreter: true,
      transformer: (conv) => avecProposition(conv, p),
    }
  },
}

/** Refus de segment que le modèle traduit en **une question directe** (une phrase, des boutons), jamais en un segment deviné. */
const QUESTIONS_SEGMENT: ReadonlySet<string> = new Set(['segment_sans_page', 'segment_incertain', 'filtre_inconnu'])
const CONSIGNE_QUESTION = "Ne devine pas le segment. Pose UNE question directe avec poser_question : une phrase, et des choix cliquables (par exemple décrire le segment par ses filtres, ou nommer les identifiants), puis attends la réponse."

const journaliser = (deps: ContexteOutilChat['deps'], comptes: { lignes: number; modifiees: number; inchangees: number; refusees: number }): void => {
  try {
    deps.diagnostic?.({ evenement: 'chat_masse', ...comptes })
  } catch {
    // Le diagnostic ne coupe jamais un tour.
  }
}

/** Refus de résolution du segment : un plafond dépassé a son message client, une question directe porte sa consigne. */
const sortieRefusSegment = (refus: RefusSegment): SortieOutilChat => {
  if (refus.code === 'segment_trop_grand') {
    const { nombre, plafond } = refus
    if (typeof nombre === 'number' && typeof plafond === 'number') return { ...erreur(refus), erreurClient: { code: 'segment_trop_grand', parametres: { nombre, plafond } } }
  }
  return erreur(QUESTIONS_SEGMENT.has(refus.code) ? { ...refus, consigne: CONSIGNE_QUESTION } : refus)
}

/** Un aperçu lit chaque objet **une fois** : la consigne (chiffrage existant) et les lignes partagent le même lecteur ; rien n'est écrit entre les deux. */
const chargerUneFois = (): ChargerCible => {
  const lus = new Map<string, ReturnType<typeof chargerCible>>()
  return (d, id) => {
    const deja = lus.get(id)
    if (deja !== undefined) return deja
    const lecture = chargerCible(d, id)
    lus.set(id, lecture)
    return lecture
  }
}

const comptesDeLignes = (lignes: readonly LigneMasse[]): { lignes: number; modifiees: number; inchangees: number; refusees: number } => ({
  lignes: lignes.length,
  modifiees: lignes.filter((l) => l.issue === 'modifiee').length,
  inchangees: lignes.filter((l) => l.issue === 'inchangee').length,
  refusees: lignes.filter((l) => l.issue === 'refusee').length,
})

export const OUTILS_MASSE: readonly OutilChat[] = [proposerMasse]
