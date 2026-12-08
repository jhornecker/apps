import { champSaisie, ConvId, err, ok, typeDepuisId, type BilanEtape, type Conversation, type OrigineMasse, type Proposition, type Result, type SourceNote, type TypeSaisie } from '@cadre/domaine'
import type { DepsChat } from '../chat/deps.ts'
import { bilanDeMasse, executerMasse, lignesTraitees } from '../chat/masse/executer-masse.ts'
import type { CasPrealables, CasSaisie } from '../chat/modification/cas-saisie.ts'
import { executerPrealables } from '../chat/modification/prealables.ts'
import type { TraceSaisie } from '../chat/modification/trace.ts'
import { vueProposition, type PropositionVue } from '../requetes/chat.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { majConversation } from './chat.ts'
import { dejaFait, journaliserConfirmation, premierRefus, prendreProposition, remplacer, repereSaisie, trouver } from './chat-proposition.ts'
import { validation, type ErreurCommande } from './commun.ts'

/**
 * Mise à jour en masse par segment (UX-E13-L4) : les deux chemins qui écrivent une masse. Le rôle est contrôlé ici (`SAUF_LECTEUR`), puis **chaque
 * commande contrôle le sien**, ligne par ligne, avec l'identité de l'utilisateur.
 */

/** Source d'une masse posée sur la trace et la note d'écriture : le genre et le nom de la source ; **nulle** pour un segment (D3, `OrigineMasse.genre = 'segment'`). */
export const sourceDeMasse = (origine: OrigineMasse): SourceNote | null => {
  switch (origine.genre) {
    case 'segment': return null
  }
}

const REFUS_ROLE: NonNullable<BilanEtape['erreur']> = { code: 'non_autorise' }
const plusMinutes = (instant: string, minutes: number): string => new Date(Date.parse(instant) + minutes * 60_000).toISOString()

/** Délai de la reprise après une interruption : la proposition expire 30 minutes après (`expireLe` repart à l'interruption). */
const REPRISE_MIN = 30

/** Une masse `en_cours` sans progrès depuis ce délai (minutes) est orpheline (le serveur s'est arrêté) : `reprendreMasse` l'accepte. Le progrès est daté au début, puis à chaque paquet. */
export const MASSE_SANS_PROGRES_MIN = 5

/** Commandes que les lignes à écrire vont appeler (une par commande, dans l'ordre d'apparition) : leurs rôles sont vérifiés avant tout préalable. */
const commandesDeMasse = (p: Proposition): Action[] => {
  const vues = new Set<Action>()
  for (const l of p.masse?.lignes ?? []) {
    if (l.issue !== 'modifiee') continue
    const type = typeDepuisId(l.cible) as TypeSaisie | null
    for (const c of l.cibles) {
      const commande = type === null ? undefined : champSaisie(type, c.champ)?.commande
      if (commande !== undefined) vues.add(commande)
    }
  }
  return [...vues]
}

/**
 * Applique la masse (`executerMasse`), enregistre la progression à chaque paquet (la proposition reste `en_cours`) et le bilan final : `executee` quand toutes les
 * lignes ont été traitées (les échecs et conflits sont **dits**, ligne par ligne, A12), `echec` avec `masse_interrompue` sinon (reprise possible 30 minutes).
 */
