import type { z } from 'zod'
import { describe, expect, it } from 'vitest'
import {
  AvisGeneral, GrapheApplication, niveauDepuisNote, noteArchitectureCascade, NotationConformite, noteGlobaleEffective, etatRevueAxe, sansNotationVide, VerdictApplication,
} from '../src/index.ts'

// UX-E19-F01 : données fictives, exemples des PNG validés.
const par = { par: 'a.durand', le: '2026-12-13' }
const regles = [
  ...['01', '02', '03', '04'].map((n) => ({ id: `REG-SEC-${n}`, famille: 'securite' as const })),
  ...['01', '02', '03'].map((n) => ({ id: `REG-INT-${n}`, famille: 'integration' as const })),
  ...['01', '02'].map((n) => ({ id: `REG-DON-${n}`, famille: 'donnees' as const })),
  { id: 'REG-COD-01', famille: 'code' as const },
] as never as readonly { id: string & z.$brand<'REG'>; famille: 'securite' | 'integration' | 'donnees' | 'code' }[]
const v = (regle: string, niveau: string, extra: object = {}): object => ({ regle, niveau, ...(niveau === 'non_applicable' ? { raison: 'Sans objet' } : {}), ...par, ...extra })
const VERDICTS = [
  v('REG-SEC-01', 'conforme'), v('REG-SEC-02', 'moyennement_conforme'), v('REG-SEC-03', 'moyennement_conforme'), v('REG-SEC-04', 'non_conforme'),
  v('REG-INT-01', 'conforme'), v('REG-INT-02', 'conforme'), v('REG-INT-03', 'moyennement_conforme'),
  v('REG-DON-01', 'conforme'), v('REG-DON-02', 'non_conforme'),
  v('REG-COD-01', 'moyennement_conforme'),
]
const conformite = (surcharge: object = {}): NotationConformite => NotationConformite.parse({ verdicts: VERDICTS, ...surcharge })
const ligne = (n: ReturnType<typeof noteArchitectureCascade>, f: string) => n.familles.find((x) => x.famille === f)

describe('niveau d\'une note', () => {
  it('4 et 5 conforme, 3 moyennement, 1 et 2 non conforme', () => {
    expect([5, 4, 3, 2, 1].map(niveauDepuisNote)).toEqual(['conforme', 'conforme', 'moyennement_conforme', 'non_conforme', 'non_conforme'])
  })
})

