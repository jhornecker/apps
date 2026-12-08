import type { ActionModification, NoteModification, RepereSaisie } from '@cadre/domaine'
import { noteAction } from '../../commandes/commun.ts'
import type { DepotObjets } from '../../ports/depot-objets.ts'

/** Trace d'une saisie de l'assistant : le repère (`CNV-….PRO-n`) et le use case qui écrit (`definirPriorite`, `creerGap`…). */
export type TraceSaisie = { readonly saisie: RepereSaisie; readonly action: ActionModification }

/**
 * Enveloppe du port `DepotObjets` qui pose `canal: 'assistant'` et `saisie` sur la note de **chaque écriture** (RG-TRC-02, F03). Posés par
 * le code seulement : ni le client ni le modèle n'en fournissent. Une commande qui écrit sans note reçoit `{ action }` : la saisie de
 * l'assistant est toujours tracée. Les autres méthodes du port passent telles quelles (l'enveloppe n'est pas un adaptateur).
 */
export const tracerSaisie = (depot: DepotObjets, trace: TraceSaisie): DepotObjets => ({
  lire: (id) => depot.lire(id),
  lister: (type) => depot.lister(type),
  ecrire: (objet, auteur, note?: NoteModification) => depot.ecrire(objet, auteur, { ...(note ?? noteAction(trace.action)), canal: 'assistant', saisie: trace.saisie }),
  supprimer: (id, auteur) => depot.supprimer(id, auteur),
  enregistrerModificationExterne: (id) => depot.enregistrerModificationExterne(id),
  versions: (id) => depot.versions(id),
  lireVersion: (id, ref) => depot.lireVersion(id, ref),
})
