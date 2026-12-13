import { reactive } from 'vue'

/**
 * SIMULÉ EN MAQUETTE (fiche d'adéquation, UX-E19) : ce que le serveur ne porte pas encore. Aucune règle ici ne remplace le serveur ; la LLD serveur décrit la cible.
 * Simulé : verdicts d'architecture en trois niveaux portés par l'application (règle → famille → note globale, forçable à chaque niveau), avis général par onglet,
 * date et auteur de la dernière mise à jour par onglet, schémas C1 et C2 portés par l'application. L'état vit dans la page, il disparaît au rechargement.
 */
export type Niveau = 'conforme' | 'moyen' | 'non_conforme' | 'na'
export type Volet = 'fonctionnelle' | 'technique'
export type Forcage = { niveau: Niveau; motif: string }
export type EtatTechnique = {
  verdicts: Record<string, Niveau | null>
  familles: Record<string, Forcage | null>
  globale: Forcage | null
}
export type SchemaEtat = { valide: string | null; contradictions: { cle: string; texte: string; tranchee: boolean }[] }
export type EtatAdequation = {
  schema: SchemaEtat
  avis: Record<Volet, string>
  maj: Record<Volet, { le: string; par: string } | null>
  technique: EtatTechnique
}

export const FAMILLES = ['securite', 'integration', 'donnees', 'build', 'code', 'saas'] as const
/** Règles d'architecture par famille (fictives). */
export const REGLES: Readonly<Record<string, readonly { id: string; libelle: string }[]>> = {
  securite: [
    { id: 'REG-011', libelle: 'Authentification par l\'annuaire d\'entreprise' },
    { id: 'REG-012', libelle: 'Chiffrement des échanges' },
    { id: 'REG-013', libelle: 'Gestion des secrets' },
    { id: 'REG-014', libelle: 'Journalisation des accès' },
  ],
  integration: [
    { id: 'REG-021', libelle: 'Échanges par le bus d\'intégration' },
    { id: 'REG-022', libelle: 'API documentées et versionnées' },
    { id: 'REG-023', libelle: 'Pas de lien direct de base à base' },
    { id: 'REG-024', libelle: 'Supervision des flux' },
  ],
  donnees: [
    { id: 'REG-031', libelle: 'Référentiel de données maître' },
    { id: 'REG-032', libelle: 'Classification des données' },
    { id: 'REG-033', libelle: 'Durée de conservation définie' },
  ],
  build: [
    { id: 'REG-041', libelle: 'Chaîne de build industrialisée' },
    { id: 'REG-042', libelle: 'Tests automatisés' },
  ],
  code: [{ id: 'REG-051', libelle: 'Standards de code partagés' }],
  saas: [],
}

export const POINTS: Readonly<Record<Exclude<Niveau, 'na'>, number>> = { conforme: 5, moyen: 3, non_conforme: 1 }
/** Moyenne arrondie (demi vers le haut) : 4-5 conforme, 3 moyennement, 1-2 non conforme (LLD UX-E19 § 2.2). */
const depuisMoyenne = (m: number): Exclude<Niveau, 'na'> => { const r = Math.round(m); return r >= 4 ? 'conforme' : r === 3 ? 'moyen' : 'non_conforme' }

export type LigneFamille = {
  famille: string
  notees: number
  total: number
  /** Niveau issu des règles, `null` sans règle notée. */
  calcule: Niveau | null
  /** Niveau qui compte : le forçage, sinon le calcul. */
  niveau: Niveau | null
  force: Forcage | null
}

export const ligneFamille = (e: EtatTechnique, famille: string): LigneFamille => {
  const regles = REGLES[famille] ?? []
  const notes = regles.map((r) => e.verdicts[r.id] ?? null).filter((v): v is Niveau => v !== null)
  const comptees = notes.filter((v): v is Exclude<Niveau, 'na'> => v !== 'na')
  const calcule: Niveau | null = comptees.length > 0 ? depuisMoyenne(comptees.reduce((s, v) => s + POINTS[v], 0) / comptees.length) : notes.length > 0 ? 'na' : null
  const force = e.familles[famille] ?? null
  return { famille, notees: notes.length, total: regles.length, calcule, niveau: force?.niveau ?? calcule, force }
}

