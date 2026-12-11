import type { ActionModification, CanalSaisie, NoteModification, RepereSaisie, SourceNote } from '@cadre/domaine'
import { noteAction } from '../../commandes/commun.ts'
import type { DepotObjets } from '../../ports/depot-objets.ts'

/**
 * Trace d'une saisie de l'assistant : le repère (`CNV-….PRO-n`), le use case qui écrit (`definirPriorite`, `creerGap`…) et, pour un remplissage
 * depuis une source (UX-E13-L3), le genre et le **nom** de la source (jamais son texte). `tracerSaisie` pose `source` sur la note de chaque écriture.
 */
export type TraceSaisie = { readonly saisie: RepereSaisie; /** `assistant` par défaut ; `mcp` pour un lot d'écriture. */ readonly canal?: CanalSaisie | undefined; readonly action: ActionModification; readonly source?: SourceNote | null | undefined }

/**
 * Enveloppe du port `DepotObjets` qui pose `canal: 'assistant'` et `saisie` sur la note de **chaque écriture** (RG-TRC-02, F03). Posés par
 * le code seulement : ni le client ni le modèle n'en fournissent. Une commande qui écrit sans note reçoit `{ action }` : la saisie de
 * l'assistant est toujours tracée. Les autres méthodes du port passent telles quelles (l'enveloppe n'est pas un adaptateur).
 */
export const tracerSaisie = (depot: DepotObjets, trace: TraceSaisie): DepotObjets => ({
  lire: (id) => depot.lire(id),
  lister: (type) => depot.lister(type),
  ecrire: (objet, auteur, note?: NoteModification) => depot.ecrire(objet, auteur, { ...(note ?? noteAction(trace.action)), canal: trace.canal ?? 'assistant', saisie: trace.saisie, source: trace.source ?? null }),
  supprimer: (id, auteur) => depot.supprimer(id, auteur),
  enregistrerModificationExterne: (id) => depot.enregistrerModificationExterne(id),
  versions: (id) => depot.versions(id),
  lireVersion: (id, ref) => depot.lireVersion(id, ref),
})
