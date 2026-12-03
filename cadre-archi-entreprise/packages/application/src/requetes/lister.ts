import { err, indexDe, ok, trimestreDe, type EnjId, type Initiative, type Objet, type Result, type TypeObjet } from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif, capaciteActive, champsSansCapaciteInactive } from '../extensions.ts'
import { champsModifiablesPour } from '../commandes/modifier-objet.ts'
import { avecStatutsAtteignables, type ResumeModifiable } from '../commandes/changer-statut.ts'
import { autoriser } from '../securite/autoriser.ts'
import { estType, resume, tousVisibles } from './commun.ts'
import { chiffragesListe } from './chiffrage-liste.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import { PERMISSIONS } from '../securite/permissions.ts'

/** Colonnes de liste de chaque type (spec, Écrans) : seules ces clés peuvent servir de filtre. */
export const COLONNES_LISTE = {
  initiative: ['sponsor', 'categorie', 'classement', 'echeance', 'completude', 'portefeuille', 'origine', 'dateSouhaitee', 'priorite', 'rang', 'demarrage'],
  decision: ['typeDecision', 'decideur', 'typeInstance', 'portefeuille', 'dateDecision'],
  nc: ['gravite', 'source', 'responsable', 'echeance', 'regle', 'concerne'],
  regle: ['famille', 'niveau', 'force', 'verification', 'version'],
  gap: ['priorite'],
  capacite: ['niveau', 'parent', 'responsableMetier', 'criticite'],
  enjeu: ['origine', 'porteur', 'indicateur', 'horizon'],
  application: ['domaine', 'time', 'criticite'],
  instance: ['typeInstance', 'organe', 'portefeuille', 'date'],
  scenario: ['portefeuille'],
} as const satisfies Record<TypeObjet, readonly string[]>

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

/** Fin du trimestre souhaité : le trimestre demandé, plus la taille de l'initiative (un trimestre par défaut) ; `null` sans date souhaitée valide. */
const finSouhaitee = (i: Initiative): string | null =>
  i.dateSouhaitee === null || !/^\d{4}-T[1-4]$/.test(i.dateSouhaitee) ? null : trimestreDe(indexDe(i.dateSouhaitee) + (i.dureeTrimestres ?? 1) - 1)

/** Liste d'un type avec filtres, lue dans l'index. */
export const listerObjets =
  (deps: DepsPortefeuilles) =>
  async (entree: EntreeListerObjets): Promise<Result<readonly LigneListe[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerObjets')
    if (!acces.ok) return acces
    if (!estType(entree.type)) return err(validation('type', 'type_inconnu'))
    const autorises: readonly string[] = COLONNES_LISTE[entree.type]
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
    const visibles = await tousVisibles(deps, entree.type, entree.statut)
    const chiffrages = entree.type === 'initiative' ? await chiffragesListe(deps, visibles.filter((o): o is Initiative => o.type === 'initiative')) : new Map()
    const avecCharge = capaciteActive(deps)
    const avecBudget = budgetActif(deps)
    const peutDecider = acces.valeur.roles.some((r) => (PERMISSIONS['definirPriorite'] as readonly string[]).includes(r))
    for (const o of visibles) {
      if (retenus !== undefined && !retenus.has(o.id)) continue
      const extrait: Record<string, string | number | null> = { ...extraire(o) }
      let modifiable = champsSansCapaciteInactive(deps, champsModifiablesPour(o, acces.valeur))
      if (o.type === 'initiative') {
        // UX-E03-F08 : échéance souhaitée = fin du trimestre demandé (début + taille) ; charge et budget seulement si l'extension est active.
        extrait['echeanceSouhaitee'] = finSouhaitee(o)
        const c = chiffrages.get(o.id)
        if (avecCharge) extrait['chargeJh'] = c?.chargeJh ?? null
        if (avecBudget) Object.assign(extrait, { budgetBuild: c?.build ?? null, budgetRun: c?.run ?? null, budgetDevise: c?.devise ?? null })
        // Priorité et démarrage se décident sur place (même permission et même garde que `definirPriorite` et `definirDemarrage`).
        if (peutDecider && roleSurObjet(o, acces.valeur)) modifiable = [...modifiable, ...(['cloturee', 'abandonnee'].includes(o.statut) ? [] : ['priorite']), ...(['en_realisation', 'cloturee', 'abandonnee'].includes(o.statut) ? [] : ['demarrage'])]
      }
      if (Object.entries(entree.filtres ?? {}).some(([cle, valeur]) => extrait[cle] === null || String(extrait[cle]) !== valeur)) continue
      lignes.push({ ...avecStatutsAtteignables(resume(o), acces.valeur), modifiable, extrait })
    }
    return ok(lignes)
  }
