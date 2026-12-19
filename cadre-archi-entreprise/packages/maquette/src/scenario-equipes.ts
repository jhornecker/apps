import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'
import type { ReperesRoadmap } from './scenario-roadmap.ts'

/**
 * Ce que les seeds ne portent pas et que les écrans Équipes montrent : le registre des équipes (une à trois par portefeuille avec leurs effectifs, plus deux
 * transverses, Sécurité et Architecture), des initiatives affectées, des lots qui remplacent l'équipe de leur initiative, une charge estimée qui met des équipes en
 * orange (sous 50 % : sous-occupation) et une autre en rouge (plus de 100 % : surcharge) dans la fenêtre 2026-2027. Les anciens textes libres des seeds restent tels quels : « Équipe Portail » et
 * « équipe portail » (INI-001) sont reconnus par leur libellé, « Facturation » (INI-004) reste « non reconnu » et attend son rattachement.
 * Rejoué à l'initialisation par les vraies commandes du back (mêmes validations), jamais écrit à la main dans les données.
 */
type Routeur = ReturnType<typeof creerRouteur>

export const jouerScenarioEquipes = async (routeur: Routeur, horloge: HorlogeMaquette, r: ReperesRoadmap): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const appeler = async (nom: string, corps: unknown): Promise<unknown> => {
    const rep = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (rep === undefined || rep.statut >= 400) throw new Error(`scenario_maquette_equipes: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(rep?.corps)}`)
    return rep.corps
  }
  const equipe = (code: string, libelle: string, portefeuille: string | null, personnes: number, enveloppe: Record<string, unknown> = {}): Promise<unknown> => appeler('creerEquipe', { code, libelle, portefeuille, personnes, ...enveloppe })
  const affecter = (initiative: string, code: string): Promise<unknown> => appeler('affecterEquipeInitiative', { initiative, equipe: code })
  const lot = (id: string, corps: Record<string, unknown>): Promise<unknown> => appeler('modifierLot', { lot: id, ...corps })
  horloge.regler('2026-11-29T09:50:00.000Z')

  // Le registre : un portefeuille a une à trois équipes ; les transverses n'en ont aucun
  // Enveloppe de coût (internes et externes, coût annuel global en euros) et période : facultatives, un portefeuille les a toutes (Digital), un autre
  // une partie (Finance : Facturation n'a pas de coût), les autres aucune. Les trois états du client (rien saisi, entre les deux, tout saisi) cohabitent.
  await equipe('portail', 'Équipe Portail', 'digital', 5, { internes: 3, coutInternes: 270_000, externes: 2, coutExternes: 210_000, debut: '2027-T3' })
  await equipe('paiement', 'Équipe Paiement', 'digital', 3, { internes: 2, coutInternes: 180_000, externes: 1, coutExternes: 120_000, debut: '2027-T1' })
  await equipe('comptabilite', 'Équipe Comptabilité', 'finance', 3, { internes: 2, coutInternes: 150_000, externes: 1, coutExternes: 90_000, debut: '2027-T1' })
  await equipe('facturation', 'Équipe Facturation', 'finance', 4)
  await equipe('plateforme', 'Équipe Plateforme', 'socle', 4)
  await equipe('socle', 'Équipe Socle', 'socle', 3)
  await equipe('data', 'Équipe Data', 'data', 3)
  await equipe('securite', 'Sécurité', null, 1)
  await equipe('architecture', 'Architecture', null, 2)

  // Les initiatives des seeds et du scénario Roadmap reçoivent leur équipe (les lots l'héritent)
  await affecter('INI-001', 'paiement') // ses deux lots portent encore « Équipe Portail » : l'un remplace l'équipe de l'initiative
  await affecter('INI-002', 'socle')
  await affecter('INI-003', 'plateforme')
  await affecter('INI-004', 'comptabilite') // son lot « Facturation » reste un ancien texte non reconnu
  await affecter('INI-006', 'paiement')
  await affecter('INI-007', 'comptabilite')
  await affecter(r.pilotage, 'data')
  await affecter(r.site, 'portail')
  await affecter(r.nuage, 'plateforme')
  await affecter(r.consolidation, 'comptabilite')
  await affecter(r.fournisseurs, 'portail')

  // Des lots qui remplacent l'équipe de leur initiative
  await lot(r.cadrage, { equipe: 'architecture' })
  await lot(r.catalogue, { equipe: 'securite' })
  await lot(r.zone, { equipe: 'securite' })
  await lot(r.bascule, { equipe: 'socle' })

  // Des jours estimés : Data et Sécurité restent neutres à 90 % (2027-T1 et 2027-T2), Architecture passe en rouge sur 2026-T4 (110 %), la Sécurité en rouge sur
  // 2028-T1 et 2028-T2 (150 %, hors fenêtre par défaut) ; les équipes à 1 ETP de charge sur 3 à 5 personnes (Portail, Plateforme, Comptabilité) sont en orange
  await lot(r.cadrage, { chargeJh: 110 })
  await lot(r.catalogue, { chargeJh: 90 })
  await lot(r.indicateurs, { chargeJh: 270 })
  await lot(r.tableaux, { chargeJh: 60 })
  await lot(r.zone, { chargeJh: 150 })
  await lot('INI-003-L1', { chargeJh: 210 }) // Plateforme : 25 % de ses 4 personnes sur 4 trimestres (sous-occupée, orange)
  await lot(r.bascule, { chargeJh: 200 })

  horloge.regler('2026-11-29T09:55:00.000Z')
}
