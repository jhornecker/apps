import { describe, expect, it } from 'vitest'
import { Lien, ParametrageValidation, PARAMETRAGE_VALIDATION_PAR_DEFAUT, TYPES_LIEN, issuePermiseRevue, verifierLien, type TypeObjet } from '../src/index.ts'

describe('paramétrage : revue intermédiaire, issue go_partiel, comité d\'investissement', () => {
  it('la revue intermédiaire a ses défauts : trois attendus, cinq issues, comité d\'investissement, aucun prérequis', () => {
    expect(PARAMETRAGE_VALIDATION_PAR_DEFAUT.revues.intermediaire).toEqual({
      libelle: 'Revue intermédiaire',
      attendus: ['budget_propose', 'avancement_lots', 'raf_reestime'],
      issues: ['confirme', 'reduit', 'refuse', 'suspendu', 'arrete'],
      instance: 'comite_investissement',
      prerequis: null,
    })
  })
  it('un fichier client sans `revues` prend les défauts ; un fichier qui en règle une partie garde le reste', () => {
    expect(ParametrageValidation.parse({ portes: { a: { libelle: 'x' } } }).revues.intermediaire.issues).toHaveLength(5)
    const p = ParametrageValidation.parse({ revues: { intermediaire: { libelle: 'Revue en cours', instance: 'comite_dsi' } } })
    expect(p.revues.intermediaire).toMatchObject({ libelle: 'Revue en cours', instance: 'comite_dsi', attendus: ['budget_propose', 'avancement_lots', 'raf_reestime'] })
  })
  it('refuse une issue de porte dans la revue intermédiaire et l\'inverse', () => {
    expect(ParametrageValidation.safeParse({ revues: { intermediaire: { issues: ['go'] } } }).success).toBe(false)
    expect(ParametrageValidation.safeParse({ portes: { b: { issues: ['confirme'] } } }).success).toBe(false)
  })
  it('un fichier client dont la porte B ne liste pas go_partiel le reçoit à la lecture, sans doublon', () => {
    const ancien = ParametrageValidation.parse({ portes: { b: { issues: ['go', 'go_reserves', 'ajourne', 'no_go'] } } })
    expect(ancien.portes.b.issues).toEqual(['go', 'go_reserves', 'ajourne', 'no_go', 'go_partiel'])
    const deja = ParametrageValidation.parse({ portes: { b: { issues: ['go', 'go_partiel'] } } })
    expect(deja.portes.b.issues).toEqual(['go', 'go_partiel'])
    expect(ParametrageValidation.parse({ portes: { a: { issues: ['go'] } } }).portes.a.issues).toEqual(['go'])
  })
  it('trimestresFermes est encore toléré à la lecture (ignoré par les revues)', () => {
    expect(ParametrageValidation.parse({ portes: { b: { trimestresFermes: 3 } } }).portes.b.trimestresFermes).toBe(3)
  })
  it('issuePermiseRevue : l\'issue existe pour le type et le client la propose', () => {
    const p = PARAMETRAGE_VALIDATION_PAR_DEFAUT
    expect(issuePermiseRevue(p, 'b', 'go_partiel')).toBe(true)
    expect(issuePermiseRevue(p, 'a', 'go_reserves')).toBe(false)
    expect(issuePermiseRevue(p, 'b', 'confirme')).toBe(false)
    expect(issuePermiseRevue(p, 'intermediaire', 'suspendu')).toBe(true)
    expect(issuePermiseRevue(p, 'intermediaire', 'go')).toBe(false)
    expect(issuePermiseRevue(ParametrageValidation.parse({ revues: { intermediaire: { issues: ['confirme'] } } }), 'intermediaire', 'arrete')).toBe(false)
  })
})

describe('liens : franchit par revue, avis_sur par revue', () => {
  it('franchit par porte (ancien flux) reste valide et inchangé', () => {
    expect(Lien.parse({ type: 'franchit', cible: 'INI-009', porte: 'b', issue: 'go' })).toEqual({ type: 'franchit', cible: 'INI-009', porte: 'b', issue: 'go' })
    expect(Lien.parse({ type: 'franchit', cible: 'INI-009', porte: 'a' })).toEqual({ type: 'franchit', cible: 'INI-009', porte: 'a', issue: null })
  })
  it('franchit par revue porte l\'issue, le montant et la durée de l\'issue', () => {
    const l = Lien.parse({ type: 'franchit', cible: 'INI-009', revue: 'INI-009-E2', issue: 'reduit', montant: 80000, dureeTrimestres: 2 })
    expect(l).toEqual({ type: 'franchit', cible: 'INI-009', revue: 'INI-009-E2', issue: 'reduit', montant: 80000, dureeTrimestres: 2 })
    expect(Lien.parse({ type: 'franchit', cible: 'INI-009', revue: 'INI-009-E2' })).toMatchObject({ issue: null })
  })
  it('franchit désigne une porte ou une revue, jamais les deux ni aucune', () => {
    expect(Lien.safeParse({ type: 'franchit', cible: 'INI-009', porte: 'b', revue: 'INI-009-E2' }).success).toBe(false)
    expect(Lien.safeParse({ type: 'franchit', cible: 'INI-009' }).success).toBe(false)
  })
  it('un budget d\'issue ou une issue de revue n\'accompagne pas une porte ; une issue inconnue est refusée', () => {
    expect(Lien.safeParse({ type: 'franchit', cible: 'INI-009', porte: 'b', issue: 'go', montant: 10 }).success).toBe(false)
    expect(Lien.safeParse({ type: 'franchit', cible: 'INI-009', porte: 'b', issue: 'confirme' }).success).toBe(false)
    expect(Lien.safeParse({ type: 'franchit', cible: 'INI-009', revue: 'INI-009-E2', issue: 'peut_etre' }).success).toBe(false)
    expect(Lien.safeParse({ type: 'franchit', cible: 'INI-009', revue: 'INI-009-R2' }).success).toBe(false)
  })
  it('avis_sur accepte la revue que l\'avis éclaire', () => {
    expect(Lien.parse({ type: 'avis_sur', cible: 'INI-009', revue: 'INI-009-E2' })).toEqual({ type: 'avis_sur', cible: 'INI-009', avis: null, revue: 'INI-009-E2' })
    expect(Lien.parse({ type: 'avis_sur', cible: 'INI-009' })).toEqual({ type: 'avis_sur', cible: 'INI-009', avis: null })
  })
  it('le couple décision → initiative reste autorisé et TYPES_LIEN ne change pas', () => {
    expect(TYPES_LIEN.filter((t) => t === 'franchit')).toHaveLength(1)
    const decision: TypeObjet = 'decision'
    expect(verifierLien(decision, Lien.parse({ type: 'franchit', cible: 'INI-009', revue: 'INI-009-E2' })).ok).toBe(true)
  })
})
