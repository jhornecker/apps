import { describe, expect, it } from 'vitest'
import type { IniId, InstanceId, RelIniId, Role } from '@cadre/domaine'
import { ajouterEntreePassage, ajouterRelease, definirDocumentGouvernance, IdentiteMemoire, inscrireRelease, lireComiteMep, lireMisesEnProduction, marquerPointPassage, modifierRelease, retirerEntreePassage } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const INI = 'INI-001' as IniId
const R = (n: number) => `INI-001-R${n}` as RelIniId
const S1 = 'INS-01' as InstanceId
const comite = (id: string, surcharge: object = {}) => objets.revue({ id, typeInstance: 'comite_mep', organe: null, titre: `Comité ${id}`, ...surcharge })
const comme = (m: Monde, roles: readonly Role[], id: string) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles(id, ...roles) })

const pret = async (seance: object = {}) => {
  const m = monde(['architecte'], 'a.durand')
  await m.poser(objets.initiative({ statut: 'en_realisation', porteur: 'm.martin' }), comite(S1))
  await ajouterRelease(m.deps)({ initiative: INI, version: 'v1.0', prevue: '2027-01-26' })
  await inscrireRelease(m.deps)({ release: R(1), seance: S1 })
  // La séance change d'état après l'inscription (on n'inscrit plus à une séance tenue).
  await m.poser(comite(S1, seance))
  return m
}
const fiche = async (m: Monde, d = m.deps) => {
  const v = await lireComiteMep(d)({ seance: S1 })
  if (!v.ok) throw new Error('lecture refusée')
  const f = v.valeur.releases[0]?.fiche
  if (f === null || f === undefined) throw new Error('fiche absente')
  return f
}
const ligne = (f: Awaited<ReturnType<typeof fiche>>, cle: string) => f.lignes.find((l) => l.cle === cle)

describe('fiche de passage servie (UX-E37)', () => {
  it('sert la fiche du modèle Cadre : points manuels manquants, une ligne par document, compteurs', async () => {
    const m = await pret()
    const f = await fiche(m)
    expect(f.versionModele).toBe(1)
    expect(ligne(f, 'perimetre_version')).toMatchObject({ etat: 'manque', source: 'manuel' })
    expect(ligne(f, 'cadre_avis_securite_conformite.securite')).toMatchObject({ etat: 'manque', document: 'securite' })
    expect(ligne(f, 'cadre_avis_securite_conformite.conformite')).toBeDefined()
    expect(ligne(f, 'cadre_aucune_nc_ouverte')?.etat).toBe('fait')
    expect(ligne(f, 'supervision_prete')).toBeUndefined()
    expect(f.compteurs.faits).toBe(2)
    const vue = await lireComiteMep(m.deps)({ seance: S1 })
    expect(vue.ok && vue.valeur.releases[0]).toMatchObject({ heureBascule: null })
  })
  it('un lien https fait passer la ligne document à fait ; « aucune NC » compte toute NC non levée de l\'initiative, quelle que soit sa source', async () => {
    const m = await pret()
    await definirDocumentGouvernance(m.deps)({ initiative: INI, type: 'pv_recette', url: 'https://exemple.fr/pv', libelle: 'PV' })
    await m.poser(objets.nc({ id: 'NC-001', source: 'audit', statut: 'ouverte', liens: [{ type: 'concerne', cible: INI }] }), objets.nc({ id: 'NC-002', source: 'audit', statut: 'levee', liens: [{ type: 'concerne', cible: INI }] }))
    const f = await fiche(m)
    expect(ligne(f, 'cadre_recette_validee')).toMatchObject({ etat: 'fait', lien: { url: 'https://exemple.fr/pv' } })
    expect(ligne(f, 'cadre_aucune_nc_ouverte')).toMatchObject({ etat: 'manque', detail: ['NC-001'] })
  })
  it('autres versions le même soir : nommées, signal non compté', async () => {
    const m = await pret()
    await m.poser(objets.initiative({ id: 'INI-002', titre: 'Autre', statut: 'en_realisation' }))
    await ajouterRelease(m.deps)({ initiative: 'INI-002' as IniId, version: 'v2.3', prevue: '2027-01-26' })
    const f = await fiche(m)
    expect(ligne(f, 'cadre_autres_versions_meme_soir')).toMatchObject({ etat: 'signal', detail: ['INI-002 v2.3'] })
    expect(f.compteurs.total).toBe(ligne(f, 'cadre_autres_versions_meme_soir') === undefined ? -1 : f.lignes.filter((l) => l.etat !== 'signal' && l.etat !== 'na').length)
  })
  it('l\'heure de bascule est servie', async () => {
    const m = await pret()
    await modifierRelease(m.deps)({ release: R(1), heureBascule: '21:00' })
    const v = await lireComiteMep(m.deps)({ seance: S1 })
    expect(v.ok && v.valeur.releases[0]?.heureBascule).toBe('21:00')
  })
  it('l\'onglet de l\'initiative sert la fiche du passage non jugé (préparation par le porteur)', async () => {
    const m = await pret()
    const v = await lireMisesEnProduction(comme(m, ['porteur'], 'm.martin'))({ initiative: INI })
    const f = v.ok ? v.valeur.releases[0]?.fiche : null
    expect(f?.gestes).toEqual({ marquer: true, ajouterEntree: true })
    expect(f?.lignes.find((l) => l.cle === 'perimetre_version')?.marquable).toBe(true)
    expect(f?.lignes.find((l) => l.cle === 'astreinte_nommee')?.marquable).toBe(false)
  })
})

