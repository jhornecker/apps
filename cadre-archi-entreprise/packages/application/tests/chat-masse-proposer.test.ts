import { describe, expect, it } from 'vitest'
import { demarrer, ini, initiative, jouer, lire, LISTE_DIGITAL, proposerMasse, serie } from './chat-masse-outils.ts'
import { objets } from './outils.ts'

// UX-E13-L4, F08 : proposer_masse n'écrit rien ; le code résout le segment, calcule chaque ligne, vérifie les droits ; le modèle ne voit aucune ligne.

const REPONSE = { texte: 'Réponse' }
const P2 = proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'priorite', valeur: 'P2' }] })

describe('proposer_masse : la carte, les comptes, rien d\'écrit', () => {
  it('12 initiatives Digital, « priorités à P2 » : 9 modifiées, 2 inchangées, 1 refusée (statut final) ; rien n\'est écrit', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 12, (i) => (i === 0 ? { statut: 'cloturee', priorite: 'p1' } : i < 3 ? { priorite: 'p2' } : { priorite: i % 2 === 0 ? 'p3' : 'p1' }))
    await e.m.poser(initiative(900, { portefeuille: 'finance' }))
    const avant = JSON.stringify(await lire(e, ini(105)))
    const r = await jouer(e, 'Passe toutes les priorités à P2', { contexte: LISTE_DIGITAL })
    expect(r.retour.ok).toBe(true)
    const p = r.stocke?.propositions[0]
    expect(p).toMatchObject({ statut: 'en_attente', objets: [], modification: null, collecte: null, creation: null })
    expect(p?.masse).toMatchObject({
      origine: { genre: 'segment', segment: { origine: 'page', type: 'initiative', statut: null, filtres: { portefeuille: 'digital' } }, consigne: [{ champ: 'priorite', regle: { genre: 'valeur' }, valeur: 'p2' }] },
      comptes: { lignes: 12, modifiees: 9, inchangees: 2, refusees: 1 }, traitees: 0, bilan: null,
    })
    const lignes = p?.masse?.lignes ?? []
    expect(lignes).toHaveLength(12)
    expect(lignes.every((l) => l.rang === null && l.bilan === null && l.empreinte.length > 0)).toBe(true)
    expect(lignes.find((l) => l.issue === 'refusee')).toMatchObject({ cible: ini(101), raison: 'statut_final', champ: 'priorite' })
    expect(lignes.filter((l) => l.issue === 'inchangee').every((l) => l.motif === 'deja_a_cette_valeur')).toBe(true)
    expect(lignes.find((l) => l.cible === ini(105))).toMatchObject({ issue: 'modifiee', cibles: [{ champ: 'priorite', valeur: 'p2' }] })
    expect(p?.masse?.infos.map((i) => i.code)).toEqual(['consigne_valeur', 'lignes_refusees_non_tentees', 'segment_fige'])
    expect(JSON.stringify(await lire(e, ini(105)))).toBe(avant)
    expect(r.evenements).toContain('proposition')
  })

  it('le résultat rendu au modèle ne contient que des comptes et des codes : aucun identifiant, aucun titre, aucune valeur, pas de jeton', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 4, () => ({ priorite: 'p1' }))
    const r = await jouer(e, 'Tout en P2', { contexte: LISTE_DIGITAL })
    expect(r.retour).toMatchObject({ ok: true, donnee: { proposition: 'PRO-1', segment: { type: 'initiative', nombre: 4 }, comptes: { lignes: 4, modifiees: 4, inchangees: 0, refusees: 0 }, champs: ['priorite'], alertes: [] } })
    const texte = JSON.stringify(r.retour)
    expect(texte).not.toMatch(/INI-\d/)
    expect(texte).not.toContain('Initiative fictive')
    expect(texte).not.toContain(r.stocke?.propositions[0]?.jeton ?? 'x')
    expect(texte.length).toBeLessThan(1000)
  })

  it('un porteur avec 2 initiatives sur 12 : 2 modifiées, 10 refusées « pas_sur_cet_objet »', async () => {
    const e = demarrer(['porteur'], [P2], 'm.martin')
    await serie(e, 12, (i) => (i < 2 ? { porteur: 'm.martin' } : { porteur: 'a.durand' }))
    const r = await jouer(e, 'Tout en P2', { contexte: LISTE_DIGITAL })
    const m = r.stocke?.propositions[0]?.masse
    expect(m?.comptes).toEqual({ lignes: 12, modifiees: 2, inchangees: 0, refusees: 10, creations: 0 })
    expect(m?.lignes.filter((l) => l.issue === 'refusee').every((l) => l.raison === 'pas_sur_cet_objet')).toBe(true)
  })

  it('tout est inchangé ou refusé : rien_a_modifier, pas de carte, les comptes sont rendus', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3, () => ({ priorite: 'p2' }))
    const r = await jouer(e, 'Tout en P2', { contexte: LISTE_DIGITAL })
    expect(r.retour.erreur).toMatchObject({ code: 'rien_a_modifier', lignes: 3, modifiees: 0, inchangees: 3, refusees: 0 })
    expect(r.stocke?.propositions).toHaveLength(0)
  })

  it('une nouvelle proposition remplace la précédente en attente', async () => {
    const e = demarrer(['architecte'], [P2, proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'priorite', valeur: 'P1' }] })])
    await serie(e, 3, () => ({ priorite: 'p3' }))
    const a = await jouer(e, 'P2', { contexte: LISTE_DIGITAL })
    const b = await jouer(e, 'plutôt P1', { conv: a.id, contexte: LISTE_DIGITAL })
    expect(b.stocke?.propositions.map((p) => p.statut)).toEqual(['remplacee', 'en_attente'])
  })

  it('l\'aperçu est journalisé avec des comptes seulement', async () => {
    const diagnostics: Record<string, unknown>[] = []
    const e = demarrer(['architecte'], [P2], 'a.durand', { diagnostics })
    await serie(e, 3)
    await jouer(e, 'P2', { contexte: LISTE_DIGITAL })
    expect(diagnostics).toContainEqual({ evenement: 'chat_masse', lignes: 3, modifiees: 3, inchangees: 0, refusees: 0 })
  })

  it('un lecteur n\'a pas l\'outil : le contrôle de rôle de l\'action', async () => {
    const e = demarrer(['lecteur'], [P2])
    await serie(e, 2)
    const r = await jouer(e, 'P2', { contexte: LISTE_DIGITAL })
    expect(r.stocke?.propositions ?? []).toHaveLength(0)
  })
})

