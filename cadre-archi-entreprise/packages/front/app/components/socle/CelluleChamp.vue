<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import PastilleChamp from '~/components/fiches/PastilleChamp.vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { useEnvoi } from '~/composables/useEnvoi'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import { idAnnuaireSaisi } from '~/utils/personnes'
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
const { t } = useI18n()
const api = useApiObjets()
const descripteur = computed(() => CHAMPS_EDITION[props.type].find((c) => c.cle === props.cle && props.modifiable.includes(racineDe(c))))
const genre = computed(() => descripteur.value?.kind)
const enLigne = computed(() => genre.value === 'texte' || genre.value === 'nombre' || genre.value === 'date')
const personne = computed(() => genre.value === 'personne')
/** Un clic sur la ligne ouvre la fiche : la modification sur place ne part que du petit crayon, visible au survol de la cellule (UX-E27-F03). */
const CRAYON = '✎'
const edition = ref(false)
const saisie = ref('')
const { envoi, erreur, executer } = useEnvoi()
const champ = ref<HTMLInputElement | null>(null)
const bouton = ref<HTMLButtonElement | null>(null)
const zonePersonne = ref<HTMLElement | null>(null)

const ouvrir = async (): Promise<void> => {
  saisie.value = props.valeur === null || props.valeur === undefined ? '' : String(props.valeur)
  erreur.value = ''
  edition.value = true
  await nextTick()
  if (personne.value) zonePersonne.value?.querySelector<HTMLElement>('input, button')?.focus()
  else {
    champ.value?.focus()
    champ.value?.select()
  }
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
  if (await executer(() => api.executerCommande(commandeEdition(props.type).commande, corps))) {
    edition.value = false
    emit('change')
  }
}
/** Personne désignée : choisir une suggestion de l'annuaire enregistre aussitôt ; le texte libre s'enregistre à Entrée ou à la sortie du champ. */
const surChoixPersonne = (valeur: string): void => {
  saisie.value = valeur
  if (idAnnuaireSaisi(valeur) !== null) void enregistrer()
}
const sortiePersonne = (e: FocusEvent): void => {
  if (zonePersonne.value?.contains(e.relatedTarget as Node | null)) return
  void enregistrer()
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
    @click="edition && $event.stopPropagation()"
    @keydown="edition && $event.stopPropagation()"
  >
    <input
      v-if="edition"
      ref="champ"
      v-model="saisie"
      :type="genre === 'nombre' ? 'number' : genre === 'date' ? 'date' : 'text'"
      :min="genre === 'date' ? '1900-01-01' : undefined"
      :max="genre === 'date' ? '9999-12-31' : undefined"
      :aria-label="t(`fiche.champ.${cle}`)"
      :aria-invalid="erreur !== ''"
      @keydown="clavier"
      @blur="enregistrer"
    >
    <span
      v-else
      class="lecture"
    >
      <span class="valeur">{{ libelle === '' ? t('socle.cellule.vide') : libelle }}</span>
      <button
        ref="bouton"
        type="button"
        class="crayon"
        :aria-label="`${t('socle.cellule.modifier')} : ${t(`fiche.champ.${cle}`)}`"
        @click.stop="ouvrir"
      >
        {{ CRAYON }}
      </button>
    </span>
    <MessageErreur
      :message="erreur"
      balise="span"
    />
  </span>
  <span
    v-else-if="personne"
    class="cellule"
    @click="edition && $event.stopPropagation()"
    @keydown="edition && $event.stopPropagation()"
  >
    <span
      v-if="edition"
      ref="zonePersonne"
      @keydown="clavier"
      @focusout="sortiePersonne"
    >
      <ChoixPersonne
        :id="`cellule-${objet.id}-${cle}`"
        :model-value="saisie"
        :invalide="erreur !== ''"
        @update:model-value="surChoixPersonne"
      />
    </span>
    <span
      v-else
      class="lecture"
    >
      <span class="valeur">{{ libelle === '' ? t('socle.cellule.vide') : libelle }}</span>
      <button
        ref="bouton"
        type="button"
        class="crayon"
        :aria-label="`${t('socle.cellule.modifier')} : ${t(`fiche.champ.${cle}`)}`"
        @click.stop="ouvrir"
      >
        {{ CRAYON }}
      </button>
    </span>
    <MessageErreur
      :message="erreur"
      balise="span"
    />
  </span>
  <span v-else>{{ libelle }}</span>
</template>

<style scoped>
.cellule { display: inline-flex; flex-direction: column; gap: 0.2rem; min-width: 0; }
.lecture { display: inline-flex; align-items: baseline; gap: 0.3rem; }
.valeur { font: inherit; color: inherit; text-align: left; }
.crayon { font: inherit; font-size: 0.8rem; line-height: 1; padding: 0.1rem 0.25rem; border: 1px solid transparent; border-radius: var(--rayon-petit); background: none; color: var(--texte-secondaire); cursor: pointer; opacity: 0; }
.cellule:hover .crayon, .crayon:focus-visible { opacity: 1; }
.crayon:hover, .crayon:focus-visible { border-color: var(--bordure); background: var(--surface-douce); color: var(--couleur-accent); outline: none; }
input { font: inherit; width: 100%; min-width: 7rem; padding: 0.2rem 0.4rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.erreur { font-size: 0.8125rem; }
</style>
