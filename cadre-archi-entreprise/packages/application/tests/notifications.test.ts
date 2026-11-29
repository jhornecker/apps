import { REGLAGES_PAR_DEFAUT, type Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  configurerNotifications, definirPreferencesNotifications, envoyerAlertes, lirePreferencesNotifications, lireReglagesNotifications,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const reglages = (surcharge: object = {}) => ({
  ...REGLAGES_PAR_DEFAUT,
  annuaire: [
    { id: 'm.martin', email: 'm.martin@client.fr', roles: [] },
    { id: 'j.dupont', email: 'j.dupont@client.fr', roles: ['architecte'] },
    { id: 'DSI', email: 'dsi@client.fr', roles: ['decideur'] },
  ],
  ...surcharge,
})

/** Revue dans 4 jours, ADR attendu (requis avant), initiative portée par m.martin. */
const dossier = async (m: Monde, adr: object = {}, ini: object = {}) => {
  await m.poser(
    objets.initiative({ porteur: 'm.martin', ...ini }),
    objets.revue({ membres: ['k.leroy'] }),
    objets.adr({
      titre: 'Choix du SaaS\nvia ligne forgée', corps: 'CONTENU SENSIBLE',
      liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: 'REV-2026-12' }], ...adr,
    }),
  )
  await m.parametrage.ecrireReglages(reglages() as never)
}
const lancer = async (m: Monde) => {
  const r = await envoyerAlertes(m.deps)()
  if (!r.ok) throw new Error(r.erreur.code)
  return r.valeur
}
const mailA = (m: Monde, adresse: string) => m.notification.envoyes.filter((x) => x.destinataire === adresse)

describe('EnvoyerAlertes', () => {
  it('ADR attendu avant la revue : décideur, porteur et architecte reçoivent titre et lien seulement', async () => {
    const m = monde()
    await dossier(m)
    const bilan = await lancer(m)
    expect(bilan.alertesEnvoyees).toBeGreaterThanOrEqual(3)
    const mail = mailA(m, 'dsi@client.fr')[0]
    expect(mail?.texte).toContain('ADR-001')
    expect(mail?.texte).toContain('https://cadre.exemple.fr/fiches/ADR-001')
    expect(mail?.texte).not.toContain('CONTENU SENSIBLE')
    expect(mail?.texte).toContain('Choix du SaaS via ligne forgée')
    expect(mailA(m, 'm.martin@client.fr')).toHaveLength(1)
    expect(mailA(m, 'j.dupont@client.fr')).toHaveLength(1)
  })

  it('hors fenêtre ou ADR déjà décidé : pas d\'alerte ADR', async () => {
    const m = monde()
    await dossier(m, { statut: 'accepte' })
    await m.parametrage.ecrireReglages(reglages({ revueProche: { actif: false }, dossierIncomplet: { actif: false } }) as never)
    expect((await lancer(m)).alertes).toBe(0)
    const m2 = monde()
    await dossier(m2)
    await m2.parametrage.ecrireReglages(reglages({ adrAvantRevue: { actif: true, delaiJours: 2, destinataires: ['decideur'] }, revueProche: { actif: false }, dossierIncomplet: { actif: false } }) as never)
    expect((await lancer(m2)).alertes).toBe(0)
  })

  it('ne renvoie pas la même alerte ; une revue replanifiée la rejoue', async () => {
    const m = monde()
    await dossier(m)
    await lancer(m)
    const avant = m.notification.envoyes.length
    await lancer(m)
    expect(m.notification.envoyes).toHaveLength(avant)
    await m.poser(objets.revue({ date: '2026-12-04', membres: ['k.leroy'] }))
    await lancer(m)
    expect(m.notification.envoyes.length).toBeGreaterThan(avant)
  })

  it('revue proche : membres sans adresse signalés ; domaine de repli', async () => {
    const m = monde()
    await dossier(m)
    await m.parametrage.ecrireReglages(reglages({ revueProche: { actif: true, delaiJours: 4, destinataires: ['membre'] } }) as never)
    expect((await lancer(m)).sansAdresse).toContain('k.leroy')
    const m2 = monde()
    await dossier(m2)
    await m2.parametrage.ecrireReglages(reglages({ domaineMail: 'client.fr', revueProche: { actif: true, delaiJours: 4, destinataires: ['membre'] } }) as never)
    await lancer(m2)
    expect(mailA(m2, 'k.leroy@client.fr')).toHaveLength(1)
  })

  it('dossier incomplet sous le seuil, pas au-dessus', async () => {
    const m = monde()
    await dossier(m, {}, { completude: 3 })
    await m.parametrage.ecrireReglages(reglages({ adrAvantRevue: { actif: false }, revueProche: { actif: false } }) as never)
    expect((await lancer(m)).alertes).toBe(1)
    const m2 = monde()
    await dossier(m2, {}, { completude: 9 })
    await m2.parametrage.ecrireReglages(reglages({ adrAvantRevue: { actif: false }, revueProche: { actif: false } }) as never)
    expect((await lancer(m2)).alertes).toBe(0)
  })

  it('un utilisateur qui coupe ses alertes ne reçoit rien', async () => {
    const m = monde()
    await dossier(m)
    await m.parametrage.ecrirePreference('m.martin', { alertes: false, mode: 'immediat' })
    const bilan = await lancer(m)
    expect(bilan.coupes).toBe(1)
    expect(mailA(m, 'm.martin@client.fr')).toHaveLength(0)
  })

  it('résumé hebdomadaire : seulement le jour réglé, une fois, pour ceux qui l\'ont choisi', async () => {
    const m = monde()
    await dossier(m)
    await m.parametrage.ecrireReglages(reglages({ resumeHebdo: { actif: true, jour: 1 } }) as never)
    await m.parametrage.ecrirePreference('m.martin', { alertes: true, mode: 'hebdomadaire' })
    await lancer(m) // dimanche
    expect(mailA(m, 'm.martin@client.fr')).toHaveLength(0)
    m.horloge.avancer(86400) // lundi
    const bilan = await lancer(m)
    expect(bilan.resumesEnvoyes).toBe(1)
    expect(mailA(m, 'm.martin@client.fr')[0]?.sujet).toContain('Résumé')
    await lancer(m)
    expect(mailA(m, 'm.martin@client.fr')).toHaveLength(1)
  })

  it('service indisponible : arrêt, rien de marqué, rejeu après rétablissement', async () => {
    const m = monde()
    await dossier(m)
    m.notification.echouer({ code: 'notification_indisponible' })
    const bilan = await lancer(m)
    expect(bilan).toMatchObject({ interrompu: true, alertesEnvoyees: 0, echecs: 1 })
    expect(m.envois.envoyees.size).toBe(0)
    m.notification.echouer(undefined)
    expect((await lancer(m)).alertesEnvoyees).toBeGreaterThan(0)
  })

  it('réservé à l\'architecte', async () => {
    const m = monde(['porteur'])
    const r = await envoyerAlertes(m.deps)()
    expect(r.ok).toBe(false)
  })
})

