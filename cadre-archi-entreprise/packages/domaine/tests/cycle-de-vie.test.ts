import { describe, expect, it } from 'vitest'
import { changementSignale, lireReponseEndoflife, synchronisationDue, synchroniserTechnologie, Technologie, type CycleSource } from '../src/index.ts'

// Réponses fictives au format de l'API publique endoflife.date (aucun appel réseau).
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }
const JOUR = '2026-12-06'

const NODE = Technologie.parse({
  ...communs, id: 'TEC-001', type: 'technologie', statut: 'active', titre: 'Node.js', categorie: 'socle_execution', produitEndoflife: 'nodejs',
  versions: [
    { cycle: '22', sortie: '2024-04-24', finSupportActif: '2025-10-21', finSecurite: '2027-04-30', lts: true, derniereVersion: '22.11.0', source: 'endoflife' },
    { cycle: '20', sortie: '2023-04-18', finSecurite: '2027-01-31', source: 'manuelle', motif: 'contrat de support étendu', valeurSource: { sortie: '2023-04-18', finSecurite: '2026-04-30', lts: true } },
    { cycle: '18', finSecurite: '2025-04-30', source: 'manuelle', motif: 'saisie' },
  ],
})

const cycle = (c: Partial<CycleSource> & { cycle: string }): CycleSource => ({
  sortie: null, finSupportActif: null, finSecurite: null, supportEtendu: null, lts: false, derniereVersion: null, sansCalendrier: false, finAtteinte: false, supportActifTermine: false, supportEtenduTermine: false, ...c,
})

describe('UX-E10-F05 : lecture de la réponse de la source', () => {
  it('traduit dates et booléens sans fabriquer de date (eol vrai : fin atteinte ; faux : sans calendrier ; support faux : terminé) ; ignore les champs inconnus', () => {
    const r = lireReponseEndoflife([
      { cycle: '22', releaseDate: '2024-04-24', eol: '2027-04-30', support: '2025-10-21', lts: '2024-10-29', latest: '22.11.0', latestReleaseDate: '2024-10-29' },
      { cycle: 3, releaseDate: '2021-09-21', eol: false, support: true, extendedSupport: false, lts: false, latest: 3 },
      { cycle: '1', eol: true, support: false },
    ])
    expect(r).toEqual({ ok: true, valeur: [
      cycle({ cycle: '22', sortie: '2024-04-24', finSecurite: '2027-04-30', finSupportActif: '2025-10-21', lts: true, derniereVersion: '22.11.0' }),
      cycle({ cycle: '3', sortie: '2021-09-21', derniereVersion: '3', sansCalendrier: true, supportEtenduTermine: true }),
      cycle({ cycle: '1', finAtteinte: true, supportActifTermine: true }),
    ] })
  })

  it('nombres : cycle décimal refusé (réponse rejetée), dernière version décimale ignorée', () => {
    expect(lireReponseEndoflife([{ cycle: 3.1 }])).toEqual({ ok: false, erreur: 'reponse_invalide' })
    expect(lireReponseEndoflife([{ cycle: '3.10', latest: 3.1 }])).toMatchObject({ ok: true, valeur: [{ cycle: '3.10', derniereVersion: null }] })
  })

  it('rejette entière une réponse invalide : date mal formée, cycle manquant, hors motif ou en double, trop de cycles, objet', () => {
    expect(lireReponseEndoflife([{ cycle: '22', eol: '2027-13-01' }])).toEqual({ ok: false, erreur: 'reponse_invalide' })
    expect(lireReponseEndoflife([{ eol: '2027-01-01' }]).ok).toBe(false)
    expect(lireReponseEndoflife([{ cycle: '../x' }]).ok).toBe(false)
    expect(lireReponseEndoflife([{ cycle: '22' }, { cycle: 22 }]).ok).toBe(false)
    expect(lireReponseEndoflife(Array.from({ length: 501 }, (_, i) => ({ cycle: String(i) }))).ok).toBe(false)
    expect(lireReponseEndoflife({ cycle: '22' }).ok).toBe(false)
    expect(lireReponseEndoflife([{ cycle: '22', latest: 'x y' }])).toMatchObject({ ok: true, valeur: [{ derniereVersion: null }] })
  })
})

