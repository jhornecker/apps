import { describe, expect, it } from 'vitest'
import { MODELE_CADRE, type PointChecklist, type Role } from '@cadre/domaine'
import { composerUseCases, IdentiteMemoire, ParametrageChecklistMepMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

const mondeChecklist = (parametrage = new ParametrageChecklistMepMemoire()) => {
  const m = monde(['architecte'])
  const cas = (...roles: Role[]) => composerUseCases({ ...m.deps, parametrageChecklistMep: parametrage, identite: IdentiteMemoire.avecRoles('u.test', ...roles) })
  return { ...m, parametrage, cas }
}
const ok = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(`refus inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const extra: PointChecklist = { id: 'gel_perimetre', rubrique: 'contenu', libelle: 'Gel du périmètre', remplissage: { par: 'manuel', qui: 'architecte' }, actif: true }

describe('lireChecklistMep', () => {
  it('tout rôle lit ; sans fichier : le modèle Cadre, ses points Cadre repérés', async () => {
    const w = mondeChecklist()
    for (const r of ['architecte', 'decideur', 'porteur', 'lecteur', 'responsable_production'] as const) {
      const v = ok(await w.cas(r).lireChecklistMep())
      expect(v).toMatchObject({ source: 'defaut', erreur: null, modifiable: r === 'architecte' || r === 'responsable_production', modele: { version: 1 } })
      expect(v.pointsCadre).toEqual(MODELE_CADRE.points.filter((p) => p.remplissage.par === 'cadre').map((p) => p.id))
    }
  })
  it('fichier invalide : modèle Cadre, erreur neutre, non modifiable, sans lever', async () => {
    const w = mondeChecklist(new ParametrageChecklistMepMemoire(undefined, true))
    expect(ok(await w.cas('lecteur').lireChecklistMep())).toMatchObject({ source: 'defaut', erreur: 'yaml_invalide', modifiable: false })
    expect(ok(await mondeChecklist(new ParametrageChecklistMepMemoire(undefined, true)).cas('architecte').lireChecklistMep()).modifiable).toBe(false)
  })
  it('sans identité : refusé', async () => {
    const w = mondeChecklist()
    expect(await w.cas().lireChecklistMep()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('modifierChecklistMep', () => {
  it('architecte et responsable de la production écrivent : version +1, relue ensuite', async () => {
    const w = mondeChecklist()
    expect(ok(await w.cas('architecte').modifierChecklistMep({ points: [...MODELE_CADRE.points, extra] })).version).toBe(2)
    expect(ok(await w.cas('responsable_production').modifierChecklistMep({ points: [...MODELE_CADRE.points] })).version).toBe(3)
    expect(ok(await w.cas('lecteur').lireChecklistMep())).toMatchObject({ source: 'fichier', modele: { version: 3 } })
  })
  it('refuse les autres rôles, journalise, n\'écrit rien', async () => {
    const w = mondeChecklist()
    for (const r of ['decideur', 'porteur', 'lecteur'] as const) {
      expect(await w.cas(r).modifierChecklistMep({ points: [] }), r).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: 'modifierChecklistMep' } })
      expect(await w.cas(r).reinitialiserChecklistMep(), r).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    expect((await w.parametrage.lire()).source).toBe('defaut')
  })
  it('refuse la suppression d\'un point Cadre, accepte sa désactivation et le retrait d\'un point manuel', async () => {
    const w = mondeChecklist()
    const admin = w.cas('architecte')
    ok(await admin.modifierChecklistMep({ points: [...MODELE_CADRE.points, extra] }))
    const sansCadre = MODELE_CADRE.points.filter((p) => p.id !== 'cadre_recette_validee')
    expect(await admin.modifierChecklistMep({ points: sansCadre })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'point_cadre_non_supprimable' } })
    const desactive = [...MODELE_CADRE.points.map((p) => (p.id === 'cadre_recette_validee' ? { ...p, actif: false } : p))]
    expect(ok(await admin.modifierChecklistMep({ points: desactive })).version).toBe(3)
  })
  it('refuse une entrée invalide, un id en double, une clé inconnue', async () => {
    const admin = mondeChecklist().cas('architecte')
    expect(await admin.modifierChecklistMep({ points: [{ ...extra, id: 'Mauvais id' }] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await admin.modifierChecklistMep({ points: [extra, extra] })).toMatchObject({ ok: false, erreur: { detail: 'id_en_double' } })
    expect(await admin.modifierChecklistMep({ points: [], autre: 1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('l\'ordre de la liste est celui du modèle', async () => {
    const admin = mondeChecklist().cas('architecte')
    const inverse = [...MODELE_CADRE.points].reverse()
    expect(ok(await admin.modifierChecklistMep({ points: inverse })).points.map((p) => p.id)).toEqual(inverse.map((p) => p.id))
  })
  it('fichier invalide : refusé, jamais écrasé', async () => {
    const admin = mondeChecklist(new ParametrageChecklistMepMemoire(undefined, true)).cas('architecte')
    expect(await admin.modifierChecklistMep({ points: [] })).toMatchObject({ ok: false, erreur: { detail: 'yaml_invalide' } })
    expect(await admin.reinitialiserChecklistMep()).toMatchObject({ ok: false, erreur: { detail: 'yaml_invalide' } })
  })
})

describe('reinitialiserChecklistMep', () => {
  it('repart du modèle Cadre, la version augmente', async () => {
    const w = mondeChecklist()
    const admin = w.cas('responsable_production')
    ok(await admin.modifierChecklistMep({ points: [...MODELE_CADRE.points, extra] }))
    const v = ok(await admin.reinitialiserChecklistMep())
    expect(v.points).toEqual(MODELE_CADRE.points)
    expect(v.version).toBeGreaterThanOrEqual(2)
  })
  it('refuse le porteur, le décideur et le lecteur, journalise, n\'écrit rien', async () => {
    const w = mondeChecklist()
    for (const r of ['porteur', 'decideur', 'lecteur'] as const) {
      expect(await w.cas(r).reinitialiserChecklistMep()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    expect(w.journal.refus_.filter((x) => x.usecase === 'reinitialiserChecklistMep')).toHaveLength(3)
    expect((await w.parametrage.lire()).source).toBe('defaut')
  })
})
