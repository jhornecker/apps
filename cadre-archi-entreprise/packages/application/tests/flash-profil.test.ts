import { describe, expect, it } from 'vitest'
import { FlashProfil, type Role } from '@cadre/domaine'
import { JournalVisitesMemoire, lireFlashProfil, noterVisite, ParametragePerimetresMemoire, PERMISSIONS } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const lire = async (roles: readonly Role[], ...poses: Parameters<ReturnType<typeof monde>['poser']>) => {
  const m = monde(roles)
  await m.poser(...poses)
  return { m, r: await lireFlashProfil(m.deps)() }
}
const flash = (r: Awaited<ReturnType<typeof lire>>['r']) => {
  if (!r.ok) throw new Error(`refus inattendu : ${r.erreur.code}`)
  return r.valeur
}

describe('lireFlashProfil', () => {
  it('refuse une session sans rôle reconnu et journalise le refus', async () => {
    const { m, r } = await lire([])
    expect(r).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: 'flashProfil' } })
    expect(m.journal.refus_).toMatchObject([{ usecase: 'flashProfil', raison: 'role_insuffisant' }])
  })

  it('tout rôle reconnu peut lire (flashProfil : TOUS)', () => {
    expect([...PERMISSIONS.flashProfil].sort()).toEqual(['architecte', 'decideur', 'lecteur', 'porteur', 'responsable_production'])
  })

  it('le profil vient des rôles de la session, le plus élevé gagne', async () => {
    const attendu: [readonly Role[], string, boolean][] = [
      [['architecte'], 'architecte', false], [['decideur'], 'gouvernance_dsi', false], [['porteur'], 'manager_portfolio', false], [['lecteur'], 'lecteur_transverse', true],
      [['lecteur', 'porteur'], 'manager_portfolio', false], [['lecteur', 'decideur', 'architecte'], 'architecte', false],
    ]
    for (const [roles, profil, lectureSeule] of attendu) expect(flash((await lire(roles)).r), roles.join('+')).toMatchObject({ profil, lectureSeule })
  })

  it('sans périmètre déclaré : périmètre SI pour architecte, gouvernance et lecteur ; sans journal, dernière visite à J − 7 ; plus rien de simulé', async () => {
    for (const role of ['architecte', 'decideur', 'lecteur'] as const) expect(flash((await lire([role])).r).perimetre, role).toEqual({ type: 'si', libelle: '' })
    const f = flash((await lire(['architecte'])).r)
    expect(f.derniereVisite).toBe('2026-11-22')
    expect(f.simule).toEqual([])
    expect(FlashProfil.safeParse(f).success).toBe(true)
  })

  it('compose depuis l’index : qualification des initiatives et des applications, NC ouvertes, OKR en retard', async () => {
    const strategique = objets.enjeu({ id: 'ENJ-01', niveau: 'strategique', titre: 'Fiabiliser le SI' })
    const operationnel = objets.enjeu({
      id: 'ENJ-02', niveau: 'operationnel', liens: [{ type: 'repond_a', cible: 'ENJ-01' }], creeLe: '2026-02-10',
      resultatsCles: [
        { id: 'KR-1', libelle: 'Précision du stock', mode: 'saisi', unite: 'pourcentage', depart: 0, actuel: 40, cible: 100, echeance: '2026-12-31' },
        { id: 'KR-2', libelle: 'Couverture', mode: 'saisi', unite: 'pourcentage', depart: 0, actuel: 90, cible: 100, echeance: '2026-12-31' },
      ],
    })
    const { r } = await lire(
      ['architecte'], strategique, operationnel,
      objets.initiative({ id: 'INI-001', statut: 'brouillon' }), objets.initiative({ id: 'INI-002', statut: 'en_qualification' }), objets.initiative({ id: 'INI-003', statut: 'abandonnee' }),
      objets.application({ id: 'APP-001' }),
      objets.application({ id: 'APP-002', criteres: { dette: { valeur: 'faible', provenance: 'saisi', par: 'a.durand', le: '2026-11-01' } } }),
      objets.nc({ id: 'NC-001', gravite: 'majeure' }),
    )
    const f = flash(r)
    expect(f.tuiles.find((t) => t.code === 'initiatives_a_qualifier')).toMatchObject({ valeur: 1, precision: { code: 'en_cours_de_qualification', n: 1 } })
    expect(f.tuiles.find((t) => t.code === 'applications_a_qualifier')).toMatchObject({ valeur: 1, precision: { n: 1 } })
    expect(f.blocs.find((b) => b.code === 'non_conformites')).toMatchObject({ lignes: [{ id: 'NC-001' }] })
    // Enjeu créé en 2026, échéance au 31 décembre : à fin novembre, 91 % attendus ; 40 % est en retard (rouge), 90 % ne l'est pas.
    expect(f.blocs.find((b) => b.code === 'okr_en_retard')).toMatchObject({ lignes: [{ id: 'ENJ-02', pastille: { n: 40, couleur: 'ecart' } }] })
  })

  it('à vide : rien ne plante, tout est à zéro', async () => {
    const f = flash((await lire(['lecteur'])).r)
    expect(f.tuiles.find((t) => t.code === 'couverture_gaps')).toMatchObject({ valeur: 0 })
    expect(f.blocs.every((b) => b.lignes.length === 0 || b.type === 'barres')).toBe(true)
  })
})


