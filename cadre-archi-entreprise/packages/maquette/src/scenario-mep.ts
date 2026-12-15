import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'
import { designeeMaquette } from './donnees-utilisateurs.ts'

/**
 * Mises en production et comité de mise en production (UX-E16) : ce que les seeds ne portent pas. Trois séances du comité, les documents de gouvernance
 * de trois initiatives, six releases et leurs décisions, dont un rejet qui laisse une non-conformité bloquante sur INI-001 (les écrans validés le montrent).
 * Rejoué à l'initialisation par les **vraies commandes** du back (mêmes droits, mêmes règles, mêmes non-conformités), jamais écrit à la main : seul le
 * responsable de la production décide, l'architecte inscrit. L'horloge est réglée au jour de chaque geste pour que les dates de décision soient celles des séances.
 */
type Routeur = ReturnType<typeof creerRouteur>

const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
const production = { utilisateur: () => ({ id: 'p.lambert', roles: ['responsable_production'] as const }) }
const LIEN = (type: string, ini: string): string => `https://confluence.exemple.fr/pages/${type}-${ini.toLowerCase()}`

export const jouerScenarioMep = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const appeler = async (identite: typeof architecte | typeof production, nom: string, corps: unknown): Promise<unknown> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, identite)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_mep: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  const jour = (iso: string): void => horloge.regler(`${iso}T09:00:00.000Z`)
  const membres = ['a.durand', 'p.lambert', 'c.bernard'].map(designeeMaquette)
  const seance = async (date: string, titre: string): Promise<string> => ((await appeler(architecte, 'planifierRevue', { typeInstance: 'comite_mep', date, dureeMin: 60, membres, titre })) as { id: string }).id
  const document = (initiative: string, type: string, libelle: string, url = LIEN(type, initiative)): Promise<unknown> => appeler(architecte, 'definirDocumentGouvernance', { initiative, type, url, libelle })
  const release = (initiative: string, version: string, prevue: string, lot: string | null, reelle: string | null = null): Promise<unknown> =>
    appeler(architecte, 'ajouterRelease', { initiative, version, prevue, reelle, ...(lot === null ? {} : { lot }) })

  jour('2026-11-26')
  const janvier = await seance('2027-01-12', 'Comité de mise en production de janvier')
  const mars = await seance('2027-03-02', 'Comité de mise en production de mars')
  await seance('2027-04-13', 'Comité de mise en production d\'avril')

  // Documents de gouvernance : INI-004 et INI-006 complets ; INI-001 a fourni le HLD et le formulaire de sécurité, pas encore celui de conformité.
  jour('2026-12-03')
  await document('INI-001', 'hld', 'HLD-Portail-distributeurs-v0.9', 'https://confluence.exemple.fr/pages/hld-portail-distributeurs')
  jour('2026-12-04')
  await document('INI-001', 'securite', 'Formulaire-securite-INI-001', 'https://confluence.exemple.fr/pages/formulaire-securite-ini-001')
  jour('2026-12-05')
  for (const ini of ['INI-004', 'INI-006']) for (const type of ['hld', 'securite', 'conformite']) await document(ini, type, `${type}-${ini}`)

  // Janvier : la v1.0 du portail est validée (le formulaire de conformité était alors fourni ; il est retiré ensuite, voir plus bas).
  jour('2026-12-06')
  await document('INI-001', 'conformite', 'Formulaire-conformite-INI-001')
  await release('INI-001', 'v1.0', '2027-01-26', 'INI-001-L1', '2027-01-26')
  await release('INI-001', 'v1.1', '2027-03-16', 'INI-001-L1')
  await release('INI-001', 'v2.0', '2027-06-15', null)
  await release('INI-004', 'v3.2', '2027-03-18', 'INI-004-L1')
  await release('INI-004', 'v3.3', '2027-03-30', 'INI-004-L1')
  await release('INI-006', 'v1.0', '2027-03-25', null)
  await appeler(architecte, 'inscrireRelease', { release: 'INI-001-R1', seance: janvier })
  jour('2027-01-12')
  await appeler(production, 'deciderRelease', { release: 'INI-001-R1', seance: janvier, decision: 'validee' })

  // Mars : trois décisions (validée, rejetée avec une non-conformité bloquante, reportée) et une release restée à valider.
  jour('2027-01-20')
  for (const r of ['INI-001-R2', 'INI-004-R1', 'INI-004-R2', 'INI-006-R1']) await appeler(architecte, 'inscrireRelease', { release: r, seance: mars })
  jour('2027-03-02')
  await appeler(production, 'deciderRelease', { release: 'INI-004-R1', seance: mars, decision: 'validee' })
  await appeler(production, 'deciderRelease', { release: 'INI-006-R1', seance: mars, decision: 'reportee' })
  await appeler(production, 'deciderRelease', {
    release: 'INI-001-R2', seance: mars, decision: 'rejetee',
    nc: { intitule: 'Formulaire de conformité RGPD absent', description: 'Le formulaire de conformité (RGPD, etc.) n\'a pas été fourni au comité : le traitement des données des distributeurs n\'est pas documenté.', bloquante: true },
  })
  // Le formulaire de conformité du portail est retiré (le rejet portait sur lui) : l'écran montre un document manquant et la non-conformité bloquante.
  jour('2027-03-03')
  await appeler(architecte, 'definirDocumentGouvernance', { initiative: 'INI-001', type: 'conformite', url: null })
  horloge.regler('2026-11-29T10:00:00.000Z')
}
