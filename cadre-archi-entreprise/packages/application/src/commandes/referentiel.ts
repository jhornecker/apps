import { numeroFinal,
  erreurParent,
  MAX_STRATEGIQUES_DEFAUT,
  err,
  ok,
  typeDepuisId,
  verifierTransition,
  type Application,
  type Capacite,
  type CapId,
  type AppId,
  type Enjeu,
  type EnjId,
  type Gap,
  type Regle,
  type RegId,
  type Result,
  type PersonneDesignee,
} from '@cadre/domaine'
import { charger, creer, creerAvecId, enEcriture, enregistrer, preparer, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepotObjets } from '../ports/depot-objets.ts'

/**
 * Garde les champs de la liste blanche qui sont fournis : « non fourni » ne veut jamais dire « effacer », et un appelant
 * ne pose ni `version`, ni `origine`, ni `liens`, ni auteur par ce chemin.
 */
const fournis = <T extends object>(champs: T, autorises: readonly string[]): Partial<T> =>
  Object.fromEntries(Object.entries(champs).filter(([cle, v]) => v !== undefined && autorises.includes(cle))) as Partial<T>

const CHAMPS_REGLE = ['statut', 'titre', 'niveau', 'force', 'verification', 'critere', 'applicabilite', 'source', 'corps'] as const
const CHAMPS_APPLICATION = [
  'titre', 'statut', 'domaine', 'responsableMetier', 'responsableIt', 'nature', 'editeur', 'version', 'stack', 'hebergement', 'finSupport',
  'time', 'timeJustification', 'criticite', 'adequationFonctionnelle', 'santeTechnique', 'corps',
] as const

/** Code d'ID de chaque famille de règles : `REG-DON-01`. */
export const CODE_FAMILLE = { donnees: 'DON', integration: 'INT', build: 'BLD', saas: 'SAAS', code: 'COD', securite: 'SEC' } as const satisfies Record<Regle['famille'], string>

/** Prochain ID d'une règle : `REG-<code famille>-NN`, numéro suivant le plus grand de la famille. */
export const prochainIdRegle = async (depot: DepotObjets, famille: Regle['famille']): Promise<string> => {
  let max = 0
  for (const r of await depot.lister('regle')) if (r.type === 'regle' && r.famille === famille) max = Math.max(max, numeroFinal(r.id))
  return `REG-${CODE_FAMILLE[famille]}-${String(max + 1).padStart(2, '0')}`
}

export type ChampsRegle = {
  titre: string
  niveau: Regle['niveau']
  force: Regle['force']
  verification: Regle['verification']
  critere: string
  applicabilite?: readonly string[] | undefined
  source?: string | null | undefined
  corps?: string | undefined
}

export type EntreeCreerRegle = ChampsRegle & { famille: Regle['famille']; statut?: 'brouillon' | 'active' | undefined }

/** Crée une règle directement (origine architecte, version 1) ; active par défaut. */
export const creerRegle =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerRegle): Promise<Result<Regle, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerRegle')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const id = await prochainIdRegle(deps.depot, entree.famille)
      const ecrit = await creerAvecId(
        deps,
        id,
        {
          id, type: 'regle', statut: entree.statut ?? 'active', famille: entree.famille, niveau: entree.niveau, force: entree.force,
          verification: entree.verification, critere: entree.critere, applicabilite: entree.applicabilite ?? [], source: entree.source ?? null,
          origine: 'architecte', version: 1, titre: entree.titre, corps: entree.corps ?? '', creeLe: deps.horloge.aujourdhui(), creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Regle) : ecrit
    })
  }

export type EntreeModifierRegle = { id: RegId; statut?: Regle['statut'] | undefined } & Partial<{ [K in keyof ChampsRegle]: ChampsRegle[K] | undefined }>

/**
 * Modifie une règle directement (architecte) : la version augmente et l'origine redevient « architecte » si quelque
 * chose change (un changement de statut en est un) ; sans changement, rien n'est écrit, pas même une version d'historique. Une règle retirée ne se modifie plus. La version écrite par un ADR
 * accepté est posée à la décision (`deciderAdr`).
 */
