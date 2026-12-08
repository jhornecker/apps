import type { BilanMasse, LigneMasse, RepereSaisie, SourceNote } from '@cadre/domaine'
import type { DepsChat } from '../deps.ts'
import type { CasSaisie } from '../modification/cas-saisie.ts'
import type { TraceSaisie } from '../modification/trace.ts'

/**
 * RG-SEG-07, 08 : applique les lignes `modifiee`, une à une, **sous les verrous habituels de chaque commande**, avec l'identité de l'utilisateur et la trace de
 * la saisie (`saisie` : `<conversation>.<PRO-n>`, `source` : le genre et le nom de la source, nuls pour un segment, D3). Réentrant : une ligne dont l'objet porte
 * **déjà** ses `cibles` est `inchangee` (quelle que soit son empreinte) ; sinon empreinte différente : `conflit` ; sinon `planifierSaisie` puis `executerEtapes`.
 * Une ligne en échec n'arrête pas les autres. `progres` est appelé tous les `LIMITES_CHAT.paquetMasse` lignes (`traitees`, lignes et leurs bilans). Une exception
 * rend `interrompue: true` (les lignes non atteintes sont `non_tentee`). Les lignes `refusee` et `inchangee` de l'aperçu ne sont jamais tentées.
 * **Bouchon du contrat** : le corps est écrit par dev-back.
 */
export const executerMasse = async (
  deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, saisie: RepereSaisie, source: SourceNote | null, lignes: readonly LigneMasse[],
  progres: (lignes: readonly LigneMasse[], traitees: number) => Promise<void>,
): Promise<{ readonly lignes: LigneMasse[]; readonly bilan: BilanMasse; readonly interrompue: boolean }> => {
  void deps
  void casTraces
  void saisie
  void source
  void progres
  return { lignes: [...lignes], bilan: { appliquees: 0, inchangees: 0, conflits: 0, echecs: 0, nonTentees: 0, refusees: 0 }, interrompue: false }
}
