import { describe, expect, it } from 'vitest'
import { NIVEAUX_MODELE, NIVEAU_USAGE, USAGES_ASSISTANT, type NiveauModele } from '../src/index.ts'

const usagesDe = (niveau: NiveauModele): string[] => USAGES_ASSISTANT.filter((u) => NIVEAU_USAGE[u] === niveau).sort()

describe('niveaux de modèle de l\'assistant (UX-E10-F16)', () => {
  it('chaque usage a un niveau connu', () => {
    for (const u of USAGES_ASSISTANT) expect(NIVEAUX_MODELE).toContain(NIVEAU_USAGE[u])
    expect(Object.keys(NIVEAU_USAGE).sort()).toEqual([...USAGES_ASSISTANT].sort())
  })

  it('la répartition est figée : un changement de niveau est un choix visible en revue', () => {
    expect(usagesDe('simple')).toEqual(['brouillon_adr', 'complexite', 'dossier', 'dossier_porte', 'geste_comprendre', 'geste_options', 'geste_suites', 'jurisprudence', 'lecture_ordre', 'lissage_campagne', 'qualifier_adherence', 'rediger_arbitrage', 'schema_mise_en_page'])
    expect(usagesDe('orchestration')).toEqual(['conversation', 'deck_porte_b', 'extraction', 'transcription'])
    expect(usagesDe('analyse')).toEqual(['colonnes_source', 'dossier_scenarios', 'evaluer_regles', 'note_cadrage', 'noter_application', 'qualification', 'remplir_source', 'schema', 'schema_depuis_image', 'tableau_lignes', 'tableau_plan', 'valeur_qualification'])
  })
})