export const modifierRegle =
  (deps: DepsEcriture) =>
  async (entree: EntreeModifierRegle): Promise<Result<Regle, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierRegle', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const { id, ...champs } = entree
    const modifs = fournis(champs, CHAMPS_REGLE)
    if (Object.keys(modifs).length === 0) return err(validation('', 'aucun_champ'))
    return enEcriture(async () => {
      const lue = await charger(deps.depot, id, 'regle')
      if (!lue.ok) return lue
      const regle = lue.valeur
      if (regle.statut === 'retiree') return err({ code: 'etat_incompatible', id: regle.id, statut: regle.statut })
      if (modifs.statut !== undefined) {
        const passage = verifierTransition('regle', regle.statut, modifs.statut)
        if (!passage.ok) return passage
      }
      // Comparaison après normalisation par le schéma (espaces de bord…) : seul un vrai changement fait une version.
      const sansChangement = await preparer(deps, { ...regle, ...modifs }, auteur)
      if (!sansChangement.ok) return sansChangement
      const stable = (o: object) => JSON.stringify({ ...o, modifieLe: '', modifiePar: '' })
      if (stable(sansChangement.valeur) === stable(regle)) return ok(regle)
      const ecrit = await enregistrer(deps, { ...regle, ...modifs, version: regle.version + 1, origine: 'architecte' }, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Regle) : ecrit
    })
  }

export type EntreeCreerGap = {
  titre: string
  priorite: Gap['priorite']
  etatActuel: string
  etatCible: string
  /** Échéance facultative (LLD enjeux-okr, Q1). */
  echeance?: string | null | undefined
  enjeu?: EnjId | undefined
  applications?: readonly AppId[] | undefined
  corps?: string | undefined
}

/** Crée un gap ouvert, lié à son enjeu (`sert`) et aux applications concernées (`porte_sur`). */
export const creerGap =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerGap): Promise<Result<Gap, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerGap')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const ecrit = await creer(
      deps,
      'gap',
      (id) => ({
        id, type: 'gap', statut: 'ouvert', titre: entree.titre, priorite: entree.priorite, etatActuel: entree.etatActuel, etatCible: entree.etatCible,
        echeance: entree.echeance ?? null,
        corps: entree.corps ?? '',
        liens: [
          ...(entree.enjeu === undefined ? [] : [{ type: 'sert', cible: entree.enjeu }]),
          ...(entree.applications ?? []).map((cible) => ({ type: 'porte_sur', cible })),
        ],
        creeLe: deps.horloge.aujourdhui(), creePar: auteur,
      }),
      auteur,
    )
    return ecrit.ok ? ok(ecrit.valeur as Gap) : ecrit
  }

/** RG-ENJ-01 : refuse un nouvel enjeu stratégique quand le plafond du client (non dépréciés, UX-E42) est atteint. Création directe et import. */
export const plafondStrategiques = async (deps: DepsEcriture): Promise<Result<null, ErreurCommande>> => {
  const max = (await deps.parametrageEnjeux?.lire())?.parametrage.maxStrategiques ?? MAX_STRATEGIQUES_DEFAUT
  const actifs = (await deps.depot.lister('enjeu')).filter((o) => o.type === 'enjeu' && o.niveau === 'strategique' && o.depreciation === null)
  return actifs.length >= max ? err({ code: 'maximum_strategiques_atteint', max }) : ok(null)
}

export type EntreeCreerEnjeu = {
  titre: string
  origine?: Enjeu['origine'] | undefined
  /** `strategique` : validé d'emblée, origine SDSI, plafonné par le paramétrage (RG-ENJ-01, 05). Défaut : `operationnel`. */
  niveau?: Enjeu['niveau'] | undefined
  /** Enjeu stratégique auquel répond un enjeu opérationnel (lien `repond_a`). */
  strategique?: EnjId | undefined
  porteur?: PersonneDesignee | undefined
  horizon?: number | undefined
  corps?: string | undefined
}