const appliquer = async (
  deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, utilisateur: string, id: ConvId, p: Proposition, canal: 'bouton' | 'saisie', prealables: number,
): Promise<Result<PropositionVue, ErreurCommande>> => {
  const m = p.masse
  if (m === null) return err(validation('proposition', 'proposition_incoherente'))
  // Enregistre la progression (lignes, `traitees`, `progresLe`) sous le verrou de conversation et rend si l'arrêt a été demandé entre-temps.
  const progres = async (lignes: readonly (typeof m.lignes)[number][], traitees: number): Promise<boolean> => {
    let arret = false
    const r = await majConversation(deps, utilisateur, id, (c) => {
      const courante = trouver(c, p.id) ?? p
      arret = courante.masse?.arretDemande === true
      return ok(remplacer(c, { ...courante, masse: courante.masse === null ? null : { ...courante.masse, lignes: [...lignes], traitees, progresLe: deps.horloge.maintenant() } }))
    })
    // Une progression qui ne s'enregistre pas interrompt l'application (reprise possible) : jamais une panne silencieuse.
    if (!r.ok) throw new Error('progression_non_enregistree')
    return arret
  }
  // Début de l'application : le progrès est daté (sinon une masse tout juste prise serait prise pour une orpheline) et l'arrêt d'une application précédente est oublié.
  const debut = await majConversation(deps, utilisateur, id, (c) => {
    const courante = trouver(c, p.id) ?? p
    return ok(remplacer(c, { ...courante, masse: courante.masse === null ? null : { ...courante.masse, arretDemande: false, progresLe: deps.horloge.maintenant() } }))
  })
  if (!debut.ok) return debut
  const fait = await executerMasse(deps, casTraces, repereSaisie(id, p.id), sourceDeMasse(m.origine), m.lignes, progres)
  const maintenant = deps.horloge.maintenant()
  const r = await majConversation(deps, utilisateur, id, (c: Conversation) => {
    const courante = trouver(c, p.id) ?? p
    const masse = courante.masse === null ? null : { ...courante.masse, lignes: fait.lignes, traitees: lignesTraitees(fait.lignes), bilan: fait.bilan, progresLe: maintenant, arretDemande: false }
    return ok(remplacer(c, fait.interrompue || fait.arretee
      ? { ...courante, masse, statut: 'echec', erreur: { code: fait.arretee ? 'masse_arretee' : 'masse_interrompue' }, expireLe: plusMinutes(maintenant, REPRISE_MIN) }
      : { ...courante, masse, statut: 'executee', erreur: null }))
  })
  if (!r.ok) return r
  const finale = trouver(r.valeur, p.id)
  journaliserConfirmation(deps, canal, fait.interrompue || fait.arretee ? 'echec' : 'executee', lignesTraitees(fait.lignes), prealables, {
    lignes: fait.lignes.length, appliquees: fait.bilan.appliquees, conflits: fait.bilan.conflits, echecs: fait.bilan.echecs,
  })
  return finale === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(finale))
}

/**
 * Confirme une masse : jeton à usage unique (`prendreProposition`, genre `masse`), préalables (portefeuille créé avec les droits de l'utilisateur, un échec n'écrit
 * aucune ligne), puis les lignes `modifiee` appliquées une à une par paquets de 100 (`executerMasse`) : l'état `executee`, ou `echec` (`masse_interrompue`, reprise possible 30 minutes).
 */
export const confirmerMasse =
  (deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, prealables: CasPrealables) =>
  async (entree: { conversation: string; proposition: string; jeton: string; canal?: 'bouton' | 'saisie' }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'confirmerMasse', entree.conversation)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur.id
    const prise = await prendreProposition(deps, utilisateur, entree, 'masse')
    if (!prise.ok) return prise
    const { id, proposition: p } = prise.valeur
    const canal = entree.canal ?? 'bouton'
    if (p.masse === null) return err(validation('proposition', 'proposition_incoherente'))
    // Préalables d'abord, **après** le contrôle des rôles des commandes de la consigne : aucun portefeuille n'est créé si une commande sera refusée.
    let faits = { bilan: [] as BilanEtape[], erreur: null as BilanEtape['erreur'] }
    if (p.prealables.length > 0) {
      faits = premierRefus(deps, commandesDeMasse(p)) !== undefined
        ? { bilan: p.prealables.map((): BilanEtape => ({ commande: 'creerPortefeuille', statut: 'non_tentee', erreur: null })), erreur: REFUS_ROLE }
        : await executerPrealables(prealables, p.prealables)
    }
    if (faits.erreur !== null) {
      const erreur = faits.erreur
      const r = await majConversation(deps, utilisateur, id, (c) => {
        const courante = trouver(c, p.id) ?? p
        const lignes = (courante.masse?.lignes ?? []).map((l) => (l.issue === 'modifiee' ? { ...l, bilan: { statut: 'non_tentee' as const, etapes: [], erreur: null } } : l))
        return ok(remplacer(c, { ...courante, statut: 'echec', erreur, masse: courante.masse === null ? null : { ...courante.masse, lignes, bilan: bilanDeMasse(lignes) } }))
      })
      if (!r.ok) return r
      journaliserConfirmation(deps, canal, 'echec', 0, faits.bilan.length)
      const ratee = trouver(r.valeur, p.id)
      return ratee === undefined ? err({ code: 'objet_introuvable', id: p.id }) : ok(vueProposition(ratee))
    }
    return appliquer(deps, casTraces, utilisateur, id, p, canal, faits.bilan.length)
  }

