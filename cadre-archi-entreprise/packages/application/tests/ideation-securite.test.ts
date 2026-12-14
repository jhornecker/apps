import { describe, expect, it } from 'vitest'
import { ROLES } from '@cadre/domaine'
import { ACTIONS_AUTHENTIFIES, autoriser, composerUseCases, DepotReactionsIdeesMemoire, IdentiteMemoire, ouverteAuxAuthentifies, PERMISSIONS, type Action } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// LLD ideation § 3.2 : l'idéation s'ouvre à toute personne authentifiée, même sans rôle ; rien d'autre ne s'ouvre.

const ACTIONS_IDEES: readonly Action[] = [
  'listerIdees', 'lireIdee', 'lireDocumentIdee', 'enjeuxPourIdees', 'piocherIdees', 'mesMatchs', 'deposerIdee', 'modifierIdee', 'joindreDocumentIdee', 'soutenirIdee', 'passerIdee', 'commenterIdee', 'ideesProchesDuTexte', 'rapprochementIdee',
]

describe('accès sans rôle limité à l’idéation', () => {
  it('seules les actions de l’idéation ouvertes à tous portent AUTHENTIFIES', () => {
    expect([...ACTIONS_AUTHENTIFIES].sort()).toEqual([...ACTIONS_IDEES].sort())
    for (const a of ACTIONS_IDEES) expect(ouverteAuxAuthentifies(a), a).toBe(true)
  })

  it('TOUS reste égal à ROLES : une action ouverte à tous les rôles n’est pas ouverte aux sans-rôle', () => {
    expect(PERMISSIONS.lireFiche).toEqual(ROLES)
    expect(ouverteAuxAuthentifies('lireFiche')).toBe(false)
  })

  it('pour chaque action qui n’est pas AUTHENTIFIES, une identité sans rôle reçoit non_autorise', () => {
    const m = monde([])
    for (const action of Object.keys(PERMISSIONS) as Action[]) {
      if (ouverteAuxAuthentifies(action)) continue
      expect(autoriser(m.deps, action), action).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: action } })
    }
  })

  it('pour chaque action AUTHENTIFIES, une identité sans rôle est reconnue ; une session sans identité reste refusée', () => {
    const m = monde([], 'c.lefevre')
    for (const action of ACTIONS_AUTHENTIFIES) expect(autoriser(m.deps, action), action).toMatchObject({ ok: true, valeur: { id: 'c.lefevre', roles: [] } })
    const anonyme = { ...m.deps, identite: new IdentiteMemoire() }
    for (const action of ACTIONS_AUTHENTIFIES) expect(autoriser(anonyme, action), action).toMatchObject({ ok: false, erreur: { code: 'non_authentifie' } })
  })

  it('une personne sans rôle ne lit ni initiative, ni liste, ni recherche, ni enjeu ; elle lit les idées', async () => {
    const m = monde([], 'c.lefevre')
    await m.poser(objets.initiative({ id: 'INI-001' }), objets.enjeu({ id: 'ENJ-02' }))
    const cas = composerUseCases({ ...m.deps, reactions: new DepotReactionsIdeesMemoire() })
    expect(await cas.lireFiche({ id: 'INI-001' as never })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await cas.lireFiche({ id: 'ENJ-02' as never })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await cas.listerObjets({ type: 'initiative' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await cas.rechercher({ texte: 'Portail' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await cas.lireHistoriqueObjet({ id: 'INI-001' as never })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await cas.flashProfil()).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await cas.listerIdees()).toMatchObject({ ok: true })
  })

  it('enjeuxPourIdees ne rend que l’ID, le titre et le niveau, jamais un résultat clé ni une initiative liée', async () => {
    const m = monde([], 'c.lefevre')
    await m.poser(objets.enjeu({ id: 'ENJ-02', titre: 'Excellence', resultatsCles: [{ id: 'KR-1', libelle: 'Précision', mode: 'saisi', unite: 'pourcentage', depart: 0, actuel: 40, cible: 100, echeance: '2026-12-31' }] }))
    const r = await composerUseCases({ ...m.deps }).enjeuxPourIdees()
    expect(r).toMatchObject({ ok: true })
    if (r.ok) expect(r.valeur.map((e) => Object.keys(e).sort())).toEqual([['id', 'niveau', 'titre']])
  })

  it('incorporer, écarter et remettre à l’étude exigent un rôle de gouvernance : un lecteur ou une personne sans rôle sont refusés', async () => {
    for (const roles of [[], ['lecteur']] as const) {
      const m = monde(roles, 'c.lefevre')
      for (const action of ['incorporerIdee', 'ecarterIdee', 'remettreALEtude'] as const) expect(autoriser(m.deps, action), `${action} ${roles.join('+')}`).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    for (const role of ['architecte', 'decideur', 'porteur'] as const) expect(autoriser(monde([role]).deps, 'incorporerIdee')).toMatchObject({ ok: true })
  })

  it('le ménage et le réglage (I5) sont réservés à l’architecte : déclarés sans AUTHENTIFIES, refusés à une identité sans rôle et aux autres rôles', () => {
    const MENAGE: readonly Action[] = ['archiverIdees', 'restaurerIdee', 'supprimerIdee', 'modifierParametrageIdees', 'lireParametrageIdees', 'expirerIdees']
    for (const nom of MENAGE) {
      expect(PERMISSIONS[nom], nom).toEqual(['architecte'])
      expect(ouverteAuxAuthentifies(nom), nom).toBe(false)
      expect(autoriser(monde([], 'c.lefevre').deps, nom), nom).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: nom } })
      for (const role of ['lecteur', 'porteur', 'decideur', 'responsable_production'] as const) expect(autoriser(monde([role]).deps, nom), `${nom} ${role}`).toMatchObject({ ok: false })
      expect(autoriser(monde(['architecte']).deps, nom), nom).toMatchObject({ ok: true })
    }
  })

  it('une personne sans rôle ne reçoit aucune idée archivée d’un autre, ni par la liste, ni par la fiche', async () => {
    const m = monde(['architecte'], 'a.durand')
    const reactions = new DepotReactionsIdeesMemoire()
    const admin = composerUseCases({ ...m.deps, reactions })
    const depose = await composerUseCases({ ...m.deps, reactions, identite: IdentiteMemoire.avecRoles('m.pinel') }).deposerIdee({ titre: 'Idée de Marc' })
    if (!depose.ok) throw new Error('dépôt refusé')
    await admin.archiverIdees({ ids: [depose.valeur.id] })
    const chloe = composerUseCases({ ...m.deps, reactions, identite: IdentiteMemoire.avecRoles('c.lefevre') })
    expect(await chloe.listerIdees({ statut: 'archivee' })).toMatchObject({ ok: true, valeur: { lignes: [], ongletArchivees: false } })
    expect(await chloe.lireIdee({ id: depose.valeur.id })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await chloe.lireDocumentIdee({ id: depose.valeur.id, chemin: 'documents/IDE-001/x.png' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})
