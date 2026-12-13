import { CATEGORIES_EXPORT, classerCheminJeu, DOSSIER_EXPORT_PAR_TYPE, err, ok, TYPES_OBJET, type CategorieExport, type CodeRejet, type Objet, type Result } from '@cadre/domaine'
import { versTexte } from '../schemas/utf8.ts'
import type { DepotObjets } from '../ports/depot-objets.ts'
import type { FichierArchive } from '../ports/lecteur-archive.ts'
import type { Echange, JeuPrepare, Preparation, RemplacementReferentiel } from '../ports/remplacement-referentiel.ts'

/**
 * Lecture d'un fichier du jeu, **injectée** par la composition (la maquette lui passe la lecture de `format.ts` ; l'application n'importe ni `yaml` ni Node).
 * `objet` rend l'objet d'un `.md` ou `undefined` s'il est illisible ; `manifeste` rend l'en-tête du manifeste (camelCase) ou `null`.
 */
export type LecteurJeuMemoire = {
  objet(texte: string): Objet | undefined
  manifeste(texte: string): unknown
}

const compteVide = (): Record<CategorieExport, number> => Object.fromEntries(CATEGORIES_EXPORT.map((c) => [c, 0])) as Record<CategorieExport, number>

/**
 * Remplacement du référentiel pour les tests de use case et la maquette : même contrat que l'adaptateur de fichiers, sur un `DepotObjets` en mémoire.
 * Seuls les objets et les clichés sont suivis (historique, pièces et paramétrage du zip ne sont pas rangés en mémoire).
 */
export class RemplacementReferentielMemoire implements RemplacementReferentiel {
  readonly #depot: DepotObjets
  readonly #lecteur: LecteurJeuMemoire
  readonly #prepares = new Map<JeuPrepare, readonly Objet[]>()
  /** Appels reçus, dans l'ordre : sert à vérifier qu'aucune écriture n'a eu lieu ou qu'une sauvegarde a précédé l'échange. */
  readonly appels: string[] = []
  /** Quand `true`, `echanger` refuse sans rien modifier. */
  echecEchange = false
  /** Quand `true`, `preparer` d'un jeu à migrer échoue. */
  migrationImpossible = false
  /** Tâche exécutée pendant l'échange (tests d'exclusivité). */
  pendantEchange: (() => Promise<void>) | undefined

  constructor(depot: DepotObjets, lecteur: LecteurJeuMemoire) {
    this.#depot = depot
    this.#lecteur = lecteur
  }

  /** Préparations en attente (ni échangées ni abandonnées). */
  get enAttente(): number {
    return this.#prepares.size
  }

  async #courants(): Promise<Objet[]> {
    const objets: Objet[] = []
    for (const type of TYPES_OBJET) objets.push(...(await this.#depot.lister(type)))
    return objets
  }

  async inventaire(): Promise<Readonly<Record<CategorieExport, number>>> {
    this.appels.push('inventaire')
    const compte = compteVide()
    for (const o of await this.#courants()) compte[o.type] += 1
    return compte
  }

  async preparer(fichiers: readonly FichierArchive[], compatibilite: 'identique' | 'a_migrer'): Promise<Result<Preparation, { readonly code: 'migration_impossible' }>> {
    this.appels.push(`preparer:${compatibilite}`)
    if (compatibilite === 'a_migrer' && this.migrationImpossible) return err({ code: 'migration_impossible' })
    const apres = compteVide()
    const rejets: Partial<Record<CodeRejet, number>> = {}
    const rejeter = (code: CodeRejet): void => {
      rejets[code] = (rejets[code] ?? 0) + 1
    }
    let manifeste: unknown = null
    const objets = new Map<string, Objet>()
    for (const f of fichiers) {
      if (f.chemin === 'manifeste.yaml') {
        manifeste = this.#lecteur.manifeste(versTexte(f.contenu))
        continue
      }
      const genre = classerCheminJeu(f.chemin)
      if (genre === 'cliche') apres.cliche += 1
      if (genre !== 'objet') continue
      const [dossier, nom] = f.chemin.split('/')
      const objet = this.#lecteur.objet(versTexte(f.contenu))
      if (objet === undefined) rejeter('objet_invalide')
      else if (nom !== `${objet.id}.md` || DOSSIER_EXPORT_PAR_TYPE[objet.type] !== dossier) rejeter('id_incoherent')
      else if (objets.has(objet.id)) rejeter('doublon')
      else {
        objets.set(objet.id, objet)
        apres[objet.type] += 1
      }
    }
    const jeu: JeuPrepare = { __marque: 'JeuPrepare' }
    this.#prepares.set(jeu, [...objets.values()])
    return ok({ jeu, manifeste, apres, rejets, liensSansCible: 0, migration: compatibilite === 'a_migrer' ? 'faite' : 'aucune' })
  }

  async echanger(jeu: JeuPrepare, meta: { readonly instant: string; readonly utilisateur: string }): Promise<Result<Echange, { readonly code: 'echec_remplacement' }>> {
    this.appels.push('echanger')
    if (this.pendantEchange !== undefined) await this.pendantEchange()
    const nouveaux = this.#prepares.get(jeu)
    if (this.echecEchange || nouveaux === undefined) return err({ code: 'echec_remplacement' })
    const anciens = await this.#courants()
    await this.#remplacer(anciens, nouveaux, meta.utilisateur)
    this.#prepares.delete(jeu)
    return ok({
      confirmer: async () => {
        this.appels.push('confirmer')
      },
      annuler: async () => {
        this.appels.push('annuler')
        await this.#remplacer(await this.#courants(), anciens, meta.utilisateur)
      },
    })
  }

  async abandonner(jeu: JeuPrepare): Promise<void> {
    this.appels.push('abandonner')
    this.#prepares.delete(jeu)
  }

  async #remplacer(courants: readonly Objet[], nouveaux: readonly Objet[], auteur: string): Promise<void> {
    for (const o of courants) await this.#depot.supprimer(o.id, auteur)
    for (const o of nouveaux) await this.#depot.ecrire(o, auteur)
  }
}
