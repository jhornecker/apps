import { describe, expect, it } from 'vitest'
import { chercherReferences, REFERENCES_MAX } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const peupler = async (m: Monde) => {
  await m.poser(
    objets.regle({ id: 'REG-DON-01', titre: 'Un référentiel maître par donnée' }),
    objets.regle({ id: 'REG-DON-02', titre: 'Données hébergées dans l\'UE' }),
    objets.regle({ id: 'REG-SAAS-02', titre: 'Clause de réversibilité' }),
    objets.regle({ id: 'REG-INT-01', titre: 'Pas d\'intégration point à point', statut: 'brouillon' }),
    objets.initiative({ id: 'INI-001', titre: 'Portail distributeurs' }),
    objets.initiative({ id: 'INI-006', titre: 'Référentiel client unique' }),
    objets.application({ id: 'APP-001', titre: 'ERP gestion commerciale' }),
    objets.revue({ id: 'REV-2026-09', date: '2026-12-03', organe: 'design_authority', titre: 'Instance de décembre' }),
    objets.revue({ id: 'REV-2027-01', date: '2027-01-14', organe: 'comite_architecture', statut: 'planifiee', titre: 'Comité de janvier' }),
    objets.revue({ id: 'REV-2026-08', date: '2026-10-08', organe: 'design_authority', statut: 'close', titre: 'Instance d\'octobre' }),
  )
}
const chercher = async (m: Monde, entree: Parameters<ReturnType<typeof chercherReferences>>[0]) => {
  const r = await chercherReferences(m.deps)(entree)
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur.map((x) => x.id as string)
}

describe('ChercherReferences : revues sans saisie', () => {
  it('les prochaines d\'abord à partir d\'aujourd\'hui (29 novembre 2026), puis les passées de la plus récente à la plus ancienne', async () => {
    const m = monde()
    await m.poser(
      objets.revue({ id: 'REV-2026-01', date: '2026-02-05', statut: 'tenue' }),
      objets.revue({ id: 'REV-2026-08', date: '2026-10-08', statut: 'tenue' }),
      objets.revue({ id: 'REV-2026-09', date: '2026-12-03' }),
      objets.revue({ id: 'REV-2027-01', date: '2027-01-14', statut: 'planifiee' }),
    )
    expect(await chercher(m, { texte: '', types: ['instance'] })).toEqual(['REV-2026-09', 'REV-2027-01', 'REV-2026-08', 'REV-2026-01'])
    expect(await chercher(m, { texte: '', types: ['instance'], limite: 2 })).toEqual(['REV-2026-09', 'REV-2027-01'])
  })
})