describe('Réglages et préférences', () => {
  it('l\'architecte configure ; entrée invalide ou doublon refusés ; les autres rôles ne lisent pas', async () => {
    const m = monde()
    expect((await configurerNotifications(m.deps)(reglages())).ok).toBe(true)
    expect((await lireReglagesNotifications(m.deps)()).ok).toBe(true)
    expect((await configurerNotifications(m.deps)({ adrAvantRevue: { delaiJours: 0 } })).ok).toBe(false)
    const doublon = { annuaire: [{ id: 'a', email: 'a@x.fr' }, { id: 'a', email: 'b@x.fr' }] }
    expect((await configurerNotifications(m.deps)(doublon)).ok).toBe(false)
    expect((await configurerNotifications(m.deps)({ annuaire: [{ id: 'a', email: 'pas-un-mail' }] })).ok).toBe(false)
    const porteur = monde(['porteur' as Role])
    expect((await lireReglagesNotifications(porteur.deps)()).ok).toBe(false)
    expect((await configurerNotifications(porteur.deps)(reglages())).ok).toBe(false)
  })

  it('chacun règle ses propres préférences', async () => {
    const m = monde(['lecteur'], 'k.leroy')
    expect((await definirPreferencesNotifications(m.deps)({ alertes: false, mode: 'immediat' })).ok).toBe(true)
    const lu = await lirePreferencesNotifications(m.deps)()
    expect(lu.ok && lu.valeur.alertes).toBe(false)
    expect((await definirPreferencesNotifications(m.deps)({ alertes: 'non' })).ok).toBe(false)
    expect((await m.parametrage.lirePreferences())['k.leroy']?.alertes).toBe(false)
  })
})
