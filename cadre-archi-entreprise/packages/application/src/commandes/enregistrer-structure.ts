import { erreursStructure, err, ok, Structure, structureNettoyee, type DonneeMaitre, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { chargerDonnee, exigerArchitecture } from './donnees-maitres-commun.ts'

export type EntreeEnregistrerStructure = {
  id: string
  revision: number
  attributs: readonly string[]
  valueObjects: readonly { cle: string; nom: string; cardinalite: 'un' | 'un_n' | 'zero_n'; attributs: readonly string[] }[]
  references: readonly string[]
}

const Saisie = Structure.omit({ revision: true })

/**
 * Enregistre la structure entière d'une donnée maître (UX-E38, LLD docs/lld/donnees-maitres-structure.md § 3.2) : architecte, extension Architecture.
 * Entrée relue par zod, nettoyages et cohérence du domaine, références nouvelles vers une donnée active existante (`reference_inconnue`), puis
 * sous verrou : donnée active, contrôle de version (`conflit_version`, aussi si la structure a changé depuis la lecture hors verrou). Rien de changé : aucune écriture. Sinon révision + 1.
 */
export const enregistrerStructure =
  (deps: DepsEcriture) =>
  async (entree: EntreeEnregistrerStructure): Promise<Result<{ revision: number }, ErreurCommande>> => {
    const acces = autoriser(deps, 'enregistrerStructure', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    if (!Number.isInteger(entree.revision) || entree.revision < 0) return err(validation('revision', 'revision_invalide'))
    const saisie = Saisie.safeParse({ attributs: entree.attributs, valueObjects: entree.valueObjects, references: entree.references })
    if (!saisie.success) return err(validation(String(saisie.error.issues[0]?.path[0] ?? 'structure'), 'structure_invalide'))
    const propre = structureNettoyee(saisie.data)
    // Cohérence pure (clés, noms, référence à soi) avant toute lecture du dépôt.
    const erreurs = erreursStructure(propre, entree.id)
    if (erreurs.length > 0) return err(validation('structure', erreurs[0] ?? 'structure_invalide'))
    // Lecture sans verrou : les références nouvelles (absentes de la structure stockée) désignent une donnée active.
    const avant = await chargerDonnee(deps.depot, entree.id)
    if (!avant.ok) return avant
    const dejaCitees = new Set<string>(avant.valeur.structure.references)
    for (const ref of propre.references) {
      if (dejaCitees.has(ref)) continue
      const cible = await deps.depot.lire(ref)
      if (!cible.ok || cible.valeur.type !== 'donnee_maitre' || cible.valeur.statut !== 'active') return err(validation('references', 'reference_inconnue'))
    }
    return enEcriture(async () => {
      const lu = await chargerDonnee(deps.depot, entree.id)
      if (!lu.ok) return lu
      const donnee: DonneeMaitre = lu.valeur
      if (donnee.statut !== 'active') return err({ code: 'etat_incompatible', id: donnee.id, statut: donnee.statut })
      const courante = donnee.structure.revision
      // Course : la structure a changé entre la lecture hors verrou et le verrou. Les références « déjà citées » ont été jugées sur l'ancienne :
      // on refuse en conflit plutôt que de laisser passer, sans contrôle, une référence retirée entre-temps (RG-DMS-01).
      if (entree.revision !== courante || avant.valeur.structure.revision !== courante) return err({ code: 'conflit_version', revision: courante, par: donnee.modifiePar })
      const s = donnee.structure
      if (JSON.stringify({ a: s.attributs, v: s.valueObjects, r: s.references }) === JSON.stringify({ a: propre.attributs, v: propre.valueObjects, r: propre.references })) return ok({ revision: courante })
      const nouvelle: Structure = { revision: courante + 1, ...propre }
      const ecrit = await enregistrer(deps, { ...donnee, structure: nouvelle }, acces.valeur.id, noteAction('enregistrerStructure'))
      return ecrit.ok ? ok({ revision: nouvelle.revision }) : ecrit
    })
  }
