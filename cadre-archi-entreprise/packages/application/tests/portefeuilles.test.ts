import { describe, expect, it } from 'vitest'
import type { IniId } from '@cadre/domaine'
import {
  alertesInitiative, creerInitiative, lirePortefeuilles, listerObjets, ParametragePortefeuillesMemoire, rattacherInitiative,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const PARAM = {
  origines: ['metier', 'technique'],
  portefeuilles: [{ code: 'digital', libelle: 'Digital', plafondP1: 5 }, { code: 'finance', libelle: 'Finance' }],
}

describe('LirePortefeuilles', () => {
  it('sert le défaut sans lecteur : cinq origines, aucun portefeuille', async () => {
    const m = monde(['lecteur'])
    const r = await lirePortefeuilles(m.deps)()
    expect(r.ok && r.valeur).toMatchObject({ source: 'defaut', erreur: null, portefeuilles: [], origines: ['metier', 'architecture', 'technique', 'modernisation', 'reglementaire'] })
  })
  it('sert le paramétrage du fichier, puis le nouveau après rechargement, et expose une erreur sans perdre le dernier valide', async () => {
    const m = monde(['lecteur'])
    const portefeuilles = new ParametragePortefeuillesMemoire(PARAM)
    const deps = { ...m.deps, portefeuilles }
    expect((await lirePortefeuilles(deps)()).ok && (await lirePortefeuilles(deps)())).toMatchObject({ valeur: { source: 'fichier', portefeuilles: [{ code: 'digital' }, { code: 'finance' }] } })
    portefeuilles.definir({ ...PARAM, portefeuilles: [{ code: 'data', libelle: 'Data' }] })
    expect(await lirePortefeuilles(deps)()).toMatchObject({ valeur: { portefeuilles: [{ code: 'data' }] } })
    portefeuilles.invalider('portefeuilles.0.code')
    expect(await lirePortefeuilles(deps)()).toMatchObject({ valeur: { portefeuilles: [{ code: 'data' }], erreur: 'portefeuilles.0.code' } })
  })
  it('résout l\'instance du portefeuille en lien vers l\'objet instance (L4-E07) ; texte libre ou ID inconnu : pas de lien', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null, titre: 'Comité digital' }))
    const portefeuilles = new ParametragePortefeuillesMemoire({
      portefeuilles: [
        { code: 'digital', libelle: 'Digital', instance: 'INS-01' }, { code: 'finance', libelle: 'Finance', instance: 'INS-09' },
        { code: 'data', libelle: 'Data', instance: 'Comité data' }, { code: 'ops', libelle: 'Ops' },
      ],
    })
    const r = await lirePortefeuilles({ ...m.deps, portefeuilles })()
    expect(r.ok && r.valeur.portefeuilles.map((p) => p.instanceLien)).toEqual([{ id: 'INS-01', titre: 'Comité digital' }, null, null, null])
    // revue d'architecture et extension inactive : aucune trace
    await m.poser(objets.revue({ id: 'INS-02', titre: 'Revue' }))
    const masque = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', instance: 'INS-02' }] })
    const r2 = await lirePortefeuilles({ ...m.deps, portefeuilles: masque, extensions: [] })()
    expect(r2.ok && r2.valeur.portefeuilles[0]?.instanceLien).toBeNull()
  })
  it('n\'expose aucune notion de l\'extension Capacité', async () => {
    const m = monde(['lecteur'])
    const portefeuilles = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital', enveloppeSquads: 3, gabarits: [{ code: 'x' }] }], parametresCaf: {} })
    const r = await lirePortefeuilles({ ...m.deps, portefeuilles })()
    expect(JSON.stringify(r)).not.toMatch(/squad|gabarit|caf/i)
  })
})

