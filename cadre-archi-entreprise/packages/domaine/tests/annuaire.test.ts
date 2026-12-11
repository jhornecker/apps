import { describe, expect, it } from 'vitest'
import { adresseDansDomaines, compterParRole, gestesPersonne, lireDomainesMessagerie, normaliserAdresse, normaliserDomaineMessagerie, PersonneAnnuaire, ROLES, ROLES_ANNUAIRE } from '../src/index.ts'

describe('domaines de messagerie (UX-E15-F08)', () => {
  it('normalise : minuscules, point final, IDN en punycode ; refuse le reste', () => {
    expect(normaliserDomaineMessagerie(' Acme.FR. ')).toBe('acme.fr')
    expect(normaliserDomaineMessagerie('bücher.example')).toBe('xn--bcher-kva.example')
    for (const mauvais of ['', 'acme', 'a b.fr', 'x@acme.fr', 'acme.fr/chemin', 'http://acme.fr', '-acme.fr']) expect(normaliserDomaineMessagerie(mauvais)).toBeUndefined()
  })

  it('lit une liste séparée par des virgules, sans doublon ; vide = aucun filtre ; un élément invalide invalide tout', () => {
    expect(lireDomainesMessagerie(undefined)).toEqual([])
    expect(lireDomainesMessagerie('')).toEqual([])
    expect(lireDomainesMessagerie(' Acme.fr , it.acme.fr,acme.FR ')).toEqual(['acme.fr', 'it.acme.fr'])
    expect(lireDomainesMessagerie('acme.fr,pas un domaine')).toBeUndefined()
  })

  it('admet le domaine exact et ses sous-domaines, jamais un simple suffixe de texte', () => {
    const d = ['acme.fr']
    expect(adresseDansDomaines('x@acme.fr', d)).toBe(true)
    expect(adresseDansDomaines('X@IT.Acme.FR', d)).toBe(true)
    expect(adresseDansDomaines('x@pasacme.fr', d)).toBe(false)
    expect(adresseDansDomaines('x@gmail.com', d)).toBe(false)
    expect(adresseDansDomaines('pas une adresse', d)).toBe(false)
    expect(adresseDansDomaines('x@gmail.com', [])).toBe(true)
  })

  it('normalise une adresse', () => {
    expect(normaliserAdresse(' Jean.Dupont@Acme.FR ')).toBe('jean.dupont@acme.fr')
    expect(normaliserAdresse('jean@@acme.fr')).toBeUndefined()
  })
})

describe('gestesPersonne', () => {
  const p = (id: string, role: 'architecte' | 'lecteur' | null) => ({ id, role })

  it('un non-architecte peut changer de rôle et être retiré ; un compte sans rôle reçoit un rôle mais n\'a rien à retirer', () => {
    expect(gestesPersonne(p('u1', 'lecteur'), { par: 'u9', architectes: 1 })).toEqual({ changerRole: { permis: true }, retirer: { permis: true } })
    expect(gestesPersonne(p('u2', null), { par: 'u9', architectes: 1 })).toEqual({ changerRole: { permis: true }, retirer: { permis: false, raison: 'sans_role' } })
  })

  it('le dernier architecte ne peut être ni rétrogradé ni retiré (même si c\'est soi)', () => {
    const refus = { permis: false, raison: 'dernier_architecte' }
    expect(gestesPersonne(p('u1', 'architecte'), { par: 'u1', architectes: 1 })).toEqual({ changerRole: refus, retirer: refus })
    expect(gestesPersonne(p('u1', 'architecte'), { par: 'u2', architectes: 1 })).toEqual({ changerRole: refus, retirer: refus })
  })

  it('on ne quitte pas soi-même le rôle d\'architecte ; on peut rétrograder un autre architecte', () => {
    const refus = { permis: false, raison: 'propre_role' }
    expect(gestesPersonne(p('u1', 'architecte'), { par: 'u1', architectes: 2 })).toEqual({ changerRole: refus, retirer: refus })
    expect(gestesPersonne(p('u2', 'architecte'), { par: 'u1', architectes: 2 })).toEqual({ changerRole: { permis: true }, retirer: { permis: true } })
  })

  it('compte les personnes par rôle, dans l\'ordre des rôles', () => {
    expect(compterParRole([{ role: 'lecteur' }, { role: 'lecteur' }, { role: 'architecte' }, { role: null }])).toEqual([
      { role: 'architecte', nombre: 1 }, { role: 'decideur', nombre: 0 }, { role: 'porteur', nombre: 0 }, { role: 'lecteur', nombre: 2 }, { role: 'responsable_production', nombre: 0 },
    ])
  })

  it('ROLES_ANNUAIRE : les rôles de ROLES + responsable_production, sans doublon ; il n\'y a pas de geste propre à ce rôle', () => {
    expect(new Set(ROLES_ANNUAIRE).size).toBe(ROLES_ANNUAIRE.length)
    expect(ROLES_ANNUAIRE).toEqual(expect.arrayContaining([...ROLES, 'responsable_production']))
    expect(gestesPersonne({ id: 'u1', role: 'responsable_production' }, { par: 'u2', architectes: 1 })).toEqual({ changerRole: { permis: true }, retirer: { permis: true } })
  })

  it('le schéma refuse une origine inconnue et une propriété en trop', () => {
    const ok = { id: 'u1', nom: 'A', adresse: 'a@acme.fr', role: null, origine: 'sso', derniereConnexion: null, invitationEnvoyeeLe: null }
    expect(PersonneAnnuaire.safeParse(ok).success).toBe(true)
    expect(PersonneAnnuaire.safeParse({ ...ok, origine: 'autre' }).success).toBe(false)
    expect(PersonneAnnuaire.safeParse({ ...ok, mdp: 'x' }).success).toBe(false)
  })
})
