import { estActif,
  liensBloquantSuppression, avecCompletude, calendrierDe, err, etatsApplication, etatsInitiative, etatsSeance, estOrpheline, maturiteChiffrageRevues, objetVisible, ok, objetCible, reponsesDeduites, tailleDepuisCharge,
  type CalendrierInitiative, type Exercice, type Initiative, type MaturiteChiffrage, type TailleMacro, type CapId, type Capacite, type Lien, type LienGerable, type LienEntrant, type Objet, type ObjetId, type Result } from '@cadre/domaine'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import type { Utilisateur } from '../ports/identite.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { avecStatutsAtteignables, statutsAtteignablesPour, type ResumeModifiable } from '../commandes/changer-statut.ts'
import { liensGerablesPour } from '../commandes/gerer-lien.ts'
import { budgetActif, capaciteActive, champsSansBudgetInactive, champsSansCapaciteInactive, extensionsActives, initiativeSansBudget } from '../extensions.ts'
import { champsModifiablesPour } from '../commandes/modifier-objet.ts'
import { peutModifierPriorisation } from '../commandes/priorite.ts'
import { autoriser } from '../securite/autoriser.ts'
import { voitArchivee } from './visibilite-idees.ts'
import { resume, tous, tousVisibles, type DepsRequete } from './commun.ts'
import { lectureMontants } from './budget-initiative.ts'
import { exerciceCalcul } from './tjm-exercice.ts'
import { finSupportDe, type FinSupportLigne } from './fin-support.ts'
import { auteursCites, idsAnnuaireDes, nomsDes, type NomsAffiches } from './noms.ts'
import { alertesLiensDeprecies, contexteEnjeux, type AlerteLienDeprecie } from './depreciation-enjeux.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'

type AppTouchee = Extract<Objet, { type: 'application' }>

export type DepsFiche = DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

/** Une capacité vue depuis la fiche d'une autre : de quoi la nommer et y mener. */
export type ResumeCapacite = { id: CapId; titre: string; niveau: Capacite['niveau']; statut: Capacite['statut'] }

/** Place d'une capacité dans l'arborescence POS : ses ancêtres (de la zone au parent direct) et ses enfants directs. */
export type HierarchieCapacite = {
  ancetres: readonly ResumeCapacite[]
  enfants: readonly ResumeCapacite[]
  /** Capacité hors zone sans parent (état dérivé, `estOrpheline` du domaine) : le front la lit, il ne la déduit pas. */
  orpheline: boolean
}

const resumeCapacite = (c: Capacite): ResumeCapacite => ({ id: c.id, titre: c.titre, niveau: c.niveau, statut: c.statut })