describe('marquer un point (droits Q2)', () => {
  const marque = (d: ReturnType<typeof comme>, point: string, etat: 'fait' | 'manque' | 'na' | null = 'fait', note?: string) => marquerPointPassage(d)({ release: R(1), seance: S1, point, etat, ...(note === undefined ? {} : { note }) })

  it('avant la séance : le porteur marque ses points, pas ceux du responsable de la production ; l\'architecte tout', async () => {
    const m = await pret()
    const porteur = comme(m, ['porteur'], 'm.martin')
    expect((await marque(porteur, 'perimetre_version', 'fait', 'Commande en ligne')).ok).toBe(true)
    expect(await marque(porteur, 'astreinte_nommee')).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'marquerPointPassage' } })
    expect(await marque(porteur, 'cadre_recette_validee')).toMatchObject({ ok: false })
    expect(m.journal.refus_.at(-1)).toMatchObject({ utilisateur: 'm.martin', usecase: 'marquerPointPassage', raison: 'role_insuffisant' })
    expect(await marque(comme(m, ['porteur'], 'x.autre'), 'perimetre_version')).toMatchObject({ ok: false })
    expect((await marque(comme(m, ['responsable_production'], 'p.lambert'), 'astreinte_nommee', 'na')).ok).toBe(true)
    const f = await fiche(m)
    expect(ligne(f, 'perimetre_version')).toMatchObject({ etat: 'fait', note: 'Commande en ligne', marqueEnSeance: true, par: 'm.martin' })
    expect(ligne(f, 'astreinte_nommee')?.etat).toBe('na')
    expect(f.compteurs.na).toBe(1)
  })
  it('la note reste quand on change l\'état sans la redonner ; null retire la réponse', async () => {
    const m = await pret()
    await marque(m.deps, 'perimetre_version', 'fait', 'note')
    await marque(m.deps, 'perimetre_version', 'manque')
    expect(ligne(await fiche(m), 'perimetre_version')).toMatchObject({ etat: 'manque', note: 'note' })
    await marque(m.deps, 'perimetre_version', null)
    expect(ligne(await fiche(m), 'perimetre_version')).toMatchObject({ etat: 'manque', note: '', marqueEnSeance: false })
  })
  it('un point Cadre se marque ; une ligne de document multiple se désigne par sa clé', async () => {
    const m = await pret()
    expect((await marque(m.deps, 'cadre_recette_validee', 'na')).ok).toBe(true)
    expect((await marque(m.deps, 'cadre_avis_securite_conformite.securite', 'fait')).ok).toBe(true)
    const f = await fiche(m)
    expect(ligne(f, 'cadre_recette_validee')?.etat).toBe('na')
    expect(ligne(f, 'cadre_avis_securite_conformite.securite')).toMatchObject({ etat: 'fait', marqueEnSeance: true })
    expect(ligne(f, 'cadre_avis_securite_conformite.conformite')).toMatchObject({ etat: 'manque', marqueEnSeance: false })
  })
  it('refuse un point inconnu, inactif, une clé de document inconnue, une note trop longue', async () => {
    const m = await pret()
    expect(await marque(m.deps, 'nimporte')).toMatchObject({ ok: false, erreur: { detail: 'point_inconnu' } })
    expect(await marque(m.deps, 'supervision_prete')).toMatchObject({ ok: false, erreur: { detail: 'point_inconnu' } })
    expect(await marque(m.deps, 'cadre_avis_securite_conformite.hld')).toMatchObject({ ok: false })
    expect(await marque(m.deps, '../x')).toMatchObject({ ok: false })
    expect(await marque(m.deps, 'perimetre_version', 'fait', 'x'.repeat(201))).toMatchObject({ ok: false })
  })
  it('en séance : architecte, responsable de la production et animateur ; le porteur non', async () => {
    const m = await pret({ statut: 'tenue', animateur: 'z.anim' })
    expect(await marque(comme(m, ['porteur'], 'm.martin'), 'perimetre_version')).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect((await marque(comme(m, ['porteur'], 'z.anim'), 'perimetre_version')).ok).toBe(true)
    expect((await marque(comme(m, ['responsable_production'], 'p.lambert'), 'astreinte_nommee')).ok).toBe(true)
    expect((await marque(m.deps, 'criticite_interruption')).ok).toBe(true)
  })
  it('séance close : refus ; séance hors comité ou release hors séance : validation', async () => {
    const m = await pret({ statut: 'tenue' })
    await m.poser(comite('INS-02', { statut: 'close' }), objets.revue({ id: 'INS-03' }))
    expect(await marquerPointPassage(m.deps)({ release: R(1), seance: 'INS-02', point: 'perimetre_version', etat: 'fait' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await marquerPointPassage(m.deps)({ release: R(1), seance: 'INS-03', point: 'perimetre_version', etat: 'fait' })).toMatchObject({ ok: false, erreur: { detail: 'seance_hors_comite_mep' } })
    expect(await marquerPointPassage(m.deps)({ release: R(1), seance: 'INS-09', point: 'perimetre_version', etat: 'fait' })).toMatchObject({ ok: false })
    await m.poser(comite('INS-04'))
    expect(await marquerPointPassage(m.deps)({ release: R(1), seance: 'INS-04', point: 'perimetre_version', etat: 'fait' })).toMatchObject({ ok: false, erreur: { detail: 'release_hors_seance' } })
  })
  it('un lecteur et un décideur sont refusés', async () => {
    const m = await pret()
    for (const r of ['lecteur', 'decideur'] as const) expect((await marque(comme(m, [r], 'k.leroy'), 'perimetre_version')).ok).toBe(false)
  })
})