describe('cascade règles → familles → note globale', () => {
  it('calcule chaque famille : sécurité 3, intégration 4,33 → 4, données 3', () => {
    const n = noteArchitectureCascade(conformite(), regles)
    expect(ligne(n, 'securite')).toMatchObject({ calcule: 'moyennement_conforme', effectif: 'moyennement_conforme', etat: 'calcule', notees: 4, total: 4 })
    expect(ligne(n, 'integration')).toMatchObject({ calcule: 'conforme', effectif: 'conforme' })
    expect(ligne(n, 'donnees')).toMatchObject({ calcule: 'moyennement_conforme' })
    expect(ligne(n, 'build')).toMatchObject({ calcule: null, etat: 'vide', notees: 0, total: 0 })
  })

  it('note globale calculée : (3 + 5 + 3 + 3) / 4 = 3,5 → 4', () => {
    const n = noteArchitectureCascade(conformite(), regles)
    expect(n).toMatchObject({ note: 4, etat: 'calculee', calculee: 4 })
  })

  it('famille forcée : données non conforme, familles effectives 3, 5, 1, 3 = 3', () => {
    const c = conformite({ familles: [{ famille: 'donnees', niveau: 'non_conforme', ...par }] })
    const n = noteArchitectureCascade(c, regles)
    expect(ligne(n, 'donnees')).toMatchObject({ calcule: 'moyennement_conforme', effectif: 'non_conforme', etat: 'force' })
    expect(n).toMatchObject({ note: 3, etat: 'calculee', calculee: 3 })
  })

  it('niveau saisi sans verdict : famille « saisi » qui compte', () => {
    const c = conformite({ verdicts: [], familles: [{ famille: 'code', niveau: 'conforme', ...par }] })
    const n = noteArchitectureCascade(c, regles)
    expect(ligne(n, 'code')).toMatchObject({ calcule: null, effectif: 'conforme', etat: 'saisi' })
    expect(n.note).toBe(5)
  })

  it('note globale forcée : elle l\'emporte, le calcul reste rendu', () => {
    const c = conformite({ globale: { note: 2, motif: null, ...par } })
    expect(noteArchitectureCascade(c, regles)).toMatchObject({ note: 2, etat: 'forcee', calculee: 4 })
    expect(noteGlobaleEffective(c, regles)).toBe(2)
  })

  it('note globale importée ou de l\'assistant face à un calcul : forcée aussi', () => {
    for (const provenance of ['importe', 'assistant'] as const) {
      const c = conformite({ globale: { note: 2, motif: null, provenance, ...par } })
      expect(noteArchitectureCascade(c, regles)).toMatchObject({ note: 2, etat: 'forcee', calculee: 4 })
    }
  })

  it('note globale sans calcul : saisie', () => {
    const c = conformite({ verdicts: [], globale: { note: 3, motif: null, ...par } })
    expect(noteArchitectureCascade(c, regles)).toMatchObject({ note: 3, etat: 'saisie', calculee: null })
  })

  it('un N/A ne compte pas, une famille de N/A seuls est vide', () => {
    const c = conformite({ verdicts: [v('REG-DON-01', 'non_applicable'), v('REG-DON-02', 'non_applicable'), v('REG-COD-01', 'conforme')] })
    const n = noteArchitectureCascade(c, regles)
    expect(ligne(n, 'donnees')).toMatchObject({ calcule: null, etat: 'vide', notees: 2 })
    expect(n.note).toBe(5)
  })

  it('un forçage en N/A écarte la famille du calcul', () => {
    const c = conformite({ familles: [{ famille: 'securite', niveau: 'non_applicable', ...par }] })
    expect(ligne(noteArchitectureCascade(c, regles), 'securite')).toMatchObject({ effectif: 'non_applicable', etat: 'force' })
  })

  it('rien de noté : pas de note', () => {
    expect(noteArchitectureCascade(conformite({ verdicts: [] }), regles)).toMatchObject({ note: null, etat: null, calculee: null })
  })
})

describe('contrôles de cohérence', () => {
  it('N/A exige une raison, une NC exige non conforme', () => {
    expect(VerdictApplication.safeParse({ regle: 'REG-SEC-01', niveau: 'non_applicable', ...par }).success).toBe(false)
    expect(VerdictApplication.safeParse({ regle: 'REG-SEC-01', niveau: 'conforme', raison: 'x', ...par }).success).toBe(false)
    expect(VerdictApplication.safeParse({ regle: 'REG-SEC-01', niveau: 'conforme', nc: 'NC-001', ...par }).success).toBe(false)
    expect(VerdictApplication.safeParse({ regle: 'REG-SEC-01', niveau: 'non_conforme', nc: 'NC-001', ...par }).success).toBe(true)
  })

  it('un verdict par règle, une entrée par famille, motif facultatif', () => {
    expect(NotationConformite.safeParse({ verdicts: [v('REG-SEC-01', 'conforme'), v('REG-SEC-01', 'non_conforme')] }).success).toBe(false)
    const f = { famille: 'code', niveau: 'conforme', ...par }
    expect(NotationConformite.safeParse({ familles: [f, f] }).success).toBe(false)
    expect(NotationConformite.safeParse({ familles: [f] }).success).toBe(true)
  })

  it('avis général : 1 à 2 000 caractères, espaces retirés', () => {
    expect(AvisGeneral.safeParse({ texte: '   ', ...par }).success).toBe(false)
    expect(AvisGeneral.safeParse({ texte: 'x'.repeat(2001), ...par }).success).toBe(false)
    expect(AvisGeneral.parse({ texte: ' Bon ', ...par }).texte).toBe('Bon')
  })

  it('graphe : on ne valide pas avec une contradiction ouverte ; validation complète ou absente', () => {
    const base = { elements: [{ cle: 'a', type: 'acteur', nom: 'A' }], contradictions: [{ cle: 'c1', sujet: 'S', versions: [{ source: 'x' }, { source: 'y' }] }] }
    expect(GrapheApplication.safeParse({ ...base, valideLe: '2026-12-13', validePar: 'a.durand' }).success).toBe(false)
    expect(GrapheApplication.safeParse({ ...base, valideLe: '2026-12-13' }).success).toBe(false)
    expect(GrapheApplication.safeParse(base).success).toBe(true)
    expect(GrapheApplication.safeParse({ elements: base.elements, valideLe: '2026-12-13', validePar: 'a.durand' }).success).toBe(true)
  })
})