export type Fiche = {
  objet: Objet
  /** Liens déclarés par l'objet, avec un résumé de leur cible (`null` si elle n'existe plus). */
  sortants: readonly { lien: Lien; cible: ResumeModifiable | null; criticite?: AppTouchee['criticite'] | undefined; time?: AppTouchee['time'] | undefined }[]
  /** Liens déclarés par d'autres objets vers celui-ci (sens inverse, déduit de l'index). */
  entrants: readonly { source: ResumeModifiable; lien: LienEntrant['lien'] }[]
  /** Champs que **cet utilisateur** peut modifier **dans l'état actuel** de l'objet (vide : lecture seule) ; contient `'priorite'` pour une initiative dont il peut changer la priorité (UX-E12-L4). Le serveur revalide à l'écriture. */
  modifiable: readonly string[]
  /** Liens que **cet utilisateur** peut ajouter ou retirer **dans l'état actuel** (type de lien et types de cibles) ; vide : listes en lecture seule. */
  liensGerables: readonly LienGerable[]
  /** Statuts que **cet utilisateur** peut choisir d'un clic sur le statut (vide : pas de menu). Le serveur revalide la transition et la cohérence. */
  statutsAtteignables: readonly string[]
  /** Place dans l'arborescence POS, pour une capacité seulement (`null` pour les autres types). */
  hierarchie: HierarchieCapacite | null
  /** Empreinte du contenu, à renvoyer à `ModifierObjet` pour détecter une modification concurrente. */
  empreinte: string
  /** Noms (et directions) des personnes citées par la fiche : auteurs des commentaires, des pièces jointes, validation, trace et clôture des tâches d'une décision, validations d'une évaluation. Un identifiant inconnu est absent. */
  noms: NomsAffiches
  /** Initiative seulement (UX-E20-F08, LLD fiche-initiative-serveur § 2.1) : début, durée, fin calculée, provisoire, fin des lots. `null` pour un autre type. */
  calendrier: CalendrierInitiative | null
  /** Initiative seulement (§ 2.3) : valeurs déduites du budget de l'exercice par défaut ; vide sans Budget ou sans exercice ; `taille` seulement avec Capacité. */
  calcules: CalculesInitiative | null
  /** Initiative seulement : indicative, macro ou ferme (`maturiteChiffrage`, fonction de domaine). */
  maturiteChiffrage: MaturiteChiffrage | null
  /** Initiative seulement (§ 2.5, S9) : réponses de qualification déduites de la fiche (sponsor, code de la catégorie), non stockées. */
  qualificationDeduite: { sponsor?: string | undefined; nature?: string | undefined } | null
  /**
   * Application seulement : fin de support calculée à la date du jour, **la seule date de fin de support de l'application** (même calcul que la liste :
   * version de technologie la plus proche, sinon repli sur l'année saisie). L'année `finSupport` de l'objet n'est qu'une note saisie. `null` sans aucune date.
   */
  finDeSupport: FinSupportLigne | null
  /** UX-E32 : état de chaque champ suivi (calculé, proposé, saisi), calculé par le serveur ; le front ne le déduit plus. Initiative : `qualification` ; application : avis et critères ; séance : compte rendu. */
  etats: Record<string, unknown> | null
  /** UX-E42 : liens de l'objet (actif) vers un enjeu déprécié, « à remplacer ou retirer » ; non bloquant. Vide sinon. */
  alertesLiens: readonly AlerteLienDeprecie[]
  /** Règle seulement (rejeu 19/12, B3) : les applications qui la notent, avec leur verdict (les verdicts ne sont pas des liens). `null` pour un autre type. */
  notations: readonly { application: string; titre: string; niveau: string }[] | null
  /** UX-E42, enjeu seulement : gestes permis à cet utilisateur dans l'état de l'enjeu (la commande revalide). `null` pour un autre type. */
  gestesEnjeu: { deprecier: boolean; retablir: boolean; supprimer: boolean } | null
  /** UX-E42-F06, enjeu déprécié seulement : données de l'état (date, auteur dont le nom est dans `noms`, motif) pour le bandeau de la fiche. `null` sinon. */
  depreciation: { le: string; par: string; motif: string } | null
}

const permis = (u: Utilisateur, action: Action): boolean => u.roles.some((r) => (PERMISSIONS[action] as readonly string[]).includes(r))

/** Gestes de dépréciation d'un enjeu (RG-DEP-01, 02, 11) : déprécier s'il est actif, rétablir s'il est déprécié, supprimer s'il n'est rattaché à rien. */
const gestesEnjeuDe = (objet: Objet, u: Utilisateur, entrants: Fiche['entrants'] | readonly { source: { id: string }; lien: { type: string } }[]): Fiche['gestesEnjeu'] => {
  if (objet.type !== 'enjeu') return null
  const bloquants = liensBloquantSuppression(objet, entrants.map((e) => ({ type: e.lien.type, id: e.source.id })))
  return {
    deprecier: estActif(objet) && permis(u, 'deprecierEnjeu'),
    retablir: !estActif(objet) && permis(u, 'retablirEnjeu'),
    supprimer: bloquants.length === 0 && permis(u, 'supprimerEnjeu'),
  }
}

export type CalculesInitiative = { chargeInterneJh?: number | undefined; chargeTransverseJh?: number | undefined; coutDemande?: number | undefined; taille?: TailleMacro | undefined; accompagnementPct?: number | undefined }

/** Identifiants de personne que la fiche montre (déjà lisibles : ils viennent de l'objet que l'appelant a le droit de lire). */
const personnesDeLaFiche = (objet: Objet): readonly (string | null)[] => [
  // Tout auteur cité par l'objet (créé et modifié par, tâches, adéquation, adhérences…) : le front en affiche le nom (LLD annuaire-partout-suite § 2.1).
  ...auteursCites(objet),
  ...objet.commentaires.map((c) => c.auteur),
  // Initiative : qui a validé la complexité, qui a créé et modifié la fiche (UX-E20-F08, S10).
  ...(objet.type === 'initiative' ? [objet.complexiteValidePar, objet.creePar, objet.modifiePar] : []),
  ...objet.piecesJointes.map((p) => p.ajoutePar),
  ...(objet.type === 'decision' ? [objet.validePar, ...objet.trace.map((e) => e.auteur), ...objet.taches.map((t) => t.cloturePar)] : []),
  // Personnes désignées par l'annuaire (porteur, responsable) : leur nom suit l'annuaire (LLD annuaire-partout § 4).
  ...idsAnnuaireDes(
    objet.type === 'initiative' || objet.type === 'enjeu' ? [objet.porteur]
      : objet.type === 'nc' ? [objet.responsable]
        : objet.type === 'capacite' ? [objet.responsableMetier]
          : objet.type === 'instance' ? [...objet.membres, ...objet.actions.map((a) => a.responsable)]
            : objet.type === 'application' ? [objet.responsableMetier, objet.responsableIt]
              : objet.type === 'decision' ? [objet.decideur, ...objet.taches.map((t) => t.responsable)]
                : [],
  ),
]

