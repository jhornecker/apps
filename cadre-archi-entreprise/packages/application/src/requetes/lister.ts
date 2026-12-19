import { objetVisible, alertesValidation, cleTag, critereFinDeSupport, err, finCalendrier, finDeSupportApplication, idAnnuaireDesigne, nomPersonneDesignee, ok, PersonneDesignee, retardInitiative, valeursDeFamille, type DateIso, type EnjId, type StatutBudget, type Technologie, type LotIniId, type Objet, type RetardInitiative, type Result, type Trimestre, type TypeObjet } from '@cadre/domaine'
import type { Utilisateur } from '../ports/identite.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, extensionsActives, champsSansBudgetInactive, champsSansCapaciteInactive } from '../extensions.ts'
import { champsModifiablesPour } from '../commandes/modifier-objet.ts'
import { avecStatutsAtteignables, type ResumeModifiable } from '../commandes/changer-statut.ts'
import { autoriser } from '../securite/autoriser.ts'
import { voitArchivee } from './visibilite-idees.ts'
import { estType, resume, tous, tousVisibles, type DepsRequete } from './commun.ts'
import { nomsDesDesignees, type NomsAffiches } from './noms.ts'
import { finSupportDe, type FinSupportLigne } from './fin-support.ts'
import { parametrageValidation } from '../commandes/validation.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'

/** Colonnes de liste de chaque type (spec, Écrans) : seules ces clés peuvent servir de filtre. */
export const COLONNES_LISTE = {
  initiative: ['sponsor', 'categorie', 'classement', 'echeance', 'completude', 'portefeuille', 'origine', 'dateSouhaitee'],
  decision: ['typeDecision', 'decideur', 'typeInstance', 'portefeuille', 'dateDecision'],
  nc: ['gravite', 'source', 'responsable', 'echeance', 'regle', 'concerne'],
  regle: ['famille', 'niveau', 'force', 'verification', 'version', 'ncOuvertes'],
  gap: ['priorite'],
  capacite: ['niveau', 'parent', 'responsableMetier', 'criticite'],
  enjeu: ['niveau', 'origine', 'porteur', 'horizon'],
  application: ['domaine', 'time', 'criticite'],
  instance: ['typeInstance', 'organe', 'portefeuille', 'date'],
  exercice: ['annee', 'debutMois'],
  technologie: ['categorie', 'produitEndoflife'],
  idee: ['portefeuille'],
  donnee_maitre: ['domaine'],
} as const satisfies Record<TypeObjet, readonly string[]>

/** `modifiable` : champs que cet utilisateur peut modifier sur place (cellule de la liste), dans l'état actuel de l'objet. */
/** `tags` : les tags de l'objet, tels qu'écrits (LLD initiative-enjeu-tags : la liste les porte, plus d'appel de fiche par ligne). */
export type LigneListe = ResumeModifiable & { modifiable: readonly string[] } & {
  /** Valeurs des colonnes ; une personne désignée y est rendue par son nom affiché (texte, nom d'annuaire, repli sur l'identifiant) : filtres, tri et export la comparent ainsi. */
  extrait: Readonly<Record<string, string | number | null>>
  tags: readonly string[]
  /** Colonne de personne désignée par l'annuaire → identifiant d'annuaire (absente pour un texte libre) : l'édition sur place garde le lien. */
  designees: Readonly<Record<string, string>>
  /** Signaux calculés par le serveur, présents seulement quand la liste est demandée avec un `signal` (UX-E33) : le front les ignore. */
  signaux?: readonly SignalLigne[] | undefined
  /** Applications, quand la liste est demandée avec `signal=hors_support` ou `finSupportAvant` : fin de support (RG-TEC-07) et technologie qui la fixe. */
  finSupport?: FinSupportLigne | undefined
  /** NC : titre de la règle violée (`regle`) et de l'objet concerné (`concerne`), à côté de leur identifiant ; le front les ignore. */
  libelles?: Readonly<Record<string, string>> | undefined
}

/** Signal d'une ligne : `en_retard` dit pourquoi (échéance ou lot) et depuis quel trimestre ; le lot est nommé pour `lot_en_retard`. */
export type SignalLigne =
  | { readonly code: 'en_retard'; readonly motif: NonNullable<RetardInitiative['motif']>; readonly depuis: Trimestre; readonly lot?: LotIniId | undefined }
  | { readonly code: 'hors_support' }
  | { readonly code: 'porte_bloquee'; readonly motif: MotifPorteBloquee; readonly decision?: string | undefined }
  | { readonly code: 'sans_initiative_active' }

