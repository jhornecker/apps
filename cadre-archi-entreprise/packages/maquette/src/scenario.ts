import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Ce que les seeds ne portent pas et que les onglets d'une application montrent : critères et notes retenues, commentaires, documents, modifications
 * datées. Rejoué à l'initialisation par les vraies commandes du back (mêmes validations), jamais écrit à la main dans les données.
 */
type Routeur = ReturnType<typeof creerRouteur>

const base64 = (texte: string): string => btoa(String.fromCharCode(...new TextEncoder().encode(texte)))

export const jouerScenario = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const identite = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  const commande = async (nom: string, corps: unknown): Promise<void> => {
    const r = await routeur.appeler('POST', `/commandes/${nom}`, corps, identite)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette: ${nom} ${JSON.stringify(corps)} -> ${JSON.stringify(r?.corps)}`)
  }
  const jour = (iso: string): void => horloge.regler(`${iso}T09:00:00.000Z`)

  jour('2026-11-03')
  await commande('mettreAJourApplication', { id: 'APP-001', version: '9.1' })
  // APP-010 : la fiche des maquettes de l'adéquation (UX-E19) : critères fonctionnels et dette renseignés, 850 utilisateurs
  // Responsables désignés par leur identifiant d'annuaire : la fiche affiche leur nom, pas l'identifiant.
  await commande('mettreAJourApplication', { id: 'APP-010', responsableMetier: { annuaire: 'u-sophie' }, responsableIt: { annuaire: 'u-thomas' } })
  await commande('mettreAJourApplication', { id: 'APP-002', responsableMetier: { annuaire: 'u-lea' }, responsableIt: { annuaire: 'u-thomas' } })
  // La technologie de la fiche (Java) est liée : « Fin de support » de l'onglet technique et « Technologies » des caractéristiques disent la même chose.
  await commande('gererLien', { id: 'APP-010', action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-003', versions: ['11'] } })
  // Les deux onglets sont écrits comme sur l'écran (avis général obligatoire, verdicts à trois niveaux, graphe validé) : la mise à jour porte sa date et son auteur.
  await commande('noterAdequationFonctionnelle', {
    id: 'APP-010',
    avis: 'Les besoins de gestion documentaire sont couverts ; la recherche plein texte reste limitée.',
    criteres: { completude: 'partielle', satisfaction: 'bonne' },
    nombreUtilisateurs: 850,
  })
  await commande('noterAdequationTechnique', {
    id: 'APP-010',
    avis: 'Application hors support : la migration est à planifier avant toute évolution. Le point à corriger est la lecture directe dans la base de l\'ERP.',
    criteres: { dette: 'forte' },
    verdicts: [
      { regle: 'REG-DON-01', niveau: 'conforme' },
      { regle: 'REG-DON-02', niveau: 'moyennement_conforme', explication: 'Durée de conservation déclarée, purge non automatisée.' },
      { regle: 'REG-INT-01', niveau: 'non_conforme', explication: 'Le module d\'archivage lit les pièces comptables directement dans la base de l\'ERP.' },
      { regle: 'REG-INT-02', niveau: 'moyennement_conforme', explication: 'Description OpenAPI partielle.' },
      { regle: 'REG-SEC-01', niveau: 'conforme' },
      { regle: 'REG-SEC-02', niveau: 'moyennement_conforme', explication: 'Journaux envoyés au SIEM avec un jour de décalage.' },
      { regle: 'REG-SAAS-01', niveau: 'non_applicable', raison: 'Progiciel installé sur site, pas un SaaS.' },
      { regle: 'REG-SAAS-02', niveau: 'non_applicable', raison: 'Progiciel installé sur site, pas un SaaS.' },
    ],
    familles: [{ famille: 'integration', niveau: 'moyennement_conforme', motif: 'Écart accepté en attendant la plateforme d\'échanges.' }],
  })
  await commande('modifierGrapheApplication', {
    id: 'APP-010',
    graphe: {
      elements: [
        { cle: 'archiviste', type: 'acteur', nom: 'Archiviste', confiance: 'haute' },
        { cle: 'ged', type: 'conteneur', nom: 'Module d\'archivage', confiance: 'haute' },
        { cle: 'base', type: 'conteneur', nom: 'Base documentaire', description: 'Java, Oracle', confiance: 'haute' },
        { cle: 'erp', type: 'systeme_externe', nom: 'ERP gestion commerciale', application: 'APP-001', confiance: 'haute' },
      ],
      echanges: [
        { cle: 'e1', de: 'archiviste', vers: 'ged', mode: 'utilisation', libelle: 'Dépose et consulte les pièces', confiance: 'haute' },
        { cle: 'e2', de: 'ged', vers: 'base', mode: 'api_synchrone', libelle: 'SQL', confiance: 'haute' },
        { cle: 'e3', de: 'ged', vers: 'erp', mode: 'batch', libelle: 'Lire les pièces comptables (base directe)', confiance: 'moyenne' },
      ],
      contradictions: [],
    },
  })
  await commande('validerGrapheApplication', { id: 'APP-010' })
  await commande('retenirNotes', { id: 'APP-010', sante: { mode: 'proposee' }, adequation: { mode: 'proposee' } })

  jour('2026-11-10')
  await commande('mettreAJourApplication', { id: 'APP-001', version: '9.2' })
  await commande('renseignerCriteres', { id: 'APP-001', criteres: { dette: 'forte', stabilite: 'moyenne', completude: 'partielle', satisfaction: 'mauvaise', contournements: 'nombreux' }, nombreUtilisateurs: 1400 })
  await commande('retenirNotes', { id: 'APP-001', sante: { mode: 'proposee' }, adequation: { mode: 'proposee' } })
  await commande('ajouterCommentaire', { id: 'APP-001', texte: 'Les distributeurs saisissent encore les commandes à la main : à traiter avant la bascule du portail.' })
  await commande('joindreDocument', { id: 'APP-001', nom: 'Fiche-de-cadrage-ERP.md', contenuBase64: base64('# Fiche de cadrage ERP\n\nDocument fictif de la maquette : périmètre, interfaces et échéances de la migration.\n') })

  jour('2026-11-12')
  await commande('renseignerCriteres', { id: 'APP-002', criteres: { dette: 'moyenne', stabilite: 'bonne', completude: 'complete', satisfaction: 'moyenne', contournements: 'quelques_uns' }, nombreUtilisateurs: 800 })
  await commande('retenirNotes', { id: 'APP-002', sante: { mode: 'proposee' }, adequation: { mode: 'proposee' } })
  await commande('ajouterCommentaire', { id: 'APP-002', texte: 'Écarts connus sur l\'intégration à l\'ERP, voir la note d\'architecture.' })
  await commande('joindreDocument', { id: 'APP-002', nom: 'Cartographie-flux-portail.md', contenuBase64: base64('Cartographie des flux du portail distributeurs (document fictif de la maquette).\n') })
  await commande('mettreAJourApplication', { id: 'APP-002', version: '3.2' })

  jour('2026-11-16')
  await commande('renseignerCriteres', { id: 'APP-003', criteres: { dette: 'faible', stabilite: 'bonne', completude: 'complete', satisfaction: 'bonne', contournements: 'aucun' }, nombreUtilisateurs: 120 })
  await commande('retenirNotes', { id: 'APP-003', sante: { mode: 'proposee' }, adequation: { mode: 'proposee' } })
  await commande('renseignerCriteres', { id: 'APP-004', criteres: { dette: 'moyenne', stabilite: 'moyenne', completude: 'partielle', satisfaction: 'moyenne', contournements: 'quelques_uns' }, nombreUtilisateurs: 2500 })
  await commande('retenirNotes', { id: 'APP-004', sante: { mode: 'forcee', note: 3, motif: 'Socle modernisé en cours, la dette sera résorbée au prochain trimestre.' }, adequation: { mode: 'proposee' } })
  await commande('ajouterCommentaire', { id: 'APP-004', texte: 'Plateforme d\'échanges : trois flux restent à migrer.' })

  jour('2026-11-19')
  await commande('renseignerCriteres', { id: 'APP-005', criteres: { dette: 'moyenne' }, nombreUtilisateurs: 60 })
  await commande('renseignerCriteres', { id: 'APP-007', criteres: { dette: 'faible', stabilite: 'moyenne', completude: 'complete', satisfaction: 'moyenne', contournements: 'aucun' }, nombreUtilisateurs: 350 })
  await commande('retenirNotes', { id: 'APP-007', sante: { mode: 'proposee' }, adequation: { mode: 'forcee', note: 5, motif: 'Usage restreint à la logistique, besoin couvert.' } })
  await commande('renseignerCriteres', { id: 'APP-008', criteres: { dette: 'faible', stabilite: 'bonne', completude: 'complete', satisfaction: 'bonne', contournements: 'aucun' }, nombreUtilisateurs: 40 })
  await commande('retenirNotes', { id: 'APP-008', sante: { mode: 'proposee' }, adequation: { mode: 'proposee' } })
  await commande('renseignerCriteres', { id: 'APP-009', criteres: { dette: 'forte', stabilite: 'mauvaise', completude: 'insuffisante', satisfaction: 'mauvaise', contournements: 'nombreux' }, nombreUtilisateurs: 950 })
  await commande('retenirNotes', { id: 'APP-009', sante: { mode: 'proposee' }, adequation: { mode: 'proposee' } })

  jour('2026-11-29')
}
