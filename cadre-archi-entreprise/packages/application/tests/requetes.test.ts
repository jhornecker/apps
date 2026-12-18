import { analyserSynonymes, Objet, type DecisionId, type EnjId, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { decisionsEnAttente, flash, lireFiche, listerObjets, matriceGaps, soumettreDecision, rechercher } from '../src/index.ts'
import { enjeu, gap } from '../src/contrats/index.ts'
import { monde, objets } from './outils.ts'

const gapDe = (id: string, liens: object[] = [], surcharge: object = {}) => Objet.parse({ ...gap(), id, titre: `Gap ${id}`, liens, ...surcharge })
const lien = (cible: string, niveau: 'reduit' | 'contribue') => ({ type: 'vise', cible, niveau })

describe('LireFiche', () => {
  it('rend l\'objet, les voisins sortants (cible absente = null) et entrants', async () => {
    const m = monde(['lecteur'])
    await m.poser(enjeu(), gap(), objets.initiative({ liens: [{ type: 'vise', cible: 'G-03', niveau: 'reduit' }] }))
    const r = await lireFiche(m.deps)({ id: 'G-03' as ObjetId })
    expect(r.ok && r.valeur.objet.id).toBe('G-03')
    expect(r.ok && r.valeur.sortants).toEqual([{ lien: { type: 'sert', cible: 'ENJ-02', couverture: null }, cible: { id: 'ENJ-02', type: 'enjeu', titre: enjeu().titre, statut: 'valide', statutsAtteignables: [] } }])
    expect(r.ok && r.valeur.entrants.map((e) => [e.source.id, e.lien.type])).toEqual([['INI-001', 'vise']])
    const orpheline = monde(['lecteur'])
    await orpheline.poser(gap())
    const o = await lireFiche(orpheline.deps)({ id: 'G-03' as ObjetId })
    expect(o.ok && o.valeur.sortants[0]?.cible).toBeNull()
  })
  it('une capacité rend sa place dans l\'arborescence : ancêtres de la zone au parent, enfants directs ; les autres types, aucune', async () => {
    const m = monde(['lecteur'])
    const c = (id: string, niveau: string, parent: string | null, titre: string) => objets.capacite({ id, niveau, parent, titre })
    await m.poser(c('CAP-01', 'zone', null, 'Z'), c('CAP-02', 'quartier', 'CAP-01', 'Q'), c('CAP-03', 'ilot', 'CAP-02', 'I'), c('CAP-04', 'capacite_metier', 'CAP-03', 'M1'), c('CAP-05', 'capacite_metier', 'CAP-03', 'M2'), gap())
    const resume = (l: readonly { id: string; niveau: string }[] | undefined) => l?.map((x) => [x.id, x.niveau])
    const ilot = await lireFiche(m.deps)({ id: 'CAP-03' as ObjetId })
    expect(resume(ilot.ok ? ilot.valeur.hierarchie?.ancetres : undefined)).toEqual([['CAP-01', 'zone'], ['CAP-02', 'quartier']])
    expect(resume(ilot.ok ? ilot.valeur.hierarchie?.enfants : undefined)).toEqual([['CAP-04', 'capacite_metier'], ['CAP-05', 'capacite_metier']])
    const zone = await lireFiche(m.deps)({ id: 'CAP-01' as ObjetId })
    expect(zone.ok && zone.valeur.hierarchie).toMatchObject({ ancetres: [], enfants: [{ id: 'CAP-02' }] })
    const feuille = await lireFiche(m.deps)({ id: 'CAP-04' as ObjetId })
    expect(feuille.ok && feuille.valeur.hierarchie?.enfants).toEqual([])
    const g = await lireFiche(m.deps)({ id: 'G-03' as ObjetId })
    expect(g.ok && g.valeur.hierarchie).toBeNull()
  })
  it('une capacité hors zone sans parent est dite orpheline par le serveur ; une zone, une rattachée jamais', async () => {
    const m = monde(['lecteur'])
    const c = (id: string, niveau: string, parent: string | null) => objets.capacite({ id, niveau, parent, titre: id })
    await m.poser(c('CAP-01', 'zone', null), c('CAP-02', 'quartier', 'CAP-01'), c('CAP-03', 'quartier', null), c('CAP-04', 'ilot', null))
    const orpheline = async (id: string) => { const f = await lireFiche(m.deps)({ id: id as ObjetId }); return f.ok ? f.valeur.hierarchie?.orpheline : undefined }
    expect(await orpheline('CAP-01')).toBe(false)
    expect(await orpheline('CAP-02')).toBe(false)
    expect(await orpheline('CAP-03')).toBe(true)
    expect(await orpheline('CAP-04')).toBe(true)
  })
  it('introuvable', async () => {
    expect(await lireFiche(monde(['lecteur']).deps)({ id: 'G-99' as ObjetId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('ListerObjets', () => {
  it('liste un type avec ses colonnes, filtre par statut et par colonne', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.initiative({ id: 'INI-001', categorie: 'evolution', sponsor: 'DSI' }),
      objets.initiative({ id: 'INI-002', categorie: 'tactique', statut: 'en_instruction' }),
    )
    const tout = await listerObjets(m.deps)({ type: 'initiative' })
    expect(tout.ok && tout.valeur.map((l) => [l.id, l.extrait.categorie, l.extrait.sponsor])).toEqual([['INI-001', 'evolution', 'DSI'], ['INI-002', 'tactique', null]])
    expect((await listerObjets(m.deps)({ type: 'initiative', statut: 'en_instruction' })).ok && (await listerObjets(m.deps)({ type: 'initiative', statut: 'en_instruction' }))).toMatchObject({ valeur: [{ id: 'INI-002' }] })
    const filtre = await listerObjets(m.deps)({ type: 'initiative', filtres: { categorie: 'tactique' } })
    expect(filtre.ok && filtre.valeur.map((l) => l.id)).toEqual(['INI-002'])
  })
  it('filtre par enjeu (gaps qui le servent, initiatives qui les visent)', async () => {
    const m = monde(['lecteur'])
    await m.poser(enjeu(), gap(), objets.initiative({ id: 'INI-001', liens: [lien('G-03', 'reduit')] }), objets.initiative({ id: 'INI-002' }))
    const ini = await listerObjets(m.deps)({ type: 'initiative', enjeu: 'ENJ-02' as EnjId })
    expect(ini.ok && ini.valeur.map((l) => l.id)).toEqual(['INI-001'])
    const gaps = await listerObjets(m.deps)({ type: 'gap', enjeu: 'ENJ-02' as EnjId })
    expect(gaps.ok && gaps.valeur.map((l) => l.id)).toEqual(['G-03'])
  })
  it('refuse un filtre inconnu (pas d\'injection de champ), un type inconnu et un filtre enjeu hors périmètre', async () => {
    const m = monde(['lecteur'])
    expect(await listerObjets(m.deps)({ type: 'initiative', filtres: { corps: 'x' } })).toMatchObject({ ok: false, erreur: { detail: 'filtre_inconnu' } })
    expect(await listerObjets(m.deps)({ type: 'secret' as never })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await listerObjets(m.deps)({ type: 'decision', enjeu: 'ENJ-02' as EnjId })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('Rechercher', () => {
  it('cherche dans titre et corps, borne l\'entrée', async () => {
    const m = monde(['lecteur'])
    await m.poser(gap('Souscription manuelle', 'ressaisie des formulaires'))
    const r = await rechercher(m.deps)({ texte: 'ressaisie' })
    expect(r.ok && r.valeur.map((x) => x.id)).toEqual(['G-03'])
    expect(await rechercher(m.deps)({ texte: ' a ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await rechercher(m.deps)({ texte: 'x'.repeat(201) })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('MatriceGaps', () => {
  it('couverture, cellules, groupes par enjeu et alertes', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      enjeu(), objets.initiative({ id: 'INI-005', statut: 'abandonnee', liens: [lien('G-01', 'reduit')] }), objets.initiative({ id: 'INI-006' }),
      gapDe('G-01', [{ type: 'sert', cible: 'ENJ-02' }]), gapDe('G-02', [{ type: 'sert', cible: 'ENJ-02' }]), gapDe('G-03'), gapDe('G-04', [], { statut: 'abandonne' }),
    )
    await m.poser(objets.initiative({ id: 'INI-001', liens: [lien('G-01', 'reduit'), lien('G-02', 'contribue')] }))
    await m.poser(...['INI-002', 'INI-003', 'INI-004'].map((id) => objets.initiative({ id, liens: [lien('G-02', 'contribue')] })))
    const r = await matriceGaps(m.deps)()
    const matrice = r.ok ? r.valeur : undefined
    expect(matrice?.groupes.map((g) => [g.enjeu?.id ?? null, g.gaps.map((x) => [x.id, x.couverture])])).toEqual([
      ['ENJ-02', [['G-01', 'couvert'], ['G-02', 'partiel']]],
      [null, [['G-03', 'aucune']]],
    ])
    expect(matrice?.groupes[0]?.gaps[1]?.cellules).toEqual({ 'INI-001': 'contribue', 'INI-002': 'contribue', 'INI-003': 'contribue', 'INI-004': 'contribue' })
    expect(matrice?.alertes).toEqual({ gapsSansInitiative: ['G-03'], initiativesSansGap: ['INI-006'], gapsSurcharges: ['G-02'] })
    expect(matrice?.initiatives.map((i) => i.id)).not.toContain('INI-005')
  })
})

describe('MatriceGaps : colonnes, portée, filtres et mise en avant', () => {
  /** Quatre gaps (dont un sans initiative et un résorbé), quatre initiatives de portefeuilles, statuts et priorités différents, une qui ne vise rien. */
  const jeu = async () => {
    const m = monde(['lecteur'])
    await m.poser(
      enjeu(), gapDe('G-01', [{ type: 'sert', cible: 'ENJ-02' }], { priorite: 'basse' }), gapDe('G-02', [{ type: 'sert', cible: 'ENJ-02' }], { priorite: 'basse' }),
      gapDe('G-03', [{ type: 'sert', cible: 'ENJ-02' }], { priorite: 'haute' }), gapDe('G-04', [{ type: 'sert', cible: 'ENJ-02' }], { priorite: 'moyenne' }),
      gapDe('G-05', [{ type: 'sert', cible: 'ENJ-02' }], { priorite: 'haute', statut: 'resorbe' }),
      objets.initiative({ id: 'INI-001', portefeuille: 'digital', statut: 'en_instruction', priorite: 'p1', liens: [lien('G-01', 'reduit')] }),
      objets.initiative({ id: 'INI-002', portefeuille: 'finance', statut: 'brouillon', priorite: 'p3', liens: [lien('G-02', 'contribue'), lien('G-01', 'contribue')] }),
      objets.initiative({ id: 'INI-003', portefeuille: 'digital', statut: 'brouillon', priorite: 'p2' }),
      objets.initiative({ id: 'INI-004', portefeuille: null, statut: 'en_instruction', priorite: 'p2' }),
    )
    return m
  }
  const lire = async (m: Awaited<ReturnType<typeof jeu>>, entree?: Parameters<ReturnType<typeof matriceGaps>>[0]) => {
    const r = await matriceGaps(m.deps)(entree)
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    return r.valeur
  }
  const ids = (l: readonly { id: string }[]) => l.map((x) => x.id)

  it('par défaut : seulement les initiatives qui visent un gap affiché ; « toutes » rend aussi celles qui n\'en visent aucun', async () => {
    const m = await jeu()
    const defaut = await lire(m)
    expect(ids(defaut.initiatives)).toEqual(['INI-001', 'INI-002'])
    expect(defaut.totalInitiatives).toBe(4)
    expect(defaut.statuts).toEqual(['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation', 'cloturee'])
    expect(defaut.portefeuilles).toEqual(['digital', 'finance'])
    const toutes = await lire(m, { colonnes: 'toutes' })
    // Colonnes dans l'ordre de la matrice des adhérences : portefeuille, puis priorité, puis identifiant ; sans portefeuille en dernier
    expect(toutes.initiatives.map((i) => [i.id, i.portefeuille, i.priorite])).toEqual([['INI-001', 'digital', 'p1'], ['INI-003', 'digital', 'p2'], ['INI-002', 'finance', 'p3'], ['INI-004', null, 'p2']])
  })

  it('les gaps sans initiative viennent en tête de leur groupe, puis par priorité décroissante ; le résorbé n\'est pas « sans initiative »', async () => {
    const m = await jeu()
    const r = await lire(m)
    expect(r.groupes[0]?.gaps.map((g) => [g.id, g.sansInitiative])).toEqual([['G-03', true], ['G-04', true], ['G-05', false], ['G-01', false], ['G-02', false]])
    expect(r.alertes.gapsSansInitiative).toEqual(['G-03', 'G-04'])
  })

  it('« non_traites » ne garde que les gaps de l\'alerte ; les colonnes restent celles qui visent un gap suivi ; les alertes ne changent pas', async () => {
    const m = await jeu()
    const complet = await lire(m)
    const r = await lire(m, { portee: 'non_traites' })
    expect(r.groupes.flatMap((g) => ids(g.gaps))).toEqual(['G-03', 'G-04'])
    expect(ids(r.initiatives)).toEqual(ids(complet.initiatives))
    expect(r.alertes).toEqual(complet.alertes)
    const avecToutes = await lire(m, { portee: 'non_traites', colonnes: 'toutes' })
    expect(ids(avecToutes.initiatives)).toHaveLength(4)
    expect(avecToutes.groupes[0]?.gaps.every((g) => Object.keys(g.cellules).length === 0)).toBe(true)
  })

  it('filtres de portefeuille, de statut et de priorité : sur les colonnes seulement, cellules limitées aux colonnes affichées, couverture inchangée', async () => {
    const m = await jeu()
    const finance = await lire(m, { portefeuilles: ['finance'] })
    expect(ids(finance.initiatives)).toEqual(['INI-002'])
    const g01 = finance.groupes[0]?.gaps.find((g) => g.id === 'G-01')
    expect(g01?.cellules).toEqual({ 'INI-002': 'contribue' })
    expect(g01?.couverture).toBe('couvert')
    expect(ids((await lire(m, { colonnes: 'toutes', statuts: ['brouillon'] })).initiatives)).toEqual(['INI-003', 'INI-002'])
    expect(ids((await lire(m, { colonnes: 'toutes', priorites: ['p2'] })).initiatives)).toEqual(['INI-003', 'INI-004'])
    expect(ids((await lire(m, { colonnes: 'toutes', portefeuilles: ['digital'], priorites: ['p2'] })).initiatives)).toEqual(['INI-003'])
    // Les choix de portefeuille ne rétrécissent pas quand on filtre
    expect((await lire(m, { portefeuilles: ['finance'] })).portefeuilles).toEqual(['digital', 'finance'])
  })

  it('refuse un critère inconnu ou invalide (zod strict) ; le lecteur lit', async () => {
    const m = await jeu()
    for (const entree of [{ tri: 'titre' }, { colonnes: 'x' }, { portee: 'x' }, { statuts: ['nimporte'] }, { priorites: ['p9'] }, { portefeuilles: ['A B'] }]) {
      const r = await matriceGaps(m.deps)(entree as never)
      expect(r.ok, JSON.stringify(entree)).toBe(false)
      expect(!r.ok && r.erreur.code).toBe('validation')
    }
  })
})

describe('DecisionsEnAttente', () => {
  it('liste les ADR proposés du plus ancien au plus récent, groupés par revue puis par enjeu', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      enjeu(), gap(), objets.initiative({ liens: [lien('G-03', 'reduit')] }), objets.revue(),
      objets.adr({ id: 'ADR-001', statut: 'soumise', modifieLe: '2026-11-20', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: true, requisAvant: 'REV-2026-12' }] }),
      objets.adr({ id: 'ADR-002', statut: 'soumise', modifieLe: '2026-10-01', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false }] }),
      objets.adr({ id: 'ADR-003', statut: 'brouillon' }),
      objets.adr({ id: 'ADR-004', statut: 'soumise', modifieLe: '2026-11-01' }),
    )
    const parRevue = await decisionsEnAttente(m.deps)({ groupe: 'instance' })
    expect(parRevue.ok && parRevue.valeur.map((g) => [g.cle, g.adrs.map((a) => a.adr)])).toEqual([['REV-2026-12', ['ADR-001']], [null, ['ADR-002', 'ADR-004']]])
    const parEnjeu = await decisionsEnAttente(m.deps)({ groupe: 'enjeu' })
    expect(parEnjeu.ok && parEnjeu.valeur.map((g) => [g.cle, g.adrs.map((a) => [a.adr, a.attenteJours, a.bloquant])])).toEqual([
      ['ENJ-02', [['ADR-002', 59, false], ['ADR-001', 9, true]]],
      [null, [['ADR-004', 28, false]]],
    ])
  })
  it('l\'ancienneté part du passage à « proposé », pas du dernier commentaire', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.adr({ corps: 'x' }))
    const { definirOptionsDecision } = await import('../src/commandes/revues-options.ts')
    await definirOptionsDecision(m.deps as never)({ decision: 'ADR-001' as DecisionId, options: [{ titre: 'Option 1' }, { titre: 'Option 2' }] })
    await soumettreDecision(m.deps)({ id: 'ADR-001' as DecisionId })
    m.horloge.avancer(5 * 86_400)
    const { ajouterCommentaire } = await import('../src/index.ts')
    await ajouterCommentaire(m.deps)({ id: 'ADR-001' as ObjetId, texte: 'remarque' })
    const r = await decisionsEnAttente(m.deps)({ groupe: 'instance' })
    expect(r.ok && r.valeur[0]?.adrs[0]?.attenteJours).toBe(5)
  })
})

describe('Flash', () => {
  it('indicateurs, ADR à arbitrer, incomplètes, dette, sujets reportés', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.regle(), enjeu(), gap(),
      objets.initiative({ id: 'INI-001', statut: 'en_instruction', liens: [lien('G-03', 'reduit')], completude: 1, qualification: { enjeu: { reponse: 'x', valide: true } } }),
      objets.initiative({ id: 'INI-002', statut: 'abandonnee' }),
      objets.adr({ id: 'ADR-001', statut: 'soumise', modifieLe: '2026-10-01', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: true }, { type: 'inscrit_a', cible: 'REV-2026-10', issue: 'reporte' }, { type: 'inscrit_a', cible: 'REV-2026-11', issue: 'reporte' }] }),
      objets.adr({ id: 'ADR-002', statut: 'soumise', modifieLe: '2026-11-25' }),
      objets.adr({ id: 'ADR-003', statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-002', dateRevue: '2026-11-01' }] }),
      objets.revue({ id: 'REV-2026-10', statut: 'close' }), objets.revue({ id: 'REV-2026-11', statut: 'close' }),
      objets.nc({ id: 'NC-001', gravite: 'majeure' }),
      objets.nc({ id: 'NC-002', statut: 'acceptee', gravite: 'mineure' }),
      objets.nc({ id: 'NC-003', statut: 'en_remediation', gravite: 'mineure', liens: [{ type: 'viole', cible: 'REG-SAAS-02' }, { type: 'concerne', cible: 'INI-001' }, { type: 'remediee_par', cible: 'G-05' }] }),
      gapDe('G-05', [], { statut: 'couvert' }),
    )
    const r = await flash(m.deps)()
    const f = r.ok ? r.valeur : undefined
    expect(f?.indicateurs).toEqual({
      initiativesEnInstruction: 1,
      decisionsAArbitrer: { total: 2, plusDe30Jours: 1 },
      revuesEcartsEchues: 1,
      ncOuvertes: { total: 1, majeures: 1 },
      couvertureGaps: { couverts: 1, total: 2 },
    })
    expect(f?.aArbitrer.map((a) => [a.adr, a.attenteJours, a.initiative, a.bloquant, a.reports])).toEqual([['ADR-001', 59, 'INI-001', true, 2], ['ADR-002', 4, null, false, 0]])
    expect(f?.initiativesIncompletes.map((i) => [i.id, i.completude, i.questionsManquantes.length])).toEqual([['INI-001', 1, 9]])
    expect(f?.dette).toEqual({ assumee: 1, subie: 1, enResorption: 1 })
    expect(f?.sujetsReportes).toEqual([{ adr: 'ADR-001', titre: 'Choix du SaaS', reports: 2 }])
  })
  it('à vide : tout à zéro, rien ne plante', async () => {
    const r = await flash(monde(['lecteur']).deps)()
    expect(r.ok && r.valeur.indicateurs.couvertureGaps).toEqual({ couverts: 0, total: 0 })
  })
})


describe('audit L3', () => {
  it('listerObjets : clés exotiques refusées, valeur vide non confondue avec « null », colonnes de liens des NC', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.regle(), objets.initiative(), objets.nc({ responsable: null }))
    for (const cle of ['__proto__', 'constructor', 'toString', 'liens']) {
      expect(await listerObjets(m.deps)({ type: 'nc', filtres: { [cle]: 'x' } }), cle).toMatchObject({ ok: false, erreur: { detail: 'filtre_inconnu' } })
    }
    expect((await listerObjets(m.deps)({ type: 'nc', filtres: { responsable: 'null' } })).ok && (await listerObjets(m.deps)({ type: 'nc', filtres: { responsable: 'null' } }))).toMatchObject({ valeur: [] })
    const nc = await listerObjets(m.deps)({ type: 'nc' })
    expect(nc.ok && nc.valeur[0]?.extrait).toMatchObject({ regle: 'REG-SAAS-02', concerne: 'INI-001', gravite: 'majeure' })
  })

  it('Flash et Matrice comptent pareil une initiative clôturée (couverture) mais pas une abandonnée', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      gapDe('G-01'), gapDe('G-02'), gapDe('G-06', [], { statut: 'resorbe' }),
      objets.initiative({ id: 'INI-001', statut: 'cloturee', liens: [lien('G-01', 'reduit')] }),
      objets.initiative({ id: 'INI-002', statut: 'abandonnee', liens: [lien('G-02', 'reduit')] }),
    )
    const f = await flash(m.deps)()
    const mat = await matriceGaps(m.deps)()
    expect(f.ok && f.valeur.indicateurs.couvertureGaps).toEqual({ couverts: 1, total: 2 })
    const couvertures = mat.ok ? mat.valeur.groupes.flatMap((g) => g.gaps.map((x) => [x.id, x.couverture])) : []
    expect(couvertures).toEqual([['G-02', 'aucune'], ['G-01', 'couvert'], ['G-06', 'aucune']])
    expect(mat.ok && mat.valeur.alertes.gapsSansInitiative).toEqual(['G-02'])
    expect(mat.ok && mat.valeur.initiatives.map((i) => i.id)).toEqual(['INI-001'])
  })

  it('Matrice : une initiative qui ne vise qu\'un gap abandonné est signalée sans gap', async () => {
    const m = monde(['lecteur'])
    await m.poser(gapDe('G-01', [], { statut: 'abandonne' }), objets.initiative({ liens: [lien('G-01', 'reduit')] }))
    const r = await matriceGaps(m.deps)()
    expect(r.ok && r.valeur.alertes.initiativesSansGap).toEqual(['INI-001'])
  })

  it('DecisionsEnAttente par revue : un ADR reporté repart dans la dernière revue non close', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.revue({ id: 'REV-2026-10', statut: 'close' }), objets.revue({ id: 'REV-2026-11', statut: 'planifiee' }),
      objets.adr({ statut: 'soumise', liens: [{ type: 'inscrit_a', cible: 'REV-2026-10', issue: 'reporte' }, { type: 'inscrit_a', cible: 'REV-2026-11', issue: null }] }),
    )
    const r = await decisionsEnAttente(m.deps)({ groupe: 'instance' })
    expect(r.ok && r.valeur.map((g) => g.cle)).toEqual(['REV-2026-11'])
  })

  it('Flash : dette en NC (un ADR sur deux NC compte deux), gap résorbé = résorption', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.regle(), objets.initiative(), gapDe('G-05', [], { statut: 'resorbe' }),
      objets.nc({ id: 'NC-001', statut: 'acceptee' }), objets.nc({ id: 'NC-002', statut: 'acceptee' }),
      objets.nc({ id: 'NC-003', statut: 'en_remediation', liens: [{ type: 'viole', cible: 'REG-SAAS-02' }, { type: 'concerne', cible: 'INI-001' }, { type: 'remediee_par', cible: 'G-05' }] }),
      objets.adr({ statut: 'acceptee', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2027-01-01' }, { type: 'accepte', cible: 'NC-002', dateRevue: '2027-01-01' }] }),
    )
    const f = await flash(m.deps)()
    expect(f.ok && f.valeur.dette).toEqual({ assumee: 2, subie: 0, enResorption: 1 })
  })
})