describe('proposer_masse : le segment est résolu par le code, jamais deviné', () => {
  it('page sans liste (fiche) : segment_sans_page, avec la consigne de poser une question directe', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 2)
    const r = await jouer(e, 'P2', { contexte: { page: 'fiche', objet: ini(101) } })
    expect(r.retour.erreur).toMatchObject({ code: 'segment_sans_page', consigne: expect.stringContaining('poser_question') })
    expect(r.stocke?.propositions).toHaveLength(0)
  })

  it('page dont un filtre est ignoré : segment_incertain, jamais élargi', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 2)
    const r = await jouer(e, 'P2', { contexte: { page: 'liste', type: 'initiative', filtres: { portefeuille: 'digital', couleur: 'rouge' } } })
    expect(r.retour.erreur).toMatchObject({ code: 'segment_incertain', ignores: ['couleur'] })
    expect(r.stocke?.propositions).toHaveLength(0)
  })

  it('filtre : « Dépôts » devient le code depots ; un filtre inconnu ou une valeur inconnue est refusé', async () => {
    const e = demarrer(['architecte'], [
      proposerMasse({ segment: { genre: 'filtre', type: 'initiative', filtres: { portefeuille: 'Dépôts' } }, changements: [{ champ: 'priorite', valeur: 'P2' }] }),
      proposerMasse({ segment: { genre: 'filtre', type: 'initiative', filtres: { couleur: 'rouge' } }, changements: [{ champ: 'priorite', valeur: 'P2' }] }), REPONSE,
      proposerMasse({ segment: { genre: 'filtre', type: 'initiative', filtres: { portefeuille: 'Mars' } }, changements: [{ champ: 'priorite', valeur: 'P2' }] }), REPONSE,
      proposerMasse({ segment: { genre: 'filtre', type: 'initiative', statut: 'inconnu' }, changements: [{ champ: 'priorite', valeur: 'P2' }] }), REPONSE,
    ])
    await e.m.poser(initiative(101, { portefeuille: 'depots' }), initiative(102))
    const a = await jouer(e, 'les dépôts')
    expect(a.stocke?.propositions[0]?.masse?.origine).toMatchObject({ segment: { origine: 'filtre', filtres: { portefeuille: 'depots' } } })
    expect(a.stocke?.propositions[0]?.masse?.comptes.lignes).toBe(1)
    expect((await jouer(e, 'x', { conv: a.id })).retour.erreur).toMatchObject({ code: 'filtre_inconnu', filtre: 'couleur' })
    expect((await jouer(e, 'x', { conv: a.id })).retour.erreur).toMatchObject({ code: 'filtre_inconnu', filtre: 'portefeuille' })
    expect((await jouer(e, 'x', { conv: a.id })).retour.erreur).toMatchObject({ code: 'filtre_inconnu', filtre: 'statut' })
  })

  it('identifiants de la phrase : un objet absent → objet_introuvable ; types mélangés → type_hors_masse', async () => {
    const e = demarrer(['architecte'], [
      proposerMasse({ segment: { genre: 'liste', ids: [ini(101), ini(777)] }, changements: [{ champ: 'priorite', valeur: 'P2' }] }), REPONSE,
      proposerMasse({ segment: { genre: 'liste', ids: [ini(101), 'APP-001'] }, changements: [{ champ: 'priorite', valeur: 'P2' }] }), REPONSE,
      proposerMasse({ segment: { genre: 'liste', ids: [ini(101), ini(102)] }, changements: [{ champ: 'priorite', valeur: 'P2' }] }),
    ])
    await e.m.poser(initiative(101), initiative(102), objets.application())
    const a = await jouer(e, 'x')
    expect(a.retour.erreur).toMatchObject({ code: 'objet_introuvable', id: ini(777) })
    expect((await jouer(e, 'x', { conv: a.id })).retour.erreur).toMatchObject({ code: 'type_hors_masse' })
    const c = await jouer(e, 'x', { conv: a.id })
    expect(c.stocke?.propositions[0]?.masse?.origine).toMatchObject({ segment: { origine: 'liste', filtres: {} } })
    expect(c.stocke?.propositions[0]?.masse?.comptes.lignes).toBe(2)
  })

  it('segment vide : segment_vide ; au-delà de 2 000 lignes : segment_trop_grand avec le nombre, sans proposition', async () => {
    const e = demarrer(['architecte'], [P2])
    const vide = await jouer(e, 'x', { contexte: LISTE_DIGITAL })
    expect(vide.retour.erreur).toMatchObject({ code: 'segment_vide' })
    const g = demarrer(['architecte'], [P2])
    // Un index de 2 001 initiatives suffit : seule la liste est lue avant le refus.
    for (let i = 0; i < 2001; i++) await g.m.index.indexer(initiative(1000 + i))
    const r = await jouer(g, 'x', { contexte: LISTE_DIGITAL })
    expect(r.retour.erreur).toMatchObject({ code: 'segment_trop_grand', nombre: 2001, plafond: 2000 })
    expect(r.bruts.filter((b) => b['type'] === 'erreur')).toEqual([{ type: 'erreur', code: 'segment_trop_grand', parametres: { nombre: 2001, plafond: 2000 } }])
    expect(r.stocke?.propositions).toHaveLength(0)
  })

  it('une extension inactive masque ses objets : une décision ADR hors extension n\'est pas dans le segment', async () => {
    const e = demarrer(['architecte'], [proposerMasse({ segment: { genre: 'filtre', type: 'decision' }, changements: [{ champ: 'decideur', valeur: 'DSI' }] })], 'a.durand', { extensions: ['budget'] })
    await e.m.poser(objets.adr({ id: 'ADR-001', decideur: 'RSSI' }))
    const r = await jouer(e, 'x')
    expect(r.retour.erreur).toMatchObject({ code: 'segment_vide' })
    expect(JSON.stringify(r.retour)).not.toContain('Choix du SaaS')
  })
})

