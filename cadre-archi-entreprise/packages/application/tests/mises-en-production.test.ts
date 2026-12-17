import { describe, expect, it } from 'vitest'
import { err, type IniId, type LotIniId, type NcId, type Objet, type RelIniId, type InstanceId, type RegId, type Role } from '@cadre/domaine'
import {
  PERMISSIONS, ajouterRelease, definirDocumentGouvernance, deciderRelease, demarrerSeance, gererLien, IdentiteMemoire, inscrireRelease, leverNc, leverNcComite, lireComiteMep, lireMisesEnProduction, modifierObjet,
  modifierRelease, ouvrirNc, ouvrirNcComite, requalifierNc, retirerInscription, retirerRelease, supprimerLot,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const R = (n: number) => `INI-001-R${n}` as RelIniId
const S1 = 'INS-01' as InstanceId
const S2 = 'INS-02' as InstanceId
const LIEN = 'https://confluence.exemple.fr/pages/hld'

const comite = (id: string, surcharge: object = {}) => objets.revue({ id, typeInstance: 'comite_mep', organe: null, titre: `Comité ${id}`, ...surcharge })
const pret = async (roles: readonly Role[] = ['architecte'], id = 'a.durand', initiative: object = {}) => {
  const m = monde(roles, id)
  await m.poser(objets.initiative({ statut: 'en_realisation', porteur: 'm.martin', ...initiative }), comite(S1), comite(S2, { date: '2027-02-02' }))
  return m
}
/** Les mêmes dépôts, vus par une autre personne. */
const comme = (m: ReturnType<typeof monde>, roles: readonly Role[], id: string) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles(id, ...roles) })
const ini = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire(INI)
  if (!r.ok || r.valeur.type !== 'initiative') throw new Error('initiative absente')
  return r.valeur
}
const ncs = async (m: ReturnType<typeof monde>) => (await m.depot.lister('nc')).flatMap((o) => (o.type === 'nc' ? [o] : []))

describe('documents de gouvernance (RG-MEP-011 à 014)', () => {
  it('pose un lien https : auteur et date viennent du code, pas de l\'appelant', async () => {
    const m = await pret()
    const r = await definirDocumentGouvernance(m.deps)({ initiative: INI, type: 'hld', url: LIEN, libelle: 'HLD v1' })
    expect(r.ok).toBe(true)
    expect((await ini(m)).documentsGouvernance.hld).toMatchObject({ url: LIEN, libelle: 'HLD v1', par: 'a.durand' })
  })
  it('refuse http, javascript et les identifiants dans l\'adresse', async () => {
    const m = await pret()
    for (const url of ['http://e.fr/x', 'javascript:alert(1)', 'https://u:p@e.fr/x', 'https://', ' https://e.fr/x', 'https://e.fr\\@x.fr/', 'https://e.fr/a\u0000b', 'https://e.fr/a\u0007', 'JAVASCRIPT:alert(1)']) {
      expect(await definirDocumentGouvernance(m.deps)({ initiative: INI, type: 'hld', url }), url).toEqual({ ok: false, erreur: { code: 'url_invalide' } })
    }
    expect((await ini(m)).documentsGouvernance.hld).toBeNull()
  })
  it('retire le lien avec url nulle ; le libellé par défaut est l\'adresse', async () => {
    const m = await pret()
    await definirDocumentGouvernance(m.deps)({ initiative: INI, type: 'securite', url: LIEN })
    expect((await ini(m)).documentsGouvernance.securite?.libelle).toBe(LIEN)
    await definirDocumentGouvernance(m.deps)({ initiative: INI, type: 'securite', url: null })
    expect((await ini(m)).documentsGouvernance.securite).toBeNull()
  })
  it('un porteur n\'agit que sur ses initiatives, même en réalisation ; un lecteur jamais', async () => {
    const m = await pret()
    expect((await definirDocumentGouvernance(comme(m, ['porteur'], 'm.martin'))({ initiative: INI, type: 'hld', url: LIEN })).ok).toBe(true)
    const autre = await definirDocumentGouvernance(comme(m, ['porteur'], 'x.autre'))({ initiative: INI, type: 'conformite', url: LIEN })
    expect(autre).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirDocumentGouvernance' } })
    expect(m.journal.refus_.at(-1)).toMatchObject({ utilisateur: 'x.autre', usecase: 'definirDocumentGouvernance', raison: 'role_insuffisant', objet: INI })
    expect((await definirDocumentGouvernance(comme(m, ['lecteur'], 'k.leroy'))({ initiative: INI, type: 'hld', url: LIEN })).ok).toBe(false)
  })
  it('refuse sur une initiative close', async () => {
    const m = await pret(['architecte'], 'a.durand', { statut: 'cloturee' })
    expect((await definirDocumentGouvernance(m.deps)({ initiative: INI, type: 'hld', url: LIEN })).ok).toBe(false)
  })
})

