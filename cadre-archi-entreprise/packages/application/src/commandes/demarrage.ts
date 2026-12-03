import { demarrageAbsolu, Demarrage, DemarrageSaisi, err, ok, type IniId, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, ecrireObjet, enEcriture, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { contenuStable } from './empreinte.ts'

/** Une initiative en cours (réalisation), livrée ou abandonnée a déjà démarré ou fini : on ne décide plus son démarrage. */
const SANS_DEMARRAGE: readonly string[] = ['en_realisation', 'cloturee', 'abandonnee']

export type EntreeDefinirDemarrage = { ids: readonly IniId[]; demarrage: DemarrageSaisi | null }

export type ResultatDemarrage = {
  readonly id: IniId
  /** `modifiee` : écrite ; `inchangee` : déjà à cette valeur ; `refusee` : voir `code` (jamais un refus muet). */
  readonly issue: 'modifiee' | 'inchangee' | 'refusee'
  readonly code: 'role_insuffisant' | 'objet_introuvable' | 'initiative_demarree' | 'ecriture' | null
  /** Valeur d'avant : de quoi annuler (rejouer `definirDemarrage` avec elle). */
  readonly avant: Demarrage | null
}

/**
 * Décide le démarrage d'une ou plusieurs initiatives (UX-E03-F08) : T1 à T4 de l'année en cours (stocké en trimestre absolu), « année
 * suivante », ou `null` pour l'effacer. Même permission que `definirPriorite` (architecte, ou porteur de ses initiatives modifiables).
 * Le démarrage s'écrit sur l'initiative, jamais dans un scénario. Rien ne bloque sur la capacité ou une dépendance (alertes ailleurs) ;
 * seules les initiatives en cours, livrées ou abandonnées sont refusées, **une par une** : les autres sont écrites, chaque issue est rendue.
 */
export const definirDemarrage =
  (deps: DepsEcriture) =>
  async (entree: EntreeDefinirDemarrage): Promise<Result<{ resultats: readonly ResultatDemarrage[] }, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirDemarrage')
    if (!acces.ok) return acces
    const utilisateur = acces.valeur
    const saisi = entree.demarrage === null ? { success: true as const, data: null } : DemarrageSaisi.safeParse(entree.demarrage)
    if (!saisi.success) return err(validation('demarrage', 'valeur_invalide'))
    if (!Array.isArray(entree.ids) || entree.ids.length === 0 || entree.ids.length > 500) return err(validation('ids', 'valeur_invalide'))
    const annee = Number(deps.horloge.aujourdhui().slice(0, 4))
    const cible: Demarrage | null = saisi.data === null ? null : Demarrage.parse(demarrageAbsolu(saisi.data, annee))
    const ids = [...new Set(entree.ids)]
    return enEcriture(async () => {
      const resultats: ResultatDemarrage[] = []
      for (const id of ids) {
        const lue = await charger(deps.depot, id, 'initiative')
        if (!lue.ok) {
          resultats.push({ id, issue: 'refusee', code: 'objet_introuvable', avant: null })
          continue
        }
        const ini = lue.valeur
        const base = { id, avant: ini.demarrage }
        if (!roleSurObjet(ini, utilisateur)) {
          deps.journal.refus({ utilisateur: utilisateur.id, usecase: 'definirDemarrage', raison: 'role_insuffisant', objet: id })
          resultats.push({ ...base, issue: 'refusee', code: 'role_insuffisant' })
          continue
        }
        if (SANS_DEMARRAGE.includes(ini.statut)) {
          resultats.push({ ...base, issue: 'refusee', code: 'initiative_demarree' })
          continue
        }
        const prepare = await preparer(deps, { ...ini, demarrage: cible }, utilisateur.id)
        if (!prepare.ok) {
          resultats.push({ ...base, issue: 'refusee', code: 'ecriture' })
          continue
        }
        // Sans changement réel : rien n'est écrit, pas même une version d'historique.
        if (contenuStable(prepare.valeur) === contenuStable(ini)) {
          resultats.push({ ...base, issue: 'inchangee', code: null })
          continue
        }
        const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id)
        resultats.push({ ...base, issue: ecrit.ok ? 'modifiee' : 'refusee', code: ecrit.ok ? null : 'ecriture' })
      }
      return ok({ resultats })
    })
  }