describe('proposer_masse : la consigne est normalisée une fois, les ambiguïtés sont posées', () => {
  const page = (changements: unknown[]) => proposerMasse({ segment: { genre: 'page' }, changements })
  const lancer = async (changements: unknown[], extensions: readonly string[] = ['architecture', 'budget'], objetsExtra: object = {}) => {
    const e = demarrer(['architecte'], [page(changements)], 'a.durand', { extensions })
    await serie(e, 3, () => objetsExtra)
    return { e, r: await jouer(e, 'x', { contexte: LISTE_DIGITAL }) }
  }

  it('« les budgets » : precision_requise perimetre_budget avec ses choix, aucune proposition', async () => {
    const { r } = await lancer([{ champ: 'budget', regle: { genre: 'pourcentage', pct: 10 } }])
    expect(r.retour.erreur).toMatchObject({ code: 'precision_requise', champ: 'budget', ambiguite: 'perimetre_budget', choix: expect.arrayContaining([{ code: 'capex', libelle: expect.any(String) }, { code: 'run', libelle: expect.any(String) }]) })
    expect(r.stocke?.propositions).toHaveLength(0)
  })

  it('pourcentage sur les sous-enveloppes sans nature : precision_requise nature_sous_enveloppe avec le choix « toutes »', async () => {
    const { r } = await lancer([{ champ: 'sousEnveloppes', regle: { genre: 'pourcentage', pct: 10 } }])
    expect(r.retour.erreur).toMatchObject({ code: 'precision_requise', ambiguite: 'nature_sous_enveloppe', choix: expect.arrayContaining([{ code: 'toutes', libelle: expect.any(String) }]) })
  })

  it('refus de la consigne : champ inconnu, titre hors masse, doublon, valeur et règle ensemble, règle hors champ, bornes', async () => {
    const cas: [unknown[], string][] = [
      [[{ champ: 'couleur', valeur: 'rouge' }], 'champ_inconnu'],
      [[{ champ: 'titre', valeur: 'x' }], 'champ_hors_masse'],
      [[{ champ: 'priorite', valeur: 'p1' }, { champ: 'priorite', valeur: 'p2' }], 'champ_en_double'],
      [[{ champ: 'priorite', valeur: 'p1', regle: { genre: 'decalage', trimestres: 1 } }], 'regle_hors_champ'],
      [[{ champ: 'priorite' }], 'regle_hors_champ'],
      [[{ champ: 'priorite', regle: { genre: 'pourcentage', pct: 10 } }], 'regle_hors_champ'],
      [[{ champ: 'demarrage', regle: { genre: 'decalage', trimestres: 13 } }], 'hors_echelle'],
      [[{ champ: 'run', regle: { genre: 'pourcentage', pct: 600 } }], 'hors_echelle'],
      [[{ champ: 'demarrage', valeur: 'zzz' }], 'trimestre_illisible'],
    ]
    for (const [changements, code] of cas) {
      const { r } = await lancer(changements)
      expect(r.retour.erreur?.['code'], code).toBe(code)
      expect(r.stocke?.propositions, code).toHaveLength(0)
    }
  })

  it('+10 % sur le capex : chaque ligne est calculée par le code (arrondi à l\'euro), « rien à calculer » sans valeur, les autres natures inchangées', async () => {
    const e = demarrer(['architecte'], [page([{ champ: 'sousEnveloppes', regle: { genre: 'pourcentage', pct: 10, nature: 'capex' } }])], 'a.durand', { extensions: ['architecture', 'budget'] })
    const se = (montant: number, nature: string) => ({ montant, nature, source: 'externe', libelle: null })
    await e.m.poser(initiative(101, { sousEnveloppes: [se(500_000, 'capex'), se(100_000, 'opex')] }), initiative(102, { sousEnveloppes: [se(333, 'capex')] }), initiative(103, {}), initiative(104, { sousEnveloppes: [se(80_000, 'opex')] }))
    const r = await jouer(e, 'x', { contexte: LISTE_DIGITAL })
    const lignes = r.stocke?.propositions[0]?.masse?.lignes ?? []
    expect(lignes.find((l) => l.cible === ini(101))).toMatchObject({ issue: 'modifiee', valeurs: [{ champ: 'sousEnveloppes', avant: { genre: 'montant', euros: 500_000 }, apres: { genre: 'montant', euros: 550_000 } }] })
    expect(lignes.find((l) => l.cible === ini(101))?.cibles[0]?.valeur).toEqual({ mode: 'remplacer', lignes: [se(550_000, 'capex'), se(100_000, 'opex')] })
    expect(lignes.find((l) => l.cible === ini(102))).toMatchObject({ valeurs: [{ apres: { genre: 'montant', euros: 366 } }] })
    expect(lignes.find((l) => l.cible === ini(103))).toMatchObject({ issue: 'inchangee', motif: 'sans_valeur' })
    expect(lignes.find((l) => l.cible === ini(104))).toMatchObject({ issue: 'inchangee', motif: 'sans_valeur' })
    expect(r.stocke?.propositions[0]?.masse?.infos.map((i) => i.code)).toContain('consigne_pourcentage')
  })

  it('décalage d\'un trimestre du démarrage : 2027-T4 → 2028-T1 ; démarrage vide → sans valeur', async () => {
    const e = demarrer(['architecte'], [page([{ champ: 'demarrage', regle: { genre: 'decalage', trimestres: 1 } }])])
    await e.m.poser(initiative(101, { demarrage: '2027-T4' }), initiative(102, { demarrage: '2027-T1' }), initiative(103, {}))
    const r = await jouer(e, 'x', { contexte: LISTE_DIGITAL })
    const lignes = r.stocke?.propositions[0]?.masse?.lignes ?? []
    expect(lignes.find((l) => l.cible === ini(101))?.cibles).toEqual([{ champ: 'demarrage', valeur: '2028-T1' }])
    expect(lignes.find((l) => l.cible === ini(102))?.cibles).toEqual([{ champ: 'demarrage', valeur: '2027-T2' }])
    expect(lignes.find((l) => l.cible === ini(103))).toMatchObject({ issue: 'inchangee', motif: 'sans_valeur' })
  })

  it('un pourcentage qui rend le résultat invalide (démarrage hors échelle) est une ligne refusée « regle_inapplicable »', async () => {
    const e = demarrer(['architecte'], [page([{ champ: 'demarrage', regle: { genre: 'decalage', trimestres: -12 } }])])
    await e.m.poser(initiative(101, { demarrage: '2027-T1' }), initiative(102, { demarrage: '0001-T1' }))
    const r = await jouer(e, 'x', { contexte: LISTE_DIGITAL })
    const lignes = r.stocke?.propositions[0]?.masse?.lignes ?? []
    expect(lignes.find((l) => l.cible === ini(101))?.issue).toBe('modifiee')
    expect(lignes.find((l) => l.cible === ini(102))).toMatchObject({ issue: 'refusee', raison: 'regle_inapplicable', champ: 'demarrage' })
  })
})