export const lignesFamilles = (e: EtatTechnique): LigneFamille[] => FAMILLES.map((f) => ligneFamille(e, f))

export type Globale = { note: number | null; calculee: number | null; force: Forcage | null; familles: number[] }
export const noteGlobale = (e: EtatTechnique): Globale => {
  const points = lignesFamilles(e).map((l) => l.niveau).filter((n): n is Exclude<Niveau, 'na'> => n !== null && n !== 'na').map((n) => POINTS[n])
  const calculee = points.length === 0 ? null : Math.round(points.reduce((s, p) => s + p, 0) / points.length)
  const force = e.globale
  const note = force === null ? calculee : force.niveau === 'na' ? null : POINTS[force.niveau]
  return { note, calculee, force, familles: points }
}

/** Libellé d'un niveau : la clé de traduction `adequation.niveau.*`. */
export const cleNiveau = (n: Niveau): string => `adequation.niveau.${n}`

const copie = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T
export const techniqueVide = (): EtatTechnique => ({ verdicts: {}, familles: {}, globale: null })

/** État initial d'une application : APP-006 est la fiche des maquettes validées, les autres partent sans verdict ni avis. */
const initial = (id: string): EtatAdequation => {
  if (id !== 'APP-006') return { schema: { valide: null, contradictions: [] }, avis: { fonctionnelle: '', technique: '' }, maj: { fonctionnelle: null, technique: null }, technique: techniqueVide() }
  return {
    schema: { valide: null, contradictions: [{ cle: 'c1', texte: 'Le flux vers le PACS est un échange par fichier dans la documentation, une API dans l\'architecture cible.', tranchee: false }] },
    avis: {
      fonctionnelle: 'Les métiers sont globalement satisfaits ; le module de traçabilité reste à compléter, d\'où une complétude partielle.',
      technique: 'Socle hors support et dette forte : une migration du serveur est à planifier avant toute évolution. Les écarts de sécurité (chiffrement, gestion des secrets) doivent être traités dans le même lot. La stabilité n\'a pas pu être évaluée faute de données d\'incidents.',
    },
    maj: { fonctionnelle: { le: '2026-11-03', par: 'C. Morel' }, technique: { le: '2026-10-20', par: 'A. Besson' } },
    technique: {
      verdicts: {
        'REG-011': 'conforme', 'REG-012': 'moyen', 'REG-013': 'moyen', 'REG-014': 'non_conforme',
        'REG-021': 'conforme', 'REG-022': 'conforme', 'REG-023': 'conforme',
        'REG-031': 'moyen', 'REG-032': 'moyen',
      },
      familles: {
        donnees: { niveau: 'non_conforme', motif: 'Rétention non maîtrisée sur les exports du laboratoire' },
        build: { niveau: 'moyen', motif: '' },
        saas: { niveau: 'na', motif: '' },
      },
      globale: null,
    },
  }
}

const magasin = reactive<Record<string, EtatAdequation>>({})
/** L'état simulé d'une application (créé à la première lecture). */
export const etatAdequation = (id: string): EtatAdequation => {
  magasin[id] ??= initial(id)
  return magasin[id]
}
/** Remplace l'état d'une application (enregistrement) ; renvoie une copie profonde pour le brouillon. */
export const ecrireAdequation = (id: string, e: EtatAdequation): void => { magasin[id] = copie(e) }
export const copieAdequation = (id: string): EtatAdequation => copie(etatAdequation(id))

/** Schémas C1 et C2 simulés d'une application : trois blocs en ligne (C1), puis les conteneurs de l'application (C2). */
export type SchemaSimule = { niveau: 'c1' | 'c2'; boites: { cle: string; titre: string; sous?: string; central?: boolean }[] }
export const schemasApplication = (id: string, titre: string): SchemaSimule[] => [
  { niveau: 'c1', boites: [{ cle: 'u', titre: `Utilisateurs de ${titre.toLowerCase()}` }, { cle: 'a', titre, sous: id, central: true }, { cle: 's', titre: 'PACS imagerie' }] },
  { niveau: 'c2', boites: [{ cle: 'w', titre: 'Interface web', sous: 'conteneur' }, { cle: 'a', titre: 'Serveur applicatif', sous: id, central: true }, { cle: 'b', titre: 'Base de données', sous: 'conteneur' }] },
]