describe('revue par onglet', () => {
  const seuils = { delaiRevueMois: 12, horizonFinSupportMois: 6 } as never
  const app = { santeTechnique: 3, adequationFonctionnelle: 3, revueFonctionnelLe: '2026-06-01', revueTechniqueLe: '2026-12-01', modifieLe: '2026-01-01' }
  const entrees = { app, evenements: [], finDeSupport: { le: '2026-12-20', ref: 'TEC-001:22' }, aujourdhui: '2026-12-13', seuils }

  it('chaque onglet a sa date ; la fin de support ne concerne que le technique', () => {
    expect(etatRevueAxe('adequation', entrees)).toMatchObject({ revueLe: '2026-06-01', aRevoir: false })
    expect(etatRevueAxe('sante', { ...entrees, app: { ...app, revueTechniqueLe: '2026-06-01' } })).toMatchObject({ revueLe: '2026-06-01', aRevoir: true, motifs: [{ motif: 'fin_support' }] })
  })

  it('une livraison compte pour les deux onglets, le référentiel techno pour le technique seulement', () => {
    const evenements = [{ motif: 'livraison', ref: 'INI-001', le: '2026-12-05' }, { motif: 'referentiel_techno', ref: 'TEC-001', le: '2026-12-06' }] as never
    const f = etatRevueAxe('adequation', { ...entrees, finDeSupport: null, evenements })
    expect(f.motifs.map((m) => m.motif)).toEqual(['livraison'])
    expect(etatRevueAxe('sante', { ...entrees, app: { ...app, revueTechniqueLe: '2026-06-01' }, finDeSupport: null, evenements }).motifs.map((m) => m.motif)).toEqual(['referentiel_techno', 'livraison'])
  })

  it('sans date propre : repli sur l\'ancienne date commune puis sur la dernière modification', () => {
    expect(etatRevueAxe('sante', { ...entrees, app: { ...app, revueTechniqueLe: null, revueNotationLe: '2026-03-01' }, finDeSupport: null })).toMatchObject({ revueLe: '2026-03-01', revueImplicite: false })
    expect(etatRevueAxe('sante', { ...entrees, app: { ...app, revueTechniqueLe: null }, finDeSupport: null })).toMatchObject({ revueLe: '2026-01-01', revueImplicite: true })
  })
})

describe('fichier de l\'application', () => {
  it('les nouveaux champs vides sont omis, un avis plein garde sa trace', () => {
    const vide = sansNotationVide({ type: 'application', revueFonctionnelLe: null, revueTechniqueLe: null, avisFonctionnel: null, avisTechnique: null })
    expect(vide).toEqual({ type: 'application' })
    const plein = sansNotationVide({ type: 'application', avisTechnique: { texte: 'Bon', ...par }, revueTechniqueLe: '2026-12-13' })
    expect(plein).toMatchObject({ avisTechnique: { texte: 'Bon' }, revueTechniqueLe: '2026-12-13' })
  })

  it('la conformité vide est omise, une conformité pleine perd ses clés nulles', () => {
    const vide = NotationConformite.parse({})
    expect(sansNotationVide({ type: 'application', conformite: vide })).toEqual({ type: 'application' })
    const pleine = NotationConformite.parse({ verdicts: [v('REG-SEC-01', 'conforme')], globale: { note: 3, ...par } })
    const garde = sansNotationVide({ type: 'application', conformite: pleine }) as { conformite: { verdicts: object[]; globale: object; graphe?: unknown } }
    expect(garde.conformite.verdicts[0]).not.toHaveProperty('raison')
    expect(garde.conformite.globale).not.toHaveProperty('motif')
    expect(garde.conformite.graphe).toBeUndefined()
    expect(NotationConformite.parse(garde.conformite)).toEqual(pleine)
  })
})
