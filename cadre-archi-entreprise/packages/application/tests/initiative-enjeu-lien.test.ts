import { describe, expect, it } from 'vitest'
import type { ObjetId } from '@cadre/domaine'
import { enjeuxServis, gererLien, listerObjets } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// Lien direct initiative → enjeu (LLD initiative-enjeu-tags) : gererLien (RG-IEJ-01 à 04), requête enjeuxServis, filtre `enjeu` de listerObjets (RG-IEJ-06).
const ENJ = (id: string, surcharge: object = {}) => objets.enjeu({ id, titre: `Enjeu ${id}`, ...surcharge })
const gapSert = (id: string, enjeux: string[], surcharge: object = {}) => objets.gap({ id, titre: `Gap ${id}`, liens: enjeux.map((cible) => ({ type: 'sert', cible, couverture: null })), ...surcharge })
const ajouter = (m: Monde, cible: string, extra: object = {}, id = 'INI-001') => gererLien(m.deps)({ id: id as ObjetId, action: 'ajouter', lien: { type: 'sert', cible, couverture: null, ...extra } as never })
const liensDe = async (m: Monde, id = 'INI-001') => ((await m.depot.lire(id as ObjetId)) as { valeur: { liens: unknown[] } }).valeur.liens

describe('gererLien : enjeux servis en direct', () => {
  it('ajoute puis retire un lien direct vers un enjeu stratégique ou opérationnel', async () => {
    const m = monde(); await m.poser(objets.initiative(), ENJ('ENJ-01', { niveau: 'strategique' }), ENJ('ENJ-02'))
    expect((await ajouter(m, 'ENJ-01')).ok).toBe(true)
    expect((await ajouter(m, 'ENJ-02')).ok).toBe(true)
    expect(await liensDe(m)).toEqual([{ type: 'sert', cible: 'ENJ-01', couverture: null }, { type: 'sert', cible: 'ENJ-02', couverture: null }])
    expect((await gererLien(m.deps)({ id: 'INI-001' as ObjetId, action: 'retirer', lien: { type: 'sert', cible: 'ENJ-01' } as never })).ok).toBe(true)
    expect(await liensDe(m)).toEqual([{ type: 'sert', cible: 'ENJ-02', couverture: null }])
  })

  it('RG-IEJ-01 : refuse une couverture sur le lien direct', async () => {
    const m = monde(); await m.poser(objets.initiative(), ENJ('ENJ-02'))
    expect(await ajouter(m, 'ENJ-02', { couverture: 'totale' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'couverture_sur_initiative' } })
    expect(await liensDe(m)).toEqual([])
  })

  it('RG-IEJ-02 : au plus 10 enjeux directs', async () => {
    const enjeux = Array.from({ length: 11 }, (_, i) => ENJ(`ENJ-${String(i + 1).padStart(2, '0')}`))
    const m = monde(); await m.poser(objets.initiative(), ...enjeux)
    for (const e of enjeux.slice(0, 10)) expect((await ajouter(m, e.id)).ok, e.id).toBe(true)
    expect(await ajouter(m, 'ENJ-11')).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'trop_d_enjeux' } })
    expect(await liensDe(m)).toHaveLength(10)
  })

  it('RG-IEJ-03 / UX-E42 : refuse un enjeu déprécié à l’ajout, mais un lien existant reste quand il l’est devenu', async () => {
    const m = monde(); await m.poser(objets.initiative(), ENJ('ENJ-02', { statut: 'deprecie', depreciation: { le: '2026-11-28', par: 'a.durand', motif: 'Abandonné', avant: 'valide' } }))
    expect(await ajouter(m, 'ENJ-02')).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'lien.cible', detail: 'cible_depreciee' } })
    const e = monde(); await e.poser(objets.initiative({ liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }] }), ENJ('ENJ-02', { statut: 'deprecie', depreciation: { le: '2026-11-28', par: 'a.durand', motif: 'Abandonné', avant: 'valide' } }))
    expect((await ajouter(e, 'ENJ-02')).ok).toBe(true)
    expect((await gererLien(e.deps)({ id: 'INI-001' as ObjetId, action: 'retirer', lien: { type: 'sert', cible: 'ENJ-02' } as never })).ok).toBe(true)
  })

  it('RG-IEJ-04 : refuse l’enjeu déjà servi via un gap visé ; l’inverse (gap posé après) reste permis', async () => {
    const m = monde(); await m.poser(objets.initiative({ liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }] }), gapSert('G-03', ['ENJ-02']), ENJ('ENJ-02'), ENJ('ENJ-03'))
    expect(await ajouter(m, 'ENJ-02')).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'deja_servi_via_gap' } })
    expect((await ajouter(m, 'ENJ-03')).ok).toBe(true)
    const inverse = monde(); await inverse.poser(objets.initiative({ liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }] }), gapSert('G-03', ['ENJ-02']), ENJ('ENJ-02'))
    expect((await gererLien(inverse.deps)({ id: 'INI-001' as ObjetId, action: 'ajouter', lien: { type: 'vise', cible: 'G-03', niveau: 'reduit' } as never })).ok).toBe(true)
  })

  it('RG-IEJ-04 : un gap abandonné ne compte pas pour « via un gap »', async () => {
    const m = monde(); await m.poser(objets.initiative({ liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }] }), gapSert('G-03', ['ENJ-02'], { statut: 'abandonne' }), ENJ('ENJ-02'))
    expect((await ajouter(m, 'ENJ-02')).ok).toBe(true)
  })

  it('refuse un enjeu inexistant, et un lecteur', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await ajouter(m, 'ENJ-09')).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const l = monde(['lecteur']); await l.poser(objets.initiative(), ENJ('ENJ-02'))
    expect(await ajouter(l, 'ENJ-02')).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })

  it('un porteur gère le lien sur ses initiatives seulement', async () => {
    const m = monde(['porteur'], 'p.martin')
    await m.poser(objets.initiative({ porteur: 'p.martin' }), objets.initiative({ id: 'INI-002', porteur: 'autre', creePar: 'autre' }), ENJ('ENJ-02'))
    expect((await ajouter(m, 'ENJ-02')).ok).toBe(true)
    expect(await ajouter(m, 'ENJ-02', {}, 'INI-002')).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('enjeuxServis', () => {
  const monter = async (roles: Parameters<typeof monde>[0] = ['lecteur']) => {
    const m = monde(roles)
    await m.poser(
      ENJ('ENJ-01', { niveau: 'strategique' }), ENJ('ENJ-02', { liens: [{ type: 'repond_a', cible: 'ENJ-01' }] }), ENJ('ENJ-03', { niveau: 'strategique' }), ENJ('ENJ-04', { statut: 'deprecie', depreciation: { le: '2026-11-28', par: 'a.durand', motif: 'Abandonné', avant: 'valide' } }),
      gapSert('G-03', ['ENJ-02', 'ENJ-03']),
      objets.initiative({ liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }, { type: 'sert', cible: 'ENJ-04', couverture: null }, { type: 'vise', cible: 'G-03', niveau: 'reduit' }] }),
    )
    return m
  }

  it('rend les enjeux directs et via un gap, une fois chacun (direct l’emporte), avec les codes de l’arbre', async () => {
    const m = await monter()
    const r = await enjeuxServis(m.deps)({ initiative: 'INI-001' })
    expect(r).toEqual({
      ok: true,
      valeur: {
        lignes: [
          { id: 'ENJ-02', code: 'O1.1', titre: 'Enjeu ENJ-02', niveau: 'operationnel', statut: 'valide', lien: 'direct' },
          { id: 'ENJ-03', code: 'S2', titre: 'Enjeu ENJ-03', niveau: 'strategique', statut: 'valide', lien: 'via_gap' },
          { id: 'ENJ-04', code: null, titre: 'Enjeu ENJ-04', niveau: 'operationnel', statut: 'deprecie', lien: 'direct' },
        ],
      },
    })
  })

  it('un gap abandonné ne sert plus d’enjeu à l’initiative qui le vise', async () => {
    const m = monde(); await m.poser(ENJ('ENJ-02'), gapSert('G-03', ['ENJ-02'], { statut: 'abandonne' }), objets.initiative({ liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }] }))
    expect(await enjeuxServis(m.deps)({ initiative: 'INI-001' })).toEqual({ ok: true, valeur: { lignes: [] } })
  })

  it('une initiative sans enjeu rend une liste vide ; inconnue, introuvable ; ID invalide, validation', async () => {
    const m = monde(['lecteur']); await m.poser(objets.initiative())
    expect(await enjeuxServis(m.deps)({ initiative: 'INI-001' })).toEqual({ ok: true, valeur: { lignes: [] } })
    expect(await enjeuxServis(m.deps)({ initiative: 'INI-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await enjeuxServis(m.deps)({ initiative: '../x' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('refuse un appelant sans identité', async () => {
    const m = await monter()
    const r = await enjeuxServis({ ...m.deps, identite: { utilisateur: () => undefined } })({ initiative: 'INI-001' })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'non_authentifie' } })
  })
})