describe('Rechercher par synonymes du client (UX-E33-F03)', () => {
  const synonymes = analyserSynonymes('## Synonymes\n- CRM : base client, V360')
  it('cherche aussi les synonymes du groupe, sans doublon, et marque ce qui vient d\'un synonyme', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.application({ id: 'APP-001', titre: 'CRM Grands comptes' }), objets.application({ id: 'APP-002', titre: 'Portail V360' }), objets.application({ id: 'APP-003', titre: 'Compta' }))
    const r = await rechercher({ ...m.deps, synonymes })({ texte: 'base client' })
    expect(r.ok && r.valeur.map((x) => [x.id, x.via])).toEqual([['APP-001', 'CRM'], ['APP-002', 'V360 → CRM']])
    const direct = await rechercher({ ...m.deps, synonymes })({ texte: 'crm' })
    expect(direct.ok && direct.valeur.map((x) => [x.id, x.via])).toEqual([['APP-001', undefined], ['APP-002', 'V360 → CRM']])
  })
  it('sans synonymes déclarés, la recherche reste exacte', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.application({ id: 'APP-002', titre: 'Portail V360' }))
    const r = await rechercher(m.deps)({ texte: 'base client' })
    expect(r.ok && r.valeur).toEqual([])
  })
  it('la visibilité ne change pas : un objet masqué par une extension inactive reste masqué même trouvé par synonyme', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.adr({ id: 'ADR-001', titre: 'Choix V360' }), objets.application({ id: 'APP-002', titre: 'Portail V360' }))
    const r = await rechercher({ ...m.deps, extensions: ['budget'], synonymes })({ texte: 'base client' })
    expect(r.ok && r.valeur.map((x) => x.id)).toEqual(['APP-002'])
  })
})

