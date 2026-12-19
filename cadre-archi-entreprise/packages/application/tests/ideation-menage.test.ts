import { describe, expect, it } from 'vitest'
import type { Role } from '@cadre/domaine'
import { NomsPersonnesMemoire, composerUseCases, DepotReactionsIdeesMemoire, IdentiteMemoire, ParametrageIdeesMemoire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const JOUR = 86_400

/** Un monde d'idéation pour le ménage et la durée de vie (I5) : même dépôt, mêmes réactions, un accès par personne, une horloge qu'on avance en jours. */
const mondeMenage = async (reglages?: unknown) => {
  const m = monde(['architecte'])
  await m.poser(objets.enjeu({ id: 'ENJ-02', titre: 'Excellence opérationnelle' }))
  const reactions = new DepotReactionsIdeesMemoire()
  const parametrageIdees = new ParametrageIdeesMemoire(reglages)
  const portefeuilles = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'commerce', libelle: 'Commerce' }], origines: [] })
  const nomsPersonnes = new NomsPersonnesMemoire({ 'c.lefevre': { nom: 'Chloé Lefèvre', direction: 'Direction commerciale' } })
  const cas = (id: string, ...roles: Role[]) => composerUseCases({ ...m.deps, reactions, parametrageIdees, portefeuilles, nomsPersonnes, identite: IdentiteMemoire.avecRoles(id, ...roles) })
  const jours = (n: number): void => m.horloge.avancer(n * JOUR)
  return { ...m, reactions, parametrageIdees, cas, jours, admin: cas('a.durand', 'architecte'), systeme: cas('systeme', 'architecte') }
}