describe('gestes servis = contrôle des commandes (Q2)', () => {
  const marquables = (f: Awaited<ReturnType<typeof fiche>>) => f.lignes.filter((l) => l.marquable).map((l) => l.cle)
  it('avant la séance, le porteur a le geste sur ses points « porteur » et les entrées, rien sur les points Cadre ni ceux du responsable de la production', async () => {
    const m = await pret()
    const f = await fiche(m, comme(m, ['porteur'], 'm.martin'))
    expect(marquables(f)).toEqual(['perimetre_version', 'date_heure_bascule', 'criticite_interruption', 'communication_utilisateurs'])
    expect(f.gestes).toEqual({ marquer: true, ajouterEntree: true })
    expect((await fiche(m, comme(m, ['porteur'], 'x.autre'))).gestes).toEqual({ marquer: false, ajouterEntree: false })
  })
  it('un animateur sans rôle de la matrice n\'a pas le geste, et la commande le refuse ; une initiative clôturée n\'a plus de geste', async () => {
    const m = await pret({ statut: 'tenue', animateur: 'z.anim' })
    const decideur = comme(m, ['decideur'], 'z.anim')
    expect((await fiche(m, decideur)).gestes).toEqual({ marquer: false, ajouterEntree: false })
    expect(await marquerPointPassage(decideur)({ release: R(1), seance: S1, point: 'perimetre_version', etat: 'fait' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const lue = await m.depot.lire(INI)
    if (!lue.ok || lue.valeur.type !== 'initiative') throw new Error('initiative absente')
    await m.poser({ ...lue.valeur, statut: 'cloturee' })
    expect((await fiche(m)).gestes).toEqual({ marquer: false, ajouterEntree: false })
    expect(await marquerPointPassage(m.deps)({ release: R(1), seance: S1, point: 'perimetre_version', etat: 'fait' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('le porteur ne retire pas une entrée d\'une initiative qui n\'est pas la sienne, ni en séance', async () => {
    const m = await pret()
    await ajouterEntreePassage(m.deps)({ release: R(1), seance: S1, rubrique: 'risques', libelle: 'Gel' })
    expect(await retirerEntreePassage(comme(m, ['porteur'], 'x.autre'))({ release: R(1), seance: S1, entree: 'aj_1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    await m.poser(comite(S1, { statut: 'tenue' }))
    expect(await retirerEntreePassage(comme(m, ['porteur'], 'm.martin'))({ release: R(1), seance: S1, entree: 'aj_1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(m.journal.refus_.at(-1)).toMatchObject({ usecase: 'retirerEntreePassage', raison: 'role_insuffisant' })
  })
})

describe('entrées ajoutées en séance', () => {
  it('ajoute, marque et retire une entrée de ce passage ; ids jamais réutilisés ; le porteur ajoute avant la séance', async () => {
    const m = await pret()
    const porteur = comme(m, ['porteur'], 'm.martin')
    expect((await ajouterEntreePassage(porteur)({ release: R(1), seance: S1, rubrique: 'exploitation', libelle: 'Prévenir le support N2' })).ok).toBe(true)
    expect((await ajouterEntreePassage(m.deps)({ release: R(1), seance: S1, rubrique: 'risques', libelle: 'Gel des changements', etat: 'fait' })).ok).toBe(true)
    let f = await fiche(m)
    expect(ligne(f, 'aj_1')).toMatchObject({ source: 'ajout', etat: 'manque', rubrique: 'exploitation', marqueEnSeance: true })
    expect(ligne(f, 'aj_2')?.etat).toBe('fait')
    expect((await retirerEntreePassage(m.deps)({ release: R(1), seance: S1, entree: 'aj_1' })).ok).toBe(true)
    await ajouterEntreePassage(m.deps)({ release: R(1), seance: S1, rubrique: 'risques', libelle: 'Autre' })
    f = await fiche(m)
    expect(f.lignes.filter((l) => l.source === 'ajout').map((l) => l.cle)).toEqual(['aj_2', 'aj_3'])
    expect(await retirerEntreePassage(m.deps)({ release: R(1), seance: S1, entree: 'aj_9' })).toMatchObject({ ok: false })
  })
  it('refuse un libellé vide, une rubrique inconnue ; en séance le porteur non', async () => {
    const m = await pret({ statut: 'tenue' })
    expect(await ajouterEntreePassage(m.deps)({ release: R(1), seance: S1, rubrique: 'risques', libelle: '  ' })).toMatchObject({ ok: false })
    expect(await ajouterEntreePassage(m.deps)({ release: R(1), seance: S1, rubrique: 'x' as never, libelle: 'a' })).toMatchObject({ ok: false })
    expect(await ajouterEntreePassage(comme(m, ['porteur'], 'm.martin'))({ release: R(1), seance: S1, rubrique: 'risques', libelle: 'a' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
