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

// Suppression de la notion de dérogation : lecture tolérante des décisions d'avant (versions archivées, référentiel pas encore migré).

const decisionAncienne = (typeDecision: string, liens: string, arbitrage = 'null'): string => `---
id: DEC-001
type: decision
type_decision: ${typeDecision}
statut: acceptee
decideur: c.bernard
type_instance: null
portefeuille: digital
date_decision: null
genere_par: null
valide_par: null
trace: []
taches: []
arbitrage: ${arbitrage}
titre: Décision fictive
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
liens:
${liens}commentaires: []
pieces_jointes: []
---
Corps
`
const decisionLue = (texte: string): { typeDecision: string; liens: unknown[]; options: string[] } | string => {
  const r = analyser(texte)
  return r.ok && r.valeur.type === 'decision' ? { typeDecision: r.valeur.typeDecision, liens: [...r.valeur.liens], options: r.valeur.arbitrage?.options.map((o) => o.code) ?? [] } : JSON.stringify(r)
}

describe('analyser : décisions d\'avant la suppression de la dérogation', () => {
  it('type derogation lu comme arbitrage ; le lien deroge devient decide_pour vers l\'initiative de la source (une fois)', () => {
    const lue = decisionLue(decisionAncienne('derogation', '  - type: deroge\n    cible: INI-009-L2\n    dependance: INI-041\n  - type: deroge\n    cible: INI-009\n    dependance: null\n'))
    expect(lue).toEqual({ typeDecision: 'arbitrage', liens: [{ type: 'decide_pour', cible: 'INI-009', bloquant: false, requisAvant: null }], options: [] })
  })
  it('un decide_pour déjà présent n\'est pas doublé', () => {
    const lue = decisionLue(decisionAncienne('derogation', '  - type: decide_pour\n    cible: INI-009\n    bloquant: true\n    requis_avant: null\n  - type: deroge\n    cible: INI-009-L1\n    dependance: null\n'))
    expect(typeof lue === 'object' && lue.liens).toEqual([{ type: 'decide_pour', cible: 'INI-009', bloquant: true, requisAvant: null }])
  })
  it('agit_sur d\'action deroge est retiré, les autres sont gardés', () => {
    const lue = decisionLue(decisionAncienne('adr', '  - type: agit_sur\n    cible: REG-SAAS-02\n    action: deroge\n  - type: agit_sur\n    cible: REG-DON-01\n    action: cree\n'))
    expect(typeof lue === 'object' && lue.liens).toEqual([{ type: 'agit_sur', cible: 'REG-DON-01', action: 'cree' }])
  })
  it('l\'option d\'arbitrage deroger est lue assumer', () => {
    const lue = decisionLue(decisionAncienne('arbitrage', '  - type: decide_pour\n    cible: INI-001\n    bloquant: false\n    requis_avant: null\n', '\n  nature: dependance_non_tenue\n  ecart_jours: 30\n  options:\n    - code: deroger\n      initiative: null\n      jours: null\n'))
    expect(typeof lue === 'object' && lue.options).toEqual(['assumer'])
  })
  it('un ADR du MVP (type adr) qui « déroge » à une règle reste lisible : l\'agit_sur deroge est retiré', () => {
    const mvp = decisionAncienne('adr', '  - type: agit_sur\n    cible: REG-SAAS-02\n    action: deroge\n').replace('type: decision\ntype_decision: adr\n', 'type: adr\n').replace('statut: acceptee', 'statut: accepte')
    expect(decisionLue(mvp)).toEqual({ typeDecision: 'adr', liens: [], options: [] })
  })
  it('une décision au modèle courant est lue sans changement', () => {
    const lue = decisionLue(decisionAncienne('adr', '  - type: accepte\n    cible: NC-001\n    date_revue: 2027-06-30\n'))
    expect(lue).toEqual({ typeDecision: 'adr', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-30' }], options: [] })
  })
})
