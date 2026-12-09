import { err, ok, type EnjId, type Objet, type Result, type TypeObjet } from '@cadre/domaine'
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
  enjeu: ['origine', 'porteur', 'indicateur', 'horizon'],
  application: ['domaine', 'time', 'criticite'],
  instance: ['typeInstance', 'organe', 'portefeuille', 'date'],
  exercice: ['annee', 'debutMois'],
  technologie: ['categorie', 'produitEndoflife'],
  evaluation: ['valideeLe'],
} as const satisfies Record<TypeObjet, readonly string[]>

/** Filtres hors colonnes : `stack` retient les applications qui utilisent la technologie (égalité sans casse sur un élément de la pile). */
const FILTRES_SUPPLEMENTAIRES = { application: ['stack'] } as const satisfies Partial<Record<TypeObjet, readonly string[]>>
const supplementaires = (type: TypeObjet): readonly string[] => (FILTRES_SUPPLEMENTAIRES as Partial<Record<TypeObjet, readonly string[]>>)[type] ?? []
const correspond = (o: Objet, extrait: LigneListe['extrait'], cle: string, valeur: string): boolean => {
  if (cle === 'stack' && o.type === 'application') return o.stack.some((t) => t.trim().toLowerCase() === valeur.trim().toLowerCase())
  return extrait[cle] !== null && String(extrait[cle]) === valeur
}

/** `modifiable` : champs que cet utilisateur peut modifier sur place (cellule de la liste), dans l'état actuel de l'objet. */
export type LigneListe = ResumeModifiable & { modifiable: readonly string[] } & { extrait: Readonly<Record<string, string | number | null>> }

export type EntreeListerObjets = {
  type: TypeObjet
  statut?: string | undefined
  /** Égalité sur une colonne de liste du type (ex. `categorie`, `domaine`). */
  filtres?: Readonly<Record<string, string>> | undefined
  /** Initiatives et gaps liés à cet enjeu (un gap le sert ; une initiative vise un de ses gaps). */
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

/** Liste d'un type avec filtres, lue dans l'index. */
export const listerObjets =
  (deps: DepsRequete) =>
  async (entree: EntreeListerObjets): Promise<Result<readonly LigneListe[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerObjets')
    if (!acces.ok) return acces
    if (!estType(entree.type)) return err(validation('type', 'type_inconnu'))
    const autorises: readonly string[] = [...COLONNES_LISTE[entree.type], ...supplementaires(entree.type)]
    for (const cle of Object.keys(entree.filtres ?? {})) if (!autorises.includes(cle)) return err(validation(`filtres.${cle}`, 'filtre_inconnu'))
    if (entree.enjeu !== undefined && entree.type !== 'gap' && entree.type !== 'initiative') return err(validation('enjeu', 'filtre_inconnu'))

    let retenus: ReadonlySet<string> | undefined
    if (entree.enjeu !== undefined) {
      const gaps = new Set((await deps.index.liensEntrants(entree.enjeu)).filter((e) => e.sourceType === 'gap' && e.lien.type === 'sert').map((e) => e.source as string))
      if (entree.type === 'gap') retenus = gaps
      else {
        const initiatives = new Set<string>()
        for (const g of gaps) for (const e of await deps.index.liensEntrants(g as never)) if (e.sourceType === 'initiative' && e.lien.type === 'vise') initiatives.add(e.source)
        retenus = initiatives
      }
    }

    const lignes: LigneListe[] = []
    for (const o of await tousVisibles(deps, entree.type, entree.statut)) {
      if (retenus !== undefined && !retenus.has(o.id)) continue
      const extrait = extraire(o)
      if (Object.entries(entree.filtres ?? {}).some(([cle, valeur]) => extrait[cle] === null || String(extrait[cle]) !== valeur)) continue
      lignes.push({ ...avecStatutsAtteignables(resume(o), acces.valeur), modifiable: champsSansBudgetInactive(deps, champsSansCapaciteInactive(deps, champsModifiablesPour(o, acces.valeur))), extrait })
    }
    return ok(lignes)
  }
