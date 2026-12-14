import { ok, err, type Result } from '@cadre/domaine'
import type { Assistant, DemandeAssistant, DiapositiveLue, ErreurAssistant, ErreurRendu, ReponseAssistant } from '@cadre/application'

/**
 * Lecture SIMULÉE d'une image ou d'une diapositive (UX-E22 § 2.9, « Importer une image ou une diapo »).
 *
 * Exception signalée : la maquette n'a ni assistant ni service de rendu Python. Pour que l'import marche quand même, la route
 * `rebuild-from-file` (et elle seule) tourne sur le VRAI code de l'API et de l'application avec cet assistant et cette lecture de diapositive :
 * le droit, le niveau, l'initiative, la taille, la signature du fichier, la revalidation du contenu, les positions et le rapprochement par le nom
 * sont ceux du serveur. Seules deux choses sont simulées : la lecture du fichier (la même réponse, quel que soit le fichier) et la sortie du modèle
 * (un schéma fixe, dont les noms sont ceux du référentiel de la maquette pour que le rapprochement joue). L'explication le dit.
 */
const BOITES = [
  { cle: 'distributeur', nom: 'Distributeur', type: 'personne', description: 'Passe ses commandes', technologies: '', position: { x: 40, y: 100 } },
  { cle: 'portail_web', nom: 'Portail distributeurs', type: 'application', description: 'Interface distributeurs', technologies: '', position: { x: 330, y: 40 } },
  { cle: 'api_commandes', nom: 'API Commandes', type: 'composant', description: 'Règles de commande', technologies: '', position: { x: 330, y: 300 } },
  { cle: 'base_portail', nom: 'Base portail', type: 'base', description: '', technologies: 'PostgreSQL', position: { x: 330, y: 520 } },
  { cle: 'facturation', nom: 'Facturation clients', type: 'externe', description: 'Facturation, stocks', technologies: '', position: { x: 790, y: 80 } },
  { cle: 'crm', nom: 'CRM ventes', type: 'externe', description: 'Fiches distributeurs', technologies: '', position: { x: 790, y: 330 } },
  { cle: 'outil_suivi', nom: 'Outil de suivi', type: 'externe', description: 'à rapprocher', technologies: '', position: { x: 790, y: 560 } },
]
const FLUX = [
  { de: 'distributeur', vers: 'portail_web', libelle: 'Commande', technologie: 'HTTPS', mode: null },
  { de: 'portail_web', vers: 'api_commandes', libelle: 'Appelle', technologie: 'REST / JSON', mode: 'api_synchrone' },
  { de: 'api_commandes', vers: 'facturation', libelle: 'Transmet', technologie: 'Kafka', mode: 'evenement' },
  { de: 'api_commandes', vers: 'crm', libelle: 'Lit les fiches', technologie: 'REST / JSON', mode: 'api_synchrone' },
  { de: 'api_commandes', vers: 'base_portail', libelle: 'Lit et écrit', technologie: 'JDBC', mode: 'utilisation' },
  { de: 'api_commandes', vers: 'outil_suivi', libelle: 'Notifie le suivi', technologie: '', mode: 'evenement' },
]
const explication = (image: boolean): string =>
  `Réponse simulée de la maquette : aucun assistant n'est appelé, le fichier n'est pas lu. ${image ? 'Image lue, positions estimées.' : 'Formes reliées de la diapositive reprises avec leur position. Les couleurs des flux sont devenues des modes d\'échange.'}`

export class AssistantImportSimule implements Assistant {
  readonly actif = true
  async completer(demande: DemandeAssistant): Promise<Result<ReponseAssistant, ErreurAssistant>> {
    if (demande.usage !== 'schema_depuis_image') return err({ code: 'assistant_indisponible' })
    const contenu = JSON.stringify({ boites: BOITES, flux: FLUX, marques: [], explication: explication((demande.images ?? []).length > 0) })
    return ok({ contenu, modele: 'maquette-simulee', versionPrompt: '2', jetonsEntree: 0, jetonsSortie: 0 })
  }
}

/** Diapositive 3 d'un pptx fictif de 12 diapositives : sept formes reliées (les mêmes que la sortie simulée, à l'échelle d'une diapositive 16/9). */
const DIAPOSITIVE: DiapositiveLue = {
  largeur: 12_192_000, hauteur: 6_858_000, nombreDiapositives: 12,
  formes: BOITES.map((b, i) => ({ id: i + 2, texte: b.nom, forme: 'rectangle', x: 500_000 + b.position.x * 9000, y: 500_000 + b.position.y * 7000, l: 1_700_000, h: 640_000 })),
  connecteurs: FLUX.map((f) => ({ depart: BOITES.findIndex((b) => b.cle === f.de) + 2, arrivee: BOITES.findIndex((b) => b.cle === f.vers) + 2, texte: f.libelle, sens: 'avant' as const, liaisonDepart: 'accroche' as const, liaisonArrivee: 'accroche' as const, texteVoisin: '' })),
  images: [],
}
export const lireDiapositiveSimulee = async (d: { readonly pptx: Uint8Array; readonly diapositive: number }): Promise<Result<DiapositiveLue, ErreurRendu>> =>
  d.diapositive > DIAPOSITIVE.nombreDiapositives ? err({ code: 'rendu_refuse', raison: 'diapositive_inconnue' }) : ok(DIAPOSITIVE)
