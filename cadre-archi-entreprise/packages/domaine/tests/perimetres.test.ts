import { describe, expect, it } from 'vitest'
import {
  avecPerimetre, EntreeDefinirPerimetre, PARAMETRAGE_PERIMETRES_PAR_DEFAUT, ParametragePerimetres, perimetreDeclareDe, PERIMETRE_VIDE, profilDe, sponsorDansDirections,
} from '../src/index.ts'

describe('ParametragePerimetres', () => {
  it('le défaut est vide ; un objet vide donne le défaut', () => {
    expect(PARAMETRAGE_PERIMETRES_PAR_DEFAUT).toEqual({ utilisateurs: [] })
    expect(ParametragePerimetres.parse({})).toEqual({ utilisateurs: [] })
  })

  it('lit des portefeuilles et des directions ; les listes absentes valent vide', () => {
    const p = ParametragePerimetres.parse({ utilisateurs: [{ id: 'm.martin', portefeuilles: ['digital'] }, { id: 'c.bernard', directions: ['Direction commerciale'] }] })
    expect(p.utilisateurs).toEqual([
      { id: 'm.martin', portefeuilles: ['digital'], directions: [] },
      { id: 'c.bernard', portefeuilles: [], directions: ['Direction commerciale'] },
    ])
  })

  it('refuse un identifiant en double, une clé inconnue, un code de portefeuille ou un identifiant mal formés, une direction vide', () => {
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'a' }, { id: 'a' }] }).success).toBe(false)
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'a', role: 'x' }] }).success).toBe(false)
    expect(ParametragePerimetres.safeParse({ autre: 1 }).success).toBe(false)
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'a', portefeuilles: ['Digital'] }] }).success).toBe(false)
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: '../x' }] }).success).toBe(false)
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'a b' }] }).success).toBe(false)
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'a', directions: ['  '] }] }).success).toBe(false)
  })

  it('borne les tailles', () => {
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'a', directions: Array.from({ length: 21 }, (_, i) => `D${String(i)}`) }] }).success).toBe(false)
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'a', directions: ['x'.repeat(121)] }] }).success).toBe(false)
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'a'.repeat(129) }] }).success).toBe(false)
  })

  it('accepte les identifiants usuels d\'un IdP (adresse, UUID)', () => {
    expect(ParametragePerimetres.safeParse({ utilisateurs: [{ id: 'm.martin@exemple.fr' }, { id: '0b9f2c1e-3a4d-4f7a-9d3e-1b2c3d4e5f60' }] }).success).toBe(true)
  })
})

describe('périmètre déclaré d\'une personne', () => {
  const p = ParametragePerimetres.parse({ utilisateurs: [{ id: 'm.martin', portefeuilles: ['digital'] }, { id: 'k.leroy', directions: ['Direction commerciale'] }] })
  it('nourrit profilDe : direction déclarée = directeur, sinon lecteur transverse', () => {
    expect(profilDe(['lecteur'], perimetreDeclareDe(p, 'k.leroy'))).toBe('directeur_hors_dsi')
    expect(profilDe(['lecteur'], perimetreDeclareDe(p, 'inconnu'))).toBe('lecteur_transverse')
    expect(profilDe(['lecteur'], perimetreDeclareDe(p, 'm.martin'))).toBe('lecteur_transverse')
    expect(perimetreDeclareDe(p, 'inconnu')).toEqual(PERIMETRE_VIDE)
  })

  it('avecPerimetre remplace, ajoute ou retire (périmètre vide) sans toucher aux autres', () => {
    const remplace = avecPerimetre(p, 'm.martin', { portefeuilles: ['data'], directions: [] })
    expect(perimetreDeclareDe(remplace, 'm.martin').portefeuilles).toEqual(['data'])
    expect(perimetreDeclareDe(remplace, 'k.leroy').directions).toEqual(['Direction commerciale'])
    expect(avecPerimetre(p, 'nouveau', { portefeuilles: [], directions: ['RSSI'] }).utilisateurs).toHaveLength(3)
    expect(avecPerimetre(p, 'k.leroy', { portefeuilles: [], directions: [] }).utilisateurs.map((u) => u.id)).toEqual(['m.martin'])
  })

  it('EntreeDefinirPerimetre : la personne et son périmètre, rien d\'autre', () => {
    expect(EntreeDefinirPerimetre.safeParse({ utilisateur: 'a.b', portefeuilles: ['digital'], directions: [] }).success).toBe(true)
    expect(EntreeDefinirPerimetre.safeParse({ utilisateur: 'a.b', role: 'architecte' }).success).toBe(false)
    expect(EntreeDefinirPerimetre.safeParse({ portefeuilles: [] }).success).toBe(false)
  })
})

describe('sponsorDansDirections (RG-FLP-02)', () => {
  it('égalité exacte sans casse ni accents, jamais « commence par »', () => {
    const d = ['Direction commerciale']
    expect(sponsorDansDirections('Direction commerciale', d)).toBe(true)
    expect(sponsorDansDirections('  DIRECTION  COMMERCIALE ', d)).toBe(true)
    expect(sponsorDansDirections('Direction financière', ['direction financiere'])).toBe(true)
    expect(sponsorDansDirections('Direction commerciale et ADV', d)).toBe(false)
    expect(sponsorDansDirections('Direction', d)).toBe(false)
    expect(sponsorDansDirections(null, d)).toBe(false)
    expect(sponsorDansDirections('Direction commerciale', [])).toBe(false)
  })
})
