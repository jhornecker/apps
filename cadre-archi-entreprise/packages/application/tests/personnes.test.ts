import type { PersonneAnnuaire, Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  accesPersonnes, AnnuairePersonnesAucun, AnnuairePersonnesMemoire, changerRolePersonne, HorlogeFixe, IdentiteMemoire, inviterPersonne, JournalAccesMemoire, listerPersonnes, retirerAccesPersonne,
  type DepsPersonnes,
} from '../src/index.ts'

const pers = (id: string, nom: string, role: Role | null, extra: Partial<PersonneAnnuaire> = {}): PersonneAnnuaire => ({
  id, nom, adresse: `${nom.toLowerCase().replace(' ', '.')}@acme.exemple`, role, origine: 'sso', derniereConnexion: '2026-12-10T09:00:00.000Z', invitationEnvoyeeLe: null, ...extra,
})
const JEU = [
  pers('u-cam', 'Camille Durand', 'architecte'),
  pers('u-hug', 'Hugo Lambert', 'decideur'),
  pers('u-jul', 'Julie Chevalier', 'lecteur', { origine: 'invite' }),
  pers('u-man', 'Manon Leroy', null, { derniereConnexion: '2026-12-10T14:05:00.000Z' }),
  pers('u-ant', 'Antoine Vidal', null, { derniereConnexion: '2026-12-08T10:00:00.000Z', adresse: 'antoine.vidal@it.acme.exemple' }),
]
const monter = (roles: readonly Role[] = ['architecte'], id = 'u-cam', personnes = JEU) => {
  const annuaire = new AnnuairePersonnesMemoire(personnes, ['acme.exemple'])
  const journal = new JournalAccesMemoire()
  const deps: DepsPersonnes = { identite: IdentiteMemoire.avecRoles(id, ...roles), journal, annuaire, horloge: new HorlogeFixe('2026-12-11T09:00:00.000Z'), nomClient: 'Acme' }
  return { annuaire, journal, deps }
}

describe('listerPersonnes', () => {
  it('rend domaines, compteurs par rôle, « à traiter » en tête (le plus récent d\'abord) et gestes servis', async () => {
    const { deps } = monter()
    const r = await listerPersonnes(deps)()
    if (!r.ok) throw new Error('lecture attendue')
    expect(r.valeur.client).toBe('Acme')
    expect(r.valeur.domaines).toEqual(['acme.exemple'])
    expect(r.valeur.aTraiter.map((p) => p.id)).toEqual(['u-man', 'u-ant'])
    expect(r.valeur.personnes.map((p) => p.id)).toEqual(['u-cam', 'u-hug', 'u-jul'])
    expect(r.valeur.total).toBe(3)
    expect(r.valeur.filtres).toEqual([{ role: 'architecte', nombre: 1 }, { role: 'decideur', nombre: 1 }, { role: 'porteur', nombre: 0 }, { role: 'lecteur', nombre: 1 }, { role: 'responsable_production', nombre: 0 }])
    expect(r.valeur.roleParDefaut).toBe('lecteur')
    const moi = r.valeur.personnes[0]
    expect(moi).toMatchObject({ id: 'u-cam', moi: true, gestes: { changerRole: { permis: false, raison: 'dernier_architecte' }, retirer: { permis: false, raison: 'dernier_architecte' } } })
    expect(r.valeur.personnes[1]?.gestes).toEqual({ changerRole: { permis: true }, retirer: { permis: true } })
    expect(r.valeur.aTraiter[0]?.gestes.changerRole).toEqual({ permis: true })
  })

  it.each<Role>(['decideur', 'porteur', 'lecteur'])('refuse le rôle %s, journalise le refus et n\'appelle rien', async (role) => {
    const { deps, journal } = monter([role], 'u-x')
    const r = await listerPersonnes(deps)()
    expect(r).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'listerPersonnes' } })
    expect(journal.refus.length).toBe(1)
  })

  it('sans authentification : refus ; sans annuaire (aucun) : indisponible', async () => {
    const { deps } = monter()
    expect((await listerPersonnes({ ...deps, identite: { utilisateur: () => undefined } })()).ok).toBe(false)
    const r = await listerPersonnes({ ...deps, annuaire: new AnnuairePersonnesAucun() })()
    expect(r).toEqual({ ok: false, erreur: { code: 'annuaire_indisponible' } })
  })

  it('annuaire en panne : indisponible', async () => {
    const { deps, annuaire } = monter()
    annuaire.rendreIndisponible()
    expect(await listerPersonnes(deps)()).toEqual({ ok: false, erreur: { code: 'annuaire_indisponible' } })
  })
})

