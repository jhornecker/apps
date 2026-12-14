import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiChat } from '~/api/chat'
import { useApiSchemas } from '~/api/schemas'
import type { EditeurSchemaEtat, PortEditeurSchema } from '~/composables/useEditeurSchema'
import { useEnvoi } from '~/composables/useEnvoi'
import { copie, type EtatSchema } from '~/utils/editeur-schema'
import { compterDiapositives, depasse, etatDe, genreDe, plafondMo, versBase64, type GenreFichier } from '~/utils/import-schema'
import type { Niveau, PropositionImportApi } from '~/utils/schemas'

export type FichierImporte = { nom: string; genre: GenreFichier; octets: number; base64: string; diapositives: number | null }
export type PropositionImport = { resultat: PropositionImportApi; fichier: string; diapositive: number | null; avant: EtatSchema }

/**
 * « Refaire depuis un fichier » (UX-E22 § 2.9) : le fichier (image ou pptx) est lu dans le navigateur, envoyé en base64 à `reconstruireSchemaDepuisFichier`
 * (le serveur le lit puis l'oublie), et la proposition remplace la face courante en aperçu. Rien n'est écrit : « Appliquer » garde l'aperçu
 * (un pas d'historique, « Annuler » le défait), « Refuser » rend l'état d'avant ; l'écriture reste celle d'« Enregistrer ».
 */
/** `reconstruire` : l'envoi du fichier, propre à l'objet édité (par défaut, la commande de l'initiative). */
export const useImportSchema = (e: EditeurSchemaEtat, initiative: string, niveau: Niveau, reconstruire?: PortEditeurSchema['reconstruire']) => {
  const { t } = useI18n()
  const api = useApiSchemas()
  const chat = useApiChat()
  const { traduire } = useEnvoi()
  const ouvert = ref(false)
  const fichier = ref<FichierImporte | null>(null)
  const diapositive = ref(1)
  const consigne = ref('')
  const erreur = ref('')
  const enCours = ref(false)
  const proposition = ref<PropositionImport | null>(null)
  /** `false` : l'assistant n'est pas disponible (bouton grisé) ; `null` : l'information n'est pas connue, le bouton reste actif et le serveur tranche. */
  const assistantActif = ref<boolean | null>(null)
  const chargerEtat = async (): Promise<void> => {
    try {
      assistantActif.value = (await chat.lireEtatChat()).actif
    } catch {
      assistantActif.value = null
    }
  }

  const ouvrir = (): void => { ouvert.value = true }
  const fermer = (): void => {
    if (proposition.value !== null) refuser()
    ouvert.value = false
    erreur.value = ''
  }
  const retirer = (): void => { fichier.value = null; diapositive.value = 1; erreur.value = '' }

  /** Lit le fichier choisi ou déposé ; un format inconnu ou un fichier trop gros est refusé tout de suite (le serveur reverrait les mêmes plafonds). */
  const choisir = async (f: File): Promise<void> => {
    erreur.value = ''
    const genre = genreDe(f.name)
    if (genre === null) { erreur.value = t('schemas.editeur.import.erreur.format'); return }
    if (depasse(genre, f.size)) { erreur.value = t('schemas.editeur.import.erreur.trop_gros', { mo: plafondMo(genre) }); return }
    try {
      const octets = new Uint8Array(await f.arrayBuffer())
      fichier.value = { nom: f.name, genre, octets: f.size, base64: versBase64(octets), diapositives: genre === 'pptx' ? compterDiapositives(octets) : null }
      diapositive.value = 1
    } catch {
      erreur.value = t('schemas.editeur.import.erreur.lecture')
    }
  }

  const proposer = async (): Promise<void> => {
    const f = fichier.value
    if (f === null || enCours.value) return
    enCours.value = true
    erreur.value = ''
    try {
      const numero = f.genre === 'pptx' ? diapositive.value : null
      const corps = { fichier: f.base64, ...(numero === null ? {} : { diapositive: numero }), ...(consigne.value.trim() === '' ? {} : { consigne: consigne.value.trim() }) }
      const resultat = await (reconstruire ?? ((c) => api.reconstruireSchemaDepuisFichier({ initiative, niveau, ...c })))(corps)
      const etat = etatDe(resultat)
      // Une autre proposition remplace l'aperçu en cours sans empiler un second pas d'historique.
      if (proposition.value === null) proposition.value = { resultat, fichier: f.nom, diapositive: numero, avant: e.remplacer(etat) }
      else { e.courant.value = etat; proposition.value = { ...proposition.value, resultat } }
    } catch (x) {
      erreur.value = traduire(x)
    } finally {
      enCours.value = false
    }
  }
  const appliquer = (): void => { proposition.value = null; ouvert.value = false; fichier.value = null; diapositive.value = 1; consigne.value = '' }
  const refuser = (): void => {
    if (proposition.value === null) return
    e.retirerRemplacement(copie(proposition.value.avant))
    proposition.value = null
  }
  const actif = computed(() => ouvert.value || proposition.value !== null)
  return { assistantActif, chargerEtat, ouvert, fichier, diapositive, consigne, erreur, enCours, proposition, actif, ouvrir, fermer, retirer, choisir, proposer, appliquer, refuser }
}
export type ImportSchemaEtat = ReturnType<typeof useImportSchema>