/**
 * « Bloquée à sa porte » (UX-E33, rejeu du 14 décembre) : la porte attend une décision ou un avis. Ajournée par sa dernière revue ; une décision
 * bloquante liée encore ouverte (brouillon ou soumise) ; ou la porte B préparée sans l'avis d'architecture exigé (alerte rouge RG-GAT-02).
 */
export type MotifPorteBloquee = 'ajournee' | 'decision_bloquante' | 'avis_manquant'
const STATUTS_DECISION_OUVERTS: ReadonlySet<string> = new Set(['brouillon', 'soumise'])

/** Signaux demandables à la liste (`GET /objects?signal=`). */
export const SIGNAUX_LISTE = ['en_retard', 'hors_support', 'porte_bloquee', 'sans_initiative_active'] as const
export type SignalListe = (typeof SIGNAUX_LISTE)[number]

/** Colonnes de liste qui portent une personne désignée (texte libre ou annuaire). */
const COLONNES_PERSONNE: ReadonlySet<string> = new Set(['porteur', 'responsable', 'responsableMetier', 'decideur'])
const personneDe = (o: Objet, cle: string): PersonneDesignee | null => {
  if (!COLONNES_PERSONNE.has(cle)) return null
  const v: unknown = (o as Record<string, unknown>)[cle]
  const lu = PersonneDesignee.safeParse(v)
  return lu.success ? lu.data : null
}
const personnesDe = (o: Objet): PersonneDesignee[] =>
  (COLONNES_LISTE[o.type] as readonly string[]).map((c) => personneDe(o, c)).filter((p): p is PersonneDesignee => p !== null)

export type EntreeListerObjets = {
  type: TypeObjet
  statut?: string | undefined
  /** Égalité sur une colonne de liste du type (ex. `categorie`, `domaine`). */
  filtres?: Readonly<Record<string, string>> | undefined
  /** Initiatives et gaps liés à cet enjeu (un gap le sert ; une initiative le sert en direct ou vise un de ses gaps, RG-IEJ-06). */
  enjeu?: EnjId | undefined
  /** Ne garde que les objets qui portent ce signal, calculé par le serveur à la date du jour (`en_retard` : initiatives seulement). */
  signal?: SignalListe | undefined
  /** Applications dont la fin de support tombe au plus tard ce jour-là (incluse) ; une fin atteinte sans date compte. */
  finSupportAvant?: DateIso | undefined
  /** Initiatives seulement, extension Budget active : statut budget de l'initiative ; `aucun` = sans statut budget (champ vide). Se combine avec les autres critères. */
  statutBudget?: StatutBudget | 'aucun' | undefined
}

const extraire = (o: Objet, noms: NomsAffiches, calcules: Readonly<Record<string, unknown>> = {}): { extrait: LigneListe['extrait']; designees: LigneListe['designees'] } => {
  // Colonnes tirées des liens : règle violée et objet concerné d'une NC.
  const brut: Record<string, unknown> = {
    ...o,
    ...calcules,
    // UX-E20-F06 : la colonne « échéance » d'une initiative est sa fin calculée (début + durée − 1), jamais un champ saisi.
    ...(o.type === 'initiative' ? { echeance: finCalendrier(o) } : {}),
    ...(o.type === 'nc' ? { regle: o.liens.find((l) => l.type === 'viole')?.cible, concerne: o.liens.find((l) => l.type === 'concerne')?.cible } : {}),
  }
  const sortie: Record<string, string | number | null> = {}
  const designees: Record<string, string> = {}
  for (const cle of COLONNES_LISTE[o.type] as readonly string[]) {
    const personne = personneDe(o, cle)
    if (personne !== null) {
      sortie[cle] = nomPersonneDesignee(personne, noms)
      const id = idAnnuaireDesigne(personne)
      if (id !== null) designees[cle] = id
      continue
    }
    const v = brut[cle]
    sortie[cle] = typeof v === 'string' || typeof v === 'number' ? v : null
  }
  return { extrait: sortie, designees }
}