describe('releases (RG-MEP-021 à 024)', () => {
  it('numérote INI-001-R1, R2 ; la version est unique sans tenir compte de la casse ; l\'ID retiré n\'est pas réutilisé', async () => {
    const m = await pret()
    expect((await ajouterRelease(m.deps)({ initiative: INI, version: 'v1.0' })).ok).toBe(true)
    expect(await ajouterRelease(m.deps)({ initiative: INI, version: 'V1.0' })).toEqual({ ok: false, erreur: { code: 'version_deja_utilisee', initiative: INI } })
    expect((await ajouterRelease(m.deps)({ initiative: INI, version: 'v2.0', prevue: '2027-03-01' })).ok).toBe(true)
    expect((await retirerRelease(m.deps)({ release: R(2) })).ok).toBe(true)
    const r = await ajouterRelease(m.deps)({ initiative: INI, version: 'v3.0' })
    expect(r.ok && r.valeur.releases.map((x) => x.id)).toEqual([R(1), R(3)])
  })
  it('le lot doit être un lot de cette initiative', async () => {
    const m = await pret(['architecte'], 'a.durand', { lots: [{ id: 'INI-001-L1', titre: 'Commande', statut: 'en_cours' }], compteurLots: 1 })
    expect((await ajouterRelease(m.deps)({ initiative: INI, version: 'v1', lot: 'INI-001-L1' })).ok).toBe(true)
    expect(await ajouterRelease(m.deps)({ initiative: INI, version: 'v2', lot: 'INI-001-L9' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'lot' } })
    expect(await ajouterRelease(m.deps)({ initiative: INI, version: 'v3', lot: 'INI-002-L1' })).toMatchObject({ ok: false })
  })
  it('modifie dates et commentaire ; refuse un champ vide ou une date impossible', async () => {
    const m = await pret()
    await ajouterRelease(m.deps)({ initiative: INI, version: 'v1' })
    const r = await modifierRelease(m.deps)({ release: R(1), reelle: '2027-01-26', commentaire: ' ok ' })
    expect(r.ok && r.valeur.releases[0]).toMatchObject({ reelle: '2027-01-26', commentaire: 'ok' })
    expect(await modifierRelease(m.deps)({ release: R(1) })).toMatchObject({ ok: false, erreur: { detail: 'aucun_champ' } })
    expect((await modifierRelease(m.deps)({ release: R(1), prevue: '2027-02-30' })).ok).toBe(false)
  })
  it('un porteur d\'une autre initiative est refusé ; l\'inscription ne se fait pas par ce chemin', async () => {
    const m = await pret()
    expect((await ajouterRelease(comme(m, ['porteur'], 'm.martin'))({ initiative: INI, version: 'v1' })).ok).toBe(true)
    expect((await ajouterRelease(comme(m, ['porteur'], 'x.autre'))({ initiative: INI, version: 'v2' })).ok).toBe(false)
    expect((await inscrireRelease(comme(m, ['porteur'], 'm.martin'))({ release: R(1), seance: S1 })).ok).toBe(false)
  })
})