describe('UX-E10-F05 : synchronisation d\'une technologie', () => {
  const source = [
    cycle({ cycle: '24', sortie: '2025-05-06', finSecurite: '2028-04-30', lts: true }),
    cycle({ cycle: '22', sortie: '2024-04-24', finSupportActif: '2025-10-21', finSecurite: '2027-04-30', lts: true, derniereVersion: '22.12.0' }),
    cycle({ cycle: '20', sortie: '2023-04-18', finSecurite: '2026-06-30', lts: true }),
    cycle({ cycle: '18', finSecurite: '2025-04-30' }),
  ]

  it('met à jour les versions synchronisées, seule la valeur de la source d\'une version corrigée, jamais une version manuelle', () => {
    const r = synchroniserTechnologie(NODE, source, JOUR)
    const [v22, v20, v18] = r.technologie.versions
    expect(v22).toMatchObject({ derniereVersion: '22.12.0', synchroniseeLe: JOUR })
    expect(v20).toMatchObject({ finSecurite: '2027-01-31', source: 'manuelle', synchroniseeLe: JOUR })
    expect(v20?.valeurSource?.finSecurite).toBe('2026-06-30')
    expect(v18).toEqual(NODE.versions[2])
    expect(r.changements).toEqual([
      { technologie: 'TEC-001', cycle: '22', champ: 'derniereVersion', avant: '22.11.0', apres: '22.12.0', surValeurSource: false, signal: false },
      { technologie: 'TEC-001', cycle: '20', champ: 'finSecurite', avant: '2026-04-30', apres: '2026-06-30', surValeurSource: true, signal: false },
    ])
    expect(r.nouvellesVersions).toEqual(['24'])
  })

  it('un changement de fin de sécurité pose un signal ; idempotent : un second passage ne change rien', () => {
    const avance = source.map((c) => (c.cycle === '22' ? { ...c, finSecurite: '2027-06-30' } : c))
    const r = synchroniserTechnologie(NODE, avance, JOUR)
    expect(r.changements.find((c) => c.champ === 'finSecurite' && c.cycle === '22')).toMatchObject({ signal: true, avant: '2027-04-30', apres: '2027-06-30' })
    const second = synchroniserTechnologie(r.technologie, avance, '2026-12-13')
    expect(second.changements).toEqual([])
    expect(second.technologie).toBe(r.technologie)
  })

  it('nouvelle version signalée : sans sortie au catalogue, la plus récente de la source seulement', () => {
    const sansDate = Technologie.parse({ ...NODE, versions: [{ cycle: '18', source: 'endoflife' }] })
    expect(synchroniserTechnologie(sansDate, source, JOUR).nouvellesVersions).toEqual(['24'])
    expect(synchroniserTechnologie(sansDate, [cycle({ cycle: '18' })], JOUR).nouvellesVersions).toEqual([])
  })

  it('changementSignale et synchronisationDue', () => {
    expect(changementSignale('finSupportActif', false)).toBe(true)
    expect(changementSignale('sansCalendrier', false)).toBe(true)
    expect(changementSignale('finSecurite', true)).toBe(false)
    expect(changementSignale('derniereVersion', false)).toBe(false)
    expect(changementSignale('finAtteinte', false)).toBe(true)
    const lu = { le: '2026-11-29T06:00:00.000Z', produits: [{ produit: 'nodejs', statut: 'lu' as const, code: null }] }
    expect(synchronisationDue(null, '2026-12-06T06:00:00.000Z')).toBe(true)
    expect(synchronisationDue(lu, '2026-12-06T05:59:59.000Z')).toBe(false)
    expect(synchronisationDue(lu, '2026-12-06T06:00:00.000Z')).toBe(true)
    // Aucun produit lu (source indisponible) : on réessaie ; aucun produit à lire : le passage compte.
    expect(synchronisationDue({ ...lu, produits: [{ produit: 'nodejs', statut: 'erreur', code: 'indisponible' }] }, '2026-11-29T12:00:00.000Z')).toBe(true)
    expect(synchronisationDue({ ...lu, produits: [] }, '2026-11-29T12:00:00.000Z')).toBe(false)
  })
})
