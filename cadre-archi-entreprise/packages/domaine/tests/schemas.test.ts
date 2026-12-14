import { describe, expect, it } from 'vitest'
import {
  ContenuAssistant, ContenuSchema, HAUTEUR_BOITE_EDITEUR, LARGEUR_BOITE_EDITEUR, ModeEchange, SourceSchema, disposer, disposerManuel, dispositionDe, ecartSchemas,
  emplacementLibre, erreursSchema, estInterne, miseEnPage, type ElementSchema,
} from '../src/index.ts'

const el = (cle: string, type: ElementSchema['type'], application: string | null = null): ElementSchema =>
  ({ cle, nom: cle.toUpperCase(), type, description: '', application: application as ElementSchema['application'], technologies: '', x: null, y: null })
const rel = (de: string, vers: string, libelle = 'API') => ({ de, vers, libelle, technologie: '', mode: null })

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
  it('refuse les clés dupliquées et les relations inconnues, pas les flux vers soi ni en double (schéma libre)', () => {
    const c = { elements: [el('a', 'systeme'), el('a', 'externe')], relations: [rel('a', 'zz'), rel('a', 'a'), rel('a', 'a')] }
    const erreurs = erreursSchema('c1', c)
    expect(erreurs).toEqual(expect.arrayContaining(['cle_dupliquee', 'relation_inconnue']))
    expect(erreurs).not.toContain('relation_vers_soi')
    expect(erreurs).not.toContain('relation_dupliquee')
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

const place = (e: ElementSchema, x: number, y: number): ElementSchema => ({ ...e, x, y })

describe('champs de l\'éditeur et anciennes sources', () => {
  it('une ancienne source se relit avec les valeurs par défaut', () => {
    const ancienne = {
      niveau: 'c1', titre: 'T', origine: 'faits', genereLe: '2026-11-29',
      elements: [{ cle: 'a', nom: 'A', type: 'systeme', description: '', application: null }],
      relations: [{ de: 'a', vers: 'a', libelle: 'x', technologie: '' }],
    }
    const lu = SourceSchema.parse(ancienne)
    expect(lu).toMatchObject({ face: 'actuel', genese: null, revision: 0 })
    expect(lu.elements[0]).toMatchObject({ technologies: '', x: null, y: null })
    expect(lu.relations[0]?.mode).toBeNull()
  })
  it('refuse un mode inconnu, une position négative ou hors borne, des technologies trop longues', () => {
    expect(ModeEchange.safeParse('synchrone').success).toBe(false)
    expect(ModeEchange.safeParse('api_synchrone').success).toBe(true)
    const base = { cle: 'a', nom: 'A', type: 'systeme' }
    const lire = (extra: object): boolean => ContenuSchema.safeParse({ elements: [{ ...base, ...extra }], relations: [] }).success
    expect(lire({ x: -10, y: 0 })).toBe(false)
    expect(lire({ x: 20_001, y: 0 })).toBe(false)
    expect(lire({ technologies: 'x'.repeat(81) })).toBe(false)
    expect(lire({ x: 10, y: 20, technologies: 'Java' })).toBe(true)
  })
  it('la sortie du modèle n\'accepte ni x ni y', () => {
    const e = { cle: 'a', nom: 'A', type: 'systeme', description: '', application: null }
    expect(ContenuAssistant.safeParse({ elements: [e], relations: [] }).success).toBe(true)
    expect(ContenuAssistant.safeParse({ elements: [{ ...e, x: 10, y: 10 }], relations: [] }).success).toBe(false)
  })
})

describe('doublon de flux normalisé', () => {
  it('même libellé aux majuscules et espaces près : permis (schéma libre)', () => {
    const c = { elements: [el('a', 'systeme'), el('b', 'externe')], relations: [rel('a', 'b', 'Envoie  les commandes'), rel('a', 'b', '  envoie les COMMANDES ')] }
    expect(erreursSchema('c1', c)).toEqual([])
  })
  it('libellés différents entre les mêmes boîtes : permis', () => {
    const c = { elements: [el('a', 'systeme'), el('b', 'externe')], relations: [rel('a', 'b', 'Commande'), rel('a', 'b', 'Annulation')] }
    expect(erreursSchema('c1', c)).toEqual([])
  })
})

describe('disposition aux positions enregistrées', () => {
  const eltsC2 = [
    place(el('dist', 'personne'), 20, 100), place(el('web', 'application'), 300, 100), place(el('api', 'composant'), 300, 300), place(el('crm', 'externe'), 700, 200),
  ]
  const relsC2 = [rel('dist', 'web'), rel('web', 'api'), rel('api', 'crm')]

  it('sans position : disposition automatique inchangée', () => {
    const source = { niveau: 'c2' as const, ...C2 }
    expect(dispositionDe(source)).toEqual(disposer(source))
    expect(dispositionDe(source).noeuds[0]?.l).toBe(220)
  })
  it('avec positions : boîtes 190 × 88 aux positions, cadre C2 autour des internes, taille = englobante + 40', () => {
    const d = dispositionDe({ niveau: 'c2', elements: eltsC2, relations: relsC2 })
    expect(d).toEqual(disposerManuel({ niveau: 'c2', elements: eltsC2, relations: relsC2 }))
    const web = d.noeuds.find((n) => n.cle === 'web')
    expect(web).toMatchObject({ x: 300, y: 100, l: LARGEUR_BOITE_EDITEUR, h: HAUTEUR_BOITE_EDITEUR, interne: true })
    expect(d.perimetre).toEqual({ x: 272, y: 56, l: 400, h: 360 })
    expect(d.largeur).toBe(890 + 40)
    expect(d.hauteur).toBe(416 + 40)
    expect(d.liens).toHaveLength(3)
  })
  it('C1 : pas de cadre ; technologies et mode repris dans la disposition', () => {
    const elements = [{ ...place(el('s', 'systeme'), 100, 100), technologies: 'Java · Postgres' }, place(el('crm', 'externe'), 500, 100)]
    const d = dispositionDe({ niveau: 'c1', elements, relations: [{ ...rel('s', 'crm'), mode: 'evenement' }] })
    expect(d.perimetre).toBeNull()
    expect(d.noeuds[0]?.technologies).toBe('Java · Postgres')
    expect(d.liens[0]?.mode).toBe('evenement')
  })
  it('une boîte sans position se pose sous la plus basse, sans chevaucher', () => {
    const elements = [place(el('a', 'application'), 100, 100), place(el('b', 'application'), 400, 200), el('c', 'externe'), el('d', 'externe')]
    const d = dispositionDe({ niveau: 'c2', elements, relations: [] })
    const c = d.noeuds.find((n) => n.cle === 'c')
    const dd = d.noeuds.find((n) => n.cle === 'd')
    expect(c).toMatchObject({ x: 100, y: 340 })
    expect(dd).toMatchObject({ x: 100, y: 480 })
  })
  it('emplacementLibre : 60/60 sans boîte placée, sinon sous la plus basse, aligné sur la première', () => {
    expect(emplacementLibre({ elements: [] })).toEqual({ x: 60, y: 60 })
    expect(emplacementLibre({ elements: [el('a', 'externe')] })).toEqual({ x: 60, y: 60 })
    expect(emplacementLibre({ elements: [place(el('a', 'externe'), 123, 40), place(el('b', 'externe'), 300, 200)] })).toEqual({ x: 120, y: 340 })
  })
  it('un lien traversant une boîte est contourné comme en disposition automatique', () => {
    const elements = [place(el('a', 'externe'), 0, 100), place(el('b', 'application'), 300, 100), place(el('c', 'externe'), 600, 100)]
    const d = disposerManuel({ niveau: 'c2', elements, relations: [rel('a', 'c')] })
    expect(d.liens[0]?.via).not.toBeNull()
  })
})

describe('miseEnPage', () => {
  const contenu = {
    elements: [el('p', 'personne'), el('w', 'application'), el('x', 'externe')],
    relations: [rel('p', 'w'), rel('w', 'x')],
  }
  it('personnes à gauche, système au centre, externes à droite, positions alignées sur 10', () => {
    const m = miseEnPage(contenu)
    const pos = (c: string): number => m.elements.find((e) => e.cle === c)?.x ?? -1
    expect(pos('p')).toBeLessThan(pos('w'))
    expect(pos('w')).toBeLessThan(pos('x'))
    for (const e of m.elements) expect(((e.x ?? 1) % 10) + ((e.y ?? 1) % 10)).toBe(0)
    expect(contenu.elements[0]?.x).toBeNull() // l'entrée n'est pas modifiée
  })
  it('la variante 1 est horizontale : les personnes au-dessus du centre, les externes en dessous', () => {
    const m = miseEnPage(contenu, 1)
    const y = (c: string): number => m.elements.find((e) => e.cle === c)?.y ?? -1
    expect(y('p')).toBeLessThan(y('w'))
    expect(y('w')).toBeLessThan(y('x'))
  })
})

describe('ecartSchemas', () => {
  const nom = (e: ElementSchema, n: string): ElementSchema => ({ ...e, nom: n })
  const actuel = {
    elements: [el('a', 'systeme'), el('b', 'externe'), el('c', 'externe')],
    relations: [rel('a', 'b', 'Lit'), rel('a', 'c', 'Envoie')],
  }
  it('identique, positions ignorées : écart vide', () => {
    const cible = { elements: actuel.elements.map((e, i) => place(e, i * 10, 20)), relations: actuel.relations }
    expect(ecartSchemas(actuel, cible)).toEqual({ boitesAjoutees: [], boitesRetirees: [], boitesModifiees: [], fluxAjoutes: [], fluxRetires: [], fluxModifies: [] })
  })
  it('boîtes ajoutées, retirées et modifiées, avec leurs noms', () => {
    const cible = { elements: [nom(el('a', 'systeme'), 'Portail'), { ...el('b', 'externe'), technologies: 'REST' }, el('d', 'externe')], relations: [] }
    const e = ecartSchemas(actuel, cible)
    expect(e.boitesAjoutees).toEqual([{ cle: 'd', nom: 'D' }])
    expect(e.boitesRetirees).toEqual([{ cle: 'c', nom: 'C' }])
    expect(e.boitesModifiees).toEqual([{ cle: 'a', nom: 'Portail', champs: ['nom'] }, { cle: 'b', nom: 'B', champs: ['technologies'] }])
  })
  it('flux : ajouté, retiré, modifié (même départ et arrivée), libellé comparé normalisé', () => {
    const cible = {
      elements: [...actuel.elements, el('d', 'externe')],
      relations: [rel('a', 'b', '  LIT '), rel('a', 'c', 'Reçoit'), rel('a', 'd', 'Nouveau')],
    }
    const e = ecartSchemas(actuel, cible)
    expect(e.fluxAjoutes.map((f) => f.libelle)).toEqual(['Nouveau'])
    expect(e.fluxAjoutes[0]).toMatchObject({ deNom: 'A', versNom: 'D' })
    expect(e.fluxRetires).toEqual([])
    expect(e.fluxModifies).toHaveLength(1)
    expect(e.fluxModifies[0]).toMatchObject({ avant: { libelle: 'Envoie', versNom: 'C' }, apres: { libelle: 'Reçoit' } })
  })
  it('flux retiré ; technologie ou mode changé : modifié', () => {
    const cible = { elements: actuel.elements, relations: [{ ...rel('a', 'b', 'Lit'), mode: 'batch' as const }] }
    const e = ecartSchemas(actuel, cible)
    expect(e.fluxModifies).toHaveLength(1)
    expect(e.fluxModifies[0]?.apres.mode).toBe('batch')
    expect(e.fluxRetires.map((f) => f.libelle)).toEqual(['Envoie'])
  })
})

describe('schéma libre : boucle et multiensemble', () => {
  const c = { elements: [place(el('a', 'systeme'), 0, 0), el('b', 'externe')], relations: [rel('a', 'a', 'Boucle'), rel('a', 'a', 'Boucle'), rel('a', 'b')] }
  it('un flux vers soi se dessine en boucle au-dessus du coin haut droit, coordonnées positives, les doublons décalés', () => {
    const liens = dispositionDe({ niveau: 'c1', ...c }).liens.filter((l) => l.de === 'a' && l.vers === 'a')
    expect(liens).toHaveLength(2)
    for (const l of liens) {
      expect(l.via).not.toBeNull()
      for (const v of [l.x1, l.y1, l.x2, l.y2, l.via?.x ?? 0, l.via?.y ?? 0]) expect(v).toBeGreaterThanOrEqual(0)
    }
    expect(liens[0]?.via).not.toEqual(liens[1]?.via)
    expect(disposer({ niveau: 'c1', ...c }).liens.filter((l) => l.de === l.vers)).toHaveLength(2)
  })
  it('écart en multiensemble : un doublon retiré dans la cible est un flux retiré', () => {
    const cible = { elements: c.elements, relations: [rel('a', 'a', 'Boucle'), rel('a', 'b')] }
    const e = ecartSchemas(c, cible)
    expect(e.fluxRetires.map((f) => f.libelle)).toEqual(['Boucle'])
    expect(e.fluxAjoutes).toEqual([])
    expect(ecartSchemas(c, c).fluxRetires).toEqual([])
  })
})