describe('listerObjets : filtre enjeu et tags', () => {
  it('un gap abandonné ne fait pas servir l’enjeu à l’initiative qui le vise (la liste des gaps reste inchangée)', async () => {
    const m = monde(['lecteur'])
    await m.poser(ENJ('ENJ-02'), gapSert('G-03', ['ENJ-02'], { statut: 'abandonne' }), objets.initiative({ id: 'INI-001', liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }] }))
    const r = await listerObjets(m.deps)({ type: 'initiative', enjeu: 'ENJ-02' as never })
    expect(r.ok && r.valeur.map((l) => l.id)).toEqual([])
    const g = await listerObjets(m.deps)({ type: 'gap', enjeu: 'ENJ-02' as never })
    expect(g.ok && g.valeur.map((l) => l.id)).toEqual(['G-03'])
  })

  it('RG-IEJ-06 : les initiatives qui servent l’enjeu en direct ou via un gap, une fois chacune', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      ENJ('ENJ-02'), gapSert('G-03', ['ENJ-02']),
      objets.initiative({ id: 'INI-001', liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }] }),
      objets.initiative({ id: 'INI-002', liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }] }),
      objets.initiative({ id: 'INI-003', liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }, { type: 'vise', cible: 'G-03', niveau: 'reduit' }] }),
      objets.initiative({ id: 'INI-004' }),
    )
    const r = await listerObjets(m.deps)({ type: 'initiative', enjeu: 'ENJ-02' as never })
    expect(r.ok && r.valeur.map((l) => l.id)).toEqual(['INI-001', 'INI-002', 'INI-003'])
    const g = await listerObjets(m.deps)({ type: 'gap', enjeu: 'ENJ-02' as never })
    expect(g.ok && g.valeur.map((l) => l.id)).toEqual(['G-03'])
  })

  it('un enjeu stratégique ne compte que ses liens directs', async () => {
    const m = monde(['lecteur'])
    await m.poser(ENJ('ENJ-01', { niveau: 'strategique' }), ENJ('ENJ-02', { liens: [{ type: 'repond_a', cible: 'ENJ-01' }] }), objets.initiative({ id: 'INI-001', liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }] }), objets.initiative({ id: 'INI-002', liens: [{ type: 'sert', cible: 'ENJ-01', couverture: null }] }))
    const r = await listerObjets(m.deps)({ type: 'initiative', enjeu: 'ENJ-01' as never })
    expect(r.ok && r.valeur.map((l) => l.id)).toEqual(['INI-002'])
  })

  it('chaque ligne porte ses tags', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.initiative({ tags: ['Impact : finance', 'urgent'] }), objets.application({ tags: ['x'] }))
    const i = await listerObjets(m.deps)({ type: 'initiative' })
    expect(i.ok && i.valeur[0]?.tags).toEqual(['Impact : finance', 'urgent'])
    const a = await listerObjets(m.deps)({ type: 'application' })
    expect(a.ok && a.valeur[0]?.tags).toEqual(['x'])
  })
})