describe('proposer_masse : alertes agrégées du plafond de P1, jamais bloquantes', () => {
  const tout1 = proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'priorite', valeur: 'P1' }] })

  it('Budget actif et plafond dépassé : une alerte agrégée, la carte reste confirmable', async () => {
    const e = demarrer(['architecte'], [tout1], 'a.durand', { extensions: ['architecture', 'budget'] })
    await serie(e, 12)
    const r = await jouer(e, 'Tout en P1', { contexte: LISTE_DIGITAL })
    const m = r.stocke?.propositions[0]?.masse
    expect(m?.alertes).toEqual([{ code: 'plafond_p1_depasse_masse', parametres: { portefeuille: 'digital', plafond: 10, nombre: 12, ajoutees: 12 } }])
    expect(m?.infos.map((i) => i.code)).toContain('alerte_non_bloquante')
    expect(r.stocke?.propositions[0]?.statut).toBe('en_attente')
    expect((r.retour.donnee as { alertes: string[] }).alertes).toEqual(['plafond_p1_depasse_masse'])
  })

  it('plafond respecté : une information, pas d\'alerte ; sans l\'extension Budget : aucune trace de plafond', async () => {
    const e = demarrer(['architecte'], [tout1], 'a.durand', { extensions: ['architecture', 'budget'] })
    await serie(e, 3)
    const r = await jouer(e, 'Tout en P1', { contexte: LISTE_DIGITAL })
    expect(r.stocke?.propositions[0]?.masse?.alertes).toEqual([])
    expect(r.stocke?.propositions[0]?.masse?.infos).toContainEqual({ code: 'plafond_p1_respecte_masse', parametres: { portefeuilles: 'digital' } })
    const s = demarrer(['architecte'], [tout1], 'a.durand', { extensions: ['architecture'] })
    await serie(s, 12)
    const sans = await jouer(s, 'Tout en P1', { contexte: LISTE_DIGITAL })
    expect(sans.stocke?.propositions[0]?.masse?.alertes).toEqual([])
    expect(JSON.stringify(sans.stocke?.propositions[0]?.masse?.infos)).not.toContain('plafond')
  })

  it('décaler le démarrage fait passer un lot avant le démarrage : alerte agrégée', async () => {
    const e = demarrer(['architecte'], [proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'demarrage', regle: { genre: 'decalage', trimestres: 4 } }] })])
    const lot = { id: 'INI-101-L1', titre: 'Cadrage', statut: 'livre', demarrage: '2027-T1', dureeTrimestres: 1 }
    await e.m.poser(initiative(101, { demarrage: '2027-T1', compteurLots: 1, lots: [lot] }))
    const r = await jouer(e, 'décale', { contexte: LISTE_DIGITAL })
    expect(r.stocke?.propositions[0]?.masse?.alertes.map((a) => a.code)).toEqual(expect.arrayContaining(['lots_avant_demarrage_masse']))
  })
})