describe('comité (RG-MEP-031 à 034)', () => {
  const avecRelease = async () => {
    const m = await pret()
    await ajouterRelease(m.deps)({ initiative: INI, version: 'v1' })
    return m
  }
  it('inscrit à une séance du comité : état calculé a_valider ; retirer l\'inscription le remet pas_inscrite', async () => {
    const m = await avecRelease()
    expect((await inscrireRelease(m.deps)({ release: R(1), seance: S1 })).ok).toBe(true)
    let vue = await lireMisesEnProduction(m.deps)({ initiative: INI })
    expect(vue.ok && vue.valeur.releases[0]).toMatchObject({ etat: 'a_valider', seance: S1, inscriptible: false, decidable: true })
    expect((await inscrireRelease(m.deps)({ release: R(1), seance: S2 })).ok).toBe(false)
    expect((await retirerInscription(m.deps)({ release: R(1) })).ok).toBe(true)
    vue = await lireMisesEnProduction(m.deps)({ initiative: INI })
    expect(vue.ok && vue.valeur.releases[0]).toMatchObject({ etat: 'pas_inscrite', inscriptible: true, decidable: false })
  })
  it('refuse une séance qui n\'est pas un comité de mise en production, ou tenue', async () => {
    const m = await avecRelease()
    await m.poser(objets.revue({ id: 'INS-03' }), comite('INS-04', { statut: 'tenue' }))
    expect(await inscrireRelease(m.deps)({ release: R(1), seance: 'INS-03' as InstanceId })).toMatchObject({ ok: false, erreur: { detail: 'seance_hors_comite_mep' } })
    expect(await inscrireRelease(m.deps)({ release: R(1), seance: 'INS-04' as InstanceId })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('l\'architecte et le responsable de la production inscrivent ; le décideur et le porteur non', async () => {
    const m = await avecRelease()
    expect((await inscrireRelease(comme(m, ['decideur'], 'c.bernard'))({ release: R(1), seance: S1 })).ok).toBe(false)
    expect((await inscrireRelease(comme(m, ['porteur'], 'm.martin'))({ release: R(1), seance: S1 })).ok).toBe(false)
    expect((await inscrireRelease(comme(m, ['responsable_production'], 'p.lambert'))({ release: R(1), seance: S1 })).ok).toBe(true)
  })
  it('l\'architecte et le responsable de la production décident (droits à revoir), le décideur non ; la trace dit qui', async () => {
    const m = await avecRelease()
    await inscrireRelease(m.deps)({ release: R(1), seance: S1 })
    expect(await deciderRelease(comme(m, ['decideur'], 'c.bernard'))({ release: R(1), seance: S1, decision: 'validee' })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'deciderRelease' } })
    expect((await deciderRelease(comme(m, ['responsable_production'], 'p.lambert'))({ release: R(1), seance: S1, decision: 'validee' })).ok).toBe(true)
    const p = (await ini(m)).releases[0]?.passages[0]
    expect(p).toMatchObject({ decision: 'validee', decidePar: 'p.lambert', inscritPar: 'a.durand' })
  })
  it('reporter rend la release inscriptible à une autre séance ; valider ou rejeter la ferme tant que la séance n\'est pas close', async () => {
    const m = await avecRelease()
    const prod = comme(m, ['responsable_production'], 'p.lambert')
    await inscrireRelease(m.deps)({ release: R(1), seance: S1 })
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'reportee' })
    expect((await inscrireRelease(m.deps)({ release: R(1), seance: S2 })).ok).toBe(true)
    expect((await ini(m)).releases[0]?.passages).toHaveLength(2)
    await deciderRelease(prod)({ release: R(1), seance: S2, decision: 'validee' })
    expect((await inscrireRelease(m.deps)({ release: R(1), seance: S2 })).ok).toBe(false)
    // Le verdict se refait tant que la séance n'est pas close (UX-E37) ; le passage d'une séance précédente reste figé.
    expect((await deciderRelease(prod)({ release: R(1), seance: S2, decision: 'rejetee', nc: { intitule: 'x', bloquante: true } })).ok).toBe(true)
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee' })).toMatchObject({ ok: false, erreur: { detail: 'release_hors_seance' } })
  })
  it('décider une release hors de cette séance est refusé', async () => {
    const m = await avecRelease()
    await inscrireRelease(m.deps)({ release: R(1), seance: S1 })
    expect(await deciderRelease(comme(m, ['responsable_production'], 'p.lambert'))({ release: R(1), seance: S2, decision: 'validee' })).toMatchObject({ ok: false, erreur: { detail: 'release_hors_seance' } })
  })
  it('la vue d\'une séance liste l\'ordre du jour, les inscriptibles et les gestes du rôle', async () => {
    const m = await avecRelease()
    await ajouterRelease(m.deps)({ initiative: INI, version: 'v2' })
    await inscrireRelease(m.deps)({ release: R(1), seance: S1 })
    const arch = await lireComiteMep(m.deps)({ seance: S1 })
    expect(arch.ok && arch.valeur.releases.map((r) => r.id)).toEqual([R(1)])
    expect(arch.ok && arch.valeur.inscriptibles.map((r) => r.id)).toEqual([R(2)])
    expect(arch.ok && arch.valeur.gestes).toEqual({ inscrire: true, decider: true, demarrer: true, clore: false })
    const prod = await lireComiteMep(comme(m, ['responsable_production'], 'p.lambert'))({ seance: S1 })
    expect(prod.ok && prod.valeur.gestes).toEqual({ inscrire: true, decider: true, demarrer: false, clore: false })
    const lecteur = await lireComiteMep(comme(m, ['lecteur'], 'k.leroy'))({ seance: S1 })
    expect(lecteur.ok && lecteur.valeur.gestes).toEqual({ inscrire: false, decider: false, demarrer: false, clore: false })
    // Séance démarrée : on ne la démarre plus, l'architecte peut la clore.
    await demarrerSeance(m.deps)({ revue: S1 })
    const tenue = await lireComiteMep(m.deps)({ seance: S1 })
    expect(tenue.ok && tenue.valeur.gestes).toMatchObject({ demarrer: false, clore: true })
    expect(await lireComiteMep(m.deps)({ seance: 'INS-09' as InstanceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('non-conformités du comité (RG-MEP-041 à 045)', () => {
  const prete = async (docs = true) => {
    const m = await pret()
    if (docs) for (const type of ['hld', 'securite', 'conformite'] as const) await definirDocumentGouvernance(m.deps)({ initiative: INI, type, url: LIEN })
    await ajouterRelease(m.deps)({ initiative: INI, version: 'v1' })
    await ajouterRelease(m.deps)({ initiative: INI, version: 'v2' })
    await inscrireRelease(m.deps)({ release: R(1), seance: S1 })
    return { m, prod: comme(m, ['responsable_production'], 'p.lambert') }
  }
  it('le rejet exige une NC ; rien n\'est écrit sans elle', async () => {
    const { m, prod } = await prete()
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'rejetee' })).toEqual({ ok: false, erreur: { code: 'nc_obligatoire_au_rejet' } })
    expect(await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'rejetee', nc: { intitule: ' ', bloquante: true } })).toEqual({ ok: false, erreur: { code: 'nc_obligatoire_au_rejet' } })
    expect(await ncs(m)).toHaveLength(0)
    expect((await ini(m)).releases[0]?.passages[0]?.decision).toBeNull()
  })
  it('un rejet bloquant crée la NC (majeure, liée à l\'initiative et à la release) et refuse l\'inscription suivante', async () => {
    const { m, prod } = await prete()
    const r = await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'rejetee', nc: { intitule: 'RGPD absent', description: 'Pas de formulaire', bloquante: true } })
    expect(r.ok).toBe(true)
    const [nc] = await ncs(m)
    expect(nc).toMatchObject({ source: 'comite_mep', bloquante: true, gravite: 'majeure', statut: 'ouverte', release: R(1), titre: 'RGPD absent', corps: 'Pas de formulaire' })
    expect(nc?.liens).toEqual([{ type: 'concerne', cible: INI }])
    expect((await ini(m)).releases[0]?.passages[0]).toMatchObject({ decision: 'rejetee', nc: nc?.id })
    expect(await inscrireRelease(m.deps)({ release: R(2), seance: S2 })).toEqual({ ok: false, erreur: { code: 'nc_bloquante_ouverte', initiative: INI, nc: nc?.id } })
    const vue = await lireMisesEnProduction(m.deps)({ initiative: INI })
    expect(vue.ok && vue.valeur.bloqueePar).toBe(nc?.id)
    expect(vue.ok && vue.valeur.releases.find((x) => x.id === R(2))?.inscriptible).toBe(false)
  })
  it('un rejet non bloquant n\'empêche rien', async () => {
    const { m, prod } = await prete()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'rejetee', nc: { intitule: 'Détail', bloquante: false } })
    expect((await ncs(m))[0]).toMatchObject({ bloquante: false, gravite: 'moyenne' })
    expect((await inscrireRelease(m.deps)({ release: R(2), seance: S2 })).ok).toBe(true)
  })
  it('requalifier est ouvert à l\'architecte et au responsable de la production, suit la gravité, et lever débloque', async () => {
    const { m, prod } = await prete()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'rejetee', nc: { intitule: 'x', bloquante: false } })
    const nc = (await ncs(m))[0]?.id as NcId
    expect(await requalifierNc(comme(m, ['decideur'], 'c.bernard'))({ nc, bloquante: true })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'requalifierNc' } })
    expect((await requalifierNc(prod)({ nc, bloquante: true })).ok).toBe(true)
    expect((await ncs(m))[0]).toMatchObject({ bloquante: true, gravite: 'majeure' })
    expect((await inscrireRelease(m.deps)({ release: R(2), seance: S2 })).ok).toBe(false)
    // L'architecte ne lève pas une NC du comité ; le responsable de la production oui.
    expect(await leverNc(m.deps)({ nc })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'leverNc' } })
    expect((await leverNcComite(prod)({ nc })).ok).toBe(true)
    expect((await inscrireRelease(m.deps)({ release: R(2), seance: S2 })).ok).toBe(true)
    expect((await requalifierNc(prod)({ nc, bloquante: false })).ok).toBe(false)
  })
  it('lever ou requalifier refuse une NC qui n\'est pas du comité', async () => {
    const { m, prod } = await prete()
    await m.poser(objets.nc())
    expect(await leverNcComite(prod)({ nc: 'NC-001' as NcId })).toMatchObject({ ok: false, erreur: { detail: 'nc_hors_comite_mep' } })
    expect(await requalifierNc(prod)({ nc: 'NC-001' as NcId, bloquante: true })).toMatchObject({ ok: false })
  })
  it('valider sans les documents ne crée plus de NC (Q1, UX-E37) : l\'alerte non bloquante de l\'onglet reste', async () => {
    const { m, prod } = await prete(false)
    expect((await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee' })).ok).toBe(true)
    expect(await ncs(m)).toHaveLength(0)
    expect((await ini(m)).releases[0]?.passages[0]?.nc).toBeNull()
    const vue = await lireMisesEnProduction(m.deps)({ initiative: INI })
    expect(vue.ok && vue.valeur.alertes).toEqual(['documents_gouvernance_manquants'])
  })
  it('une NC « documents manquants » déjà ouverte n\'est ni mise à jour ni créée de nouveau', async () => {
    const { m, prod } = await prete(false)
    await m.poser(objets.nc({ id: 'NC-009', source: 'comite_mep', motif: 'documents_manquants', corps: 'ancien texte', liens: [{ type: 'concerne', cible: INI }] }))
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee' })
    const liste = await ncs(m)
    expect(liste).toHaveLength(1)
    expect(liste[0]?.corps).toBe('ancien texte')
  })
  it('valider avec les trois documents ne crée aucune NC', async () => {
    const { m, prod } = await prete()
    await deciderRelease(prod)({ release: R(1), seance: S1, decision: 'validee' })
    expect(await ncs(m)).toHaveLength(0)
  })
  it('ouvre une NC du comité sans release (architecte ou responsable de la production)', async () => {
    const { m, prod } = await prete()
    expect((await ouvrirNcComite(comme(m, ['decideur'], 'c.bernard'))({ initiative: INI, intitule: 'x', bloquante: true })).ok).toBe(false)
    const r = await ouvrirNcComite(prod)({ initiative: INI, intitule: 'Revue de sécurité à refaire', bloquante: true })
    expect(r.ok && r.valeur).toMatchObject({ source: 'comite_mep', release: null, bloquante: true })
    expect((await ouvrirNcComite(prod)({ initiative: INI, intitule: '', bloquante: true })).ok).toBe(false)
  })
})

