<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Dialogue from '~/components/socle/Dialogue.vue'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import { niveauParentAttendu, type NiveauCapacite } from '~/utils/capacites'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Geste « Rattacher à… » d'une orpheline : une recherche limitée aux capacités actives du niveau parent attendu (paramètre
 * `niveaux` de `/references`), puis `rattacherCapacite`. Le serveur refuse un mauvais niveau, un cycle ou une capacité déjà
 * rattachée ; son message s'affiche dans le dialogue. À n'afficher que pour l'architecte.
 */
const props = defineProps<{ cible: { id: string; titre: string; niveau: NiveauCapacite } }>()
const emit = defineEmits<{ rattachee: [] }>()
const { t } = useI18n()
const api = useApiObjets()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const ouvert = ref(false)
const parent = ref('')
const { envoi, erreur: message, executer } = useEnvoi({ champ: '' })
const attendu = niveauParentAttendu(props.cible.niveau)
const declencheur = ref<HTMLButtonElement | null>(null)

const fermer = (): void => {
  ouvert.value = false
  parent.value = ''
  message.value = ''
  declencheur.value?.focus()
}

const rattacher = async (): Promise<void> => {
  if (envoi.value) return
  if (parent.value === '') {
    message.value = t('capacites.rattacher.choisir')
    return
  }
  await executer(async () => {
    await api.rattacherCapacite({ id: props.cible.id, parent: parent.value })
    fermer()
    emit('rattachee')
  })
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
    <Dialogue
      v-if="ouvert"
      ref="dialogue"
      :titre="t('capacites.rattacher.titre', { id: cible.id, titre: cible.titre })"
      variante="simple"
      espace-titre="moyen"
      @ferme="fermer"
    >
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
      <MessageErreur
        :message="message"
      />
      <template #pied>
        <button
          type="button"
          class="secondaire"
          @click="dialogue?.fermer()"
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
      </template>
    </Dialogue>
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
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
label { display: block; font-weight: 600; font-size: 0.9rem; margin-bottom: 0.3rem; }
.erreur { margin: 0.5rem 0 0; font-size: 0.875rem; }
.boutons button { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
.boutons button.secondaire { background: var(--surface); color: var(--couleur-accent); }
.boutons button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
