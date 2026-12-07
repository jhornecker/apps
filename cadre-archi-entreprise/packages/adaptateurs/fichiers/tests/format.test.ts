import { describe, expect, it } from 'vitest'
import { analyser } from '../src/index.ts'

// UX-E08-F01 (LLD V1-4) : lecture tolérante des notes WSJF d'avant l'échelle sur 5.

const fichier = (wsjf: string): string => `---
id: INI-001
type: initiative
statut: brouillon
categorie: evolution
titre: Initiative fictive
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
wsjf:${wsjf}
---
Corps
`
const wsjfLu = (texte: string): unknown => {
  const r = analyser(texte)
  return r.ok && r.valeur.type === 'initiative' ? r.valeur.wsjf : r
}

describe('analyser : wsjf d\'avant l\'échelle sur 5', () => {
  it('8 → 5 et 5 → 4 sans effet_levier ; la taille n\'est pas touchée', () => {
    expect(wsjfLu(fichier('\n  valeur_metier: 8\n  urgence: 5\n  reduction_risque: 3\n  taille: 8'))).toEqual({ valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 8, effetLevier: null })
  })
  it('rien de converti quand le marqueur effet_levier est présent', () => {
    expect(wsjfLu(fichier('\n  valeur_metier: 5\n  urgence: 4\n  reduction_risque: 3\n  taille: 5\n  effet_levier: null'))).toEqual({ valeurMetier: 5, urgence: 4, reductionRisque: 3, taille: 5, effetLevier: null })
  })
  it('une note 4 sans effet_levier (hors de l\'ancienne échelle) est refusée, comme par la migration', () => {
    expect(analyser(fichier('\n  valeur_metier: 4\n  urgence: null\n  reduction_risque: null\n  taille: 3')).ok).toBe(false)
  })
})