/** Filtres de l'export seulement (facettes de tags, recherche) : `listerObjets` ne les expose pas. */
export type FiltresSupplementaires = {
  /** Par famille (comparée sans casse ni accents) : l'objet garde au moins une des valeurs ; les familles se cumulent (ET). */
  tags?: readonly { famille: string; valeurs: readonly string[] }[] | undefined
  /** Texte contenu dans l'ID ou le titre, sans casse ni accents. */
  recherche?: string | undefined
}

export type LigneEtObjet = { readonly ligne: LigneListe; readonly objet: Objet }

/** Refus des filtres : colonne inconnue du type, ou filtre par enjeu sur un type qui n'en a pas ; `null` s'ils sont valables. */
const erreurFiltres = (entree: EntreeListerObjets): ErreurCommande | null => {
  const autorises: readonly string[] = COLONNES_LISTE[entree.type]
  for (const cle of Object.keys(entree.filtres ?? {})) if (!autorises.includes(cle)) return validation(`filtres.${cle}`, 'filtre_inconnu')
  if (entree.enjeu !== undefined && entree.type !== 'gap' && entree.type !== 'initiative') return validation('enjeu', 'filtre_inconnu')
  if ((entree.signal === 'en_retard' || entree.signal === 'porte_bloquee') && entree.type !== 'initiative') return validation('signal', 'filtre_inconnu')
  if ((entree.signal === 'hors_support' || entree.signal === 'sans_initiative_active') && entree.type !== 'application') return validation('signal', 'filtre_inconnu')
  if (entree.statutBudget !== undefined && entree.type !== 'initiative') return validation('statutBudget', 'filtre_inconnu')
  if (entree.finSupportAvant !== undefined && entree.type !== 'application') return validation('finSupportAvant', 'filtre_inconnu')
  return null
}

/** Ce que la liste calcule d'un objet quand un signal ou une fin de support est demandé ; `null` si l'objet ne répond pas (il sort de la liste). */
type Evaluation = { readonly signaux: readonly SignalLigne[]; readonly finSupport?: FinSupportLigne }

const evaluer = (o: Objet, entree: EntreeListerObjets, aujourdhui: DateIso, technologies: readonly Technologie[]): Evaluation | null => {
  if (o.type === 'application' && (entree.signal === 'hors_support' || entree.finSupportAvant !== undefined)) {
    const fin = finDeSupportApplication(o, technologies)
    const finSupport = finSupportDe(o, technologies, aujourdhui)
    const hors = critereFinDeSupport(fin, aujourdhui) === 'hors_support'
    if (entree.signal === 'hors_support' && !hors) return null
    if (entree.finSupportAvant !== undefined && (fin === null || !(fin.atteinte || (fin.le !== null && fin.le <= entree.finSupportAvant)))) return null
    return {
      signaux: hors ? [{ code: 'hors_support' }] : [],
      finSupport: finSupport ?? { le: null, atteinte: false, niveau: null, niveauLibelle: null, delaiLibelle: null, technologie: null },
    }
  }
  if (entree.signal !== 'en_retard') return { signaux: [] }
  if (o.type !== 'initiative') return null
  const r = retardInitiative(o, aujourdhui)
  if (!r.enRetard || r.motif === null || r.depuis === null) return null
  return { signaux: [{ code: 'en_retard', motif: r.motif, depuis: r.depuis, ...(r.lot === undefined ? {} : { lot: r.lot }) }] }
}

/** Paramétrage des portes : la liste reçoit les dépendances de requête, le lecteur du paramétrage y est quand la composition le fournit. */
const parametrageDe = (deps: DepsRequete): ReturnType<typeof parametrageValidation> => parametrageValidation(deps as DepsRequete & { portefeuilles?: LecteurParametragePortefeuilles })

/** Signal « bloquée à sa porte » d'une initiative ; `null` si sa porte n'attend rien (ou si l'initiative est close ou abandonnée). */
const porteBloquee = async (deps: DepsRequete, o: Objet, aujourdhui: DateIso, parametrage: Awaited<ReturnType<typeof parametrageValidation>>): Promise<SignalLigne | null> => {
  if (o.type !== 'initiative' || o.statut === 'cloturee' || o.statut === 'abandonnee') return null
  if (o.validation === 'ajournee') return { code: 'porte_bloquee', motif: 'ajournee' }
  for (const e of await deps.index.liensEntrants(o.id)) {
    if (e.sourceType !== 'decision' || e.lien.type !== 'decide_pour' || !e.lien.bloquant) continue
    const d = await deps.index.lire(e.source as never)
    if (d?.type === 'decision' && STATUTS_DECISION_OUVERTS.has(d.statut)) return { code: 'porte_bloquee', motif: 'decision_bloquante', decision: d.id }
  }
  return alertesValidation(o, { aujourdhui, parametrage }).includes('porte_b_sans_avis') ? { code: 'porte_bloquee', motif: 'avis_manquant' } : null
}

