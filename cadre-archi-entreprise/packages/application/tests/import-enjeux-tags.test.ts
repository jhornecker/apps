import { describe, expect, it } from 'vitest'
import { importerDocuments, LecteurClasseurMemoire, lireLotImport, validerObjetImporte, type Cellule } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// Import : colonnes `enjeux` (lien direct `sert`) et `tags` de la feuille `initiatives` (LLD initiative-enjeu-tags § 4).
const COLONNES = ['id', 'titre', 'categorie', 'enjeux', 'tags']
const fichier = (...lignes: readonly (readonly Cellule[])[]) =>
  LecteurClasseurMemoire.octetsDe({ feuilles: [{ nom: 'initiatives', lignes: [COLONNES, COLONNES.map(() => 'libellé'), ...lignes] }] })

describe('import des enjeux servis et des tags', () => {
  it('lit les enjeux en liens `sert` sans couverture et les tags un par élément, puis intègre', async () => {
    const m = monde(); await m.poser(objets.enjeu({ id: 'ENJ-02' }), objets.enjeu({ id: 'ENJ-03', niveau: 'strategique' }))
    const r = await importerDocuments(m.deps)({ nom: 'i.xlsx', contenu: fichier(['INI-001', 'Portail', 'evolution', 'ENJ-02;ENJ-03', 'Impact : finance; Data : produit']) })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const ligne = r.valeur.objets[0]
    expect(ligne?.erreurs).toEqual([])
    expect(ligne?.brut).toMatchObject({ enjeux: 'ENJ-02;ENJ-03' })
    expect((await validerObjetImporte(m.deps)({ lot: r.valeur.id, cle: ligne?.cle ?? '' })).ok).toBe(true)
    const ini = await m.depot.lire('INI-001' as never)
    expect(ini.ok && ini.valeur).toMatchObject({
      tags: ['Impact : finance', 'Data : produit'],
      liens: [{ type: 'sert', cible: 'ENJ-02', couverture: null }, { type: 'sert', cible: 'ENJ-03', couverture: null }],
    })
  })

  it('signale un enjeu inconnu, un identifiant invalide, et refuse à l’intégration un tag hors bornes (RG-TAG-03) ou plus de 10 enjeux (RG-IEJ-02)', async () => {
    const m = monde(); await m.poser(...Array.from({ length: 11 }, (_, i) => objets.enjeu({ id: `ENJ-${String(i + 1).padStart(2, '0')}` })))
    const onze = Array.from({ length: 11 }, (_, i) => `ENJ-${String(i + 1).padStart(2, '0')}`).join(';')
    const r = await importerDocuments(m.deps)({ nom: 'i.xlsx', contenu: fichier(
      ['INI-001', 'A', 'evolution', 'ENJ-99', null], ['INI-002', 'B', 'evolution', 'enjeu 2', null], ['INI-003', 'C', 'evolution', null, `Impact : ${'x'.repeat(80)}`], ['INI-004', 'D', 'evolution', onze, null],
    ) })
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    const lot = await lireLotImport(m.deps)({ lot: r.valeur.id })
    const erreurs = lot.ok ? lot.valeur.objets.map((o) => o.erreurs) : []
    expect(erreurs[0]).toEqual([{ colonne: 'enjeux', code: 'lien_cible_inconnue' }])
    expect(erreurs[1]).toEqual([{ colonne: 'enjeux', code: 'id_invalide' }])
    const refuse = async (i: number) => validerObjetImporte(m.deps)({ lot: r.valeur.id, cle: r.valeur.objets[i]?.cle ?? '' })
    expect(await refuse(2)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'tag_trop_long' } })
    expect(await refuse(3)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'trop_d_enjeux' } })
  })

  it('refuse à l’intégration un enjeu abandonné (RG-IEJ-03) et un enjeu déjà servi par un gap visé (RG-IEJ-04), sans bloquer un gap abandonné', async () => {
    const m = monde()
    await m.poser(
      objets.enjeu({ id: 'ENJ-02', statut: 'deprecie', depreciation: { le: '2026-11-28', par: 'a.durand', motif: 'Abandonné', avant: 'valide' } }), objets.enjeu({ id: 'ENJ-03' }), objets.enjeu({ id: 'ENJ-04' }),
      objets.gap({ id: 'G-03', liens: [{ type: 'sert', cible: 'ENJ-03', couverture: null }] }),
      objets.gap({ id: 'G-04', statut: 'abandonne', liens: [{ type: 'sert', cible: 'ENJ-04', couverture: null }] }),
    )
    const colonnes = [...COLONNES, 'gapsVises']
    const contenu = LecteurClasseurMemoire.octetsDe({ feuilles: [{ nom: 'initiatives', lignes: [colonnes, colonnes.map(() => 'libellé'),
      ['INI-001', 'A', 'evolution', 'ENJ-02', null, null], ['INI-002', 'B', 'evolution', 'ENJ-03', null, 'G-03'], ['INI-003', 'C', 'evolution', 'ENJ-04', null, 'G-04'],
    ] }] })
    const r = await importerDocuments(m.deps)({ nom: 'i.xlsx', contenu })
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    const valider = async (i: number) => validerObjetImporte(m.deps)({ lot: r.valeur.id, cle: r.valeur.objets[i]?.cle ?? '' })
    expect(await valider(0)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'cible_depreciee' } })
    expect(await valider(1)).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'deja_servi_via_gap' } })
    expect((await valider(2)).ok).toBe(true)
  })
})