describe('RattacherInitiative', () => {
  it('rattache à un portefeuille, une origine et une date souhaitée', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    const r = await rattacherInitiative(m.deps)({ id: INI, portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
    expect(r.ok && r.valeur).toMatchObject({ portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3', modifiePar: 'a.durand' })
    expect(await m.index.lire(INI)).toMatchObject({ portefeuille: 'digital' })
  })
  it('un champ absent reste inchangé, null le vide', async () => {
    const m = monde()
    await m.poser(objets.initiative({ portefeuille: 'digital', origine: 'metier' }))
    const a = await rattacherInitiative(m.deps)({ id: INI, origine: 'technique' })
    expect(a.ok && a.valeur).toMatchObject({ portefeuille: 'digital', origine: 'technique' })
    const b = await rattacherInitiative(m.deps)({ id: INI, portefeuille: null })
    expect(b.ok && b.valeur).toMatchObject({ portefeuille: null, origine: 'technique' })
  })
  it('accepte un code inconnu du paramétrage : c\'est une alerte, jamais un refus', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    const portefeuilles = new ParametragePortefeuillesMemoire(PARAM)
    const r = await rattacherInitiative(m.deps)({ id: INI, portefeuille: 'inconnu', origine: 'sport' })
    expect(r.ok).toBe(true)
    const alertes = await alertesInitiative({ ...m.deps, portefeuilles })({ id: INI })
    expect(alertes).toEqual({ ok: true, valeur: { alertes: ['portefeuille_inconnu', 'origine_inconnue'] } })
  })
  it('refuse un code mal formé et une date invalide, sans rien écrire', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    for (const champs of [{ portefeuille: 'Digital' }, { portefeuille: '../x' }, { origine: 'a b' }, { dateSouhaitee: '2027-T5' }, { dateSouhaitee: '2027-03' }]) {
      expect(await rattacherInitiative(m.deps)({ id: INI, ...champs })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    }
    expect(await rattacherInitiative(m.deps)({ id: INI })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'aucun_champ' } })
    expect((await m.depot.versions(INI))).toHaveLength(0)
  })
  it('changer de portefeuille est permis et trace l\'ancienne version dans l\'historique', async () => {
    const m = monde()
    await m.poser(objets.initiative({ portefeuille: 'digital' }))
    const r = await rattacherInitiative(m.deps)({ id: INI, portefeuille: 'finance' })
    expect(r.ok && r.valeur.portefeuille).toBe('finance')
    const versions = await m.depot.versions(INI)
    expect(versions).toHaveLength(1)
    const ancienne = await m.depot.lireVersion(INI, versions[0]?.ref ?? '')
    expect(ancienne.ok && ancienne.valeur).toMatchObject({ portefeuille: 'digital' })
  })
  it('un rattachement identique n\'écrit rien (pas de version d\'historique)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ portefeuille: 'digital' }))
    expect((await rattacherInitiative(m.deps)({ id: INI, portefeuille: 'digital' })).ok).toBe(true)
    expect(await m.depot.versions(INI)).toHaveLength(0)
  })
  it('refuse une initiative terminée et une initiative inconnue', async () => {
    const m = monde()
    await m.poser(objets.initiative({ statut: 'cloturee' }))
    expect(await rattacherInitiative(m.deps)({ id: INI, portefeuille: 'digital' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await rattacherInitiative(m.deps)({ id: 'INI-099' as IniId, portefeuille: 'digital' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('un porteur rattache sa propre initiative, pas celle d\'un autre ; un lecteur ou un décideur jamais', async () => {
    const proprio = monde(['porteur'], 'p.martin')
    await proprio.poser(objets.initiative({ porteur: 'p.martin' }))
    expect((await rattacherInitiative(proprio.deps)({ id: INI, portefeuille: 'digital' })).ok).toBe(true)

    const autre = monde(['porteur'], 'p.martin')
    await autre.poser(objets.initiative({ porteur: 'l.petit', creePar: 'l.petit' }))
    expect(await rattacherInitiative(autre.deps)({ id: INI, portefeuille: 'digital' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'rattacherInitiative' } })
    expect(autre.journal.refus_).toHaveLength(1)
    expect((await autre.depot.lire(INI)).ok && (await autre.depot.lire(INI))).toMatchObject({ valeur: { portefeuille: null } })

    for (const role of ['lecteur', 'decideur'] as const) {
      const m = monde([role])
      await m.poser(objets.initiative())
      expect(await rattacherInitiative(m.deps)({ id: INI, portefeuille: 'digital' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
})

describe('AlertesInitiative (RG-PF-01)', () => {
  it('une initiative ancienne est « à rattacher » ; rattachée à des codes connus, sans alerte', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    const portefeuilles = new ParametragePortefeuillesMemoire(PARAM)
    const deps = { ...m.deps, portefeuilles }
    expect(await alertesInitiative(deps)({ id: INI })).toEqual({ ok: true, valeur: { alertes: ['portefeuille_manquant', 'origine_manquante'] } })
    await rattacherInitiative(m.deps)({ id: INI, portefeuille: 'digital', origine: 'metier' })
    expect(await alertesInitiative(deps)({ id: INI })).toEqual({ ok: true, valeur: { alertes: [] } })
  })
  it('un portefeuille retiré du paramétrage devient « inconnu » sans toucher l\'initiative', async () => {
    const m = monde()
    await m.poser(objets.initiative({ portefeuille: 'digital', origine: 'metier' }))
    const portefeuilles = new ParametragePortefeuillesMemoire(PARAM)
    portefeuilles.definir({ ...PARAM, portefeuilles: [{ code: 'finance', libelle: 'Finance' }] })
    expect(await alertesInitiative({ ...m.deps, portefeuilles })({ id: INI })).toEqual({ ok: true, valeur: { alertes: ['portefeuille_inconnu'] } })
  })
  it('refuse une initiative inconnue', async () => {
    const m = monde()
    expect(await alertesInitiative(m.deps)({ id: 'INI-099' as IniId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('création et filtres de liste', () => {
  it('l\'initiative créée sans portefeuille ni origine est enregistrée (rien ne bloque une saisie)', async () => {
    const m = monde()
    const r = await creerInitiative(m.deps)({ titre: 'Portail', categorie: 'evolution' })
    expect(r.ok && r.valeur).toMatchObject({ portefeuille: null, origine: null, dateSouhaitee: null })
  })
  it('filtre la liste des initiatives par portefeuille puis par origine', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', origine: 'metier' }),
      objets.initiative({ id: 'INI-002', portefeuille: 'digital', origine: 'technique' }),
      objets.initiative({ id: 'INI-003', portefeuille: 'finance', origine: 'metier' }),
      objets.initiative({ id: 'INI-004' }),
    )
    const ids = async (filtres: Record<string, string>) => {
      const r = await listerObjets(m.deps)({ type: 'initiative', filtres })
      return r.ok ? r.valeur.map((l) => l.id) : r.erreur
    }
    expect(await ids({ portefeuille: 'digital' })).toEqual(['INI-001', 'INI-002'])
    expect(await ids({ portefeuille: 'digital', origine: 'metier' })).toEqual(['INI-001'])
    expect(await ids({ origine: 'metier' })).toEqual(['INI-001', 'INI-003'])
    expect(await ids({ portefeuille: 'rien' })).toEqual([])
  })
  it('expose portefeuille et origine dans l\'extrait de liste', async () => {
    const m = monde()
    await m.poser(objets.initiative({ portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' }))
    const r = await listerObjets(m.deps)({ type: 'initiative' })
    expect(r.ok && r.valeur[0]?.extrait).toMatchObject({ portefeuille: 'digital', origine: 'metier', dateSouhaitee: '2027-T3' })
  })
})

describe('CreerInitiative avec rattachement', () => {
  it('accepte portefeuille, origine et date souhaitée à la création, même inconnus', async () => {
    const m = monde()
    const r = await creerInitiative(m.deps)({ titre: 'Portail', categorie: 'evolution', portefeuille: 'inconnu', origine: 'metier', dateSouhaitee: '2027-T2' })
    expect(r.ok && r.valeur).toMatchObject({ portefeuille: 'inconnu', origine: 'metier', dateSouhaitee: '2027-T2' })
  })
  it('refuse une date souhaitée mal formée', async () => {
    const m = monde()
    expect(await creerInitiative(m.deps)({ titre: 'x', categorie: 'evolution', dateSouhaitee: '2027-T9' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