// RG-FLP-02 : le périmètre déclaré filtre le Flash.
describe('lireFlashProfil : périmètre déclaré (parametrage/perimetres.yaml)', () => {
  const jeu = [
    objets.initiative({ id: 'INI-001', statut: 'brouillon', portefeuille: 'digital', sponsor: 'Direction commerciale', porteur: 'm.martin', liens: [{ type: 'touche', cible: 'APP-001', nature: 'modifie' }] }),
    objets.initiative({ id: 'INI-002', statut: 'en_qualification', portefeuille: 'digital', sponsor: 'Direction financière', porteur: 'autre', liens: [{ type: 'touche', cible: 'APP-002', nature: 'cree' }] }),
    objets.initiative({ id: 'INI-003', statut: 'brouillon', portefeuille: 'finance', sponsor: 'DIRECTION COMMERCIALE', porteur: 'autre' }),
    objets.initiative({ id: 'INI-004', statut: 'brouillon', portefeuille: 'finance', sponsor: 'Direction commerciale et ADV', porteur: 'autre', creePar: 'm.martin', liens: [{ type: 'touche', cible: 'APP-003', nature: 'modifie' }] }),
    objets.initiative({ id: 'INI-005', statut: 'abandonnee', portefeuille: 'digital', sponsor: 'Direction commerciale', porteur: 'm.martin' }),
    objets.initiative({ id: 'INI-006', statut: 'brouillon', portefeuille: null, sponsor: null, porteur: 'autre' }),
    objets.application({ id: 'APP-001', criteres: {} }), objets.application({ id: 'APP-002' }), objets.application({ id: 'APP-003' }), objets.application({ id: 'APP-004' }),
    objets.adr({ id: 'ADR-001', statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }] }),
    objets.adr({ id: 'ADR-002', statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-002', bloquant: false, requisAvant: null }] }),
    objets.adr({ id: 'ADR-003', statut: 'soumise', liens: [{ type: 'decide_pour', cible: 'INI-003', bloquant: false, requisAvant: null }] }),
    objets.adr({ id: 'ADR-004', statut: 'soumise' }),
  ]
  const avec = async (roles: readonly Role[], id: string, declare: unknown) => {
    const m = monde(roles, id)
    await m.poser(...jeu)
    return flash(await lireFlashProfil({ ...m.deps, perimetres: new ParametragePerimetresMemoire(declare) })())
  }
  const tuile = (f: ReturnType<typeof flash>, code: string) => f.tuiles.find((t) => t.code === code)
  const bloc = (f: ReturnType<typeof flash>, code: string) => f.blocs.find((b) => b.code === code)
  const ids = (b: ReturnType<typeof bloc>): unknown[] => (b === undefined ? [] : (b.lignes as { id: string | null }[]).map((l) => l.id).sort())

  it('manager avec portefeuille déclaré : initiatives des portefeuilles déclarés, libellés joints', async () => {
    const f = await avec(['porteur'], 'm.martin', { utilisateurs: [{ id: 'm.martin', portefeuilles: ['digital', 'finance'] }] })
    expect(f).toMatchObject({ profil: 'manager_portfolio', perimetre: { type: 'portefeuille', libelle: 'digital, finance' }, simule: [] })
    // Brouillons : INI-001, INI-003, INI-004 ; en qualification : INI-002 (quatrième, hors des trois lignes montrées) ; abandonnée et sans portefeuille exclues.
    expect(tuile(f, 'initiatives_a_qualifier')).toMatchObject({ valeur: 3, precision: { n: 1 } })
    expect(ids(bloc(f, 'initiatives_a_qualifier'))).toEqual(['INI-001', 'INI-003', 'INI-004'])
    expect(ids(bloc(f, 'decisions_avis'))).toEqual(['ADR-001', 'ADR-002', 'ADR-003'])
  })

  it('manager avec un seul portefeuille : applications = cibles des liens touche de ses initiatives (index), décisions de ses initiatives', async () => {
    const f = await avec(['porteur'], 'm.martin', { utilisateurs: [{ id: 'm.martin', portefeuilles: ['digital'] }] })
    expect(f.perimetre).toEqual({ type: 'portefeuille', libelle: 'digital' })
    expect(tuile(f, 'initiatives_a_qualifier')).toMatchObject({ valeur: 1, precision: { n: 1 } })
    // APP-001 et APP-002 sont touchées par INI-001 et INI-002 ; APP-003 (INI-004, finance) et APP-004 (aucune) sont hors périmètre.
    expect(ids(bloc(f, 'applications_a_qualifier'))).toEqual(['APP-001', 'APP-002'])
    expect(ids(bloc(f, 'decisions_avis'))).toEqual(['ADR-001', 'ADR-002'])
  })

  it('manager sans portefeuille déclaré : initiatives dont il est porteur ou créateur, libellé vide', async () => {
    const f = await avec(['porteur'], 'm.martin', {})
    expect(f.perimetre).toEqual({ type: 'portefeuille', libelle: '' })
    // INI-001 (porteur), INI-004 (créateur), INI-005 abandonnée hors compte.
    expect(ids(bloc(f, 'initiatives_a_qualifier'))).toEqual(['INI-001', 'INI-004'])
    expect(ids(bloc(f, 'applications_a_qualifier'))).toEqual(['APP-001', 'APP-003'])
    expect(ids(bloc(f, 'decisions_avis'))).toEqual(['ADR-001'])
  })

  it('manager déclaré pour une autre personne ou non déclaré : le périmètre est celui de la session, pas de fuite d\'un autre', async () => {
    const f = await avec(['porteur'], 'nouvelle.personne', { utilisateurs: [{ id: 'm.martin', portefeuilles: ['digital'] }] })
    expect(f.perimetre).toEqual({ type: 'portefeuille', libelle: '' })
    expect(tuile(f, 'initiatives_a_qualifier')).toMatchObject({ valeur: 0 })
  })

  it('directeur : lecteur avec une direction, sponsor égal sans casse ni accents (jamais « commence par »)', async () => {
    const f = await avec(['lecteur'], 'k.leroy', { utilisateurs: [{ id: 'k.leroy', directions: ['direction Commerciale'] }] })
    expect(f).toMatchObject({ profil: 'directeur_hors_dsi', lectureSeule: true, perimetre: { type: 'direction', libelle: 'direction Commerciale' }, simule: [] })
    // INI-001 et INI-003 ; INI-004 (« et ADV ») et INI-005 (abandonnée) hors périmètre.
    expect(tuile(f, 'initiatives_direction')).toMatchObject({ valeur: 2 })
    expect(ids(bloc(f, 'mes_initiatives'))).toEqual(['INI-001', 'INI-003'])
    expect(ids(bloc(f, 'decisions_touchant'))).toEqual(['ADR-001', 'ADR-003'])
  })

  it('directeur : plusieurs directions, accents ignorés', async () => {
    const f = await avec(['lecteur'], 'k.leroy', { utilisateurs: [{ id: 'k.leroy', directions: ['Direction commerciale', 'Direction financiere'] }] })
    expect(tuile(f, 'initiatives_direction')).toMatchObject({ valeur: 3 })
  })

  it('lecteur sans direction déclarée : transverse, tout le SI', async () => {
    const f = await avec(['lecteur'], 'k.leroy', { utilisateurs: [{ id: 'k.leroy', portefeuilles: ['digital'] }] })
    expect(f).toMatchObject({ profil: 'lecteur_transverse', perimetre: { type: 'si', libelle: '' } })
    expect(tuile(f, 'applications_suivies')).toMatchObject({ valeur: 4 })
  })

  it('plusieurs rôles : un seul profil, le plus élevé ; les directions déclarées ne le changent pas', async () => {
    const declare = { utilisateurs: [{ id: 'k.leroy', directions: ['Direction commerciale'], portefeuilles: ['digital'] }] }
    expect(await avec(['lecteur', 'porteur'], 'k.leroy', declare)).toMatchObject({ profil: 'manager_portfolio', perimetre: { type: 'portefeuille', libelle: 'digital' } })
    expect(await avec(['lecteur', 'decideur', 'porteur'], 'k.leroy', declare)).toMatchObject({ profil: 'gouvernance_dsi', perimetre: { type: 'si' } })
    expect(await avec(['lecteur', 'architecte'], 'k.leroy', declare)).toMatchObject({ profil: 'architecte', perimetre: { type: 'si' } })
  })

  it('sans adaptateur de périmètres : aucun périmètre déclaré, le Flash se sert', async () => {
    const m = monde(['lecteur'], 'k.leroy')
    await m.poser(...jeu)
    expect(flash(await lireFlashProfil(m.deps)())).toMatchObject({ profil: 'lecteur_transverse' })
  })

  it('le périmètre ne restreint pas les lectures : un directeur lit toujours tout (rôle lecteur)', async () => {
    const m = monde(['lecteur'], 'k.leroy')
    await m.poser(...jeu)
    const r = await lireFlashProfil({ ...m.deps, perimetres: new ParametragePerimetresMemoire({ utilisateurs: [{ id: 'k.leroy', directions: ['Direction commerciale'] }] }) })()
    expect(r.ok).toBe(true)
  })
})