describe('accesPersonnes (annonce de l\'onglet)', () => {
  it('ouvert seulement pour un architecte ET un annuaire configuré', async () => {
    expect(await accesPersonnes(monter().deps)()).toEqual({ ok: true, valeur: { ouvert: true } })
    expect(await accesPersonnes(monter(['porteur']).deps)()).toEqual({ ok: true, valeur: { ouvert: false } })
    expect(await accesPersonnes({ ...monter().deps, annuaire: new AnnuairePersonnesAucun() })()).toEqual({ ok: true, valeur: { ouvert: false } })
  })
})

describe('inviterPersonne', () => {
  it('invite une personne du domaine, adresse normalisée, et passe l\'identifiant de l\'appelant', async () => {
    const { deps, annuaire } = monter()
    const r = await inviterPersonne(deps)({ adresse: ' Jean.Dupont@Acme.Exemple ', nom: ' Jean Dupont ', role: 'lecteur' })
    expect(r).toMatchObject({ ok: true, valeur: { adresse: 'jean.dupont@acme.exemple', nom: 'Jean Dupont', role: 'lecteur', origine: 'invite' } })
    expect(annuaire.appels).toEqual([{ methode: 'inviter', par: 'u-cam' }])
  })

  it('accepte un sous-domaine', async () => {
    expect((await inviterPersonne(monter().deps)({ adresse: 'x@it.acme.exemple', nom: 'X', role: 'porteur' })).ok).toBe(true)
  })

  it('refuse une adresse hors domaines AVANT tout appel à l\'annuaire', async () => {
    const { deps, annuaire } = monter()
    const r = await inviterPersonne(deps)({ adresse: 'jean@gmail.com', nom: 'Jean', role: 'lecteur' })
    expect(r).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'domaine_non_autorise' } })
    expect(annuaire.appels).toEqual([])
  })

  it('refuse un porteur (rôle) avant tout contrôle de la saisie', async () => {
    const { deps, annuaire } = monter(['porteur'], 'u-x')
    expect(await inviterPersonne(deps)({ adresse: 'jean@gmail.com', nom: 'Jean', role: 'lecteur' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'inviterPersonne' } })
    expect(annuaire.appels).toEqual([])
  })

  it('refuse adresse invalide, nom vide ou multiligne, rôle inconnu', async () => {
    const { deps, annuaire } = monter()
    const e = async (a: string, n: string, r: string) => (await inviterPersonne(deps)({ adresse: a, nom: n, role: r }))
    expect(await e('pas-une-adresse', 'X', 'lecteur')).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'adresse_invalide' } })
    expect(await e('x@acme.exemple', '  ', 'lecteur')).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'nom_invalide' } })
    expect(await e('x@acme.exemple', 'A\nB', 'lecteur')).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'nom_invalide' } })
    expect(await e('x@acme.exemple', 'X', 'root')).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'role_invalide' } })
    expect(annuaire.appels).toEqual([])
  })

  it('refuse une personne qui a déjà un rôle ; donne un rôle à un compte SSO sans rôle', async () => {
    const { deps } = monter()
    expect(await inviterPersonne(deps)({ adresse: 'hugo.lambert@acme.exemple', nom: 'Hugo', role: 'lecteur' })).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'deja_present' } })
    expect(await inviterPersonne(deps)({ adresse: 'manon.leroy@acme.exemple', nom: 'Manon Leroy', role: 'porteur' })).toMatchObject({ ok: true, valeur: { id: 'u-man', role: 'porteur' } })
  })

  it('ne journalise jamais l\'adresse', async () => {
    const lignes: string[] = []
    const { deps } = monter()
    const r = await inviterPersonne({ ...deps, journalTechnique: { ecrire: (n, e, c) => lignes.push(JSON.stringify({ n, e, c })) } })({ adresse: 'secret.personne@gmail.com', nom: 'S', role: 'lecteur' })
    expect(r.ok).toBe(false)
    expect(lignes.length).toBe(1)
    expect(lignes[0]).not.toContain('secret')
    expect(lignes[0]).not.toContain('gmail')
  })
})