describe('refus du comité : journalisés, sans rien révéler ni écrire (UX-E16, relecture)', () => {
  const prete = async () => {
    const m = await pret()
    await ajouterRelease(m.deps)({ initiative: INI, version: 'v1' })
    await inscrireRelease(m.deps)({ release: R(1), seance: S1 })
    return { m, prod: comme(m, ['responsable_production'], 'p.lambert') }
  }
  it('un rôle refusé à l\'inscription reçoit non_autorise avant toute lecture de la séance, et le refus est journalisé', async () => {
    const m = await pret()
    await ajouterRelease(m.deps)({ initiative: INI, version: 'v1' })
    await m.poser(objets.revue({ id: 'INS-03' }))
    for (const seance of ['INS-03', 'INS-99'] as InstanceId[]) {
      expect(await inscrireRelease(comme(m, ['lecteur'], 'k.leroy'))({ release: R(1), seance })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'inscrireRelease' } })
      expect(m.journal.refus_.at(-1)).toMatchObject({ utilisateur: 'k.leroy', usecase: 'inscrireRelease', raison: 'role_insuffisant' })
    }
  })
  it('décider, requalifier, lever et ouvrir une NC du comité : refus journalisés pour le décideur, rien n\'est écrit', async () => {
    const { m, prod } = await prete()
    await ouvrirNcComite(prod)({ initiative: INI, intitule: 'x', bloquante: true })
    const nc = (await ncs(m))[0]?.id as NcId
    const avant = await ncs(m)
    const essais = [
      ['deciderRelease', () => deciderRelease(comme(m, ['decideur'], 'c.bernard'))({ release: R(1), seance: S1, decision: 'rejetee', nc: { intitule: 'x', bloquante: true } })],
      ['requalifierNc', () => requalifierNc(comme(m, ['decideur'], 'c.bernard'))({ nc, bloquante: false })],
      ['leverNcComite', () => leverNcComite(comme(m, ['decideur'], 'c.bernard'))({ nc })],
      ['ouvrirNcComite', () => ouvrirNcComite(comme(m, ['decideur'], 'c.bernard'))({ initiative: INI, intitule: 'y', bloquante: false })],
    ] as const
    for (const [usecase, essai] of essais) {
      expect(await essai(), usecase).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase } })
      expect(m.journal.refus_.at(-1), usecase).toMatchObject({ utilisateur: 'c.bernard', usecase, raison: 'role_insuffisant' })
    }
    expect(await ncs(m)).toEqual(avant)
    expect((await ini(m)).releases[0]?.passages[0]?.decision).toBeNull()
  })
  it('l\'architecte ne contourne pas le blocage par les commandes génériques (source, gravité, lien concerne, création)', async () => {
    const { m, prod } = await prete()
    await ouvrirNcComite(prod)({ initiative: INI, intitule: 'x', bloquante: true })
    const nc = (await ncs(m))[0]?.id as NcId
    expect(await modifierObjet(m.deps)({ id: nc, champs: { source: 'audit' } })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
    expect(await modifierObjet(m.deps)({ id: nc, champs: { gravite: 'mineure' } })).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
    expect(await gererLien(m.deps)({ id: nc, action: 'retirer', lien: { type: 'concerne', cible: INI } })).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'gererLien' } })
    expect(m.journal.refus_.at(-1)).toMatchObject({ usecase: 'gererLien', objet: nc })
    expect((await ncs(m))[0]).toMatchObject({ source: 'comite_mep', bloquante: true, liens: [{ type: 'concerne', cible: INI }] })
    expect(await ouvrirNc(m.deps)({ titre: 'x', regle: 'REG-SAAS-02' as RegId, concerne: INI, gravite: 'majeure', source: 'comite_mep' })).toMatchObject({ ok: false, erreur: { detail: 'source_reservee_au_comite' } })
    await m.poser(objets.nc({ id: 'NC-050' }))
    expect(await modifierObjet(m.deps)({ id: 'NC-050' as NcId, champs: { source: 'comite_mep' } })).toMatchObject({ ok: false, erreur: { detail: 'source_reservee_au_comite' } })
    expect(await inscrireRelease(m.deps)({ release: R(1), seance: S2 })).toMatchObject({ ok: false })
  })
  it('5e passe Haiku, C11 : l\'architecte fixe le suivi d\'une NC du comité (responsable, échéance), rien d\'autre', async () => {
    const { m, prod } = await prete()
    await ouvrirNcComite(prod)({ initiative: INI, intitule: 'x', bloquante: true })
    const nc = (await ncs(m))[0]?.id as NcId
    expect(await modifierObjet(m.deps)({ id: nc, champs: { responsable: 'p.martin', echeance: '2027-02-15' } })).toMatchObject({ ok: true })
    expect((await ncs(m))[0]).toMatchObject({ responsable: 'p.martin', echeance: '2027-02-15', source: 'comite_mep', bloquante: true })
  })
  it('rejet : si l\'écriture de l\'initiative échoue, la NC créée est retirée (aucune NC orpheline)', async () => {
    const { m, prod } = await prete()
    const ecrire = m.depot.ecrire.bind(m.depot)
    const enPanne = (o: Objet, auteur: string, note?: Parameters<typeof ecrire>[2]) => (o.type === 'initiative' ? Promise.resolve(err({ code: 'fichier_invalide' as const, id: o.id, detail: 'panne' })) : ecrire(o, auteur, note))
    // Le dépôt en mémoire a des champs privés : chaque méthode reste liée au vrai dépôt, seule l'écriture d'une initiative tombe en panne.
    const depot = new Proxy(m.depot, {
      get: (cible, cle) => {
        if (cle === 'ecrire') return enPanne
        const v: unknown = Reflect.get(cible, cle)
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(cible) : v
      },
    })
    const r = await deciderRelease({ ...prod, depot })({ release: R(1), seance: S1, decision: 'rejetee', nc: { intitule: 'x', bloquante: true } })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'fichier_invalide' } })
    expect(await ncs(m)).toHaveLength(0)
    expect((await ini(m)).releases[0]?.passages[0]?.decision).toBeNull()
  })
  it('un lot cité par une release ne se supprime pas', async () => {
    const m = await pret(['architecte'], 'a.durand', { lots: [{ id: 'INI-001-L1', titre: 'Commande', statut: 'a_planifier' }], compteurLots: 1 })
    await ajouterRelease(m.deps)({ initiative: INI, version: 'v1', lot: 'INI-001-L1' })
    expect(await supprimerLot(m.deps)({ lot: 'INI-001-L1' as LotIniId })).toMatchObject({ ok: false, erreur: { detail: 'lot_cite_par_release' } })
  })
  it('le lecteur lit l\'onglet sans aucun geste', async () => {
    const { m } = await prete()
    const vue = await lireMisesEnProduction(comme(m, ['lecteur'], 'k.leroy'))({ initiative: INI })
    expect(vue.ok && vue.valeur.gestes).toEqual({ documents: false, releases: false, inscrire: false, ncs: false })
  })
})

describe('rôle responsable de la production (Q3)', () => {
  it('n\'écrit que dans les mises en production : toute autre action qu\'il peut faire est ouverte à tous les rôles (lecture)', () => {
    const SIENNES = ['inscrireRelease', 'retirerInscription', 'deciderRelease', 'requalifierNc', 'ouvrirNcComite', 'leverNcComite', 'modifierChecklistMep', 'reinitialiserChecklistMep', 'marquerPointPassage', 'ajouterEntreePassage', 'retirerEntreePassage']
    for (const [action, roles] of Object.entries(PERMISSIONS)) {
      if (!(roles as readonly string[]).includes('responsable_production')) continue
      const lecturePourTous = roles.length === 5
      expect(lecturePourTous || SIENNES.includes(action), action).toBe(true)
    }
  })
  it('il décide, requalifie, lève et ouvre une NC du comité, avec l\'architecte (droits à revoir)', () => {
    for (const action of ['deciderRelease', 'requalifierNc', 'ouvrirNcComite', 'leverNcComite'] as const) expect(PERMISSIONS[action], action).toEqual(['architecte', 'responsable_production'])
  })
})
