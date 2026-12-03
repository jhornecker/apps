<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleChamp from '~/components/fiches/PastilleChamp.vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { lireErreurApi } from '~/utils/actions'
import { CHAMPS_EDITION, commandeEdition, construireModification, racineDe } from '~/utils/edition'
import type { ObjetApi } from '~/utils/fiches/types'

/**
 * Cellule de tableau modifiable sur place : un champ à choix s'ouvre en liste de valeurs (comme une pastille de statut), un champ
 * texte, nombre ou date se corrige en cliquant (Entrée ou sortie du champ enregistre, Échap annule). Non modifiable (rôle, état),
 * c'est le texte affiché. Le serveur annonce `modifiable` et revalide ; un refus s'affiche sous la valeur.
 */
const props = defineProps<{
  type: TypeObjet
  objet: ObjetApi
  modifiable: readonly string[]
  cle: string
  code?: string | undefined
  /** Texte affiché (déjà formaté : date, nombre, libellé traduit). */
  libelle: string
  /** Valeur brute, pour pré-remplir la saisie. */
  valeur: string | number | null | undefined
}>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const descripteur = computed(() => CHAMPS_EDITION[props.type].find((c) => c.cle === props.cle && props.modifiable.includes(racineDe(c))))
/** Priorité et démarrage d'une initiative : listes sur place, commandes dédiées (UX-E03-F08) ; le serveur annonce `modifiable`. */
const special = computed(() => props.type === 'initiative' && (props.cle === 'priorite' || props.cle === 'demarrage') && props.modifiable.includes(props.cle))
const genre = computed(() => (special.value ? 'choix' : descripteur.value?.kind))
const enLigne = computed(() => genre.value === 'texte' || genre.value === 'nombre' || genre.value === 'date')
const edition = ref(false)
const saisie = ref('')
const erreur = ref('')
const envoi = ref(false)
const champ = ref<HTMLInputElement | null>(null)
const bouton = ref<HTMLButtonElement | null>(null)

const ouvrir = async (): Promise<void> => {
  saisie.value = props.valeur === null || props.valeur === undefined ? '' : String(props.valeur)
  erreur.value = ''
  edition.value = true
  await nextTick()
  champ.value?.focus()
  champ.value?.select()
}
const fermer = async (): Promise<void> => {
  edition.value = false
  await nextTick()
  bouton.value?.focus()
}
const enregistrer = async (): Promise<void> => {
  const d = descripteur.value
  if (d === undefined || !edition.value || envoi.value) return
  const { corps, erreurs, vide } = construireModification(props.type, [d], { [props.cle]: saisie.value }, props.objet)
  if (erreurs.length > 0) {
    erreur.value = t(`edition.erreur.${erreurs[0]?.code ?? 'requis'}`)
    return
  }
  if (vide) {
    await fermer()
    return
  }
  envoi.value = true
  try {
    await api.ecrire(`commandes/${commandeEdition(props.type).commande}`, 'POST', corps)
    edition.value = false
    emit('change')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    envoi.value = false
  }
}
const clavier = (e: KeyboardEvent): void => {
  // La ligne du tableau s'ouvre à Entrée ou Espace : la saisie garde ses touches.
  e.stopPropagation()
  if (e.key === 'Enter') {
    e.preventDefault()
    void enregistrer()
  } else if (e.key === 'Escape') {
    e.preventDefault()
    void fermer()
  }
}
</script>

<template>
  <PastilleChamp
    v-if="genre === 'choix'"
    :type="type"
    :objet="objet"
    :modifiable="modifiable"
    :cle="cle"
    :code="code"
    :libelle="libelle"
    @change="emit('change')"
  />
  <span
    v-else-if="enLigne"
    class="cellule"
    @click.stop
    @keydown.stop
  >
    <input
      v-if="edition"
      ref="champ"
      v-model="saisie"
      :type="genre === 'nombre' ? 'number' : genre === 'date' ? 'date' : 'text'"
      :aria-label="t(`fiche.champ.${cle}`)"
      :aria-invalid="erreur !== ''"
      @keydown="clavier"
      @blur="enregistrer"
    >
    <button
      v-else
      ref="bouton"
      type="button"
      class="valeur"
      :aria-label="`${t('socle.cellule.modifier')} : ${t(`fiche.champ.${cle}`)}`"
      @click="ouvrir"
    >
      {{ libelle === '' ? t('socle.cellule.vide') : libelle }}
    </button>
    <span
      v-if="erreur"
      class="erreur"
      role="alert"
    >{{ erreur }}</span>
  </span>
  <span v-else>{{ libelle }}</span>
</template>

<style scoped>
.cellule { display: inline-flex; flex-direction: column; gap: 0.2rem; min-width: 0; }
.valeur { font: inherit; color: inherit; text-align: left; padding: 0.1rem 0.3rem; margin: 0 -0.3rem; border: 1px dashed transparent; border-radius: var(--rayon-petit); background: none; cursor: text; }
.valeur:hover, .valeur:focus-visible { border-color: var(--bordure); background: var(--surface-douce); outline: none; }
input { font: inherit; width: 100%; min-width: 7rem; padding: 0.2rem 0.4rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.erreur { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.8125rem; }
</style>