/**
 * Crée un enjeu. Opérationnel : validé d'emblée s'il vient du SDSI, proposé s'il est remonté par une initiative ; rattaché à un stratégique
 * si demandé. Stratégique : toujours validé et d'origine SDSI, refusé au-delà du plafond du client (`maximum_strategiques_atteint`).
 */
export const creerEnjeu =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerEnjeu): Promise<Result<Enjeu, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerEnjeu')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const niveau = entree.niveau ?? 'operationnel'
    const strategique = niveau === 'strategique'
    if (strategique && entree.strategique !== undefined) return err(validation('strategique', 'repond_a_hors_strategique'))
    // M1 (test H4) : un horizon dans le passé est refusé avec sa règle, jamais un refus sans cause.
    if (entree.horizon !== undefined && entree.horizon < Number(deps.horloge.aujourdhui().slice(0, 4))) return err(validation('horizon', 'horizon_passe'))
    const origine = strategique ? 'sdsi' : (entree.origine ?? 'sdsi')
    // Le plafond est lu avant la création (`creer` prend déjà le verrou d'écriture, non réentrant).
    if (strategique) {
      const plafond = await plafondStrategiques(deps)
      if (!plafond.ok) return plafond
    }
    const ecrit = await creer(
      deps,
      'enjeu',
      (id) => ({
        id, type: 'enjeu', niveau, statut: origine === 'sdsi' ? 'valide' : 'propose', origine, titre: entree.titre,
        porteur: entree.porteur ?? null, horizon: entree.horizon ?? null, corps: entree.corps ?? '',
        liens: entree.strategique === undefined ? [] : [{ type: 'repond_a', cible: entree.strategique }],
        creeLe: deps.horloge.aujourdhui(), creePar: auteur,
      }),
      auteur,
    )
    return ecrit.ok ? ok(ecrit.valeur as Enjeu) : ecrit
  }

/** Champs d'une application que la commande peut poser ; l'ID, les liens et les dates sont gérés par le système. */
export type ChampsApplication = {
  titre?: string | undefined
  statut?: Application['statut'] | undefined
  domaine?: string | null | undefined
  responsableMetier?: PersonneDesignee | null | undefined
  responsableIt?: PersonneDesignee | null | undefined
  nature?: Application['nature'] | undefined
  editeur?: string | null | undefined
  version?: string | null | undefined
  stack?: readonly string[] | undefined
  hebergement?: Application['hebergement'] | undefined
  finSupport?: number | null | undefined
  /** Classement TIME : simple champ au MVP. */
  time?: Application['time'] | undefined
  timeJustification?: string | null | undefined
  criticite?: Application['criticite'] | undefined
  adequationFonctionnelle?: number | null | undefined
  santeTechnique?: number | null | undefined
  corps?: string | undefined
}

/**
 * Met à jour une application, ou la crée si l'ID n'existe pas encore (les champs obligatoires doivent alors être fournis :
 * titre, statut, nature, hébergement, criticité). Un champ non fourni reste inchangé ; `null` efface un champ facultatif.
 * Les notes ne se posent ici qu'à la création (mode `manuelle` implicite) ; ensuite, par `retenirNotes` (UX-E10-F02).
 */
