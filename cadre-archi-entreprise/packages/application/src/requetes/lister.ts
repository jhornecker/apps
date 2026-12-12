import { cleTag, err, ok, valeursDeFamille, type EnjId, type Objet, type Result, type TypeObjet } from '@cadre/domaine'
import type { Utilisateur } from '../ports/identite.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { champsSansBudgetInactive, champsSansCapaciteInactive } from '../extensions.ts'
import { champsModifiablesPour } from '../commandes/modifier-objet.ts'
import { avecStatutsAtteignables, type ResumeModifiable } from '../commandes/changer-statut.ts'
import { autoriser } from '../securite/autoriser.ts'
import { estType, resume, tousVisibles, type DepsRequete } from './commun.ts'

/** Colonnes de liste de chaque type (spec, Écrans) : seules ces clés peuvent servir de filtre. */
export const COLONNES_LISTE = {
  initiative: ['sponsor', 'categorie', 'classement', 'echeance', 'completude', 'portefeuille', 'origine', 'dateSouhaitee'],
  decision: ['typeDecision', 'decideur', 'typeInstance', 'portefeuille', 'dateDecision'],
  nc: ['gravite', 'source', 'responsable', 'echeance', 'regle', 'concerne'],
  regle: ['famille', 'niveau', 'force', 'verification', 'version'],
  gap: ['priorite'],
  capacite: ['niveau', 'parent', 'responsableMetier', 'criticite'],
  enjeu: ['niveau', 'origine', 'porteur', 'horizon'],
  application: ['domaine', 'time', 'criticite'],
  instance: ['typeInstance', 'organe', 'portefeuille', 'date'],
  exercice: ['annee', 'debutMois'],
  technologie: ['categorie', 'produitEndoflife'],
  evaluation: ['valideeLe'],
  idee: ['portefeuille'],
} as const satisfies Record<TypeObjet, readonly string[]>

/** `modifiable` : champs que cet utilisateur peut modifier sur place (cellule de la liste), dans l'état actuel de l'objet. */
/** `tags` : les tags de l'objet, tels qu'écrits (LLD initiative-enjeu-tags : la liste les porte, plus d'appel de fiche par ligne). */
export type LigneListe = ResumeModifiable & { modifiable: readonly string[] } & { extrait: Readonly<Record<string, string | number | null>>; tags: readonly string[] }

export type EntreeListerObjets = {
  type: TypeObjet
  statut?: string | undefined
  /** Égalité sur une colonne de liste du type (ex. `categorie`, `domaine`). */
  filtres?: Readonly<Record<string, string>> | undefined
  /** Initiatives et gaps liés à cet enjeu (un gap le sert ; une initiative le sert en direct ou vise un de ses gaps, RG-IEJ-06). */
  enjeu?: EnjId | undefined
}

const extraire = (o: Objet): LigneListe['extrait'] => {
  // Colonnes tirées des liens : règle violée et objet concerné d'une NC.
  const brut: Record<string, unknown> = {
    ...o,
    ...(o.type === 'nc' ? { regle: o.liens.find((l) => l.type === 'viole')?.cible, concerne: o.liens.find((l) => l.type === 'concerne')?.cible } : {}),
  }
  const sortie: Record<string, string | number | null> = {}
  for (const cle of COLONNES_LISTE[o.type] as readonly string[]) {
    const v = brut[cle]
    sortie[cle] = typeof v === 'string' || typeof v === 'number' ? v : null
  }
  return sortie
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
  return null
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
  const retenus = entree.enjeu === undefined ? undefined : await idsLiesAEnjeu(deps, entree.type, entree.enjeu)
  const recherche = entree.recherche === undefined ? '' : cleTag(entree.recherche)

  const lignes: LigneEtObjet[] = []
  for (const o of await tousVisibles(deps, entree.type, entree.statut)) {
    if (retenus !== undefined && !retenus.has(o.id)) continue
    const extrait = extraire(o)
    if (!correspondAuxFiltres(o, extrait, entree, recherche)) continue
    lignes.push({
      objet: o,
      ligne: { ...avecStatutsAtteignables(resume(o), utilisateur), modifiable: champsSansBudgetInactive(deps, champsSansCapaciteInactive(deps, champsModifiablesPour(o, utilisateur))), extrait, tags: o.tags },
    })
  }
  return ok(lignes)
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
