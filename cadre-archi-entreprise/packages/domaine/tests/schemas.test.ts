import { describe, expect, it } from 'vitest'
import { ContenuSchema, SourceSchema, disposer, erreursSchema, estInterne, type ElementSchema } from '../src/index.ts'

const el = (cle: string, type: ElementSchema['type'], application: string | null = null): ElementSchema =>
  ({ cle, nom: cle.toUpperCase(), type, description: '', application: application as ElementSchema['application'] })
const rel = (de: string, vers: string, libelle = 'API') => ({ de, vers, libelle, technologie: '' })

const C1 = { elements: [el('dist', 'personne'), el('portail', 'systeme'), el('crm', 'externe')], relations: [rel('dist', 'portail', 'utilise'), rel('portail', 'crm')] }
const C2 = {
  elements: [el('dist', 'personne'), el('web', 'application'), el('api', 'composant'), el('bdd', 'base'), el('crm', 'externe')],
  relations: [rel('dist', 'web'), rel('web', 'api'), rel('api', 'bdd', 'SQL'), rel('api', 'crm')],
}

describe('erreursSchema', () => {
  it('accepte un C1 et un C2 cohérents', () => {
    expect(erreursSchema('c1', C1)).toEqual([])
    expect(erreursSchema('c2', C2)).toEqual([])
  })
  it('refuse les clés dupliquées, relations inconnues, vers soi et doublons', () => {
    const c = { elements: [el('a', 'systeme'), el('a', 'externe')], relations: [rel('a', 'zz'), rel('a', 'a'), rel('a', 'a')] }
    expect(erreursSchema('c1', c)).toEqual(expect.arrayContaining(['cle_dupliquee', 'relation_inconnue', 'relation_vers_soi', 'relation_dupliquee']))
  })
  it('C1 : un seul système, pas de conteneur', () => {
    expect(erreursSchema('c1', { elements: [el('a', 'externe')], relations: [] })).toContain('systeme_unique')
    expect(erreursSchema('c1', { elements: [el('a', 'systeme'), el('b', 'systeme')], relations: [] })).toContain('systeme_unique')
    expect(erreursSchema('c1', { elements: [el('a', 'systeme'), el('b', 'base')], relations: [] })).toContain('type_interdit')
  })
  it('C2 : au moins un conteneur ; une personne ne représente pas une application', () => {
    expect(erreursSchema('c2', { elements: [el('p', 'personne')], relations: [] })).toContain('aucun_conteneur')
    expect(erreursSchema('c2', { elements: [el('p', 'personne', 'APP-001'), el('w', 'application')], relations: [] })).toContain('application_interdite')
  })
})

describe('schémas zod', () => {
  it('refuse les champs inconnus, les clés mal formées et plus de 40 éléments', () => {
    expect(ContenuSchema.safeParse({ ...C1, extra: 1 }).success).toBe(false)
    expect(ContenuSchema.safeParse({ elements: [{ cle: '../x', nom: 'n', type: 'externe' }], relations: [] }).success).toBe(false)
    expect(ContenuSchema.safeParse({ elements: Array.from({ length: 41 }, (_, i) => el(`e${String(i)}`, 'externe')), relations: [] }).success).toBe(false)
  })
  it('la source exige niveau, titre, origine et date', () => {
    expect(SourceSchema.safeParse({ niveau: 'c1', titre: 'T', origine: 'faits', genereLe: '2026-11-29', ...C1 }).success).toBe(true)
    expect(SourceSchema.safeParse({ niveau: 'c3', titre: 'T', origine: 'faits', genereLe: '2026-11-29', ...C1 }).success).toBe(false)
  })
  it('estInterne : C1 le système seul, C2 les conteneurs', () => {
    expect(estInterne('c1', 'systeme')).toBe(true)
    expect(estInterne('c1', 'application')).toBe(false)
    expect(estInterne('c2', 'base')).toBe(true)
    expect(estInterne('c2', 'externe')).toBe(false)
  })
})

describe('disposer', () => {
  const chevauche = (a: { x: number; y: number; l: number; h: number }, b: typeof a): boolean =>
    a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h
  const sansChevauchement = (d: ReturnType<typeof disposer>): boolean =>
    d.noeuds.every((n, i) => d.noeuds.slice(i + 1).every((m) => !chevauche(n, m)))

  it('C1 : la personne à gauche, le système au centre, le système voisin à droite, sans périmètre', () => {
    const d = disposer({ niveau: 'c1', ...C1 })
    const x = (c: string): number => d.noeuds.find((n) => n.cle === c)?.x ?? -1
    expect(x('dist')).toBeLessThan(x('portail'))
    expect(x('portail')).toBeLessThan(x('crm'))
    expect(d.perimetre).toBeNull()
    expect(d.liens).toHaveLength(2)
    expect(sansChevauchement(d)).toBe(true)
  })
  it('C2 : périmètre englobant tous les conteneurs et aucun externe', () => {
    const d = disposer({ niveau: 'c2', ...C2 })
    const p = d.perimetre
    expect(p).not.toBeNull()
    if (p === null) return
    for (const n of d.noeuds) {
      const dedans = n.x >= p.x && n.x + n.l <= p.x + p.l && n.y >= p.y && n.y + n.h <= p.y + p.h
      expect(dedans).toBe(n.interne)
    }
    expect(sansChevauchement(d)).toBe(true)
  })
  it('est déterministe et reste dans le cadre', () => {
    const a = disposer({ niveau: 'c2', ...C2 })
    expect(disposer({ niveau: 'c2', ...C2 })).toEqual(a)
    for (const n of a.noeuds) expect(n.x >= 0 && n.y >= 0 && n.x + n.l <= a.largeur && n.y + n.h <= a.hauteur).toBe(true)
  })
  it('deux relations entre mêmes nœuds ne se superposent pas ; un cycle ne boucle pas', () => {
    const c = { elements: [el('a', 'application'), el('b', 'application')], relations: [rel('a', 'b', 'x'), rel('b', 'a', 'y')] }
    const d = disposer({ niveau: 'c2', ...c })
    expect(d.liens).toHaveLength(2)
    expect(d.liens[0]?.y1 === d.liens[1]?.y2 && d.liens[0]?.y2 === d.liens[1]?.y1).toBe(false)
  })
  it('contourne une forme que le segment direct traverserait (point de passage)', () => {
    // a et c alignés avec b entre eux : a -> c traverserait b
    const c = {
      elements: [el('a', 'externe'), el('b', 'application'), el('c', 'externe'), el('z', 'personne')],
      relations: [rel('z', 'b'), rel('b', 'c'), rel('a', 'c'), rel('b', 'a')],
    }
    const d = disposer({ niveau: 'c2', ...c })
    const evite = d.liens.filter((l) => l.via !== null)
    for (const l of evite) {
      expect(l.lx).toBe(l.via?.x)
      for (const n of d.noeuds.filter((m) => m.cle !== l.de && m.cle !== l.vers)) {
        const dedans = (x: number, y: number): boolean => x > n.x + 6 && x < n.x + n.l - 6 && y > n.y + 6 && y < n.y + n.h - 6
        expect(dedans(l.via?.x ?? 0, l.via?.y ?? 0)).toBe(false)
      }
    }
    expect(d.liens).toHaveLength(4)
  })
  it('ignore une relation vers une clé inconnue', () => {
    expect(disposer({ niveau: 'c1', elements: [el('s', 'systeme')], relations: [rel('s', 'zz')] }).liens).toEqual([])
  })
})