const ok = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(`refus inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

describe('archiverIdees et restaurerIdee', () => {
  it('une idée archivée est aussi introuvable par les routes génériques (fiche, liste, documents) pour qui n’est ni l’architecte ni le demandeur', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre', 'porteur').deposerIdee({ titre: 'Idée à ranger' })).id
    ok(await w.admin.archiverIdees({ ids: [a] }))
    const intrus = w.cas('k.leroy', 'lecteur')
    expect(await intrus.lireFiche({ id: a })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(ok(await intrus.listerObjets({ type: 'idee' })).map((l) => l.id)).not.toContain(a)
    expect(await intrus.telechargerPieceJointe({ id: a, chemin: 'documents/x.pdf' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    for (const qui of [w.admin, w.cas('c.lefevre', 'porteur')]) {
      expect(await qui.lireFiche({ id: a })).toMatchObject({ ok: true })
      expect(ok(await qui.listerObjets({ type: 'idee' })).map((l) => l.id)).toContain(a)
    }
  })

  it('l’architecte archive les idées une à une, motif facultatif ; elles sortent des onglets et restent lisibles de lui et du demandeur', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée' })).id
    const b = ok(await w.cas('m.pinel').deposerIdee({ titre: 'Deuxième idée' })).id
    expect(ok(await w.admin.archiverIdees({ ids: [a], motif: 'Ménage de fin d’année' }))).toEqual({ archivees: [a], ignorees: [] })
    expect(ok(await w.admin.archiverIdees({ ids: [b] }))).toEqual({ archivees: [b], ignorees: [] })
    expect(ok(await w.admin.archiverIdees({ ids: [a] }))).toEqual({ archivees: [], ignorees: [a] })
    const liste = ok(await w.admin.listerIdees())
    expect(liste.lignes).toHaveLength(0)
    expect(liste.compteurs).toMatchObject({ a_l_etude: 0, archivee: 2 })
    const archivees = ok(await w.admin.listerIdees({ statut: 'archivee' }))
    expect(archivees.lignes.map((l) => l.id)).toEqual([a, b])
    expect(archivees.lignes[0]?.archive).toMatchObject({ motif: 'manuel', statutAvant: 'a_l_etude', par: 'a.durand' })
    // Le demandeur voit la sienne (onglet, fiche), pas celle d'un autre.
    const demandeur = w.cas('c.lefevre')
    expect(ok(await demandeur.listerIdees({ statut: 'archivee' })).lignes.map((l) => l.id)).toEqual([a])
    expect(ok(await demandeur.listerIdees()).ongletArchivees).toBe(true)
    expect(ok(await demandeur.lireIdee({ id: a })).idee.statut).toBe('archivee')
    expect(await demandeur.lireIdee({ id: b })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const autre = w.cas('s.benali')
    expect(ok(await autre.listerIdees({ statut: 'archivee' })).lignes).toHaveLength(0)
    expect(ok(await autre.listerIdees()).ongletArchivees).toBe(false)
    expect(await autre.lireIdee({ id: a })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    // Une idée archivée ne se soutient plus ; elle n'est plus dans le matcher.
    expect(await autre.soutenirIdee({ id: a })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    expect(ok(await autre.piocherIdees()).cartes).toHaveLength(0)
    // « Pas pour moi » ne permet pas de sonder une idée archivée qu'on ne voit pas ; le demandeur, lui, peut.
    expect(await autre.passerIdee({ id: a, passee: true })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    ok(await demandeur.passerIdee({ id: a, passee: true }))
  })

  it('le titre d’une idée archivée rattachée à une idée écartée ne se montre qu’à qui voit l’archivée', async () => {
    const w = await mondeMenage()
    const cible = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée de référence confidentielle' })).id
    const ecartee = ok(await w.cas('m.pinel').deposerIdee({ titre: 'Doublon' })).id
    ok(await w.admin.ecarterIdee({ id: ecartee, motif: 'deja_couvert', rattacheeA: cible }))
    ok(await w.admin.archiverIdees({ ids: [cible] }))
    expect(ok(await w.cas('s.benali').lireIdee({ id: ecartee })).idee.ecart?.rattacheeTitre).toBeNull()
    expect(ok(await w.cas('c.lefevre').lireIdee({ id: ecartee })).idee.ecart?.rattacheeTitre).toBe('Idée de référence confidentielle')
    expect(ok(await w.admin.lireIdee({ id: ecartee })).idee.ecart?.rattacheeTitre).toBe('Idée de référence confidentielle')
  })

  it('un identifiant inconnu n’archive rien', async () => {
    const w = await mondeMenage()
    ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée' }))
    expect(await w.admin.archiverIdees({ ids: ['IDE-099' as never] })).toMatchObject({ ok: false })
    expect(ok(await w.admin.listerIdees()).lignes).toHaveLength(1)
    expect(await w.admin.archiverIdees({ ids: [] })).toMatchObject({ ok: false, erreur: { detail: 'hors_bornes' } })
  })
  it('l’archivage groupé est retiré : plus d’une idée par appel est refusé, rien n’est archivé (décision du 12 déc.)', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée' })).id
    const b = ok(await w.cas('m.pinel').deposerIdee({ titre: 'Deuxième idée' })).id
    expect(await w.admin.archiverIdees({ ids: [a, b] })).toMatchObject({ ok: false, erreur: { detail: 'hors_bornes' } })
    expect(ok(await w.admin.listerIdees()).lignes).toHaveLength(2)
  })

  it('restaurer rend le statut d’avant ; une idée à l’étude repart avec une durée de vie neuve', async () => {
    const w = await mondeMenage({ dureeVieJours: 30, rappelJours: 5 })
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée' })).id
    w.jours(20)
    ok(await w.admin.archiverIdees({ ids: [a] }))
    w.jours(40)
    expect(ok(await w.admin.restaurerIdee({ id: a }))).toEqual({ id: a, statut: 'a_l_etude' })
    expect(await w.admin.restaurerIdee({ id: a })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    // L'échéance compte depuis la reprise (30 jours), pas depuis le dépôt (déjà dépassé de 30 jours).
    expect(ok(await w.systeme.expirerIdees()).archivees).toEqual([])
    w.jours(26)
    expect(ok(await w.admin.lireIdee({ id: a })).idee.expiration).not.toBeNull()
    w.jours(5)
    expect(ok(await w.systeme.expirerIdees()).archivees).toEqual([a])
  })

  it('une idée écartée archivée revient écartée', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'À écarter' })).id
    ok(await w.admin.ecarterIdee({ id: a, motif: 'trop_flou' }))
    ok(await w.admin.archiverIdees({ ids: [a] }))
    expect(ok(await w.admin.restaurerIdee({ id: a }))).toEqual({ id: a, statut: 'ecartee' })
    expect(ok(await w.admin.lireIdee({ id: a })).idee.ecart).toMatchObject({ motif: 'trop_flou' })
  })

  it('gestes annoncés : l’architecte seul, selon le statut', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée' })).id
    expect(ok(await w.admin.lireIdee({ id: a })).gestes).toMatchObject({ archiver: { permis: true }, restaurer: { permis: false, raison: 'statut' }, supprimer: { permis: true } })
    expect(ok(await w.cas('c.lefevre').lireIdee({ id: a })).gestes).toMatchObject({ archiver: { permis: false, raison: 'role' }, restaurer: { permis: false }, supprimer: { permis: false, raison: 'role' } })
    ok(await w.admin.archiverIdees({ ids: [a] }))
    expect(ok(await w.admin.lireIdee({ id: a })).gestes).toMatchObject({ archiver: { permis: false, raison: 'statut' }, restaurer: { permis: true } })
  })
})

describe('supprimerIdee', () => {
  it('motif obligatoire ; l’idée disparaît, ses réactions aussi, le motif reste dans l’historique', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'À retirer' })).id
    ok(await w.cas('m.pinel').soutenirIdee({ id: a }))
    ok(await w.cas('m.pinel').passerIdee({ id: a, passee: true }))
    expect(await w.admin.supprimerIdee({ id: a, motif: '  ' })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis' } })
    expect(ok(await w.admin.supprimerIdee({ id: a, motif: 'Propos déplacé' }))).toEqual({ id: a })
    expect(await w.admin.lireIdee({ id: a })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(ok(await w.admin.listerIdees()).lignes).toHaveLength(0)
    const soutiens = ok(await w.reactions.soutiens())
    expect(Object.keys(soutiens)).not.toContain(a)
    expect(ok(await w.reactions.passees('m.pinel'))).toEqual([])
    const versions = await w.depot.versions(a)
    expect(versions.some((v) => v.note?.action === 'supprimerIdee' && v.note.motif === 'Propos déplacé')).toBe(true)
  })

  it('refusée pour une idée incorporée, même archivée (idee_incorporee)', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'À incorporer' })).id
    ok(await w.admin.incorporerIdee({ id: a, portefeuille: 'commerce', categorie: 'evolution' }))
    expect(ok(await w.admin.lireIdee({ id: a })).gestes.supprimer).toEqual({ permis: false, raison: 'incorporee' })
    expect(await w.admin.supprimerIdee({ id: a, motif: 'Doublon' })).toMatchObject({ ok: false, erreur: { detail: 'idee_incorporee' } })
    ok(await w.admin.archiverIdees({ ids: [a] }))
    expect(await w.admin.supprimerIdee({ id: a, motif: 'Doublon' })).toMatchObject({ ok: false, erreur: { detail: 'idee_incorporee' } })
    expect(ok(await w.admin.lireIdee({ id: a })).idee.archive).toMatchObject({ statutAvant: 'incorporee' })
  })
})

describe('droits du ménage (RG-IDE-61)', () => {
  it('tout autre que l’architecte est refusé, rôle ou non', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée' })).id
    for (const roles of [[], ['lecteur'], ['porteur'], ['decideur']] as const) {
      const c = w.cas('x.autre', ...roles)
      const nom = roles.join('+') || 'sans rôle'
      expect(await c.archiverIdees({ ids: [a] }), nom).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await c.restaurerIdee({ id: a }), nom).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await c.supprimerIdee({ id: a, motif: 'x' }), nom).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await c.modifierParametrageIdees({ dureeVieJours: 90, rappelJours: 7 }), nom).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await c.lireParametrageIdees(), nom).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await c.expirerIdees(), nom).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    expect(ok(await w.admin.listerIdees()).lignes).toHaveLength(1)
  })
})

describe('réglage et durée de vie', () => {
  it('défauts 180 et 14 ; l’architecte règle dans les bornes (0 = sans limite)', async () => {
    const w = await mondeMenage()
    expect(ok(await w.admin.lireParametrageIdees())).toMatchObject({ reglages: { dureeVieJours: 180, rappelJours: 14 }, source: 'defaut' })
    expect(ok(await w.admin.modifierParametrageIdees({ dureeVieJours: 90, rappelJours: 7 }))).toEqual({ dureeVieJours: 90, rappelJours: 7 })
    expect(ok(await w.admin.lireParametrageIdees())).toMatchObject({ reglages: { dureeVieJours: 90, rappelJours: 7 }, source: 'fichier' })
    expect(ok(await w.admin.modifierParametrageIdees({ dureeVieJours: 0, rappelJours: 7 })).dureeVieJours).toBe(0)
    for (const mauvais of [{ dureeVieJours: 29, rappelJours: 7 }, { dureeVieJours: 731, rappelJours: 7 }, { dureeVieJours: 90, rappelJours: 0 }, { dureeVieJours: 90, rappelJours: 61 }, { dureeVieJours: 90 }, { dureeVieJours: 90, rappelJours: 7, autre: 1 }]) {
      expect(await w.admin.modifierParametrageIdees(mauvais), JSON.stringify(mauvais)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    }
  })

  it('« expire le » n’apparaît que dans les derniers jours ; l’échéance n’est jamais stockée', async () => {
    const w = await mondeMenage({ dureeVieJours: 30, rappelJours: 5 })
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée' })).id
    expect(ok(await w.admin.lireIdee({ id: a })).idee.expiration).toBeNull()
    w.jours(24)
    expect(ok(await w.admin.lireIdee({ id: a })).idee.expiration).toBeNull()
    w.jours(1)
    const fiche = ok(await w.admin.lireIdee({ id: a })).idee
    expect(fiche.expiration).toBe('2026-12-29')
    expect(ok(await w.admin.listerIdees()).lignes[0]?.expiration).toBe('2026-12-29')
    expect(ok(await w.cas('m.pinel').piocherIdees()).cartes[0]?.expiration).toBe('2026-12-29')
    const brut = await w.depot.lire(a as never)
    expect(JSON.stringify(brut)).not.toContain('2026-12-29')
  })

  it('le passage quotidien archive les idées à l’étude échues (motif expiration, par systeme), pas les autres, et sans limite rien', async () => {
    const w = await mondeMenage({ dureeVieJours: 30, rappelJours: 5 })
    const vieille = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée ancienne' })).id
    const incorporee = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée incorporée' })).id
    const ecartee = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée écartée' })).id
    ok(await w.admin.incorporerIdee({ id: incorporee, portefeuille: 'commerce', categorie: 'evolution' }))
    ok(await w.admin.ecarterIdee({ id: ecartee, motif: 'trop_flou' }))
    w.jours(20)
    const recente = ok(await w.cas('m.pinel').deposerIdee({ titre: 'Idée récente' })).id
    w.jours(10)
    // Le jour de l'échéance (30 jours après le dépôt), l'idée vit encore.
    expect(ok(await w.systeme.expirerIdees()).archivees).toEqual([])
    w.jours(1)
    expect(ok(await w.systeme.expirerIdees()).archivees).toEqual([vieille])
    expect(ok(await w.systeme.expirerIdees()).archivees).toEqual([])
    const fiche = ok(await w.admin.lireIdee({ id: vieille })).idee
    expect(fiche).toMatchObject({ statut: 'archivee', archive: { motif: 'expiration', statutAvant: 'a_l_etude', par: 'systeme' } })
    expect(ok(await w.admin.lireIdee({ id: incorporee })).idee.statut).toBe('incorporee')
    expect(ok(await w.admin.lireIdee({ id: ecartee })).idee.statut).toBe('ecartee')
    expect(ok(await w.admin.lireIdee({ id: recente })).idee.statut).toBe('a_l_etude')
    // Sans limite : plus rien n'expire.
    ok(await w.admin.modifierParametrageIdees({ dureeVieJours: 0, rappelJours: 5 }))
    w.jours(400)
    expect(ok(await w.systeme.expirerIdees()).archivees).toEqual([])
  })
})

describe('noms des personnes', () => {
  it('la liste et la fiche portent le nom de l’annuaire, sans rôle comme avec ; une personne inconnue est absente', async () => {
    const w = await mondeMenage()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée' })).id
    ok(await w.cas('inconnu.x').commenterIdee({ id: a, texte: 'Un avis' }))
    const sansRole = w.cas('m.pinel')
    expect(ok(await sansRole.listerIdees()).personnes).toEqual({ 'c.lefevre': { nom: 'Chloé Lefèvre', direction: 'Direction commerciale' } })
    const fiche = ok(await sansRole.lireIdee({ id: a }))
    expect(fiche.personnes).toEqual({ 'c.lefevre': { nom: 'Chloé Lefèvre', direction: 'Direction commerciale' } })
    expect(fiche.idee.commentaires[0]?.auteur).toBe('inconnu.x')
  })
})
