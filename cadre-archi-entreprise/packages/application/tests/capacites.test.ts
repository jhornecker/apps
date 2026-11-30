import { type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { creerCapacite, gererLien, listerObjets, modifierObjet } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const ID = (v: string) => v as ObjetId

describe('CreerCapacite', () => {
  it('crée une zone, un quartier, un îlot puis une capacité métier, avec des ID successifs', async () => {
    const m = monde()
    const z = await creerCapacite(m.deps)({ titre: 'Frontaux et distribution', niveau: 'zone' })
    expect(z.ok && z.valeur).toMatchObject({ id: 'CAP-01', statut: 'active', niveau: 'zone', parent: null })
    const q = await creerCapacite(m.deps)({ titre: 'Relation et connaissance client', niveau: 'quartier', parent: 'CAP-01' as never })
    expect(q.ok && q.valeur).toMatchObject({ id: 'CAP-02', niveau: 'quartier', parent: 'CAP-01' })
    const i = await creerCapacite(m.deps)({ titre: 'Gestion de la prospection', niveau: 'ilot', parent: 'CAP-02' as never, criticite: 'haute', maturiteActuelle: 2, maturiteCible: 4 })
    expect(i.ok && i.valeur).toMatchObject({ id: 'CAP-03', parent: 'CAP-02', criticite: 'haute', maturiteCible: 4 })
    const c = await creerCapacite(m.deps)({ titre: 'Qualifier un prospect', niveau: 'capacite_metier', parent: 'CAP-03' as never })
    expect(c.ok && c.valeur).toMatchObject({ id: 'CAP-04', niveau: 'capacite_metier', parent: 'CAP-03' })
    const lue = await m.depot.lire('CAP-04' as never)
    expect(lue.ok && lue.valeur.type).toBe('capacite')
  })

  it('refuse un parent mal placé, manquant, inattendu, introuvable ou retiré, à chaque niveau', async () => {
    const m = monde()
    await m.poser(
      objets.capacite(), objets.capacite({ id: 'CAP-02', niveau: 'quartier', parent: 'CAP-01' }), objets.capacite({ id: 'CAP-03', niveau: 'ilot', parent: 'CAP-02' }),
      objets.capacite({ id: 'CAP-04', niveau: 'capacite_metier', parent: 'CAP-03' }), objets.capacite({ id: 'CAP-05', statut: 'retiree' }),
    )
    const refus = (e: Parameters<ReturnType<typeof creerCapacite>>[0]) => creerCapacite(m.deps)(e)
    const niveau = { code: 'validation', detail: 'parent_niveau' }
    // zone : aucun parent
    expect(await refus({ titre: 'x', niveau: 'zone', parent: 'CAP-01' as never })).toMatchObject({ ok: false, erreur: { detail: 'parent_interdit' } })
    // quartier : une zone
    expect(await refus({ titre: 'x', niveau: 'quartier' })).toMatchObject({ ok: false, erreur: { detail: 'parent_requis' } })
    expect(await refus({ titre: 'x', niveau: 'quartier', parent: 'CAP-02' as never })).toMatchObject({ ok: false, erreur: niveau })
    // îlot : un quartier
    expect(await refus({ titre: 'x', niveau: 'ilot' })).toMatchObject({ ok: false, erreur: { detail: 'parent_requis' } })
    expect(await refus({ titre: 'x', niveau: 'ilot', parent: 'CAP-01' as never })).toMatchObject({ ok: false, erreur: niveau })
    // capacité métier : un îlot
    expect(await refus({ titre: 'x', niveau: 'capacite_metier' })).toMatchObject({ ok: false, erreur: { detail: 'parent_requis' } })
    expect(await refus({ titre: 'x', niveau: 'capacite_metier', parent: 'CAP-02' as never })).toMatchObject({ ok: false, erreur: niveau })
    expect(await refus({ titre: 'x', niveau: 'capacite_metier', parent: 'CAP-04' as never })).toMatchObject({ ok: false, erreur: niveau })
    // parent introuvable, d'un autre type, retiré
    expect(await refus({ titre: 'x', niveau: 'quartier', parent: 'CAP-99' as never })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await refus({ titre: 'x', niveau: 'quartier', parent: 'ENJ-02' as never })).toMatchObject({ ok: false, erreur: niveau })
    expect(await refus({ titre: 'x', niveau: 'quartier', parent: 'CAP-05' as never })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('refuse un titre vide et une maturité hors de 1 à 5, sans rien écrire', async () => {
    const m = monde()
    expect((await creerCapacite(m.deps)({ titre: '  ', niveau: 'zone' })).ok).toBe(false)
    expect((await creerCapacite(m.deps)({ titre: 'x', niveau: 'zone', maturiteActuelle: 6 })).ok).toBe(false)
    expect(await m.depot.lister('capacite')).toEqual([])
  })

  it('est réservé à l’architecte', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const m = monde([role])
      expect(await creerCapacite(m.deps)({ titre: 'x', niveau: 'zone' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
})

describe('liens et modification d’une capacité', () => {
  it('une application sert une capacité : la couverture est requise', async () => {
    const m = monde()
    await m.poser(objets.capacite(), objets.application())
    expect(await gererLien(m.deps)({ id: ID('APP-001'), action: 'ajouter', lien: { type: 'sert', cible: 'CAP-01' as never, couverture: null } })).toMatchObject({
      ok: false, erreur: { code: 'validation', chemin: 'lien.couverture', detail: 'requis' },
    })
    const ok = await gererLien(m.deps)({ id: ID('APP-001'), action: 'ajouter', lien: { type: 'sert', cible: 'CAP-01' as never, couverture: 'partielle' } })
    expect(ok.ok && ok.valeur.liens).toEqual([{ type: 'sert', cible: 'CAP-01', couverture: 'partielle' }])
  })

  it('un enjeu vise une capacité, un gap porte sur une capacité', async () => {
    const m = monde()
    await m.poser(objets.capacite(), objets.enjeu(), objets.gap())
    const vise = await gererLien(m.deps)({ id: ID('ENJ-02'), action: 'ajouter', lien: { type: 'vise', cible: 'CAP-01' as never, niveau: null } })
    expect(vise.ok && vise.valeur.liens).toEqual([{ type: 'vise', cible: 'CAP-01', niveau: null }])
    const porte = await gererLien(m.deps)({ id: ID('G-03'), action: 'ajouter', lien: { type: 'porte_sur', cible: 'CAP-01' as never } })
    expect(porte.ok).toBe(true)
  })

  it('refuse un lien hors table ou depuis une capacité', async () => {
    const m = monde()
    await m.poser(objets.capacite(), objets.initiative())
    expect(await gererLien(m.deps)({ id: ID('INI-001'), action: 'ajouter', lien: { type: 'vise', cible: 'CAP-01' as never, niveau: 'reduit' } })).toMatchObject({ ok: false, erreur: { detail: 'lien_non_gerable' } })
    expect(await gererLien(m.deps)({ id: ID('CAP-01'), action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' as never, couverture: null } })).toMatchObject({ ok: false, erreur: { detail: 'lien_non_gerable' } })
  })

  it('se modifie par la liste blanche, jamais le niveau ni le parent', async () => {
    const m = monde()
    await m.poser(objets.capacite({ niveau: 'quartier', parent: 'CAP-09' }))
    const ok = await modifierObjet(m.deps)({ id: ID('CAP-01'), champs: { titre: 'Autre libellé', maturiteCible: 5, criticite: 'haute' } })
    expect(ok.ok && ok.valeur).toMatchObject({ titre: 'Autre libellé', maturiteCible: 5, criticite: 'haute' })
    for (const champ of ['parent', 'niveau', 'statut', 'liens']) {
      expect(await modifierObjet(m.deps)({ id: ID('CAP-01'), champs: { [champ]: 'x' } })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
    }
  })

  it('se liste avec ses colonnes', async () => {
    const m = monde()
    await m.poser(objets.capacite(), objets.capacite({ id: 'CAP-02', niveau: 'quartier', parent: 'CAP-01', criticite: 'haute' }))
    const r = await listerObjets(m.deps)({ type: 'capacite', filtres: { niveau: 'quartier' } })
    expect(r.ok && r.valeur.map((l) => [l.id, l.extrait])).toEqual([['CAP-02', { niveau: 'quartier', parent: 'CAP-01', responsableMetier: null, criticite: 'haute' }]])
  })
})