/** Applications visibles qui portent un verdict sur la règle (B3) : lecture des verdicts, triée par identifiant. */
const notationsDeLaRegle = async (deps: DepsRequete, regle: string): Promise<{ application: string; titre: string; niveau: string }[]> =>
  (await tousVisibles(deps, 'application')).flatMap((a) => {
    const v = a.conformite.verdicts.find((x) => x.regle === regle)
    return v === undefined ? [] : [{ application: a.id, titre: a.titre, niveau: v.niveau }]
  }).toSorted((a, b) => a.application.localeCompare(b.application))

/** Exercice que la fiche lit par défaut : le plus récent ouvert, à défaut le plus récent. */
const exerciceParDefaut = async (deps: DepsRequete): Promise<Exercice | undefined> => {
  const exercices = [...(await tousVisibles(deps, 'exercice'))].sort((a, b) => b.annee - a.annee)
  return exercices.find((e) => e.statut !== 'clos') ?? exercices[0]
}

/** Valeurs calculées de l'initiative (§ 2.3) : vides sans extension Budget ou sans exercice ; la taille se déduit de la charge avec l'extension Capacité. */
const calculesDe = async (deps: DepsFiche, i: Initiative, utilisateur: Utilisateur): Promise<CalculesInitiative> => {
  if (!budgetActif(deps)) return {}
  const exercice = await exerciceParDefaut(deps)
  if (exercice === undefined) return {}
  const { complements, montants } = lectureMontants(deps, i, await exerciceCalcul(deps, exercice), utilisateur)
  const chargeInterneJh = complements.chargeInterne.jh
  const tailles = capaciteActive(deps) ? (await deps.portefeuilles?.lire())?.parametrage.parametresCaf.taillesJh : undefined
  const taille = tailles === undefined ? null : tailleDepuisCharge(chargeInterneJh, tailles)
  // Charge transverse (porte B, « Charge transverse estimée ») : somme des fonctions servies par la lecture des montants, pas la charge interne.
  const chargeTransverseJh = complements.transverses.reduce((s, x) => s + x.jh, 0)
  return { chargeInterneJh, chargeTransverseJh, coutDemande: montants.coutTotalDemande, accompagnementPct: complements.accompagnementPct, ...(taille === null ? {} : { taille }) }
}

/** UX-E12-L4 (RG-RPR-04) : la priorité (P1 à P3) s'ajoute aux champs modifiables d'une initiative quand `definirPriorite` est permise, avec ou sans Budget. */
const modifiableAvecPriorite = (objet: Objet, utilisateur: Utilisateur, champs: readonly string[]): readonly string[] =>
  objet.type === 'initiative' && peutModifierPriorisation(objet, utilisateur, 'definirPriorite') && !champs.includes('priorite') ? [...champs, 'priorite'] : champs

/** Ancêtres (remontés par `parent`, bornés contre un cycle de fichiers corrompus) et enfants directs, par ID. */
const hierarchieDe = async (deps: DepsRequete, capacite: Capacite): Promise<HierarchieCapacite> => {
  const ancetres: ResumeCapacite[] = []
  let courant = capacite.parent
  while (courant !== null && ancetres.length < 4) {
    const lu = await deps.index.lire(courant)
    if (lu?.type !== 'capacite') break
    ancetres.unshift(resumeCapacite(lu))
    courant = lu.parent
  }
  const enfants = (await tous(deps.index, 'capacite')).filter((c) => c.parent === capacite.id).sort((a, b) => a.id.localeCompare(b.id)).map(resumeCapacite)
  return { ancetres, enfants, orpheline: estOrpheline(capacite) }
}

type Visibilite = (o: Objet) => boolean

const voisinsSortants = async (deps: DepsRequete, objet: Objet, utilisateur: Utilisateur, visible: Visibilite): Promise<Fiche['sortants']> => {
  const sortants: { lien: Lien; cible: ResumeModifiable | null; criticite?: AppTouchee['criticite'] | undefined; time?: AppTouchee['time'] | undefined }[] = []
  for (const lien of objet.liens) {
    const visee = objetCible(lien)
    const cible = visee === null ? undefined : await deps.index.lire(visee)
    if (cible !== undefined && !visible(cible)) continue
    // Application touchée : criticité et classement TIME lus dans l'index, mêmes droits que le lien (UX-E20-F08, S11).
    const touchee = objet.type === 'initiative' && lien.type === 'touche' && cible?.type === 'application' ? { criticite: cible.criticite, time: cible.time } : {}
    sortants.push({ lien, cible: cible === undefined ? null : avecStatutsAtteignables(resume(cible), utilisateur), ...touchee })
  }
  return sortants
}

