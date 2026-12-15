import { REGLAGES_PAR_DEFAUT, type Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  configurerNotifications, definirPreferencesNotifications, envoyerAlertes, lirePreferencesNotifications, lireReglagesNotifications,
} from '../src/index.ts'
import { estAdresse } from '../src/notifications/adresse.ts'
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

/** Instance dans 4 jours, ADR attendu (requis avant), initiative portée par m.martin. */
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

describe('estAdresse', () => {
  it('accepte une adresse usuelle, refuse le reste, et reste en temps borné sur un identifiant démesuré (non-régression ReDoS)', () => {
    expect(estAdresse('j.dupont@client.fr')).toBe(true)
    expect(estAdresse('a@b.c')).toBe(true)
    for (const refus of ['', 'sans-arobase', 'a@b', 'a b@c.fr', 'a@@b.fr', 'a@b.fr,c@d.fr', '<a@b.fr>']) expect(estAdresse(refus)).toBe(false)
    const debut = Date.now()
    expect(estAdresse(`a@${'a.'.repeat(100_000)} `)).toBe(false)
    expect(estAdresse(`a@${'.'.repeat(200_000)}`)).toBe(false)
    expect(Date.now() - debut).toBeLessThan(1000)
  })
})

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
    await dossier(m, { statut: 'acceptee' })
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

  it('décideur et membres désignés par l\'annuaire : l\'alerte part vers leur identifiant, comme pour un texte libre', async () => {
    const m = monde()
    await dossier(m, { decideur: { annuaire: 'DSI' } })
    await m.poser(objets.revue({ membres: [{ annuaire: 'k.leroy' }] }))
    await m.parametrage.ecrireReglages(reglages({ domaineMail: 'client.fr', revueProche: { actif: true, delaiJours: 4, destinataires: ['membre', 'decideur'] } }) as never)
    await lancer(m)
    expect(mailA(m, 'dsi@client.fr').length).toBeGreaterThan(0)
    expect(mailA(m, 'k.leroy@client.fr')).toHaveLength(1)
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

describe('EnvoyerAlertes : exactitude des règles', () => {
  const sans = { revueProche: { actif: false }, dossierIncomplet: { actif: false } }

  it('ADR lié à deux initiatives : le lien qui exige la revue décide du porteur et de l\'alerte', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ id: 'INI-001', porteur: 'm.martin' }),
      objets.initiative({ id: 'INI-002', porteur: 'k.leroy' }),
      objets.revue(),
      objets.adr({
        liens: [
          { type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null },
          { type: 'decide_pour', cible: 'INI-002', bloquant: false, requisAvant: 'REV-2026-12' },
        ],
      }),
    )
    await m.parametrage.ecrireReglages(reglages({ ...sans, domaineMail: 'client.fr', adrAvantRevue: { actif: true, delaiJours: 7, destinataires: ['porteur'] } }) as never)
    await lancer(m)
    expect(mailA(m, 'k.leroy@client.fr')).toHaveLength(1)
    expect(mailA(m, 'm.martin@client.fr')).toHaveLength(0)
  })

  it('un ADR déjà tranché ne déclenche ni « revue proche » ni « dossier incomplet »', async () => {
    const m = monde()
    await dossier(m, { statut: 'acceptee' }, { completude: 0 })
    await m.parametrage.ecrireReglages(reglages({ adrAvantRevue: { actif: false }, revueProche: { actif: true, delaiJours: 4, destinataires: ['decideur'] }, dossierIncomplet: { actif: true, delaiJours: 5, seuil: 7, destinataires: ['porteur'] } }) as never)
    expect((await lancer(m)).alertes).toBe(1) // la revue elle-même, mais personne n'est alerté pour l'ADR tranché
    expect(mailA(m, 'dsi@client.fr')).toHaveLength(0)
    expect(mailA(m, 'm.martin@client.fr')).toHaveLength(0)
  })

  it('bornes : J-X exact alerte, J-X-1 non ; revue passée ou close sans alerte ; initiative close ignorée', async () => {
    const m = monde()
    await dossier(m, {}, { completude: 0 })
    await m.parametrage.ecrireReglages(reglages({ ...sans, adrAvantRevue: { actif: true, delaiJours: 4, destinataires: ['decideur'] } }) as never)
    expect((await lancer(m)).alertes).toBe(1)
    await m.parametrage.ecrireReglages(reglages({ ...sans, adrAvantRevue: { actif: true, delaiJours: 3, destinataires: ['decideur'] } }) as never)
    expect((await lancer(m)).alertes).toBe(0)
    const passee = monde()
    await dossier(passee)
    await passee.poser(objets.revue({ date: '2026-11-20', membres: ['k.leroy'] }))
    expect((await lancer(passee)).alertes).toBe(0)
    const close = monde()
    await dossier(close)
    await close.poser(objets.revue({ statut: 'close', membres: ['k.leroy'] }))
    expect((await lancer(close)).alertes).toBe(0)
    const fermee = monde()
    await dossier(fermee, {}, { completude: 0, statut: 'abandonnee' })
    await fermee.parametrage.ecrireReglages(reglages({ adrAvantRevue: { actif: false }, revueProche: { actif: false } }) as never)
    expect((await lancer(fermee)).alertes).toBe(0)
  })

  it('ADR seulement inscrit (sans requis avant) : pas d\'alerte « ADR attendu »', async () => {
    const m = monde()
    await dossier(m, { liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: null }, { type: 'inscrit_a', cible: 'REV-2026-12', ordre: 1 }] })
    await m.parametrage.ecrireReglages(reglages(sans) as never)
    expect((await lancer(m)).alertes).toBe(0)
  })

  it('mode hebdomadaire sans résumé activé : traité comme immédiat', async () => {
    const m = monde()
    await dossier(m)
    await m.parametrage.ecrirePreference('m.martin', { alertes: true, mode: 'hebdomadaire' })
    await lancer(m)
    expect(mailA(m, 'm.martin@client.fr')).toHaveLength(1)
  })

  it('adresse refusée : comptée, marquée (pas de rejeu infini), les autres destinataires continuent', async () => {
    const m = monde()
    await dossier(m)
    const envoyer = m.notification.envoyer.bind(m.notification)
    m.notification.envoyer = async (mail) => (mail.destinataire === 'dsi@client.fr' ? { ok: false, erreur: { code: 'notification_refusee' } } : envoyer(mail))
    const premier = await lancer(m)
    expect(premier.echecs).toBe(1)
    expect(premier.interrompu).toBe(false)
    expect(mailA(m, 'm.martin@client.fr')).toHaveLength(1)
    expect((await lancer(m)).echecs).toBe(0)
  })

  it('adresse issue d\'un identifiant : refuse « a..b », accepte une adresse déjà complète', async () => {
    const m = monde()
    await m.poser(objets.initiative({ porteur: 'a..b' }), objets.revue(), objets.adr({ decideur: 'd.dsi@client.fr', liens: [{ type: 'decide_pour', cible: 'INI-001', bloquant: false, requisAvant: 'REV-2026-12' }] }))
    await m.parametrage.ecrireReglages(reglages({ domaineMail: 'client.fr', revueProche: { actif: false }, dossierIncomplet: { actif: false } }) as never)
    const bilan = await lancer(m)
    expect(bilan.sansAdresse).toContain('a..b')
    expect(mailA(m, 'd.dsi@client.fr')).toHaveLength(1)
  })

  it('passages simultanés : chaque mail ne part qu\'une fois', async () => {
    const m = monde()
    await dossier(m)
    await Promise.all([lancer(m), lancer(m), lancer(m)])
    const parDest = new Map<string, number>()
    for (const x of m.notification.envoyes) parDest.set(x.destinataire, (parDest.get(x.destinataire) ?? 0) + 1)
    expect([...parDest.values()].every((n) => n === 1)).toBe(true)
  })

  it('journal d\'envoi qui ne se marque plus : le mail n\'est pas renvoyé en boucle, le passage s\'arrête', async () => {
    const m = monde()
    await dossier(m)
    m.envois.marquer = async () => { throw new Error('ENOSPC') }
    const premier = await lancer(m)
    expect(premier.interrompu).toBe(true)
    const avant = m.notification.envoyes.length
    await lancer(m)
    expect(m.notification.envoyes.length).toBeLessThanOrEqual(avant + 1)
  })

  it('journal illisible : erreur explicite, aucun envoi', async () => {
    const m = monde()
    await dossier(m)
    m.envois.dejaEnvoyees = async () => { throw new Error('JSON') }
    const r = await envoyerAlertes(m.deps)()
    expect(r).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'journal_envois_illisible' } })
    expect(m.notification.envoyes).toHaveLength(0)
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
