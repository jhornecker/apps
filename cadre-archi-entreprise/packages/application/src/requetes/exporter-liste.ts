import { comparerCodes, err, ok, valeursDeFamille, FAMILLE_TAG_LONGUEUR_MAX, EnjId, type Objet, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { Cellule, EcrivainClasseur, EcrivainCsv } from '../ports/import.ts'
import type { JournalExport } from '../ports/journal-export.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles, type DepsRequete } from './commun.ts'
import { codesDesEnjeux, enjeuxServisPar } from './enjeux-servis.ts'
import { LIBELLES_CHAMPS, LIBELLES_STATUTS } from '../chat/modele/libelles-codes.ts'
import { calculerListe, COLONNES_LISTE } from './lister.ts'
import { TYPE_TAGS } from './parc-tags.ts'

// Export de la liste des initiatives (LLD initiative-enjeu-tags § 2.5) : le serveur **refait la liste** avec les filtres reçus (`calculerListe`, comme
// `listerObjets` : mêmes droits, même visibilité), garde les colonnes demandées dans l'ordre reçu, et écrit xlsx ou csv. Aucune ligne ne vient du navigateur.
// Rien n'est stocké ; une ligne de journal d'export (nombre d'objets, jamais le contenu).

export const LIGNES_EXPORT_MAX = 5000
export const COLONNES_EXPORT_MAX = 60
export const FEUILLE_EXPORT = 'initiatives'
export const PREFIXE_COLONNE_TAG = 'tag:'
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
export const CSV_MIME = 'text/csv; charset=utf-8'

/** Libellés français des colonnes natives de l'export (en-tête du fichier) ; une colonne de tags porte le nom de sa famille. */
const LIBELLES: Readonly<Record<string, string>> = {
  id: 'Identifiant', titre: 'Titre', statut: 'Statut', enjeux_servis: 'Enjeux servis',
  sponsor: 'Sponsor', categorie: 'Catégorie', classement: 'Classement TIME', echeance: 'Échéance', completude: 'Complétude', portefeuille: 'Portefeuille', origine: 'Origine', dateSouhaitee: 'Date souhaitée',
}
const NATIVES: readonly string[] = ['id', 'titre', 'statut', ...COLONNES_LISTE.initiative, 'enjeux_servis']

const Colonne = z.string().min(1).max(PREFIXE_COLONNE_TAG.length + FAMILLE_TAG_LONGUEUR_MAX)
const Mot = z.string().trim().min(1).max(80)
/** Entrée de l'export (schéma partagé avec la route : une seule source). Listes bornées : 60 colonnes, 50 familles de tags, 50 valeurs par famille, 20 filtres de colonne. */
export const SchemaEntreeExporterListe = z.strictObject({
  type: TYPE_TAGS,
  format: z.enum(['xlsx', 'csv']),
  statut: z.string().max(40).optional(),
  filtres: z.record(z.string().max(40), z.string().max(200)).refine((o) => Object.keys(o).length <= 20, { message: 'trop_de_filtres' }).optional(),
  enjeu: EnjId.optional(),
  tags: z.array(z.strictObject({ famille: Mot, valeurs: z.array(Mot).min(1).max(50) })).max(50).optional(),
  recherche: z.string().max(200).optional(),
  colonnes: z.array(Colonne).min(1).max(COLONNES_EXPORT_MAX),
})
export type EntreeExporterListe = z.input<typeof SchemaEntreeExporterListe>

export type ResultatExportListe = { nom: string; type: string; contenu: Uint8Array; lignes: number }

export type DepsExporterListe = DepsRequete & { ecrivain?: EcrivainClasseur | undefined; ecrivainCsv?: EcrivainCsv | undefined; journalExport?: JournalExport | undefined }

/** Nom du fichier : `initiatives-<date>.<extension>`. */
export const nomExportListe = (date: string, format: 'xlsx' | 'csv'): string => `initiatives-${date}.${format}`

export const exporterListe =
  (deps: DepsExporterListe) =>
  async (entree: EntreeExporterListe): Promise<Result<ResultatExportListe, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterListe')
    if (!acces.ok) return acces
    const lu = SchemaEntreeExporterListe.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'entree', 'valeur_invalide'))
    const e = lu.data
    // Colonnes admises : id, titre, statut, colonnes de liste du type, enjeux servis, une colonne par famille de tags (`tag:<Famille>`).
    for (const c of e.colonnes) {
      const tag = c.startsWith(PREFIXE_COLONNE_TAG) && c.slice(PREFIXE_COLONNE_TAG.length).trim() !== ''
      if (!NATIVES.includes(c) && !tag) return err(validation('colonnes', 'colonne_inconnue'))
    }
    if ((e.format === 'xlsx' ? deps.ecrivain : deps.ecrivainCsv) === undefined) return err(validation('format', 'indisponible'))

    const liste = await calculerListe(deps, { type: 'initiative', statut: e.statut, filtres: e.filtres, enjeu: e.enjeu, tags: e.tags, recherche: e.recherche }, acces.valeur)
    if (!liste.ok) return liste
    if (liste.valeur.length > LIGNES_EXPORT_MAX) return err(validation('lignes', 'trop_de_lignes'))

    // Enjeux servis (codes de l'arbre), calculés en une passe seulement si la colonne est demandée.
    let servis: ((o: Objet) => string) | undefined
    if (e.colonnes.includes('enjeux_servis')) {
      const [enjeux, gaps] = await Promise.all([tousVisibles(deps, 'enjeu'), tousVisibles(deps, 'gap')])
      const codes = codesDesEnjeux(enjeux)
      const visibles = new Set(enjeux.map((x) => x.id as string))
      const parGap = new Map(gaps.map((g) => [g.id as string, g]))
      servis = (o) => {
        if (o.type !== 'initiative') return ''
        return [...enjeuxServisPar(o, parGap).keys()].filter((id) => visibles.has(id)).map((id) => codes.get(id) ?? id).toSorted(comparerCodes).join(', ')
      }
    }
    // Le fichier dit les mots de l'écran (libellés des statuts, origines, catégories, portefeuilles), pas les codes (test Haiku N12b) ;
    // un code inconnu reste tel quel : jamais de libellé inventé.
    const portefeuilles = new Map((await deps.portefeuilles?.lire())?.parametrage.portefeuilles.map((p) => [p.code, p.libelle]) ?? [])
    const libeller = (colonne: string, code: string | number | null): string | number | null => {
      if (typeof code !== 'string') return code
      if (colonne === 'portefeuille') return portefeuilles.get(code) ?? code
      if (colonne === 'statut') return LIBELLES_STATUTS['initiative']?.[code] ?? code
      if (colonne === 'origine' || colonne === 'categorie') return LIBELLES_CHAMPS[colonne]?.[code] ?? code
      return code
    }
    const entete: Cellule[] = e.colonnes.map((c) => (c.startsWith(PREFIXE_COLONNE_TAG) && !NATIVES.includes(c) ? c.slice(PREFIXE_COLONNE_TAG.length).trim() : (LIBELLES[c] ?? c)))
    const lignes = liste.valeur.map(({ ligne, objet }): Cellule[] =>
      e.colonnes.map((c): Cellule => {
        if (c === 'id') return ligne.id
        if (c === 'titre') return ligne.titre
        if (c === 'statut') return libeller('statut', ligne.statut)
        if (c === 'enjeux_servis') return servis?.(objet) ?? ''
        if (NATIVES.includes(c)) return libeller(c, ligne.extrait[c] ?? null)
        const valeurs = valeursDeFamille(ligne.tags, c.slice(PREFIXE_COLONNE_TAG.length).trim())
        return valeurs.length === 0 ? null : valeurs.join(', ')
      }),
    )
    const tableau = [entete, ...lignes]
    const contenu = e.format === 'xlsx' ? deps.ecrivain?.ecrire({ feuilles: [{ nom: FEUILLE_EXPORT, lignes: tableau }] }) : deps.ecrivainCsv?.ecrire(tableau)
    if (contenu === undefined) return err(validation('format', 'indisponible'))
    const instant = deps.horloge.maintenant()
    deps.journalExport?.exporte({ nature: 'liste', utilisateur: acces.valeur.id, instant, octets: contenu.length, fichiers: 1, objets: lignes.length })
    return ok({ nom: nomExportListe(deps.horloge.aujourdhui(), e.format), type: e.format === 'xlsx' ? XLSX_MIME : CSV_MIME, contenu, lignes: lignes.length })
  }
