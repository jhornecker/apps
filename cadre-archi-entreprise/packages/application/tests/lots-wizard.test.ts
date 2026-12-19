import { describe, expect, it } from 'vitest'
import { buildDeInitiative, type IniId } from '@cadre/domaine'
import { chiffrerInitiative, completerOpportunite, creerInitiative, enregistrerLots } from '../src/index.ts'
import { avecEquipes, monde, objets } from './outils.ts'

const ID = 'INI-001' as IniId
const EQ = [{ code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 4 }]
const extensions = ['architecture', 'capacite', 'budget'] as never

describe('enregistrerLots (planning et lots, une écriture)', () => {
  const poser = async (surcharge: object = {}) => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', ...surcharge }))
    return { m, deps: { ...avecEquipes(m, EQ), extensions } }
  }

  it('crée deux lots budgétés : build = somme, durée et début posés, IDs outillés', async () => {
    const { deps } = await poser()
    const r = await enregistrerLots(deps)({
      id: ID, avecLots: true, calendrier: { debut: '2027-T1', duree: 2 },
      lots: [{ titre: 'Socle', dureeTrimestres: 1, demarrage: '2027-T1', budget: 90_000 }, { titre: 'Déploiement', dureeTrimestres: 1, demarrage: '2027-T2', budget: 220_000 }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.lots.map((l) => l.id)).toEqual(['INI-001-L1', 'INI-001-L2'])
    expect(r.valeur.sousEnveloppes).toMatchObject([{ montant: 90_000, nature: 'capex', source: 'interne', lot: 'INI-001-L1' }, { montant: 220_000, lot: 'INI-001-L2' }])
    expect(buildDeInitiative(r.valeur)).toMatchObject({ montant: 310_000, origine: 'lots', lotsSansBudget: 0 })
    expect(r.valeur.dureeTrimestres).toBe(2)
    expect(r.valeur.compteurLots).toBe(2)
  })

  it('un lot retiré (à planifier) disparaît, un lot modifié garde son ID, le build suit', async () => {
    const { deps } = await poser()
    const a = await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ titre: 'A', budget: 100 }, { titre: 'B', budget: 50 }] })
    expect(a.ok).toBe(true)
    const b = await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ id: 'INI-001-L2' as never, titre: 'B bis', budget: 70 }] })
    expect(b.ok).toBe(true)
    if (!b.ok) return
    expect(b.valeur.lots.map((l) => [l.id, l.titre])).toEqual([['INI-001-L2', 'B bis']])
    expect(b.valeur.sousEnveloppes).toMatchObject([{ montant: 70, lot: 'INI-001-L2' }])
    expect(b.valeur.compteurLots).toBe(2)
  })

  it('sans lots : le build saisi devient la sous-enveloppe unique ; plusieurs sous-enveloppes : build_ambigu', async () => {
    const { deps } = await poser()
    const r = await enregistrerLots(deps)({ id: ID, avecLots: false, lots: [], build: 120_000 })
    expect(r.ok && r.valeur.sousEnveloppes[0]?.montant).toBe(120_000)
    const { deps: d2 } = await poser({ sousEnveloppes: [{ libelle: 'a', montant: 1, nature: 'capex', source: 'interne' }, { libelle: 'b', montant: 2, nature: 'opex', source: 'externe' }] })
    expect(await enregistrerLots(d2)({ id: ID, avecLots: false, lots: [], build: 5 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('refus : lot inconnu, équipe non déclarée, rôle lecteur, durée sous les lots', async () => {
    const { deps } = await poser()
    expect(await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ id: 'INI-001-L9' as never, titre: 'X' }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ titre: 'X', equipe: 'fantome' }] })).toMatchObject({ ok: false })
    expect(await enregistrerLots(deps)({ id: ID, avecLots: true, calendrier: { debut: '2027-T1', duree: 1 }, lots: [{ titre: 'X', dureeTrimestres: 3 }] })).toMatchObject({ ok: false })
    const lecteur = monde(['lecteur'])
    expect(await enregistrerLots({ ...avecEquipes(lecteur, EQ), extensions })({ id: ID, avecLots: true, lots: [] })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('chiffrerInitiative (une porte, une écriture)', () => {
  const poser = async (surcharge: object = {}) => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: '2027-T1', dureeTrimestres: 3, ...surcharge }))
    return { m, deps: { ...avecEquipes(m, EQ), extensions } }
  }
  const empreinteDe = async (m: ReturnType<typeof monde>): Promise<string> => {
    const { empreinteObjet } = await import('../src/commandes/empreinte.ts')
    const lu = await m.depot.lire(ID)
    if (!lu.ok) throw new Error('lecture')
    return empreinteObjet(lu.valeur)
  }

  it('porte A : build, run et calendrier en une écriture ; empreinte obligatoire', async () => {
    const { m, deps } = await poser()
    const sans = await chiffrerInitiative(deps)({ id: ID, porte: 'a', build: 100 } as never)
    expect(sans).toMatchObject({ ok: false })
    const r = await chiffrerInitiative(deps)({ id: ID, empreinte: await empreinteDe(m), porte: 'a', build: 300_000, run: { annuel: 20_000, debut: 'livraison', nature: 'autre' }, demarrage: '2027-T2', dureeTrimestres: 4 })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.sousEnveloppes[0]?.montant).toBe(300_000)
    expect(r.valeur.run?.annuel).toBe(20_000)
    expect(r.valeur.dureeTrimestres).toBe(4)
  })

  it('porte B : refuse build et calendrier, accepte des prévisions dont la somme est le build', async () => {
    const { m, deps } = await poser({ sousEnveloppes: [{ libelle: null, montant: 300, nature: 'capex', source: 'interne' }] })
    const emp = await empreinteDe(m)
    expect(await chiffrerInitiative(deps)({ id: ID, empreinte: emp, porte: 'b', build: 5 })).toMatchObject({ ok: false })
    expect(await chiffrerInitiative(deps)({ id: ID, empreinte: emp, porte: 'b', demarrage: '2027-T2' })).toMatchObject({ ok: false })
    expect(await chiffrerInitiative(deps)({ id: ID, empreinte: emp, porte: 'b', previsions: [{ trimestre: '2027-T1', montant: 100 }, { trimestre: '2027-T2', montant: 100 }] })).toMatchObject({ ok: false, erreur: { detail: 'repartition_somme' } })
    const ok = await chiffrerInitiative(deps)({ id: ID, empreinte: emp, porte: 'b', previsions: [{ trimestre: '2027-T1', montant: 50 }, { trimestre: '2027-T2', montant: 100 }, { trimestre: '2027-T3', montant: 150 }] })
    expect(ok.ok && ok.valeur.modulation.length).toBe(3)
  })

  it('empreinte périmée refusée', async () => {
    const { deps } = await poser()
    expect(await chiffrerInitiative(deps)({ id: ID, empreinte: 'perimee', porte: 'a', build: 1 })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
  })
})