/** Signal « sans initiative active » d'une application : aucune initiative ni close ni abandonnée ne la touche (lien `touche`) ; `null` si l'une la touche. */
const sansInitiativeActive = async (deps: DepsRequete, o: Objet): Promise<SignalLigne | null> => {
  if (o.type !== 'application') return null
  for (const e of await deps.index.liensEntrants(o.id)) {
    if (e.sourceType !== 'initiative' || e.lien.type !== 'touche') continue
    const i = await deps.index.lire(e.source as never)
    if (i?.type === 'initiative' && i.statut !== 'cloturee' && i.statut !== 'abandonnee') return null
  }
  return { code: 'sans_initiative_active' }
}

/** NC qui demandent encore une action : ni levées ni acceptées (scan du 17 déc. : « quelles règles posent problème »). */
const NC_A_TRAITER: ReadonlySet<string> = new Set(['ouverte', 'en_remediation'])

/** Colonne « NC ouvertes » d'une règle : nombre de NC à traiter qui la violent (lien `viole`), calculé par le serveur. */
const ncOuvertesDe = async (deps: DepsRequete, o: Objet): Promise<number> => {
  let n = 0
  for (const e of await deps.index.liensEntrants(o.id)) {
    if (e.sourceType !== 'nc' || e.lien.type !== 'viole') continue
    const nc = await deps.index.lire(e.source as never)
    if (nc?.type === 'nc' && NC_A_TRAITER.has(nc.statut)) n += 1
  }
  return n
}

/** Identifiants des gaps (ou des initiatives) liés à l'enjeu. */
const idsLiesAEnjeu = async (deps: DepsRequete, type: TypeObjet, enjeu: EnjId): Promise<ReadonlySet<string>> => {
  const entrants = await deps.index.liensEntrants(enjeu)
  const gaps = new Set(entrants.filter((e) => e.sourceType === 'gap' && e.lien.type === 'sert').map((e) => e.source as string))
  if (type === 'gap') return gaps
  // RG-IEJ-06 : les initiatives qui servent l'enjeu en direct, plus celles qui visent un de ses gaps (une initiative une seule fois).
  const initiatives = new Set<string>(entrants.filter((e) => e.sourceType === 'initiative' && e.lien.type === 'sert').map((e) => e.source as string))
  // Un gap abandonné ne compte pas (comme l'arbre) ; la liste des gaps, elle, reste inchangée.
  for (const g of gaps) {
    if ((await deps.index.lire(g as never))?.statut === 'abandonne') continue
    for (const e of await deps.index.liensEntrants(g as never)) if (e.sourceType === 'initiative' && e.lien.type === 'vise') initiatives.add(e.source)
  }
  return initiatives
}

/** L'objet passe-t-il les filtres de colonnes, la recherche et les facettes de tags ? */
const correspondAuxFiltres = (o: Objet, extrait: LigneListe['extrait'], entree: EntreeListerObjets & FiltresSupplementaires, recherche: string): boolean => {
  if (Object.entries(entree.filtres ?? {}).some(([cle, valeur]) => extrait[cle] === null || String(extrait[cle]) !== valeur)) return false
  if (recherche !== '' && !cleTag(`${o.id} ${o.titre}`).includes(recherche)) return false
  return !(entree.tags ?? []).some((f) => !valeursDeFamille(o.tags, f.famille).some((v) => f.valeurs.some((x) => cleTag(x) === cleTag(v))))
}

