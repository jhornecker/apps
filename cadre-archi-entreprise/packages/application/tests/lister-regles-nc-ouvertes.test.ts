import { describe, expect, it } from 'vitest'
import { listerObjets } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// Scan d'ergonomie du 17 déc. : la liste des règles dit combien de NC encore à traiter violent chaque règle. Compte calculé par le serveur.

describe('liste des règles : colonne « NC ouvertes »', () => {
  it('compte les NC ouvertes et en remédiation, pas les levées ni les acceptées ; 0 pour une règle jamais violée', async () => {
    const m = monde()
    await m.poser(
      objets.regle(),
      objets.regle({ id: 'REG-SAAS-03', titre: 'Hébergement en Europe' }),
      objets.initiative(),
      objets.nc({ id: 'NC-001', statut: 'ouverte' }),
      objets.nc({ id: 'NC-002', statut: 'en_remediation' }),
      objets.nc({ id: 'NC-003', statut: 'levee' }),
      objets.nc({ id: 'NC-004', statut: 'acceptee' }),
    )
    const r = await listerObjets(m.deps)({ type: 'regle' })
    expect(r.ok).toBe(true)
    const compte = Object.fromEntries((r.ok ? r.valeur : []).map((l) => [l.id, l.extrait['ncOuvertes']]))
    expect(compte).toEqual({ 'REG-SAAS-02': 2, 'REG-SAAS-03': 0 })
  })

  it('la colonne sert de filtre comme les autres colonnes de la liste', async () => {
    const m = monde()
    await m.poser(objets.regle(), objets.regle({ id: 'REG-SAAS-03', titre: 'Hébergement en Europe' }), objets.initiative(), objets.nc())
    const r = await listerObjets(m.deps)({ type: 'regle', filtres: { ncOuvertes: '1' } })
    expect(r.ok && r.valeur.map((l) => l.id)).toEqual(['REG-SAAS-02'])
  })
})
