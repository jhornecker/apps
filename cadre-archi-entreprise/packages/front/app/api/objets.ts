import type { CarteApi } from '~/utils/capacites'
import type { GestesDecisionApi } from '~/utils/decision'
import type { FicheApi, ResumeApi } from '~/utils/fiches/types'
import type { HistoriqueObjetApi } from '~/utils/historique'
import type { Reference } from '~/utils/references'
import type { ValidationApi } from '~/utils/validation'
import type { ApercuValeurApi, NiveauValeurApi } from '~/utils/valeur'
import type {
  AlertesRattachementApi, ComplexiteProposeeApi, ExportListeApi, LienEcritApi, ObjetCreeApi, ResultatDossierPorteApi, ResultatProposerPorteApi, ResultatRecherche,
  SaisieCalendrierApi, SortieCalendrierApi,
} from './objets.types'
import type { TransportApi } from './transport'

/**
 * Client d'API des objets (fiche, liste, historique, liens, références, recherche, capacités, validation d'une initiative) et de leurs commandes
 * génériques : seul endroit où ces chemins et ces commandes sont écrits. `executerCommande(nom, corps)` est la seule entrée « par nom » : elle sert
 * les composants pilotés par configuration (`ActionConfig.commande`, `FormulaireCommande`, `CelluleChamp`, `PastilleChamp`, `SectionLiens`…).
 * Le nom reste un `string` : il vient de configurations (et du serveur) qui ne se déclarent pas toutes dans le front.
 */
export const PREFIXES = ['objets', 'references', 'recherche', 'exports/', 'carte-capacites', 'initiatives/'] as const

/** Lecture de la liste d'un type d'objet : filtres déjà nettoyés, un par clé. */
export type EntreeListerObjets = { type: string; statut?: string; filtres?: Readonly<Record<string, string>> }
/** Recherche d'un objet à lier (autocomplétion). */
export type EntreeListerReferences = {
  texte: string; types: readonly ResumeApi['type'][]; statuts?: readonly string[] | undefined; limite?: number | undefined
  pour?: 'ordre_du_jour' | undefined; niveaux?: readonly string[] | undefined
}
/** Lien à ajouter ou à retirer sur un objet. */
export type EntreeGererLien = { id: string; action: 'ajouter' | 'retirer'; lien: LienEcritApi }

/** Paramètres de l'aperçu du calendrier : seules les valeurs données partent (`duree` nulle = tirée du budget). */
const parametresCalendrier = (s: SaisieCalendrierApi): string => {
  const p = new URLSearchParams({ mode: s.mode })
  if (s.mode === 'debut') p.set('debut', s.debut)
  else p.set('fin', s.fin)
  if (s.duree !== null) p.set('duree', String(s.duree))
  return p.toString()
}

const parametresReferences = (e: EntreeListerReferences): string => {
  const p = new URLSearchParams({ texte: e.texte, types: e.types.join(',') })
  if (e.statuts !== undefined && e.statuts.length > 0) p.set('statuts', e.statuts.join(','))
  if (e.limite !== undefined) p.set('limite', String(e.limite))
  if (e.pour !== undefined) p.set('pour', e.pour)
  if (e.niveaux !== undefined && e.niveaux.length > 0) p.set('niveaux', e.niveaux.join(','))
  return p.toString()
}

