import { describe, expect, it } from 'vitest'
import type { Role } from '@cadre/domaine'
import {
  composerUseCases, DepotPairesRapprochementMemoire, DepotReactionsIdeesMemoire, IdentiteMemoire, ParametragePerimetresMemoire, ParametragePortefeuillesMemoire,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const JOUR = 86_400

/** Un monde de rapprochement : six enjeux, deux portefeuilles, m.martin porteur de `commerce`, un accès par personne (même dépôt, mêmes réactions, mêmes paires). */
const mondeRapprochement = async () => {
  const m = monde(['architecte'])
  await m.poser(...['02', '03', '04', '05', '06', '07'].map((n) => objets.enjeu({ id: `ENJ-${n}`, titre: `Enjeu ${n}` })))
  const reactions = new DepotReactionsIdeesMemoire()
  const pairesRapprochement = new DepotPairesRapprochementMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'commerce', libelle: 'Commerce' }, { code: 'supply', libelle: 'Supply chain' }], origines: [] })
  const perimetres = new ParametragePerimetresMemoire({ utilisateurs: [{ id: 'm.martin', portefeuilles: ['commerce'], directions: [] }] })
  const cas = (id: string, ...roles: Role[]) => composerUseCases({ ...m.deps, reactions, pairesRapprochement, portefeuilles, perimetres, identite: IdentiteMemoire.avecRoles(id, ...roles) })
  m.parametrage.ecrireReglages({ domaineMail: 'exemple.fr', annuaire: [] } as never)
  const jours = (n: number): void => m.horloge.avancer(n * JOUR)
  return { ...m, reactions, pairesRapprochement, cas, jours, admin: cas('a.durand', 'architecte') }
}
type Monde = Awaited<ReturnType<typeof mondeRapprochement>>