describe('changerRolePersonne', () => {
  it('change le rôle d\'une autre personne', async () => {
    const { deps, annuaire } = monter()
    expect(await changerRolePersonne(deps)({ id: 'u-hug', role: 'porteur' })).toMatchObject({ ok: true, valeur: { id: 'u-hug', role: 'porteur' } })
    expect(annuaire.appels).toEqual([{ methode: 'changerRole', par: 'u-cam' }])
  })

  it('donne un rôle à un compte sans rôle', async () => {
    expect(await changerRolePersonne(monter().deps)({ id: 'u-man', role: 'lecteur' })).toMatchObject({ ok: true, valeur: { role: 'lecteur' } })
  })

  it('refuse un porteur', async () => {
    const { deps } = monter(['porteur'], 'u-x')
    expect(await changerRolePersonne(deps)({ id: 'u-hug', role: 'lecteur' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'changerRolePersonne' } })
  })

  it('refuse de rétrograder le dernier architecte, sans appeler l\'annuaire', async () => {
    const { deps, annuaire } = monter()
    expect(await changerRolePersonne(deps)({ id: 'u-cam', role: 'lecteur' })).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'dernier_architecte' } })
    expect(annuaire.appels).toEqual([])
  })

  it('refuse de quitter son propre rôle d\'architecte quand il y en a deux ; accepte de rétrograder l\'autre', async () => {
    const deux = [...JEU, pers('u-bis', 'Bruno Second', 'architecte')]
    const { deps } = monter(['architecte'], 'u-cam', deux)
    expect(await changerRolePersonne(deps)({ id: 'u-cam', role: 'lecteur' })).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'propre_role' } })
    expect(await changerRolePersonne(deps)({ id: 'u-bis', role: 'lecteur' })).toMatchObject({ ok: true })
  })

  it('personne inconnue, rôle invalide, même rôle (sans appel)', async () => {
    const { deps, annuaire } = monter()
    expect(await changerRolePersonne(deps)({ id: 'u-zzz', role: 'lecteur' })).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'personne_inconnue' } })
    expect(await changerRolePersonne(deps)({ id: 'u-hug', role: 'root' })).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'role_invalide' } })
    expect((await changerRolePersonne(deps)({ id: 'u-hug', role: 'decideur' })).ok).toBe(true)
    expect(annuaire.appels).toEqual([])
  })
})

describe('retirerAccesPersonne', () => {
  it('retire l\'accès : la personne devient « à traiter » (compte conservé)', async () => {
    const { deps } = monter()
    expect(await retirerAccesPersonne(deps)({ id: 'u-jul' })).toEqual({ ok: true, valeur: null })
    const r = await listerPersonnes(deps)()
    expect(r.ok && r.valeur.aTraiter.map((p) => p.id)).toContain('u-jul')
  })

  it('refuse un porteur ; refuse le dernier architecte et son propre rôle ; refuse un compte sans rôle', async () => {
    expect(await retirerAccesPersonne(monter(['lecteur'], 'u-x').deps)({ id: 'u-jul' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'retirerAccesPersonne' } })
    const { deps, annuaire } = monter()
    expect(await retirerAccesPersonne(deps)({ id: 'u-cam' })).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'dernier_architecte' } })
    expect(await retirerAccesPersonne(deps)({ id: 'u-man' })).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'personne_inconnue' } })
    expect(annuaire.appels).toEqual([])
    const deux = monter(['architecte'], 'u-cam', [...JEU, pers('u-bis', 'Bruno Second', 'architecte')])
    expect(await retirerAccesPersonne(deux.deps)({ id: 'u-cam' })).toEqual({ ok: false, erreur: { code: 'personne_refusee', raison: 'propre_role' } })
    expect((await retirerAccesPersonne(deux.deps)({ id: 'u-bis' })).ok).toBe(true)
  })
})

describe('identifiant dans l’annuaire (oid)', () => {
  it('compare sur idAnnuaire quand il est présent, sinon sur id', async () => {
    const { idAnnuaireDe } = await import('../src/personnes/commun.ts')
    expect(idAnnuaireDe({ id: 'sub-pairwise', idAnnuaire: 'oid-123' })).toBe('oid-123')
    expect(idAnnuaireDe({ id: 'sub-seul' })).toBe('sub-seul')
  })
})
