import { computed, ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiChat } from '~/api/chat'
import { useApiDonneesMaitres } from '~/api/donnees-maitres'
import type { EditeurSchemaEtat } from '~/composables/useEditeurSchema'
import { useEnvoi } from '~/composables/useEnvoi'
import type { FichierImporte, PropositionImport } from '~/composables/useImportSchema'
import { copie } from '~/utils/editeur-schema'
import { compterDiapositives, depasse, etatDe, genreDe, plafondMo, versBase64 } from '~/utils/import-schema'

/**
 * « Refaire depuis un fichier » pour le graphe de circulation d'une donnée maître : même déroulé que l'import des schémas d'initiative
 * (`useImportSchema`, dont les composants d'affichage sont réutilisés tels quels) mais envoyé à `reconstruireCirculationDepuisFichier`.
 * La proposition remplace la face courante en aperçu et les clés de `marques.maitre` sont proposées cochées (le maître reste une case que
 * l'utilisateur valide, LLD § 8). Rien n'est écrit : « Appliquer » garde l'aperçu et les cases, « Refuser » rend l'état et les cases d'avant ;
 * l'écriture reste celle d'« Enregistrer ». Il rend la même forme que `useImportSchema` (`ImportSchemaEtat`).
 */
export const useImportCirculation = (e: EditeurSchemaEtat, donnee: string, maitres: Ref<string[]>) => {
  const { t } = useI18n()
  const api = useApiDonneesMaitres()
  const chat = useApiChat()
  const { traduire } = useEnvoi()
  const ouvert = ref(false)
  const fichier = ref<FichierImporte | null>(null)
  const diapositive = ref(1)
  const consigne = ref('')
  const erreur = ref('')
  const enCours = ref(false)
  const proposition = ref<PropositionImport | null>(null)
  /** Cases « maître » d'avant la proposition, rendues par « Refuser ». */
  let maitresAvant: string[] = []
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
      const resultat = await api.reconstruireCirculationDepuisFichier({
        id: donnee, fichier: f.base64, ...(numero === null ? {} : { diapositive: numero }), ...(consigne.value.trim() === '' ? {} : { consigne: consigne.value.trim() }),
      })
      const etat = etatDe(resultat)
      const proposes = (resultat.marques['maitre'] ?? []).filter((c) => etat.elements.some((x) => x.cle === c))
      // Une autre proposition remplace l'aperçu en cours sans empiler un second pas d'historique ni perdre les cases d'origine.
      if (proposition.value === null) {
        maitresAvant = [...maitres.value]
        proposition.value = { resultat, fichier: f.nom, diapositive: numero, avant: e.remplacer(etat) }
      } else {
        e.courant.value = etat
        proposition.value = { ...proposition.value, resultat }
      }
      maitres.value = proposes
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
    maitres.value = maitresAvant
    proposition.value = null
  }
  const actif = computed(() => ouvert.value || proposition.value !== null)
  return { assistantActif, chargerEtat, ouvert, fichier, diapositive, consigne, erreur, enCours, proposition, actif, ouvrir, fermer, retirer, choisir, proposer, appliquer, refuser }
}
