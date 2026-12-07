import { LecteurClasseurMemoire, type Cellule } from '../src/index.ts'

/** Classeur de collecte fictif (UX-E11) : portefeuille, deux applications, une initiative, un lot ; `extra` surcharge une ligne. */
type Ligne = readonly Cellule[]
const PORTEFEUILLES = ['code', 'libelle', 'proprietaire', 'instance', 'plafondP1']
const APPLICATIONS = ['id', 'titre', 'nature', 'hebergement', 'criticite', 'statut', 'santeTechnique', 'utilisateurs', 'dette', 'stabilite']
const INITIATIVES = ['id', 'titre', 'categorie', 'statut', 'portefeuille', 'origine', 'dureeTrimestres', 'coutBuild', 'runAnnuel', 'valeurMetier', 'urgence', 'reductionRisque', 'effetLevier', 'taille', 'natureValeur', 'valeurAttendue', 'applicationsTouchees', 'applicationsDecommissionnees']
const LOTS = ['initiative', 'titre', 'statut', 'livrables', 'dependDe', 'applications']
const feuille = (nom: string, entetes: readonly string[], ...donnees: Ligne[]) => ({ nom, lignes: [entetes, entetes.map(() => 'libellé'), ...donnees] })
const ligne = (entetes: readonly string[], v: Record<string, Cellule>): Ligne => entetes.map((c) => v[c] ?? null)

export const classeur = (extra: { app?: Record<string, Cellule>; ini?: Record<string, Cellule>; lot?: Record<string, Cellule>; pf?: Record<string, Cellule> } = {}) => LecteurClasseurMemoire.octetsDe({
  feuilles: [
    { nom: 'lisez-moi', lignes: [['Aide']] },
    feuille('lots', LOTS, ligne(LOTS, { initiative: 'INI-101', titre: 'Copie des flux', statut: 'a_planifier', applications: 'APP-102', ...extra.lot })),
    feuille('initiatives', INITIATIVES, ligne(INITIATIVES, {
      id: 'INI-101', titre: 'Refonte du portail', categorie: 'evolution', portefeuille: 'usagers', origine: 'metier', dureeTrimestres: 4, coutBuild: 850000, runAnnuel: 60000,
      valeurMetier: 5, urgence: 4, reductionRisque: 3, effetLevier: 4, taille: 5, natureValeur: 'productivite;qualitatif', valeurAttendue: 'Moins d’appels.',
      applicationsTouchees: 'APP-101', applicationsDecommissionnees: 'APP-102', ...extra.ini,
    })),
    feuille('applications', APPLICATIONS,
      ligne(APPLICATIONS, { id: 'APP-101', titre: 'Portail', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', utilisateurs: 45000, ...extra.app }),
      ligne(APPLICATIONS, { id: 'APP-102', titre: 'Socle RH', nature: 'progiciel', hebergement: 'on_premise', criticite: 'haute', santeTechnique: 2, dette: 'forte', stabilite: 'moyenne' })),
    feuille('portefeuilles', PORTEFEUILLES, ligne(PORTEFEUILLES, { code: 'usagers', libelle: 'Services aux usagers', plafondP1: 3, ...extra.pf })),
  ],
})


/** Classeur d'une seule feuille `applications` de `n` lignes (refus du nombre de lignes). */
export const classeurApplications = (n: number) => LecteurClasseurMemoire.octetsDe({
  feuilles: [feuille('applications', APPLICATIONS, ...Array.from({ length: n }, (_, k) => ligne(APPLICATIONS, { titre: `Application ${String(k)}`, nature: 'developpement', hebergement: 'cloud', criticite: 'basse' })))],
})
