<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import { lireErreurApi } from '~/utils/actions'
import { niveauParentAttendu, type NiveauCapacite } from '~/utils/capacites'

/**
 * Geste « Rattacher à… » d'une orpheline : une recherche limitée aux capacités actives du niveau parent attendu (paramètre
 * `niveaux` de `/references`), puis `rattacherCapacite`. Le serveur refuse un mauvais niveau, un cycle ou une capacité déjà
 * rattachée ; son message s'affiche dans le dialogue. À n'afficher que pour l'architecte.
 */
const props = defineProps<{ cible: { id: string; titre: string; niveau: NiveauCapacite } }>()
const emit = defineEmits<{ rattachee: [] }>()
const { t, te } = useI18n()
const api = useApi()
const dialogue = ref<HTMLDialogElement | null>(null)
const ouvert = ref(false)
const parent = ref('')
const message = ref('')
const envoi = ref(false)
const attendu = niveauParentAttendu(props.cible.niveau)
const declencheur = ref<HTMLButtonElement | null>(null)

watch(ouvert, async (o) => {
  if (!o) return
  await nextTick()
  dialogue.value?.showModal()
})
const fermer = (): void => {
  ouvert.value = false
  parent.value = ''
  message.value = ''
  declencheur.value?.focus()
}
onBeforeUnmount(() => { if (dialogue.value?.open) dialogue.value.close() })

const rattacher = async (): Promise<void> => {
  if (envoi.value) return
  if (parent.value === '') {
    message.value = t('capacites.rattacher.choisir')
    return
  }
  envoi.value = true
  message.value = ''
  try {
    await api.ecrire<unknown>('commandes/rattacherCapacite', 'POST', { id: props.cible.id, parent: parent.value })
    fermer()
    emit('rattachee')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    message.value = te(cle) ? t(cle, { champ: '' }) : t('erreur.generique')
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <span class="geste">
    <button
      ref="declencheur"
      type="button"
      class="rattacher"
      :aria-label="t('capacites.rattacher.libelle_de', { titre: cible.titre })"
      :title="t('capacites.rattacher.libelle_de', { titre: cible.titre })"
      @click="ouvert = true"
    >
      {{ t('capacites.rattacher.bouton') }}
    </button>
    <dialog
      v-if="ouvert"
      ref="dialogue"
      class="dialogue"
      aria-labelledby="dlg-rattacher"
      @close="fermer"
      @cancel="fermer"
    >
      <h2 id="dlg-rattacher">
        {{ t('capacites.rattacher.titre', { id: cible.id, titre: cible.titre }) }}
      </h2>
      <p class="aide">
        {{ attendu === null ? '' : t('capacites.rattacher.aide', { niveau: t(`code.niveau_capacite.${attendu}`) }) }}
      </p>
      <label for="rattacher-parent">{{ attendu === null ? '' : t(`action.parent_attendu.${attendu}`) }}</label>
      <ReferenceRecherche
        id="rattacher-parent"
        v-model="parent"
        :types="['capacite']"
        :statuts="['active']"
        :niveaux="attendu === null ? [] : [attendu]"
        :invalide="message !== ''"
      />
      <p
        v-if="message"
        class="erreur"
        role="alert"
      >
        {{ message }}
      </p>
      <div class="boutons">
        <button
          type="button"
          class="secondaire"
          @click="dialogue?.close()"
        >
          {{ t('action.annuler') }}
        </button>
        <button
          type="button"
          :disabled="envoi"
          @click="rattacher"
        >
          {{ t('capacites.rattacher.confirmer') }}
        </button>
      </div>
    </dialog>
  </span>
</template>

<style scoped>
.geste { display: inline-flex; }
.rattacher {
  font: inherit; font-size: 0.8125rem; padding: 0.1rem 0.6rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit);
  background: var(--surface); color: var(--couleur-accent); cursor: pointer; white-space: nowrap;
}
.rattacher:hover { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.rattacher:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.dialogue { width: min(32rem, 92vw); padding: 1.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.dialogue::backdrop { background: color-mix(in srgb, var(--texte) 45%, transparent); }
h2 { margin: 0 0 0.5rem; font-size: 1.15rem; overflow-wrap: anywhere; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
label { display: block; font-weight: 600; font-size: 0.9rem; margin-bottom: 0.3rem; }
.erreur { margin: 0.5rem 0 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.875rem; }
.boutons { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.6rem; margin-top: 1rem; }
.boutons button { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
.boutons button.secondaire { background: var(--surface); color: var(--couleur-accent); }
.boutons button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
