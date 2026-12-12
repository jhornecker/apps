#!/usr/bin/env node
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { applicationsMemoire } from './annuaire/applications-memoire.ts'
import type { ApplicationsEntra } from './annuaire/applications.ts'
import { annuaireEntra, clientHttpReel } from './annuaire/entra-external-id.ts'
import { annuaireMemoire } from './annuaire/memoire.ts'
import type { Annuaire } from './annuaire/port.ts'
import { construireApp } from './app.ts'
import { ErreurConfig, lireConfig, type Config } from './config.ts'
import { journalFichier } from './journal.ts'
import { fournisseurOidc } from './oidc.ts'
import { listerClients } from './registre.ts'
import { chargerSecretsAws, ErreurSecretsAws, executeurReel, reveillerSpawner } from './spawner.ts'

/** Annuaire du processus : Graph en production, mémoire (avec quelques comptes fictifs par client) en développement. */
const choisirAnnuaire = async (config: Config): Promise<{ annuaire: Annuaire; applications: ApplicationsEntra }> => {
  if (config.entra !== undefined) {
    const a = annuaireEntra(config.entra, clientHttpReel)
    return { annuaire: a, applications: a }
  }
  const a = annuaireMemoire()
  for (const c of await listerClients(config.racine)) {
    const domaine = c.d?.domaines_autorises[0]
    if (c.d === undefined || domaine === undefined) continue
    const app = { appId: c.d.idp.client_id }
    a.semer({ adresse: `paul.leroy@${domaine}`, nom: 'Paul Leroy' }, { ...app, role: 'architecte' })
    a.semer({ adresse: `sophie.martin@${domaine}`, nom: 'Sophie Martin' }, { ...app, role: 'lecteur' })
    a.semer({ adresse: `lea.bernard@${domaine}`, nom: 'Léa Bernard' }) // arrivée par le SSO : sans rôle
  }
  return { annuaire: a, applications: applicationsMemoire(a) }
}

const principal = async (): Promise<void> => {
  let config: Config
  try {
    await chargerSecretsAws(process.env) // hub en Lambda seulement (CADRE_SECRETS_ARN) ; sans effet ailleurs
    config = lireConfig(process.env)
  } catch (e) {
    console.error(e instanceof ErreurConfig ? `Configuration invalide : ${e.message}` : e instanceof ErreurSecretsAws ? e.message : 'Configuration illisible')
    process.exitCode = 1
    return
  }
  const maintenant = (): Date => new Date()
  const fonctionSpawner = process.env['CADRE_HUB_SPAWNER_LAMBDA']?.trim() || undefined
  const { annuaire, applications } = await choisirAnnuaire(config)
  const app = await construireApp({
    config,
    executeur: executeurReel,
    annuaire,
    applications,
    journal: journalFichier(config.racine, maintenant),
    ...(config.oidc !== undefined ? { oidc: fournisseurOidc(config.oidc, `${config.urlPublique.replace(/\/+$/, '')}/connexion/retour`) } : {}),
    maintenant,
    logger: true,
    ...(fonctionSpawner !== undefined ? { reveillerSpawner: () => reveillerSpawner(fonctionSpawner) } : {}),
  })
  // Rappel au démarrage de ce qui a été lu (aucun secret) : registre, connexion des opérateurs, annuaire. Évite un essai sur la mauvaise configuration.
  app.log.info({ racine: config.racine, auth: config.auth, annuaire: config.annuaire, ecoute: `${config.hote}:${String(config.port)}` }, 'Configuration du hub')
  if (config.annuaire === 'memoire') app.log.warn('Annuaire en mémoire : personnes fictives, rien n\'est écrit dans le CIAM.')
  if (config.auth === 'dev') app.log.warn('Mode développement : opérateur fictif, aucune authentification réelle. Jamais en production.')
  const arreter = (): void => {
    void app.close().then(() => process.exit(0))
  }
  process.once('SIGINT', arreter)
  process.once('SIGTERM', arreter)
  await app.listen({ port: config.port, host: config.hote })
}

const estPointDEntree = (): boolean => {
  const lance = process.argv[1]
  if (lance === undefined) return false
  try {
    return realpathSync(lance) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (estPointDEntree()) void principal()
