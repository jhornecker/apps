import { ContenuSchema, err, erreursCirculation, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsAssistant } from './appel-assistant.ts'
import { validation, type ErreurCommande } from './commun.ts'
import { chargerDonnee, exigerArchitecture } from './donnees-maitres-commun.ts'
import { proposerMiseEnPage, type EntreeMiseEnPage, type ResultatMiseEnPage } from './schemas-mise-en-page.ts'

export type EntreeProposerMiseEnPageCirculation = { id: string; contenu: ContenuSchema; consigne?: string | undefined; precedente?: EntreeMiseEnPage['precedente'] }

/**
 * Mise en page proposée pour un graphe de circulation non enregistré (UX-E23, § 3.2) : architecte, extension Architecture. Contrôle la donnée et la cohérence
 * du graphe (`erreursCirculation`), puis appelle le cœur d'UX-E22 `proposerMiseEnPage` (garde-fous du code ; dégradé : mise en page classique). N'écrit rien.
 */
export const proposerMiseEnPageCirculation =
  (deps: DepsAssistant) =>
  async (entree: EntreeProposerMiseEnPageCirculation): Promise<Result<ResultatMiseEnPage, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerMiseEnPageCirculation', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    const contenu = ContenuSchema.safeParse(entree.contenu)
    if (!contenu.success) return err(validation('contenu', 'source_invalide'))
    const donnee = await chargerDonnee(deps.depot, entree.id)
    if (!donnee.ok) return donnee
    const erreurs = erreursCirculation({ ...contenu.data, maitres: [] })
    if (erreurs.length > 0) return err(validation('contenu', erreurs[0] ?? 'source_invalide'))
    return proposerMiseEnPage(deps, { auteur: acces.valeur.id, objet: donnee.valeur.id, contenu: contenu.data, consigne: entree.consigne, precedente: entree.precedente })
  }
