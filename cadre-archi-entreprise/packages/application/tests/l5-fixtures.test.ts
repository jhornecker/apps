import { describe, expect, it } from 'vitest'
import {
  apercuSeuilsNotation, IdentiteMemoire, lireEcranSeuils, lireEcranTechnologies, lireEvaluation, lireNoteArchitecture, lireOngletEvaluations, lireTechnologie,
} from '../src/index.ts'
import { mondeL5 } from './l5-fictif.ts'

// UX-E10-L5 : les données des tests front (`packages/front/tests/socle/l5-fixtures.ts`) sont les sorties de ces requêtes sur le monde
// fictif des maquettes 03, 04, 07 et 08. Ce test les recalcule et compare le fichier octet pour octet ; `vitest run l5-fixtures -u` le
// régénère. Chaque sortie est déclarée avec le type que le front en attend : le typecheck du front vérifie que ses types suivent le serveur.

const TYPES = {
  ecranTechnologies: 'EcranTechnologiesApi', ecranTechnologiesLecteur: 'EcranTechnologiesApi', technologieNode: 'LectureTechnologieApi',
  evaluationGraphe: 'LectureEvaluationApi', evaluationRegles: 'LectureEvaluationApi', evaluationLecteur: 'LectureEvaluationApi', evaluationSansArchitecture: 'LectureEvaluationApi',
  ongletEvaluations: 'OngletEvaluationsApi', ongletEvaluationsLecteur: 'OngletEvaluationsApi', noteArchitecture: 'ArchitectureApi',
  ecranSeuils: 'EcranSeuilsApi', ecranSeuilsLecteur: 'EcranSeuilsApi', apercuSeuils: 'ApercuSeuilsApi', apercuSeuilsRefus: 'ApercuSeuilsApi',
} as const

const module = (s: Record<keyof typeof TYPES, unknown>): string => [
  '// Généré par packages/application/tests/l5-fixtures.test.ts (sorties des requêtes sur le monde fictif) : ne pas modifier à la main.',
  "import type { ApercuSeuilsApi, EcranSeuilsApi } from '~/utils/seuils'",
  "import type { EcranTechnologiesApi, LectureTechnologieApi } from '~/utils/technologies'",
  "import type { LectureEvaluationApi, OngletEvaluationsApi } from '~/utils/evaluation'",
  "import type { ArchitectureApi } from '~/utils/notation'",
  '',
  ...Object.entries(TYPES).map(([cle, type]) => `export const ${cle}: ${type} = ${JSON.stringify(s[cle as keyof typeof TYPES], null, 2)}\n`),
].join('\n')

const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

const sorties = async () => {
  const m = await mondeL5()
  const l = { ...m.deps, identite: IdentiteMemoire.avecRoles('l.lecteur', 'lecteur') }
  return {
    ecranTechnologies: valeur(await lireEcranTechnologies(m.deps)({})),
    ecranTechnologiesLecteur: valeur(await lireEcranTechnologies(l)({})),
    technologieNode: valeur(await lireTechnologie(m.deps)({ id: 'TEC-001' })),
    evaluationGraphe: valeur(await lireEvaluation(m.deps)({ id: 'EVA-001' })),
    evaluationRegles: valeur(await lireEvaluation(m.deps)({ id: 'EVA-002' })),
    evaluationLecteur: valeur(await lireEvaluation(l)({ id: 'EVA-002' })),
    evaluationSansArchitecture: valeur(await lireEvaluation({ ...m.deps, extensions: [] })({ id: 'EVA-002' })),
    ongletEvaluations: valeur(await lireOngletEvaluations(m.deps)({ id: 'APP-002' })),
    ongletEvaluationsLecteur: valeur(await lireOngletEvaluations(l)({ id: 'APP-002' })),
    noteArchitecture: valeur(await lireNoteArchitecture(m.deps)({ id: 'APP-002' })),
    ecranSeuils: valeur(await lireEcranSeuils(m.deps)()),
    ecranSeuilsLecteur: valeur(await lireEcranSeuils(l)()),
    apercuSeuils: valeur(await apercuSeuilsNotation(m.deps)({ delaiRevueMois: '6', utilisateursHaute: '2000' })),
    apercuSeuilsRefus: valeur(await apercuSeuilsNotation(m.deps)({ utilisateursMoyenne: '5000' })),
  }
}

describe('données des tests front du lot L5', () => {
  it('égalent les sorties des requêtes sur le monde fictif', async () => {
    await expect(module(await sorties())).toMatchFileSnapshot('../../front/tests/socle/l5-fixtures.ts')
  })
})