describe('proposer_masse : une valeur inconnue pose UNE question pour tout le segment', () => {
  const portefeuille = (valeur: string) => proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'portefeuille', valeur }] })

  it('« Mars » inconnu sur 12 lignes : correspondance avec occurrences = 12, objet sans identifiant, aucune proposition', async () => {
    const e = demarrer(['architecte'], [portefeuille('Mars')])
    await serie(e, 12)
    const r = await jouer(e, 'Mets-les dans Mars', { contexte: LISTE_DIGITAL })
    expect(r.stocke?.propositions).toHaveLength(0)
    expect(r.evenements).toContain('correspondance')
    expect(r.stocke?.correspondances[0]).toMatchObject({ id: 'COR-1', champ: 'portefeuille', brut: 'Mars', occurrences: 12, objet: { type: 'initiative', id: null, titre: null }, creation: { possible: true, code: 'mars' } })
  })

  it('« créer » retenu : le portefeuille devient un préalable de la masse, rien n\'est créé avant le « oui »', async () => {
    const e = demarrer(['architecte'], [portefeuille('Mars'), portefeuille('Mars')])
    await serie(e, 3)
    const a = await jouer(e, 'Mets-les dans Mars', { contexte: LISTE_DIGITAL })
    const b = await jouer(e, 'Crée le portefeuille Mars', { conv: a.id, contexte: LISTE_DIGITAL, reponse: { correspondance: 'COR-1', choix: { genre: 'creer' } } })
    const p = b.stocke?.propositions[0]
    expect(p?.prealables).toEqual([{ genre: 'creer_portefeuille', code: 'mars', libelle: 'Mars', correspondance: 'COR-1' }])
    expect(p?.masse?.comptes).toMatchObject({ lignes: 3, modifiees: 3 })
    expect(p?.masse?.infos.map((i) => i.code)).toEqual(expect.arrayContaining(['valeur_creee', 'portefeuille_a_completer']))
    expect((await e.portefeuilles.lire()).parametrage.portefeuilles.map((x) => x.code)).not.toContain('mars')
    expect(b.retour).toMatchObject({ ok: true, donnee: { valeurs_creees: ['Mars'] } })
  })
})