export const creerApiObjets = (t: TransportApi) => ({
  lireFiche: (e: { id: string }): Promise<FicheApi> => t.lire<FicheApi>(`objets/${encodeURIComponent(e.id)}`),
  /** `T` : forme d'une ligne selon l'écran (liste, carte, tags). */
  listerObjets: <T = Readonly<Record<string, unknown>>>(e: EntreeListerObjets): Promise<T[]> => {
    const q = new URLSearchParams({ type: e.type })
    if (e.statut !== undefined && e.statut !== '') q.set('statut', e.statut)
    for (const [cle, valeur] of Object.entries(e.filtres ?? {})) q.set(cle, valeur)
    return t.lire<T[]>(`objets?${q.toString()}`)
  },
  lireHistorique: (e: { id: string; assistant?: boolean }): Promise<HistoriqueObjetApi> =>
    t.lire<HistoriqueObjetApi>(`objets/${encodeURIComponent(e.id)}/historique${e.assistant === true ? '?canal=assistant' : ''}`),
  /** Calendrier calculé par le serveur sans rien écrire (affichage en direct du formulaire et de la barre Calendrier). */
  apercuCalendrier: (e: { id: string; saisie: SaisieCalendrierApi }): Promise<SortieCalendrierApi> =>
    t.lire<SortieCalendrierApi>(`initiatives/${encodeURIComponent(e.id)}/calendrier/apercu?${parametresCalendrier(e.saisie)}`),
  /** Écrit début et durée (`PATCH /initiatives/:id/calendrier`) ; le serveur calcule et refuse (`calendrier_incomplet`, `duree_hors_bornes`). */
  definirCalendrier: (e: { id: string; empreinte?: string; saisie: SaisieCalendrierApi }): Promise<SortieCalendrierApi> =>
    t.ecrire<SortieCalendrierApi>('commandes/definirCalendrier', 'POST', e),
  lireAlertesRattachement: (e: { id: string }): Promise<AlertesRattachementApi> => t.lire<AlertesRattachementApi>(`objets/${encodeURIComponent(e.id)}/alertes`),
  lireValidation: (e: { id: string }): Promise<ValidationApi> => t.lire<ValidationApi>(`objets/${encodeURIComponent(e.id)}/validation`),
  lireNiveauValeur: (e: { id: string }): Promise<{ niveau: NiveauValeurApi }> => t.lire<{ niveau: NiveauValeurApi }>(`objets/${encodeURIComponent(e.id)}/valeur/apercu`),
  /** `requete` : notes du brouillon déjà encodées (`valeurMetier=…&urgence=…`). */
  lireApercuValeur: (e: { id: string; requete: string }): Promise<ApercuValeurApi> => t.lire<ApercuValeurApi>(`objets/${encodeURIComponent(e.id)}/valeur/apercu?${e.requete}`),
  lireGestesDecision: (e: { id: string }): Promise<GestesDecisionApi> => t.lire<GestesDecisionApi>(`objets/${encodeURIComponent(e.id)}/decision/gestes`),
  listerReferences: (e: EntreeListerReferences): Promise<Reference[]> => t.lire<Reference[]>(`references?${parametresReferences(e)}`),
  rechercher: (e: { texte: string }): Promise<ResultatRecherche[]> => t.lire<ResultatRecherche[]>(`recherche?texte=${encodeURIComponent(e.texte)}`),
  lireCarteCapacites: (): Promise<CarteApi> => t.lire<CarteApi>('carte-capacites'),
  /** Export de la liste des initiatives (csv ou xlsx) : le corps est fabriqué par la liste (colonnes, requête, tags). */
  exporterListe: (e: Readonly<Record<string, unknown>>): Promise<ExportListeApi> => t.ecrire<ExportListeApi>('exports/liste', 'POST', e),

  // Commandes sur un objet quelconque
  gererLien: (e: EntreeGererLien): Promise<void> => t.ecrire<undefined>('commandes/gererLien', 'POST', e),
  /** `champs` : valeurs à remplacer ; `empreinte` détecte une modification concurrente. */
  modifierObjet: (e: { id: string; champs: Readonly<Record<string, unknown>>; empreinte?: string }): Promise<void> => t.ecrire<undefined>('commandes/modifierObjet', 'POST', e),
  changerStatut: (e: { id: string; vers: string; empreinte?: string }): Promise<void> => t.ecrire<undefined>('commandes/changerStatut', 'POST', e),
  mettreAJourApplication: (e: { id: string; criticite: string }): Promise<void> => t.ecrire<undefined>('commandes/mettreAJourApplication', 'POST', e),
  joindreDocument: (e: { id: string; nom: string; contenuBase64: string }): Promise<void> => t.ecrire<undefined>('commandes/joindreDocument', 'POST', e),
  ajouterCommentaire: (e: { id: string; texte: string }): Promise<void> => t.ecrire<undefined>('commandes/ajouterCommentaire', 'POST', e),
  /** Notes de valeur d'une initiative : le corps (`corpsNoterValeur`) porte les quatre notes, la taille, les natures et la valeur attendue. */
  noterValeur: (e: { id: string } & Readonly<Record<string, unknown>>): Promise<void> => t.ecrire<undefined>('commandes/noterValeur', 'POST', e),
  repondreQualification: (e: { id: string; question: string; reponse: string | null; source: string; valide: boolean }): Promise<void> =>
    t.ecrire<undefined>('commandes/repondreQualification', 'POST', e),
  /** Création rapide depuis l'arbre des liens (le corps est le brouillon de `brouillonRapide`). */
  creerGap: (e: Readonly<Record<string, unknown>>): Promise<ObjetCreeApi> => t.ecrire<ObjetCreeApi>('commandes/creerGap', 'POST', e),
  creerApplication: (e: Readonly<Record<string, unknown>>): Promise<ObjetCreeApi> => t.ecrire<ObjetCreeApi>('commandes/creerApplication', 'POST', e),
  rattacherCapacite: (e: { id: string; parent: string }): Promise<void> => t.ecrire<undefined>('commandes/rattacherCapacite', 'POST', e),
  /** Rend les références qui bloquent la suppression (`capacite_referencee`) par l'erreur, pas par le résultat. */
  supprimerCapacite: (e: { id: string }): Promise<unknown> => t.ecrire<unknown>('commandes/supprimerCapacite', 'POST', e),

  // Validation d'une initiative (portes A et B, complexité) : ces commandes rendent l'objet écrit, `OngletValidation` s'en sert pour savoir qu'elles ont abouti.
  planifierPorte: (e: { id: string; porte: string; prevue: string | null }): Promise<unknown> => t.ecrire<unknown>('commandes/planifierPorte', 'POST', e),
  renseignerAttendu: (e: { id: string; porte: string; code: string; statut: string }): Promise<unknown> => t.ecrire<unknown>('commandes/renseignerAttendu', 'POST', e),
  proposerPorte: (e: { id: string; porte: string; issue: string | null }): Promise<ResultatProposerPorteApi> =>
    t.ecrire<ResultatProposerPorteApi>('commandes/proposerPorte', 'POST', e),
  demanderAvisArchitecture: (e: { id: string }): Promise<unknown> => t.ecrire<unknown>('commandes/demanderAvisArchitecture', 'POST', e),
  proposerComplexite: (e: { id: string }): Promise<ComplexiteProposeeApi> => t.ecrire<ComplexiteProposeeApi>('commandes/proposerComplexite', 'POST', e),
  validerComplexite: (e: { id: string; complexite: string }): Promise<unknown> => t.ecrire<unknown>('commandes/validerComplexite', 'POST', e),
  preparerDossierPorte: (e: { initiative: string; porte: string }): Promise<ResultatDossierPorteApi> =>
    t.ecrire<ResultatDossierPorteApi>('commandes/preparerDossierPorte', 'POST', e),

  /**
   * Commande nommée par une configuration d'action (`ActionConfig.commande`, retrait d'une liste inverse, slide d'export) : le formulaire fabrique le corps.
   * Couvre `reactiverInitiative`, `deciderAdr`, `redigerBrouillonDecision`, les commandes de capacités, de règles et d'import (corriger, fusionner, arbitrer)
   * qui n'ont pas d'appelant direct. `T` : forme du résultat que l'appelant lit (un export rend un fichier).
   */
  executerCommande: <T = unknown>(nom: string, corps?: unknown): Promise<T> => t.ecrire<T>(`commandes/${nom}`, 'POST', corps),
})
export type ApiObjets = ReturnType<typeof creerApiObjets>
export const useApiObjets = (): ApiObjets => creerApiObjets(useApi())
