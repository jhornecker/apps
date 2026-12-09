/**
 * Jeu fictif du mode maquette : repris de `seeds/referentiel/parametrage/portefeuilles.yaml` (Distrinova, données fictives).
 * L'état vit en mémoire dans le navigateur ; `reinitialiser` le remet à ce jeu.
 */
export type PortefeuilleMaquette = { code: string; libelle: string; proprietaire: string | null; instance: string | null; plafondP1: number | null }

export const ORIGINES = ['metier', 'architecture', 'technique', 'modernisation', 'reglementaire'] as const

export const PORTEFEUILLES_INITIAUX: readonly PortefeuilleMaquette[] = [
  { code: 'digital', libelle: 'Digital', proprietaire: 'Directrice du digital', instance: 'INS-01', plafondP1: 5 },
  { code: 'finance', libelle: 'Finance', proprietaire: 'Directeur financier', instance: 'INS-02', plafondP1: 3 },
  { code: 'socle', libelle: 'Socle technique', proprietaire: 'DSI', instance: 'INS-03', plafondP1: 4 },
  { code: 'data', libelle: 'Data', proprietaire: 'Directeur de la donnée', instance: null, plafondP1: 3 },
]

/** Instances connues du jeu, pour résoudre `instanceLien` comme le fait le serveur. */
export const INSTANCES: Readonly<Record<string, string>> = {
  'INS-01': 'Comité portefeuille Digital',
  'INS-02': 'Comité portefeuille Finance',
  'INS-03': 'Comité DSI',
}

export const UTILISATEUR_MAQUETTE = { nom: 'Architecte (maquette)', roles: ['architecte'] } as const
