import { AXES_VALEUR, compacterWsjf, err, fusionnerWsjf, IniId, NatureValeur, NoteTaille, NoteValeur, ok, type AxeValeur, type Initiative, type Result, type SaisieWsjf, type Valeur } from '@cadre/domaine'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { modifierPriorisation } from './priorite.ts'

/** Saisie de l'onglet Valeur : une clé absente reste inchangée, `null` efface (une note, ou la valeur attendue). */
export type EntreeNoterValeur = {
  id: string
  valeurMetier?: number | null | undefined
  urgence?: number | null | undefined
  reductionRisque?: number | null | undefined
  effetLevier?: number | null | undefined
  /** UX-E12-L4 (RG-RPR-05) : taille du WSJF (1, 2, 3, 5, 8) ; absente : inchangée, `null` : effacée. */
  taille?: number | null | undefined
  nature?: readonly string[] | undefined
  valeurAttendue?: string | null | undefined
}

type Nature = Valeur['nature'][number]
type SaisieValeur = { readonly notes: SaisieWsjf; readonly nature: readonly Nature[] | undefined; readonly valeurAttendue: string | null | undefined }

/** Notes d'axe et taille : entières de 1 à 5, `null` pour effacer, absent pour laisser. */
const lireNotes = (entree: Omit<EntreeNoterValeur, 'id'>): Result<SaisieWsjf, ErreurCommande> => {
  const notes: Partial<Record<AxeValeur, NoteValeur | null>> & { taille?: NoteTaille | null } = {}
  for (const axe of AXES_VALEUR) {
    const v = entree[axe]
    if (v === undefined) continue
    if (v === null) {
      notes[axe] = null
      continue
    }
    const note = NoteValeur.safeParse(v)
    if (!note.success) return err(validation(axe, 'valeur_invalide'))
    notes[axe] = note.data
  }
  if (entree.taille !== undefined) {
    const taille = entree.taille === null ? null : NoteTaille.safeParse(entree.taille)
    if (taille !== null && !taille.success) return err(validation('taille', 'valeur_invalide'))
    notes.taille = taille === null ? null : taille.data
  }
  return ok(notes)
}

/** Contrôle de la saisie (RG-VAL-01, 03) : notes entières de 1 à 5, natures connues sans doublon, valeur attendue vide → `null`. */
export const lireSaisieValeur = (entree: Omit<EntreeNoterValeur, 'id'>): Result<SaisieValeur, ErreurCommande> => {
  const notes = lireNotes(entree)
  if (!notes.ok) return notes
  let nature: Nature[] | undefined
  if (entree.nature !== undefined) {
    const lue = NatureValeur.array().max(NatureValeur.options.length).safeParse(entree.nature)
    if (!lue.success || new Set(lue.data).size !== lue.data.length) return err(validation('nature', 'valeur_invalide'))
    nature = lue.data
  }
  const texte = entree.valeurAttendue
  const valeurAttendue = typeof texte === 'string' && texte.trim() === '' ? null : texte?.trim()
  return ok({ notes: notes.valeur, nature, valeurAttendue })
}

/**
 * Enregistre l'onglet Valeur en une seule version (UX-E08-F01, RG-VAL-06) : les quatre notes et la taille (si envoyée) dans `wsjf`, les
 * natures et la valeur attendue dans `valeur`. Rien de changé : aucune écriture. Note d'écriture `noterValeur`. Rôles et garde de
 * `noterWsjf` : architecte, ou porteur de ses initiatives ; initiative non close ni abandonnée.
 */
export const noterValeur =
  (deps: DepsEcriture) =>
  async (entree: EntreeNoterValeur): Promise<Result<Initiative, ErreurCommande>> => {
    const id = IniId.safeParse(entree.id)
    if (!id.success) return err(validation('id', 'id_invalide'))
    const saisie = lireSaisieValeur(entree)
    if (!saisie.ok) return saisie
    const { notes, nature, valeurAttendue } = saisie.valeur
    return modifierPriorisation(deps, 'noterValeur', id.data, (i) =>
      ok({
        ...i,
        wsjf: compacterWsjf(fusionnerWsjf(i.wsjf, notes)),
        valeur: {
          ...i.valeur,
          ...(nature === undefined ? {} : { nature: [...nature] }),
          ...(valeurAttendue === undefined ? {} : { valeurAttendue }),
        },
      }),
    )
  }