/** Cœur de la liste, partagé avec l'export : mêmes filtres, même visibilité, mêmes droits. */
export const calculerListe = async (
  deps: DepsRequete,
  entree: EntreeListerObjets & FiltresSupplementaires,
  utilisateur: Utilisateur,
): Promise<Result<readonly LigneEtObjet[], ErreurCommande>> => {
  if (!estType(entree.type)) return err(validation('type', 'type_inconnu'))
  const invalide = erreurFiltres(entree)
  if (invalide !== null) return err(invalide)
  if (entree.statutBudget !== undefined && !budgetActif(deps)) return err(validation('statutBudget', 'filtre_inconnu'))
  const retenus = entree.enjeu === undefined ? undefined : await idsLiesAEnjeu(deps, entree.type, entree.enjeu)
  const recherche = entree.recherche === undefined ? '' : cleTag(entree.recherche)
  const aujourdhui = deps.horloge.aujourdhui()
  // Les technologies ne se lisent que pour calculer une fin de support.
  const technologies = entree.type === 'application' && (entree.signal === 'hors_support' || entree.finSupportAvant !== undefined) ? await tous(deps.index, 'technologie') : []

  const parametrage = entree.signal === 'porte_bloquee' ? await parametrageDe(deps) : undefined
  const lignes: LigneEtObjet[] = []
  // Une idée archivée n'existe que pour l'architecte et son demandeur (LLD idéation § 5 bis.1), aussi par la liste générique.
  const visibles = (await tousVisibles(deps, entree.type, entree.statut)).filter((o) => o.type !== 'idee' || o.statut !== 'archivee' || voitArchivee(utilisateur, o))
  const noms = await nomsDesDesignees(deps, visibles.flatMap(personnesDe))
  for (const o of visibles) {
    if (retenus !== undefined && !retenus.has(o.id)) continue
    const { extrait, designees } = extraire(o, noms, o.type === 'regle' ? { ncOuvertes: await ncOuvertesDe(deps, o) } : {})
    if (!correspondAuxFiltres(o, extrait, entree, recherche)) continue
    if (entree.statutBudget !== undefined && o.type === 'initiative' && (o.statutBudget ?? 'aucun') !== entree.statutBudget) continue
    let evaluation: Evaluation | null
    if (entree.signal === 'porte_bloquee') {
      const signal = await porteBloquee(deps, o, aujourdhui, parametrage ?? await parametrageDe(deps))
      evaluation = signal === null ? null : { signaux: [signal] }
    } else if (entree.signal === 'sans_initiative_active') {
      const signal = await sansInitiativeActive(deps, o)
      evaluation = signal === null ? null : { signaux: [signal] }
    } else evaluation = evaluer(o, entree, aujourdhui, technologies)
    if (evaluation === null) continue
    lignes.push({
      objet: o,
      ligne: { ...avecStatutsAtteignables(resume(o), utilisateur), modifiable: champsSansBudgetInactive(deps, champsSansCapaciteInactive(deps, champsModifiablesPour(o, utilisateur))), extrait, tags: o.tags, designees, ...(evaluation.signaux.length === 0 ? {} : { signaux: evaluation.signaux }), ...(evaluation.finSupport === undefined ? {} : { finSupport: evaluation.finSupport }) },
    })
  }
  if (entree.type === 'nc') await nommerLiensDesNc(deps, lignes)
  return ok(lignes)
}

/** Les NC rendent règle et objet concerné par leur identifiant : le titre est lu une fois par objet et mis à côté (même visibilité que les listes). */
const nommerLiensDesNc = async (deps: DepsRequete, lignes: LigneEtObjet[]): Promise<void> => {
  const titres = new Map<string, string | null>()
  const titreDe = async (id: string): Promise<string | null> => {
    if (!titres.has(id)) {
      const cible = await deps.index.lire(id as Parameters<typeof deps.index.lire>[0])
      titres.set(id, cible !== undefined && objetVisible(cible as { type: string; typeDecision?: string; typeInstance?: string }, extensionsActives(deps)) ? cible.titre : null)
    }
    return titres.get(id) ?? null
  }
  for (const l of lignes) {
    const libelles: Record<string, string> = {}
    for (const cle of ['regle', 'concerne']) {
      const id = l.ligne.extrait[cle]
      const titre = typeof id === 'string' ? await titreDe(id) : null
      if (titre !== null) libelles[cle] = titre
    }
    if (Object.keys(libelles).length > 0) (l as { ligne: LigneListe }).ligne = { ...l.ligne, libelles }
  }
}

/** Liste d'un type avec filtres, lue dans l'index. */
export const listerObjets =
  (deps: DepsRequete) =>
  async (entree: EntreeListerObjets): Promise<Result<readonly LigneListe[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerObjets')
    if (!acces.ok) return acces
    const liste = await calculerListe(deps, entree, acces.valeur)
    return liste.ok ? ok(liste.valeur.map((l) => l.ligne)) : liste
  }