const ok = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(`refus inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

const deposer = async (w: Monde, par: string, titre: string, options: { enjeux?: string[]; portefeuille?: string } = {}): Promise<string> =>
  ok(await w.cas(par).deposerIdee({ titre, ...(options.enjeux === undefined ? {} : { enjeux: options.enjeux as never[] }), ...(options.portefeuille === undefined ? {} : { portefeuille: options.portefeuille }) })).id

/** Deux idées voisines : « ruptures de stock » dans les deux titres. */
const deuxIdees = async (w: Monde, options: { a?: { portefeuille?: string; enjeux?: string[] }; b?: { portefeuille?: string; enjeux?: string[] } } = {}) => ({
  a: await deposer(w, 'c.lefevre', 'Prévenir les ruptures de stock', options.a),
  b: await deposer(w, 'm.pinel', 'Alerter sur les ruptures de stock magasin', options.b),
})

describe('ideesProchesDuTexte', () => {
  it('rend les idées à l’étude proches d’un titre, 3 au plus, pour toute personne connectée même sans rôle', async () => {
    const w = await mondeRapprochement()
    await deposer(w, 'c.lefevre', 'Prévenir les ruptures de stock')
    await deposer(w, 'm.pinel', 'Alerter sur les ruptures de stock magasin')
    await deposer(w, 'm.pinel', 'Ruptures de stock chez les fournisseurs')
    await deposer(w, 'm.pinel', 'Suivre les ruptures de stock en entrepôt')
    const ecartee = await deposer(w, 'm.pinel', 'Ruptures de stock écartées')
    ok(await w.admin.ecarterIdee({ id: ecartee as never, motif: 'autre' }))
    await deposer(w, 'm.pinel', 'Refaire la cantine')
    const r = ok(await w.cas('s.benali').ideesProchesDuTexte({ titre: 'Ruptures de stock' }))
    expect(r.proches).toHaveLength(3)
    expect(r.proches.every((p) => p.proximite === 'tres' && p.statut === 'a_l_etude')).toBe(true)
    expect(r.proches[0]).toMatchObject({ motsCommuns: ['ruptures', 'stock'], votes: 0 })
    expect(JSON.stringify(r)).not.toContain('"votants"')
  })

  it('valide le titre et les enjeux', async () => {
    const w = await mondeRapprochement()
    const c = w.cas('s.benali')
    expect(await c.ideesProchesDuTexte({ titre: '  ' })).toMatchObject({ ok: false, erreur: { detail: 'requis' } })
    expect(await c.ideesProchesDuTexte({ titre: 'x'.repeat(201) })).toMatchObject({ ok: false, erreur: { detail: 'trop_long' } })
    expect(await c.ideesProchesDuTexte({ titre: 'Un titre', enjeux: ['../x'] })).toMatchObject({ ok: false, erreur: { detail: 'enjeu_invalide' } })
    expect(await w.cas('x', 'lecteur').ideesProchesDuTexte({ titre: 'Un titre' })).toMatchObject({ ok: true })
  })
})

describe('rapprochementIdee', () => {
  it('propose les idées proches (paires décidées retirées), les liées et les fusionnées, et annonce les gestes', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w)
    const c = await deposer(w, 'm.pinel', 'Ruptures de stock en entrepôt')
    const d = await deposer(w, 'm.pinel', 'Ruptures de stock en boutique')
    let r = ok(await w.cas('s.benali').rapprochementIdee({ id: a }))
    expect(r.proches.map((p) => p.id).toSorted()).toEqual([b, c, d].toSorted())
    expect(r.gestes).toEqual({ decider: false, fusionner: false })
    r = ok(await w.admin.rapprochementIdee({ id: a }))
    expect(r.gestes).toEqual({ decider: true, fusionner: true })
    ok(await w.admin.separerIdees({ a, b: b as never }))
    ok(await w.admin.lierIdees({ a: c, b: a }))
    r = ok(await w.admin.rapprochementIdee({ id: a }))
    expect(r.proches.map((p) => p.id)).toEqual([d])
    expect(r.liees).toEqual([{ id: c, titre: 'Ruptures de stock en entrepôt', statut: 'a_l_etude', par: 'a.durand', le: expect.any(String) }])
    ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: d }))
    r = ok(await w.admin.rapprochementIdee({ id: a }))
    expect(r.fusionnees).toMatchObject([{ id: d, titre: 'Ruptures de stock en boutique' }])
    expect(r.proches).toEqual([])
  })

  it('une idée qui n’est pas à l’étude n’a pas d’idées proches ; un identifiant invalide ou inconnu est refusé', async () => {
    const w = await mondeRapprochement()
    const { a } = await deuxIdees(w)
    ok(await w.admin.ecarterIdee({ id: a as never, motif: 'autre' }))
    const r = ok(await w.admin.rapprochementIdee({ id: a }))
    expect(r.proches).toEqual([])
    expect(r.gestes).toEqual({ decider: false, fusionner: false })
    expect(await w.admin.rapprochementIdee({ id: '../x' })).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
    expect(await w.admin.rapprochementIdee({ id: 'IDE-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('le porteur voit les gestes pour les idées de son périmètre', async () => {
    const w = await mondeRapprochement()
    const { a } = await deuxIdees(w, { a: { portefeuille: 'commerce' }, b: { portefeuille: 'commerce' } })
    expect(ok(await w.cas('m.martin', 'porteur').rapprochementIdee({ id: a })).gestes).toEqual({ decider: true, fusionner: true })
    expect(ok(await w.cas('p.autre', 'porteur').rapprochementIdee({ id: a })).gestes).toEqual({ decider: false, fusionner: false })
  })
})

describe('separerIdees et lierIdees', () => {
  it.each(['separerIdees', 'lierIdees'] as const)('%s : l’architecte et la gouvernance décident, la paire n’est décidée qu’une fois', async (nom) => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w)
    const decision = nom === 'separerIdees' ? 'distinctes' : 'liees'
    expect(ok(await w.cas('c.bernard', 'decideur')[nom]({ a, b }))).toEqual({ cle: `${a}|${b}`, decision })
    expect(await w.pairesRapprochement.lire()).toMatchObject({ ok: true, valeur: { [`${a}|${b}`]: { decision, par: 'c.bernard' } } })
    expect(await w.admin[nom]({ a: b, b: a })).toEqual({ ok: false, erreur: { code: 'paire_deja_decidee', cle: `${a}|${b}` } })
    expect(await w.admin.fusionnerIdees({ gardee: a, absorbee: b })).toMatchObject({ ok: false, erreur: { code: 'paire_deja_decidee' } })
  })

  it.each(['separerIdees', 'lierIdees'] as const)('%s : un lecteur est refusé, un porteur hors périmètre aussi, un porteur dont une idée est dans son périmètre agit', async (nom) => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w, { a: { portefeuille: 'commerce' }, b: { portefeuille: 'supply' } })
    expect(await w.cas('k.leroy', 'lecteur')[nom]({ a, b })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.cas('c.lefevre')[nom]({ a, b })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.cas('p.autre', 'porteur')[nom]({ a, b })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.pairesRapprochement.lire()).toEqual({ ok: true, valeur: {} })
    expect(ok(await w.cas('m.martin', 'porteur')[nom]({ a, b }))).toMatchObject({ cle: `${a}|${b}` })
  })

  it.each(['separerIdees', 'lierIdees'] as const)('%s : refuse une idée qui n’est pas à l’étude, des ID invalides ou identiques', async (nom) => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w)
    ok(await w.admin.ecarterIdee({ id: b as never, motif: 'autre' }))
    expect(await w.admin[nom]({ a, b })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    expect(await w.admin[nom]({ a, b: a })).toMatchObject({ ok: false, erreur: { detail: 'identiques' } })
    expect(await w.admin[nom]({ a, b: 'INI-001' })).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
    expect(await w.admin[nom]({ a, b: '../x' })).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
    expect(await w.admin[nom]({ a, b: 'IDE-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('fusionnerIdees', () => {
  it('réunit les soutiens sans doublon, archive l’absorbée avec son renvoi, décide la paire et prévient les deux déposants', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w)
    for (const p of ['u1', 'u2', 'u3']) ok(await w.cas(p).soutenirIdee({ id: a as never }))
    for (const p of ['u3', 'u4']) ok(await w.cas(p).soutenirIdee({ id: b as never }))
    ok(await w.cas('u4').commenterIdee({ id: b as never, texte: 'Un commentaire de l’absorbée' }))
    const r = ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))
    expect(r).toEqual({ gardee: a, absorbee: b, votes: 4, enjeuxIgnores: [] })
    const soutiens = ok(await w.reactions.soutiens())
    expect(soutiens[a as never]?.votes.toSorted()).toEqual(['u1', 'u2', 'u3', 'u4'])
    const absorbee = ok(await w.depot.lire(b as never))
    expect(absorbee).toMatchObject({ statut: 'archivee', archive: { motif: 'fusion', statutAvant: 'a_l_etude', par: 'a.durand' }, fusion: { dans: a, par: 'a.durand', soutiensAjoutes: ['u4'], enjeuxAjoutes: [] } })
    expect(await w.pairesRapprochement.lire()).toMatchObject({ ok: true, valeur: { [`${a}|${b}`]: { decision: 'fusionnees' } } })
    expect(w.notification.envoyes.map((e) => e.destinataire).toSorted()).toEqual(['c.lefevre@exemple.fr', 'm.pinel@exemple.fr'])
    // La fiche de celle qui reste montre ce qui a été regroupé, avec son origine.
    const fiche = ok(await w.admin.lireIdee({ id: a as never }))
    expect(fiche.idee.fusionnees).toEqual([{ id: b, titre: 'Alerter sur les ruptures de stock magasin' }])
    expect(fiche.idee.commentaires).toMatchObject([{ texte: 'Un commentaire de l’absorbée', origine: b }])
    expect(fiche.idee.votes).toBe(4)
    expect(ok(await w.admin.listerIdees()).lignes.find((l) => l.id === a)).toMatchObject({ commentaires: 1, votes: 4 })
    expect(ok(await w.admin.listerIdees({ statut: 'archivee' })).lignes[0]?.archive).toMatchObject({ motif: 'fusion' })
    // L'absorbée renvoie vers celle qui reste et annonce le geste d'annulation.
    const renvoi = ok(await w.admin.lireIdee({ id: b as never }))
    expect(renvoi.idee.fusion).toMatchObject({ dans: a, titre: 'Prévenir les ruptures de stock', annulable: true })
    expect(renvoi.gestes.annulerFusion).toEqual({ permis: true, raison: null })
    expect(renvoi.gestes.restaurer.permis).toBe(false)
  })

  it('prévient une seule fois quand c’est la même personne qui a déposé les deux idées', async () => {
    const w = await mondeRapprochement()
    const a = await deposer(w, 'c.lefevre', 'Prévenir les ruptures de stock')
    const b = await deposer(w, 'c.lefevre', 'Alerter sur les ruptures de stock')
    ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))
    expect(w.notification.envoyes).toHaveLength(1)
  })

  it('réunit les enjeux dans la limite de 5 et rend ceux qui ne tiennent pas', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w, { a: { enjeux: ['ENJ-02', 'ENJ-03', 'ENJ-04', 'ENJ-05'] }, b: { enjeux: ['ENJ-05', 'ENJ-06', 'ENJ-07'] } })
    const r = ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))
    expect(r.enjeuxIgnores).toEqual(['ENJ-07'])
    expect(ok(await w.admin.lireIdee({ id: a as never })).idee.enjeux.map((e) => e.id)).toEqual(['ENJ-02', 'ENJ-03', 'ENJ-04', 'ENJ-05', 'ENJ-06'])
    expect(ok(await w.depot.lire(b as never))).toMatchObject({ fusion: { enjeuxAjoutes: ['ENJ-06'] } })
  })

  it('refuse un lecteur, une idée qui n’est pas à l’étude, des ID identiques, et un porteur dont une seule idée est dans le périmètre', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w, { a: { portefeuille: 'commerce' }, b: { portefeuille: 'supply' } })
    expect(await w.cas('k.leroy', 'lecteur').fusionnerIdees({ gardee: a, absorbee: b })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.cas('m.martin', 'porteur').fusionnerIdees({ gardee: a, absorbee: b })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.admin.fusionnerIdees({ gardee: a, absorbee: a })).toMatchObject({ ok: false, erreur: { detail: 'identiques' } })
    ok(await w.admin.ecarterIdee({ id: b as never, motif: 'autre' }))
    expect(await w.admin.fusionnerIdees({ gardee: a, absorbee: b })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    expect(ok(await w.depot.lire(a as never))).toMatchObject({ statut: 'a_l_etude', fusion: null })
  })

  it('un porteur fusionne quand les deux idées sont dans son périmètre', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w, { a: { portefeuille: 'commerce' }, b: { portefeuille: 'commerce' } })
    expect(ok(await w.cas('m.martin', 'porteur').fusionnerIdees({ gardee: a, absorbee: b }))).toMatchObject({ gardee: a, absorbee: b })
  })

  it('restaurerIdee refuse une idée archivée par fusion', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w)
    ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))
    expect(await w.admin.restaurerIdee({ id: b as never })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    expect(ok(await w.depot.lire(b as never))).toMatchObject({ statut: 'archivee' })
  })
})

describe('annulerFusionIdee', () => {
  it('retire seulement ce qui est encore là, remet l’absorbée à l’étude et retire la paire', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w, { a: { enjeux: ['ENJ-02'] }, b: { enjeux: ['ENJ-03', 'ENJ-04'] } })
    for (const p of ['u1', 'u2']) ok(await w.cas(p).soutenirIdee({ id: a as never }))
    for (const p of ['u2', 'u3', 'u4']) ok(await w.cas(p).soutenirIdee({ id: b as never }))
    ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))
    // Entre-temps : u3 retire son soutien et le demandeur de celle qui reste retire un enjeu ajouté.
    ok(await w.cas('u3').soutenirIdee({ id: a as never }))
    ok(await w.cas('c.lefevre').modifierIdee({ id: a as never, enjeux: ['ENJ-02' as never, 'ENJ-04' as never] }))
    const r = ok(await w.admin.annulerFusionIdee({ id: b }))
    expect(r).toEqual({ gardee: a, absorbee: b, votes: 2 })
    const soutiens = ok(await w.reactions.soutiens())
    expect(soutiens[a as never]?.votes.toSorted()).toEqual(['u1', 'u2'])
    expect(ok(await w.admin.lireIdee({ id: a as never })).idee.enjeux.map((e) => e.id)).toEqual(['ENJ-02'])
    expect(ok(await w.depot.lire(b as never))).toMatchObject({ statut: 'a_l_etude', archive: null, fusion: null })
    expect(await w.pairesRapprochement.lire()).toEqual({ ok: true, valeur: {} })
    // La paire peut être reproposée, puis décidée de nouveau.
    expect(ok(await w.admin.rapprochementIdee({ id: a })).proches.map((p) => p.id)).toEqual([b])
    expect(ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))).toMatchObject({ gardee: a })
  })

  it('30 jours, date de la fusion comprise : refusée après (delai_depasse)', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w)
    ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))
    w.jours(30)
    expect(ok(await w.admin.lireIdee({ id: b as never })).idee.fusion).toMatchObject({ annulable: true })
    w.jours(1)
    const renvoi = ok(await w.admin.lireIdee({ id: b as never }))
    expect(renvoi.idee.fusion).toMatchObject({ annulable: false })
    expect(renvoi.gestes.annulerFusion).toEqual({ permis: false, raison: 'delai' })
    expect(await w.admin.annulerFusionIdee({ id: b })).toMatchObject({ ok: false, erreur: { detail: 'delai_depasse' } })
    expect(ok(await w.depot.lire(b as never))).toMatchObject({ statut: 'archivee' })
  })

  it('refuse si celle qui reste n’est plus à l’étude (fusion_non_annulable)', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w)
    ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))
    ok(await w.admin.ecarterIdee({ id: a as never, motif: 'autre' }))
    expect(await w.admin.annulerFusionIdee({ id: b })).toMatchObject({ ok: false, erreur: { detail: 'fusion_non_annulable' } })
    expect(ok(await w.admin.lireIdee({ id: b as never })).gestes.annulerFusion).toEqual({ permis: false, raison: 'fusion_non_annulable' })
  })

  it('refuse un lecteur, un porteur sans les deux idées dans son périmètre, et une idée qui n’est pas une absorbée', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w, { a: { portefeuille: 'commerce' }, b: { portefeuille: 'commerce' } })
    ok(await w.admin.fusionnerIdees({ gardee: a, absorbee: b }))
    expect(await w.cas('k.leroy', 'lecteur').annulerFusionIdee({ id: b })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.cas('p.autre', 'porteur').annulerFusionIdee({ id: b })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.admin.annulerFusionIdee({ id: a })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    expect(await w.admin.annulerFusionIdee({ id: 'INI-001' })).toMatchObject({ ok: false, erreur: { detail: 'id_invalide' } })
    expect(ok(await w.cas('m.martin', 'porteur').annulerFusionIdee({ id: b }))).toMatchObject({ gardee: a, absorbee: b })
  })
})

describe('sans dépôt de paires', () => {
  it('les commandes sont inactives, les lectures ne retirent rien', async () => {
    const w = await mondeRapprochement()
    const { a, b } = await deuxIdees(w)
    const sans = composerUseCases({ ...w.deps, reactions: w.reactions, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte') })
    expect(await sans.separerIdees({ a, b })).toMatchObject({ ok: false, erreur: { detail: 'fonction_inactive' } })
    expect(ok(await sans.rapprochementIdee({ id: a })).proches.map((p) => p.id)).toEqual([b])
  })
})