const voisinsEntrants = async (deps: DepsRequete, id: ObjetId, utilisateur: Utilisateur, visible: Visibilite): Promise<Fiche['entrants']> => {
  const entrants: { source: ResumeModifiable; lien: Lien }[] = []
  for (const e of await deps.index.liensEntrants(id)) {
    const source = await deps.index.lire(e.source)
    if (source !== undefined && visible(source)) entrants.push({ source: avecStatutsAtteignables(resume(source), utilisateur), lien: e.lien })
  }
  return entrants
}

/**
 * Objet et voisins directs. Les sections affichées (quels liens, quel ordre, quels libellés) relèvent de la
 * configuration d'affichage, appliquée par le client : la requête rend tous les voisins.
 */
export const lireFiche =
  (deps: DepsFiche) =>
  async (entree: { id: ObjetId }): Promise<Result<Fiche, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireFiche', entree.id)
    if (!acces.ok) return acces
    const objet = await deps.index.lire(entree.id)
    if (objet === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    // Extension inactive : l'objet réservé à une extension (exercice, décision d'arbitrage budgétaire…) n'existe pas, et l'initiative ne porte aucune clé budget (aucune trace).
    const extensions = extensionsActives(deps)
    const visibleAvecExtensions = (o: Objet): boolean => objetVisible(o as { type: string; typeDecision?: string; typeInstance?: string }, extensions)
    if (!visibleAvecExtensions(objet)) return err({ code: 'objet_introuvable', id: entree.id })
    // Idée archivée : introuvable pour qui n'est ni l'architecte ni le demandeur (LLD idéation § 5 bis.1).
    if (objet.type === 'idee' && objet.statut === 'archivee' && !voitArchivee(acces.valeur, objet)) return err({ code: 'objet_introuvable', id: entree.id })
    const sortants = await voisinsSortants(deps, objet, acces.valeur, visibleAvecExtensions)
    const entrants = await voisinsEntrants(deps, entree.id, acces.valeur, visibleAvecExtensions)
    const hierarchie = objet.type === 'capacite' ? await hierarchieDe(deps, objet) : null
    const empreinte = empreinteObjet(objet)
    const initiative = objet.type === 'initiative' ? objet : null
    const sansBudget = initiative !== null && !budgetActif(deps) ? initiativeSansBudget(initiative) : initiative
    // La complétude compte les réponses validées et les réponses déduites non remplacées (Q4).
    const visible: Objet = sansBudget === null ? objet : avecCompletude(sansBudget)
    return ok({ objet: visible, sortants, entrants, modifiable: modifiableAvecPriorite(objet, acces.valeur, champsSansBudgetInactive(deps, champsSansCapaciteInactive(deps, champsModifiablesPour(objet, acces.valeur)))), liensGerables: liensGerablesPour(objet, acces.valeur), statutsAtteignables: statutsAtteignablesPour(objet, acces.valeur), hierarchie, empreinte, noms: await nomsDes(deps, personnesDeLaFiche(objet)),
      calendrier: initiative === null ? null : calendrierDe(initiative),
      calcules: initiative === null ? null : await calculesDe(deps, initiative, acces.valeur),
      maturiteChiffrage: initiative === null ? null : maturiteChiffrageRevues(initiative),
      qualificationDeduite: initiative === null ? null : reponsesDeduites(initiative),
      finDeSupport: objet.type === 'application' ? finSupportDe(objet, await tous(deps.index, 'technologie'), deps.horloge.aujourdhui()) : null,
      alertesLiens: await (async () => { const c = await contexteEnjeux(deps); return alertesLiensDeprecies(objet, c.enjeux, c.codes) })(),
      notations: objet.type === 'regle' ? await notationsDeLaRegle(deps, objet.id) : null,
      depreciation: objet.type === 'enjeu' && !estActif(objet) && objet.depreciation ? { le: objet.depreciation.le, par: objet.depreciation.par, motif: objet.depreciation.motif } : null,
      gestesEnjeu: objet.type === 'enjeu' ? gestesEnjeuDe(objet, acces.valeur, (await deps.index.liensEntrants(objet.id)).map((e) => ({ source: { id: e.source as string }, lien: { type: e.lien.type } }))) : null,
      etats: initiative !== null ? { qualification: etatsInitiative(initiative) } : objet.type === 'application' ? etatsApplication(objet) : objet.type === 'instance' ? etatsSeance(objet, null) : null,
    })
  }