describe('ListerObjets avec le signal en_retard (UX-E33-F04)', () => {
  // Horloge fixe : 29 novembre 2026, trimestre 2026-T4.
  const lot = (n: number, surcharge: object = {}) => ({ id: `INI-002-L${String(n)}`, titre: `Lot ${String(n)}`, statut: 'planifie', dureeTrimestres: 1, ...surcharge })
  it('ne garde que les initiatives en retard, avec le motif ; les initiatives closes et à l\'heure sont écartées', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.initiative({ id: 'INI-001', statut: 'en_realisation', demarrage: '2026-T1', dureeTrimestres: 2 }),
      objets.initiative({ id: 'INI-002', statut: 'en_realisation', demarrage: '2026-T1', dureeTrimestres: 8, lots: [lot(1, { dureeTrimestres: 2 }), lot(2, { dureeTrimestres: 6 })] }),
      objets.initiative({ id: 'INI-003', statut: 'cloturee', demarrage: '2026-T1', dureeTrimestres: 2 }),
      objets.initiative({ id: 'INI-004', statut: 'en_realisation', demarrage: '2026-T4', dureeTrimestres: 1 }),
    )
    const r = await listerObjets(m.deps)({ type: 'initiative', signal: 'en_retard' })
    expect(r.ok && r.valeur.map((l) => [l.id, l.signaux])).toEqual([
      ['INI-001', [{ code: 'en_retard', motif: 'echeance_depassee', depuis: '2026-T2' }]],
      ['INI-002', [{ code: 'en_retard', motif: 'lot_en_retard', depuis: '2026-T2', lot: 'INI-002-L1' }]],
    ])
    const sans = await listerObjets(m.deps)({ type: 'initiative' })
    expect(sans.ok && sans.valeur).toHaveLength(4)
    expect(sans.ok && sans.valeur.every((l) => l.signaux === undefined)).toBe(true)
  })
  it('se combine aux filtres de colonne, et n\'existe que pour les initiatives', async () => {
    const m = monde(['lecteur'])
    await m.poser(objets.initiative({ id: 'INI-001', statut: 'en_realisation', demarrage: '2026-T1', categorie: 'tactique' }), objets.initiative({ id: 'INI-002', statut: 'en_realisation', demarrage: '2026-T1', categorie: 'evolution' }))
    const r = await listerObjets(m.deps)({ type: 'initiative', signal: 'en_retard', filtres: { categorie: 'tactique' } })
    expect(r.ok && r.valeur.map((l) => l.id)).toEqual(['INI-001'])
    expect(await listerObjets(m.deps)({ type: 'gap', signal: 'en_retard' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('ListerObjets avec le signal porte_bloquee (rejeu du 14 décembre)', () => {
  it('ajournée, ou décision bloquante encore ouverte : la porte attend ; une décision tranchée ne bloque plus', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.initiative({ id: 'INI-001', statut: 'en_realisation', validation: 'ajournee' }),
      objets.initiative({ id: 'INI-002', statut: 'en_realisation' }),
      objets.initiative({ id: 'INI-003', statut: 'en_realisation' }),
      objets.initiative({ id: 'INI-004', statut: 'abandonnee', validation: 'ajournee' }),
      objets.adr({ id: 'ADR-001', statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-002', bloquant: true, requisAvant: null }] }),
      objets.adr({ id: 'ADR-002', statut: 'acceptee', liens: [{ type: 'decide_pour', cible: 'INI-003', bloquant: true, requisAvant: null }] }),
    )
    const r = await listerObjets(m.deps)({ type: 'initiative', signal: 'porte_bloquee' })
    expect(r.ok && r.valeur.map((l) => [l.id, l.signaux])).toEqual([
      ['INI-001', [{ code: 'porte_bloquee', motif: 'ajournee' }]],
      ['INI-002', [{ code: 'porte_bloquee', motif: 'decision_bloquante', decision: 'ADR-001' }]],
    ])
    expect(await listerObjets(m.deps)({ type: 'application', signal: 'porte_bloquee' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('ListerObjets : statut budget et applications sans initiative active (rejeu du 14 décembre)', () => {
  it('statutBudget : égalité sur le statut budget de l\'initiative, `aucun` pour le champ vide, combinable avec les tags ; refusé hors initiative', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.initiative({ id: 'INI-001', statutBudget: 'engagee', tags: ['obligatoire'] }),
      objets.initiative({ id: 'INI-002', statutBudget: 'engagee' }),
      objets.initiative({ id: 'INI-003', statutBudget: 'qualifiee', tags: ['obligatoire'] }),
      objets.initiative({ id: 'INI-004', statutBudget: null, tags: ['obligatoire'] }),
    )
    const ids = async (statutBudget: 'engagee' | 'aucun') => { const r = await listerObjets({ ...m.deps, extensions: ['architecture', 'budget'] })({ type: 'initiative', statutBudget }); return r.ok ? r.valeur.map((l) => l.id) : r }
    expect(await ids('engagee')).toEqual(['INI-001', 'INI-002'])
    expect(await ids('aucun')).toEqual(['INI-004'])
    expect(await listerObjets({ ...m.deps, extensions: ['architecture', 'budget'] })({ type: 'application', statutBudget: 'engagee' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    // Extension Budget inactive : le critère n'existe pas.
    expect(await listerObjets({ ...m.deps, extensions: ['architecture'] })({ type: 'initiative', statutBudget: 'engagee' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('sans_initiative_active : aucune initiative ni close ni abandonnée ne touche l\'application ; refusé hors application', async () => {
    const m = monde(['lecteur'])
    await m.poser(
      objets.application({ id: 'APP-001' }), objets.application({ id: 'APP-002' }), objets.application({ id: 'APP-003' }), objets.application({ id: 'APP-004' }),
      objets.initiative({ id: 'INI-001', statut: 'en_realisation', liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }] }),
      objets.initiative({ id: 'INI-002', statut: 'cloturee', liens: [{ type: 'touche', cible: 'APP-002', nature: 'modifie' }] }),
      objets.initiative({ id: 'INI-003', statut: 'abandonnee', liens: [{ type: 'touche', cible: 'APP-003', nature: 'modifie' }] }),
    )
    const r = await listerObjets(m.deps)({ type: 'application', signal: 'sans_initiative_active' })
    expect(r.ok && r.valeur.map((l) => [l.id, l.signaux])).toEqual([
      ['APP-002', [{ code: 'sans_initiative_active' }]], ['APP-003', [{ code: 'sans_initiative_active' }]], ['APP-004', [{ code: 'sans_initiative_active' }]],
    ])
    expect(await listerObjets(m.deps)({ type: 'initiative', signal: 'sans_initiative_active' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('ListerObjets : fin de support des applications (UX-E33-F06)', () => {
  // Horloge fixe : 29 novembre 2026. Node 18 : fin de sécurité dépassée ; Node 22 : 2027-04-30 ; PHP : fin atteinte sans date.
  const technologie = (id: string, titre: string, versions: object[]) => objets.technologie({ id, titre, produitEndoflife: id === 'TEC-001' ? 'nodejs' : 'php', versions })
  const utilise = (cible: string, ...versions: string[]) => ({ type: 'utilise', cible, versions })
  const monde6 = async () => {
    const m = monde(['lecteur'])
    await m.poser(
      technologie('TEC-001', 'Node.js', [
        { cycle: '18', sortie: '2022-04-19', finSecurite: '2025-04-30', source: 'endoflife' },
        { cycle: '22', sortie: '2024-04-24', finSecurite: '2027-04-30', source: 'endoflife' },
      ]),
      technologie('TEC-002', 'PHP', [{ cycle: '5', sortie: '2010-01-01', finSecurite: null, finAtteinte: true, source: 'endoflife' }]),
      objets.application({ id: 'APP-001', titre: 'Portail ancien', liens: [utilise('TEC-001', '18')] }),
      objets.application({ id: 'APP-002', titre: 'Portail récent', liens: [utilise('TEC-001', '22')] }),
      objets.application({ id: 'APP-003', titre: 'Intranet', liens: [utilise('TEC-002', '5')] }),
      objets.application({ id: 'APP-004', titre: 'Archivage', finSupport: 2024 }),
      objets.application({ id: 'APP-005', titre: 'Compta', finSupport: 2030 }),
      objets.application({ id: 'APP-006', titre: 'Sans date' }),
    )
    return m
  }
  it('signal hors_support : applications dont la fin est passée ou atteinte, avec la fin et la technologie qui la fixe', async () => {
    const m = await monde6()
    const r = await listerObjets(m.deps)({ type: 'application', signal: 'hors_support' })
    expect(r.ok && r.valeur.map((l) => [l.id, l.signaux, l.finSupport])).toEqual([
      ['APP-001', [{ code: 'hors_support' }], { le: '2025-04-30', atteinte: true, niveau: 'hors_support', niveauLibelle: 'hors support', delaiLibelle: expect.any(String), technologie: { id: 'TEC-001', titre: 'Node.js' } }],
      ['APP-003', [{ code: 'hors_support' }], { le: null, atteinte: true, niveau: 'hors_support', niveauLibelle: 'hors support', delaiLibelle: null, technologie: { id: 'TEC-002', titre: 'PHP' } }],
      ['APP-004', [{ code: 'hors_support' }], { le: '2024-12-31', atteinte: true, niveau: 'hors_support', niveauLibelle: 'hors support', delaiLibelle: expect.any(String), technologie: null }],
    ])
  })
  it('finSupportAvant : fin au plus tard à cette date (incluse), fin atteinte comprise, sans date exclue ; la ligne porte la fin sans signal', async () => {
    const m = await monde6()
    const r = await listerObjets(m.deps)({ type: 'application', finSupportAvant: '2027-04-30' })
    expect(r.ok && r.valeur.map((l) => l.id)).toEqual(['APP-001', 'APP-002', 'APP-003', 'APP-004'])
    const ligne = r.ok ? r.valeur.find((l) => l.id === 'APP-002') : undefined
    expect(ligne).toMatchObject({ finSupport: { le: '2027-04-30', atteinte: false, technologie: { id: 'TEC-001' } } })
    expect(ligne?.signaux).toBeUndefined()
    const avant = await listerObjets(m.deps)({ type: 'application', finSupportAvant: '2027-04-29' })
    expect(avant.ok && avant.valeur.map((l) => l.id)).toEqual(['APP-001', 'APP-003', 'APP-004'])
  })
  it('sans signal ni date, la liste ne calcule rien ; les deux ne valent que pour les applications', async () => {
    const m = await monde6()
    const r = await listerObjets(m.deps)({ type: 'application' })
    expect(r.ok && r.valeur).toHaveLength(6)
    expect(r.ok && r.valeur.every((l) => l.finSupport === undefined && l.signaux === undefined)).toBe(true)
    expect(await listerObjets(m.deps)({ type: 'initiative', signal: 'hors_support' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await listerObjets(m.deps)({ type: 'gap', finSupportAvant: '2027-01-01' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await listerObjets(m.deps)({ type: 'application', signal: 'en_retard' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