/**
 * Reprend une masse interrompue, arrêtée ou orpheline (« Reprendre », 30 minutes, mêmes cibles, mêmes lignes non tentées) : nouveau jeton **non nécessaire**, l'utilisateur est le même.
 * La proposition repasse `en_cours` sous le verrou (un second clic est refusé) ; les lignes déjà traitées gardent leur bilan, les autres sont tentées sur les
 * valeurs cibles de l'aperçu : rien n'est recalculé, un « +10 % » ne s'applique jamais deux fois. Les préalables sont déjà faits.
 */
export const reprendreMasse =
  (deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie) =>
  async (entree: { conversation: string; proposition: string }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'reprendreMasse', entree.conversation)
    if (!acces.ok) return acces
    const id = ConvId.safeParse(entree.conversation)
    if (!id.success) return err(validation('conversation', 'id_invalide'))
    const utilisateur = acces.valeur.id
    let reprise: Proposition | undefined
    const r1 = await majConversation(deps, utilisateur, id.data, (c) => {
      const p = trouver(c, entree.proposition)
      if (p === undefined) return err({ code: 'objet_introuvable', id: entree.proposition })
      if (p.masse === null) return err(validation('proposition', 'proposition_incoherente'))
      const maintenant = Date.parse(deps.horloge.maintenant())
      // Reprenable : une application interrompue ou arrêtée dans les 30 minutes, ou une application orpheline (`en_cours` sans progrès depuis `MASSE_SANS_PROGRES_MIN`).
      const repriseDeLArret = p.statut === 'echec' && (p.erreur?.code === 'masse_interrompue' || p.erreur?.code === 'masse_arretee') && Date.parse(p.expireLe) > maintenant
      const orpheline = p.statut === 'en_cours' && maintenant - Date.parse(p.masse.progresLe ?? p.creeLe) >= MASSE_SANS_PROGRES_MIN * 60_000
      if (!repriseDeLArret && !orpheline) return err(dejaFait(p))
      reprise = { ...p, statut: 'en_cours', erreur: null, masse: { ...p.masse, arretDemande: false } }
      return ok(remplacer(c, reprise))
    })
    if (!r1.ok) return r1
    if (reprise === undefined) return err(validation('proposition', 'indisponible'))
    return appliquer(deps, casTraces, utilisateur, id.data, reprise, 'bouton', 0)
  }

/**
 * Demande l'arrêt d'une application en cours (« Arrêter ») : même utilisateur, même conversation. Seule une masse `en_cours` s'arrête (sinon `etat_incompatible`) ;
 * l'exécution le voit à la fin du paquet en cours (`executerMasse`) : les lignes faites restent faites, les autres sont `non_tentee`, l'état devient `echec`
 * avec `masse_arretee` (reprise 30 minutes, comme une interruption). Un second clic ne change rien.
 */
export const arreterMasse =
  (deps: DepsChat) =>
  async (entree: { conversation: string; proposition: string }): Promise<Result<PropositionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'arreterMasse', entree.conversation)
    if (!acces.ok) return acces
    const id = ConvId.safeParse(entree.conversation)
    if (!id.success) return err(validation('conversation', 'id_invalide'))
    const r = await majConversation(deps, acces.valeur.id, id.data, (c) => {
      const p = trouver(c, entree.proposition)
      if (p === undefined) return err({ code: 'objet_introuvable', id: entree.proposition })
      if (p.masse === null) return err(validation('proposition', 'proposition_incoherente'))
      if (p.statut !== 'en_cours') return err(dejaFait(p))
      return ok(remplacer(c, { ...p, masse: { ...p.masse, arretDemande: true } }))
    })
    if (!r.ok) return r
    const arretee = trouver(r.valeur, entree.proposition)
    return arretee === undefined ? err({ code: 'objet_introuvable', id: entree.proposition }) : ok(vueProposition(arretee))
  }