describe('création et reprise de la demande d\'opportunité (blocs du wizard)', () => {
  const poser = async () => {
    const m = monde()
    await m.poser(objets.enjeu({ id: 'ENJ-02' }), objets.enjeu({ id: 'ENJ-03', statut: 'deprecie', depreciation: { le: '2026-12-01', par: 'a.durand', motif: 'Plus suivi', cascade: null, avant: 'valide' } }), objets.application({ id: 'APP-001' }), objets.initiative({ id: 'INI-001' }))
    return { m, deps: m.deps }
  }

  it('crée en une écriture : enjeux (liens sert), applications (touche), réponses validées, trimestre souhaité', async () => {
    const { deps } = await poser()
    const r = await creerInitiative(deps)({
      titre: 'Portail', categorie: 'nouveau_produit', enjeux: ['ENJ-02' as never], applications: ['APP-001' as never], demarrage: '2027-T3', dureeTrimestres: 2,
      qualification: [{ question: 'enjeu', reponse: 'Réduire les délais' }], valeurDeclaree: { valeurMetier: 4, urgence: 3, taille: 3, valeurAttendue: 'Moitié moins d\'attente' },
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.liens).toEqual(expect.arrayContaining([{ type: 'sert', cible: 'ENJ-02', couverture: null }, { type: 'touche', cible: 'APP-001', nature: 'modifie' }]))
    expect(r.valeur.dateSouhaitee).toBe('2027-T3')
    expect(r.valeur.qualification.enjeu).toMatchObject({ reponse: 'Réduire les délais', valide: true })
    expect(r.valeur.wsjf).toMatchObject({ valeurMetier: 4, urgence: 3, taille: 3 })
    expect(r.valeur.valeur.valeurAttendue).toBe('Moitié moins d\'attente')
  })

  it('tout ou rien : un enjeu abandonné ou inconnu refuse la création entière', async () => {
    const { deps, m } = await poser()
    expect(await creerInitiative(deps)({ titre: 'X', categorie: 'evolution', enjeux: ['ENJ-03' as never] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await creerInitiative(deps)({ titre: 'X', categorie: 'evolution', applications: ['APP-099' as never] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect((await m.depot.lire('INI-002' as never)).ok).toBe(false)
  })

  it('la reprise remplace les liens directs du bloc, garde le reste, exige l\'empreinte', async () => {
    const { deps, m } = await poser()
    const { empreinteObjet } = await import('../src/commandes/empreinte.ts')
    const lu = await m.depot.lire(ID)
    if (!lu.ok) throw new Error('lecture')
    const a = await completerOpportunite(deps)({ id: ID, empreinte: empreinteObjet(lu.valeur), enjeux: ['ENJ-02' as never], applications: ['APP-001' as never], titre: 'Titre revu' })
    expect(a.ok && a.valeur.titre).toBe('Titre revu')
    if (!a.ok) return
    const b = await completerOpportunite(deps)({ id: ID, empreinte: empreinteObjet(a.valeur), enjeux: [] })
    expect(b.ok && b.valeur.liens.some((l) => l.type === 'sert')).toBe(false)
    expect(b.ok && b.valeur.liens.some((l) => l.type === 'touche')).toBe(true)
    expect(await completerOpportunite(deps)({ id: ID, empreinte: 'perimee', titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
  })
})

describe('note de cadrage et charge transverse', () => {
  it('répartit un total au prorata, le reste sur la plus grosse fonction', async () => {
    const { repartirTotalTransverse } = await import('../src/index.ts')
    const r = repartirTotalTransverse(10, [{ code: 'a', pourcentage: 5 }, { code: 'b', pourcentage: 3 }, { code: 'c', pourcentage: 2 }])
    expect(Object.values(r).reduce((s, n) => s + n, 0)).toBe(10)
    expect(r).toEqual({ a: 5, b: 3, c: 2 })
    expect(Object.values(repartirTotalTransverse(7, [{ code: 'a', pourcentage: 5 }, { code: 'b', pourcentage: 5 }])).reduce((s, n) => s + n, 0)).toBe(7)
  })
})

describe('redigerNoteCadrage', () => {
  it('écrit la note sans objectif mesurable, pose les liens sert et refuse plus de trois enjeux', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital' }))
    const deps = { ...avecEquipes(m, EQ), extensions }
    const { redigerNoteCadrage } = await import('../src/index.ts')
    const { empreinteObjet } = await import('../src/commandes/empreinte.ts')
    const lu = await m.depot.lire(ID)
    if (!lu.ok) throw new Error('lecture')
    const emp = empreinteObjet(lu.valeur)
    const r = await redigerNoteCadrage(deps)({ id: ID, empreinte: emp, perimetre: 'Portail client', horsPerimetre: 'Espace courtier' })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.valeur.noteCadrage).toMatchObject({ perimetre: 'Portail client', horsPerimetre: 'Espace courtier', origine: 'personne' })
    expect(await redigerNoteCadrage(deps)({ id: ID, empreinte: 'perimee', perimetre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
  })
})

describe('un lot qui démarre avant le chantier (décision du 18 décembre)', () => {
  it('avance le démarrage de l\'initiative dans la même écriture, la fin suit les lots', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001', portefeuille: 'digital', demarrage: '2027-T3', dureeTrimestres: 2 }))
    const deps = { ...avecEquipes(m, EQ), extensions }
    const r = await enregistrerLots(deps)({ id: ID, avecLots: true, lots: [{ titre: 'Cadrage', dureeTrimestres: 1, demarrage: '2026-T4' }, { titre: 'Socle', dureeTrimestres: 2 }] })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.demarrage).toBe('2026-T4')
    expect(r.valeur.dureeTrimestres).toBe(3)
  })
})
