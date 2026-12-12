import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { partiesTrimestre, trimestreDepuisIndex } from '~/utils/trimestres'
import type { PlanningDonnees } from './donnees'
import type { PlanningGeometrie } from './geometrie'

const dureeValide = (v: string): number | null => (/^\d{1,2}$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 40 ? Number(v) : null)

/** Écritures de l'onglet Planning : durée d'un lot, démarrage, taille de l'initiative, nouveau lot, et l'état des champs de saisie. */
export const usePlanningEdition = (id: () => string, d: PlanningDonnees, g: PlanningGeometrie) => {
  const { t } = useI18n()
  const { api, lots, erreur, executer } = d
  const choisi = ref<string | undefined>(undefined)
  const nouveau = ref(false)
  const titre = ref('')
  const duree = ref('1')
  const dureeChoisi = ref('')

  const libelleDuree = (nb: number): string => t('planning.trimestres', { n: nb }, nb)
  const libelleTrimestre = (q: string): string => t('planning.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
  const lotChoisi = computed(() => lots.value?.lots.find((l) => l.id === choisi.value))
  const libelleLot = (cle: string): string => lots.value?.lots.find((l) => l.id === cle)?.titre ?? cle
  /** Trimestres proposés pour le démarrage : une année avant celle du planning, deux ans et demi après. */
  const optionsDepart = computed(() => Array.from({ length: 24 }, (_, i) => trimestreDepuisIndex((g.anneeAuto.value - 1) * 4 + i)))

  const poserDuree = (lot: string, nb: number): Promise<boolean> => executer(() => api.ecrire('commandes/modifierLot', 'POST', { lot, dureeTrimestres: nb }))
  const poserDepart = (q: string): Promise<boolean> => executer(() => api.ecrire('commandes/definirDemarrage', 'POST', { id: id(), demarrage: q }))
  const poserTaille = (taille: number): Promise<boolean> => executer(() => api.ecrire('commandes/modifierObjet', 'POST', { id: id(), champs: { dureeTrimestres: taille } }))

  const choisir = (cle: string): void => {
    choisi.value = choisi.value === cle ? undefined : cle
    dureeChoisi.value = String(g.placement.value.find((l) => l.id === cle)?.duree ?? 1)
    erreur.value = ''
  }
  const changerDepart = async (e: Event): Promise<void> => {
    const q = (e.target as HTMLSelectElement).value
    if (/^\d{4}-T[1-4]$/.test(q) && q !== lots.value?.demarrage) await poserDepart(q)
  }
  const ouvrirNouveau = (valeur = true): void => {
    nouveau.value = valeur
    if (valeur) duree.value = String(Math.max(1, lots.value?.reste ?? 1))
  }
  const ajouterLot = async (): Promise<void> => {
    const nb = dureeValide(duree.value)
    if (titre.value.trim() === '' || nb === null) {
      erreur.value = t('planning.erreur_lot')
      return
    }
    const ok = await executer(() => api.ecrire('commandes/ajouterLot', 'POST', { initiative: id(), titre: titre.value.trim(), dureeTrimestres: nb }))
    if (ok) {
      titre.value = ''
      duree.value = '1'
      nouveau.value = false
    }
  }
  const enregistrerDuree = async (): Promise<void> => {
    const nb = dureeValide(dureeChoisi.value)
    if (choisi.value === undefined || nb === null) {
      erreur.value = t('planning.erreur_duree')
      return
    }
    await poserDuree(choisi.value, nb)
  }
  return {
    choisi, nouveau, titre, duree, dureeChoisi, libelleDuree, libelleTrimestre, lotChoisi, libelleLot, optionsDepart,
    poserDuree, poserDepart, poserTaille, choisir, changerDepart, ouvrirNouveau, ajouterLot, enregistrerDuree,
  }
}
export type PlanningEdition = ReturnType<typeof usePlanningEdition>
