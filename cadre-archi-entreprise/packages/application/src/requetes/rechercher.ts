import { alternativesDeRecherche, err, objetVisible, ok, type GroupeSynonymes, type Result } from '@cadre/domaine'
import { extensionsActives } from '../extensions.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { ResumeObjet } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'
import { codesEnjeuxIndex, type ResumeReference } from './references.ts'

export const RESULTATS_MAX = 50

/** Synonymes du client (UX-E33-F03) : analysés au démarrage depuis `parametrage/assistant.md` ; absents, la recherche reste exacte. */
export type DepsSynonymes = { synonymes?: readonly GroupeSynonymes[] | undefined }

/** Recherche plein texte (titre, corps, ID) ; entrée bornée, résultats plafonnés. */
export const rechercher =
  (deps: DepsRequete & DepsSynonymes) =>
  async (entree: { texte: string }): Promise<Result<readonly ResumeReference[], ErreurCommande>> => {
    const acces = autoriser(deps, 'rechercher')
    if (!acces.ok) return acces
    const texte = entree.texte.trim()
    if (texte.length < 2 || texte.length > 200) return err(validation('texte', 'longueur_invalide'))
    const exacts = await deps.index.rechercher(texte)
    // Synonymes du client (F03) : le texte, puis les autres termes du groupe qui le contient. Un résultat déjà trouvé garde sa première trace ;
    // seul un résultat apporté par un synonyme porte `via`. La visibilité se décide plus bas, sur tous les résultats.
    const trouvesIndex: ResumeReference[] = [...exacts]
    const dejaIndex = new Set<string>(exacts.map((r) => r.id))
    for (const alt of alternativesDeRecherche(deps.synonymes ?? [], texte)) {
      for (const r of await deps.index.rechercher(alt.terme)) {
        if (dejaIndex.has(r.id)) continue
        dejaIndex.add(r.id)
        trouvesIndex.push({ ...r, via: alt.via })
      }
    }
    // Enjeux : le code calculé (O1.1) se cherche comme un titre et accompagne le résultat (UX-E20-F08, S12).
    const codes = await codesEnjeuxIndex(deps)
    const q = texte.toLowerCase()
    const dejaTrouves = new Set<string>(trouvesIndex.map((r) => r.id))
    const parCode: ResumeObjet[] = []
    for (const [id, code] of codes) {
      if (dejaTrouves.has(id) || !code.toLowerCase().includes(q)) continue
      const enjeu = await deps.index.lire(id as ResumeObjet['id'])
      if (enjeu !== undefined) parCode.push({ id: enjeu.id, type: enjeu.type, titre: enjeu.titre, statut: enjeu.statut })
    }
    const trouves: readonly ResumeReference[] = [...trouvesIndex, ...parCode].map((r) => (codes.has(r.id) ? { ...r, code: codes.get(r.id) } : r))
    const extensions = extensionsActives(deps)
    // Extension inactive : aucune trace des décisions `adr` et des instances `revue_architecture` (leurs données restent intactes).
    if (extensions.includes('architecture') && extensions.includes('budget')) return ok(trouves.slice(0, RESULTATS_MAX))
    const visibles = []
    for (const r of trouves) {
      if (r.type === 'decision' || r.type === 'instance' || r.type === 'exercice') {
        const o = await deps.index.lire(r.id)
        if (o !== null && !objetVisible(o as { type: string; typeDecision?: string; typeInstance?: string }, extensions)) continue
      }
      visibles.push(r)
    }
    return ok(visibles.slice(0, RESULTATS_MAX))
  }