describe('ChercherReferences', () => {
  it('trouve par morceau d\'ID, par libellé, sans tenir compte de la casse ni des accents', async () => {
    const m = monde(); await peupler(m)
    expect(await chercher(m, { texte: 'REG-DON', types: ['regle'] })).toEqual(['REG-DON-01', 'REG-DON-02'])
    expect(await chercher(m, { texte: 'reversibilite', types: ['regle'] })).toEqual(['REG-SAAS-02'])
    expect(await chercher(m, { texte: 'REFERENTIEL', types: ['regle', 'initiative'] })).toEqual(['INI-006', 'REG-DON-01'])
    expect(await chercher(m, { texte: 'heberg', types: ['regle'] })).toEqual(['REG-DON-02'])
  })

  it('classe : ID exact, puis ID qui commence, puis libellé qui commence, puis contient', async () => {
    const m = monde(); await peupler(m)
    await m.poser(objets.initiative({ id: 'INI-010', titre: 'ini-001 migré' }), objets.initiative({ id: 'INI-011', titre: 'Suite de INI-001' }))
    expect(await chercher(m, { texte: 'ini-001', types: ['initiative'] })).toEqual(['INI-001', 'INI-010', 'INI-011'])
  })

  it('ne propose que les types demandés', async () => {
    const m = monde(); await peupler(m)
    expect(await chercher(m, { texte: 'portail', types: ['regle'] })).toEqual([])
    expect(await chercher(m, { texte: 'ERP', types: ['application'] })).toEqual(['APP-001'])
    expect(await chercher(m, { texte: '001', types: ['application', 'initiative'] })).toEqual(['APP-001', 'INI-001'])
  })

  it('filtre par statut', async () => {
    const m = monde(); await peupler(m)
    expect(await chercher(m, { texte: 'REG', types: ['regle'], statuts: ['active'] })).toEqual(['REG-DON-01', 'REG-DON-02', 'REG-SAAS-02'])
    expect(await chercher(m, { texte: 'REG', types: ['regle'], statuts: ['brouillon'] })).toEqual(['REG-INT-01'])
  })

  it('une revue se retrouve par sa date, écrite comme on la dit, et par son instance', async () => {
    const m = monde(); await peupler(m)
    for (const saisie of ['2026-12', '2026-12-03', '3 décembre', '3 decembre 2026', 'décembre', 'design']) {
      const ids = await chercher(m, { texte: saisie, types: ['instance'], statuts: ['planifiee', 'ordre_du_jour_valide'] })
      expect(ids, saisie).toContain('REV-2026-09')
      expect(ids, saisie).not.toContain('REV-2026-08')
    }
    expect(await chercher(m, { texte: 'janvier', types: ['instance'] })).toEqual(['REV-2027-01'])
    expect(await chercher(m, { texte: 'comite', types: ['instance'] })).toEqual(['REV-2027-01'])
  })

  it('rend la date et l\'instance d\'une revue', async () => {
    const m = monde(); await peupler(m)
    const r = await chercherReferences(m.deps)({ texte: 'REV-2026-09', types: ['instance'] })
    expect(r.ok && r.valeur[0]).toMatchObject({ id: 'REV-2026-09', date: '2026-12-03', instance: 'design_authority', titre: 'Instance de décembre' })
  })

  it('saisie vide : les premiers objets, revues dans l\'ordre des dates, plafond respecté', async () => {
    const m = monde(); await peupler(m)
    expect(await chercher(m, { texte: '', types: ['instance'], statuts: ['planifiee', 'ordre_du_jour_valide'] })).toEqual(['REV-2026-09', 'REV-2027-01'])
    expect(await chercher(m, { texte: '', types: ['regle'], limite: 2 })).toEqual(['REG-DON-01', 'REG-DON-02'])
    await m.poser(...Array.from({ length: 30 }, (_, i) => objets.regle({ id: `REG-BLD-${String(i + 10)}`, titre: `Règle ${String(i)}` })))
    expect((await chercher(m, { texte: '', types: ['regle'], limite: 500 })).length).toBe(REFERENCES_MAX)
  })

  it('refuse des types absents, en double, ou une saisie trop longue', async () => {
    const m = monde()
    expect(await chercherReferences(m.deps)({ texte: 'x', types: [] })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'types' } })
    expect(await chercherReferences(m.deps)({ texte: 'x', types: ['regle', 'regle'] })).toMatchObject({ ok: false })
    expect(await chercherReferences(m.deps)({ texte: 'x'.repeat(101), types: ['regle'] })).toMatchObject({ ok: false, erreur: { chemin: 'texte' } })
  })

  it('ouvert à tout rôle reconnu, y compris le lecteur', async () => {
    for (const role of ['architecte', 'decideur', 'porteur', 'lecteur'] as const) {
      const m = monde([role]); await peupler(m)
      expect((await chercher(m, { texte: 'REG-DON', types: ['regle'] })).length, role).toBe(2)
    }
  })
})

describe('ChercherReferences : parent d\'une capacité, filtré sur le niveau attendu', () => {
  it('ne propose que les capacités du niveau demandé (et actives si les statuts le demandent)', async () => {
    const m = monde()
    await m.poser(
      objets.capacite({ id: 'CAP-01', titre: 'Zone A' }),
      objets.capacite({ id: 'CAP-02', titre: 'Zone retirée', statut: 'retiree' }),
      objets.capacite({ id: 'CAP-03', titre: 'Quartier A', niveau: 'quartier', parent: 'CAP-01' }),
      objets.capacite({ id: 'CAP-04', titre: 'Îlot A', niveau: 'ilot', parent: 'CAP-03' }),
      objets.capacite({ id: 'CAP-05', titre: 'Capacité A', niveau: 'capacite_metier', parent: 'CAP-04' }),
    )
    expect(await chercher(m, { texte: '', types: ['capacite'] })).toEqual(['CAP-01', 'CAP-02', 'CAP-03', 'CAP-04', 'CAP-05'])
    expect(await chercher(m, { texte: '', types: ['capacite'], niveaux: ['zone'] })).toEqual(['CAP-01', 'CAP-02'])
    expect(await chercher(m, { texte: '', types: ['capacite'], niveaux: ['zone'], statuts: ['active'] })).toEqual(['CAP-01'])
    expect(await chercher(m, { texte: 'a', types: ['capacite'], niveaux: ['quartier'] })).toEqual(['CAP-03'])
    expect(await chercher(m, { texte: '', types: ['capacite'], niveaux: ['ilot'] })).toEqual(['CAP-04'])
    expect(await chercher(m, { texte: '', types: ['capacite'], niveaux: ['capacite_metier'] })).toEqual(['CAP-05'])
  })
})