export const mettreAJourApplication =
  (deps: DepsEcriture) =>
  async (entree: { id: AppId } & ChampsApplication): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'mettreAJourApplication', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const { id, ...champs } = entree
    const modifs = fournis(champs, CHAMPS_APPLICATION)
    return enEcriture(async () => {
      const existante = await deps.depot.lire(id)
      if (!existante.ok) {
        if (existante.erreur.code !== 'objet_introuvable') return existante
        const cree = await creerAvecId(deps, id, { ...modifs, id, type: 'application', creeLe: deps.horloge.aujourdhui(), creePar: auteur }, auteur)
        return cree.ok ? ok(cree.valeur as Application) : cree
      }
      const app = await charger(deps.depot, id, 'application')
      if (!app.ok) return app
      // UX-E10-F02 (RG-NRE-12) : une note d'une application existante passe par `retenirNotes`, qui garde son mode et son motif.
      for (const note of ['santeTechnique', 'adequationFonctionnelle'] as const) if (modifs[note] !== undefined) return err(validation(note, 'modifier_par_retenir_notes'))
      if (modifs.statut !== undefined) {
        const passage = verifierTransition('application', app.valeur.statut, modifs.statut)
        if (!passage.ok) return passage
      }
      const ecrit = await enregistrer(deps, { ...app.valeur, ...modifs }, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
    })
  }

export type EntreeCreerCapacite = {
  titre: string
  niveau: Capacite['niveau']
  /** Obligatoire pour un quartier, un îlot et une capacité métier (le niveau juste au-dessus), interdit pour une zone. */
  parent?: CapId | undefined
  responsableMetier?: PersonneDesignee | undefined
  maturiteActuelle?: number | undefined
  maturiteCible?: number | undefined
  criticite?: Capacite['criticite'] | undefined
  corps?: string | undefined
}

/** Crée une capacité active ; l'arborescence (zone › quartier › îlot › capacité métier) est vérifiée contre son parent. */
export const creerCapacite =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerCapacite): Promise<Result<Capacite, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerCapacite')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      let parent: Pick<Capacite, 'id' | 'niveau' | 'statut'> | null = null
      if (entree.parent !== undefined) {
        if (typeDepuisId(entree.parent) !== 'capacite') return err(validation('parent', 'parent_niveau'))
        const lu = await charger(deps.depot, entree.parent, 'capacite')
        if (!lu.ok) return lu
        parent = lu.valeur
      }
      const erreur = erreurParent(entree.niveau, parent)
      if (erreur !== null) return err(erreur)
      // `creer` prend lui-même le verrou d'écriture (pas de réentrance) : on dérive l'ID ici, dans l'exclusivité déjà prise.
      const id = await prochainId(deps.depot, 'capacite')
      const ecrit = await creerAvecId(
        deps,
        id,
        {
          id, type: 'capacite', statut: 'active', niveau: entree.niveau, parent: entree.parent ?? null, titre: entree.titre,
          responsableMetier: entree.responsableMetier ?? null, maturiteActuelle: entree.maturiteActuelle ?? null,
          maturiteCible: entree.maturiteCible ?? null, criticite: entree.criticite ?? null, corps: entree.corps ?? '',
          creeLe: deps.horloge.aujourdhui(), creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Capacite) : ecrit
    })
  }

export type EntreeCreerApplication = ChampsApplication & {
  titre: string
  nature: Application['nature']
  hebergement: Application['hebergement']
  criticite: NonNullable<Application['criticite']>
  /** `actuelle` par défaut ; `cible` pour une application visée. */
  statut?: 'actuelle' | 'cible' | undefined
  /** Nombre d'utilisateurs, saisi à la création (le poids de la notation) ; absent : rien n'est posé. */
  utilisateurs?: number | undefined
}

/** Crée une application sous le prochain ID libre (alloué par le code, jamais choisi par l'appelant). */
export const creerApplication =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerApplication): Promise<Result<Application, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerApplication')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const champs = fournis(entree, CHAMPS_APPLICATION)
    const utilisateurs = entree.utilisateurs === undefined ? {} : { nombreUtilisateurs: { valeur: entree.utilisateurs, provenance: 'saisi' as const, par: auteur, le: deps.horloge.aujourdhui() } }
    const ecrit = await creer(
      deps,
      'application',
      (id) => ({ ...champs, ...utilisateurs, statut: entree.statut ?? 'actuelle', id, type: 'application', creeLe: deps.horloge.aujourdhui(), creePar: auteur }),
      auteur,
    )
    return ecrit.ok ? ok(ecrit.valeur as Application) : ecrit
  }