// RG-FLP-06 : la dernière visite est lue (jamais écrite) par le Flash, notée par `noterVisite`.
describe('lireFlashProfil : dernière visite (parametrage/visites.json)', () => {
  const visites = (m: ReturnType<typeof monde>, journal: JournalVisitesMemoire) => ({ ...m.deps, visites: journal })

  it('sert la visite précédente du journal, sans rien écrire', async () => {
    const m = monde(['architecte'], 'a.durand')
    const journal = new JournalVisitesMemoire()
    await journal.noter('a.durand', '2026-11-10')
    await journal.noter('a.durand', '2026-11-20')
    const f = flash(await lireFlashProfil(visites(m, journal))())
    expect(f.derniereVisite).toBe('2026-11-10')
    expect(f.simule).toEqual([])
    flash(await lireFlashProfil(visites(m, journal))())
    expect(await journal.lire('a.durand')).toEqual({ ok: true, valeur: { precedente: '2026-11-10', courante: '2026-11-20' } })
  })

  it('jamais noté : J − 7 ; une seule visite notée : precedente nulle, donc J − 7 aussi', async () => {
    const m = monde(['architecte'], 'a.durand')
    const journal = new JournalVisitesMemoire()
    expect(flash(await lireFlashProfil(visites(m, journal))()).derniereVisite).toBe('2026-11-22')
    await journal.noter('a.durand', '2026-11-25')
    expect(flash(await lireFlashProfil(visites(m, journal))()).derniereVisite).toBe('2026-11-22')
  })

  it('un journal en erreur ne bloque pas le Flash : J − 7', async () => {
    const m = monde(['architecte'], 'a.durand')
    expect(flash(await lireFlashProfil(visites(m, new JournalVisitesMemoire(true)))()).derniereVisite).toBe('2026-11-22')
  })

  it('chacun ne lit que ses propres visites', async () => {
    const m = monde(['architecte'], 'a.durand')
    const journal = new JournalVisitesMemoire()
    await journal.noter('autre', '2026-11-01')
    await journal.noter('autre', '2026-11-05')
    expect(flash(await lireFlashProfil(visites(m, journal))()).derniereVisite).toBe('2026-11-22')
  })

  it('noterVisite : tout rôle reconnu, jour de l\'horloge, idempotent le même jour', async () => {
    for (const role of ['architecte', 'decideur', 'porteur', 'lecteur'] as const) {
      const m = monde([role], 'u.test')
      const journal = new JournalVisitesMemoire()
      const deps = visites(m, journal)
      expect(await noterVisite(deps)()).toEqual({ ok: true, valeur: { jour: '2026-11-29' } })
      expect(await noterVisite(deps)({})).toEqual({ ok: true, valeur: { jour: '2026-11-29' } })
      expect(await journal.lire('u.test')).toEqual({ ok: true, valeur: { precedente: null, courante: '2026-11-29' } })
    }
  })

  it('noterVisite : refus sans rôle (journalisé), entrée non vide refusée, journal absent ou invalide en erreur', async () => {
    const m = monde([], 'u.test')
    const journal = new JournalVisitesMemoire()
    expect(await noterVisite(visites(m, journal))()).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: 'noterVisite' } })
    expect(m.journal.refus_).toMatchObject([{ usecase: 'noterVisite', raison: 'role_insuffisant' }])
    expect(await journal.lire('u.test')).toEqual({ ok: true, valeur: null })
    const m2 = monde(['lecteur'], 'u.test')
    expect(await noterVisite(visites(m2, journal))({ jour: '2020-01-01' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await noterVisite(m2.deps)()).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'visites' } })
    expect(await noterVisite(visites(m2, new JournalVisitesMemoire(true)))()).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'visites_invalide' } })
  })
})
