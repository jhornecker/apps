import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Ce que les seeds ne portent pas et que les écrans Budget et Arbitrage montrent : le chiffrage des initiatives sur l'exercice 2027 (sous-enveloppes, run,
 * démarrage), la campagne annuelle ouverte avec des initiatives retenues, un cliché pris en séance et des annotations d'arbitrage. Rejoué à
 * l'initialisation par les vraies commandes du back (mêmes validations), jamais écrit à la main dans les données.
 */
type Routeur = ReturnType<typeof creerRouteur>

const EXERCICE = 'EXE-2027'
const CAMPAGNE = 'EXE-2027-A'

export const jouerScenarioBudget = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const commande = async (nom: string, corps: unknown): Promise<unknown> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, architecte)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_budget: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
    return r.corps
  }
  const jour = (iso: string): void => horloge.regler(`${iso}T09:00:00.000Z`)
  const chiffrer = async (id: string, sousEnveloppes: { libelle: string; montant: number; nature: 'capex' | 'opex'; source: 'interne' | 'externe' }[]): Promise<void> => {
    await commande('definirSousEnveloppes', { id, exercice: EXERCICE, sousEnveloppes })
  }

  // Chiffrage des initiatives du Digital, de la Finance et du Socle
  jour('2026-11-23')
  await chiffrer('INI-001', [
    { libelle: 'Développement du portail', montant: 420000, nature: 'capex', source: 'interne' },
    { libelle: 'Intégrateur', montant: 180000, nature: 'capex', source: 'externe' },
    { libelle: 'Recette et conduite du changement', montant: 60000, nature: 'opex', source: 'interne' },
  ])
  await chiffrer('INI-004', [
    { libelle: 'Raccordement plateforme agréée', montant: 240000, nature: 'capex', source: 'externe' },
    { libelle: 'Adaptation de la comptabilité', montant: 160000, nature: 'capex', source: 'interne' },
  ])
  await chiffrer('INI-002', [
    { libelle: 'Sélection et cadrage', montant: 300000, nature: 'opex', source: 'externe' },
    { libelle: 'Reprise des données', montant: 700000, nature: 'capex', source: 'interne' },
  ])
  await chiffrer('INI-003', [{ libelle: 'Plateforme d\'événements', montant: 350000, nature: 'capex', source: 'interne' }])
  await commande('definirRunInitiative', { id: 'INI-001', exercice: EXERCICE, run: { annuel: 90000, debut: 'livraison', nature: 'hebergement' } })
  await commande('definirRunInitiative', { id: 'INI-004', exercice: EXERCICE, run: { annuel: 60000, debut: 'livraison', nature: 'licences' } })
  await commande('definirRunInitiative', { id: 'INI-002', exercice: EXERCICE, run: { annuel: -150000, debut: 'livraison', nature: 'licences' } })

  // Enveloppe fixée par portefeuille pour la campagne, que l'écart avec le coût des équipes compare ; Data et Socle n'en fixent pas
  const lu = (await routeur.appeler('GET', `/budget/fiscal-years/${EXERCICE}`, undefined, architecte))?.corps as { empreinte: string } | undefined
  if (lu === undefined) throw new Error('scenario_maquette_budget: exercice introuvable')
  await commande('definirParametresPortefeuilleExercice', { id: EXERCICE, portefeuille: 'digital', empreinte: lu.empreinte, enveloppe: 700000 })
  const lu2 = (await routeur.appeler('GET', `/budget/fiscal-years/${EXERCICE}`, undefined, architecte))?.corps as { empreinte: string }
  await commande('definirParametresPortefeuilleExercice', { id: EXERCICE, portefeuille: 'finance', empreinte: lu2.empreinte, enveloppe: 600000 })

  // Budget ventilé en CAPEX et OPEX (UX-E04-F21) : l'option est activée sur l'exercice ouvert, l'enveloppe globale et celles de Digital et de Finance se saisissent
  // en lignes (les totaux, 7 200, 700 et 600 k€, ne changent pas : aucun autre chiffre ne bouge). Data et Socle gardent leur total seul.
  await commande('definirParametresExercice', {
    id: EXERCICE, ventilation: true,
    enveloppeLignes: [
      { libelle: 'Projets d\'investissement', nature: 'capex', montant: 2000000 },
      { libelle: 'Évolutions applicatives', nature: 'capex', montant: 400000 },
      { libelle: 'Fonctionnement et licences', nature: 'opex', montant: 4800000 },
    ],
  })
  await commande('definirParametresPortefeuilleExercice', {
    id: EXERCICE, portefeuille: 'digital',
    enveloppeLignes: [{ libelle: 'Portail et plateformes', nature: 'capex', montant: 520000 }, { libelle: 'Exploitation', nature: 'opex', montant: 180000 }],
  })
  await commande('definirParametresPortefeuilleExercice', {
    id: EXERCICE, portefeuille: 'finance',
    enveloppeLignes: [{ libelle: 'Raccordement et comptabilité', nature: 'capex', montant: 450000 }, { libelle: 'Licences', nature: 'opex', montant: 150000 }],
  })

  // Campagne annuelle : ouverte pour tous les portefeuilles, initiatives retenues
  jour('2026-11-24')
  await commande('ouvrirCampagne', { exercice: EXERCICE, nature: 'annuelle' })
  // Une campagne de période, pour que le premier écran de l'exercice montre plusieurs campagnes
  await commande('ouvrirCampagne', { exercice: EXERCICE, nature: 'periode', debut: 1, dureeTrimestres: 1, portefeuilles: ['digital', 'finance'] })
  // Signal d'atterrissage : INI-006 (référentiel client) est retenue et démarre au dernier trimestre. Le Digital reste dans son enveloppe (699 k€ sur 700 k€),
  // mais à consommation identique le dernier trimestre dépasse sa part et le portefeuille atterrit au-dessus (jeu de données, pas de logique simulée).
  await chiffrer('INI-006', [{ libelle: 'Dédoublonnage et référentiel client', montant: 6000, nature: 'opex', source: 'interne' }])
  await commande('definirDemarrage', { id: 'INI-006', demarrage: '2027-T4', dureeTrimestres: 1 })
  for (const id of ['INI-001', 'INI-004', 'INI-003', 'INI-006']) await commande('retenirDansCampagne', { id, campagne: CAMPAGNE })
  jour('2026-11-25')
  await commande('definirAnnotationArbitrage', { id: 'INI-001', exercice: EXERCICE, annotation: 'Démarrage conditionné à la livraison de la plateforme d\'événements.' })
  await commande('definirAnnotationArbitrage', { id: 'INI-004', exercice: EXERCICE, annotation: 'Échéance réglementaire : non négociable.' })

  // La campagne de T1 est close : le premier écran de l'exercice montre aussi l'état « clôturée »
  await commande('cloturerCampagne', { campagne: `${EXERCICE}-T1`, titre: 'Clôture de la campagne T1 2027' })

  // T2 ouverte : l'annuelle peut y planifier une initiative (menu des statuts de la pastille)
  await commande('ouvrirCampagne', { exercice: EXERCICE, nature: 'periode', debut: 2, dureeTrimestres: 1, portefeuilles: ['digital', 'finance'] })

  // Cliché de la trajectoire avant le comité DSI
  jour('2026-11-26')
  await commande('prendreSnapshot', { exercice: EXERCICE, nom: 'Avant le comité DSI de décembre' })
}
