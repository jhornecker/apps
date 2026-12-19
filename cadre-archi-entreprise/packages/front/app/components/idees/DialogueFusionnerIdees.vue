<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRapprochement } from '~/api/rapprochement'
import type { IdeeBase, SortieFusionIdees } from '~/api/rapprochement.types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/** Une idée de la comparaison, avec ce que la fusion regroupe. */
export type IdeeComparee = IdeeBase & { corps: string; enjeuxIds: readonly string[]; commentaires: number; portefeuille: string | null; demandeurNom: string }
/**
 * Fusion de deux idées : on choisit celle qui reste, la commande `fusionnerIdees` regroupe soutiens, commentaires, documents et enjeux (le serveur compte une personne une seule fois)
 * et prévient les déposants. Ce dialogue n'est ouvert que si le serveur annonce le geste `fusionner`.
 */
const props = defineProps<{ idees: readonly IdeeComparee[] }>()
const emit = defineEmits<{ ferme: []; fusionne: [sortie: SortieFusionIdees] }>()
const { t } = useI18n()
const api = useApiRapprochement()
const { envoi, erreur, executer } = useEnvoi()
const gardee = ref(props.idees[0]?.id ?? '')
const [a, b] = [computed(() => props.idees[0]), computed(() => props.idees[1])]
const noms = computed(() => [...new Set(props.idees.map((i) => i.demandeurNom))].join(` ${t('rapprochement.fusion.et')} `))
const fusionner = async (): Promise<void> => {
  const absorbee = props.idees.find((i) => i.id !== gardee.value)
  if (absorbee === undefined) return
  let sortie: SortieFusionIdees | undefined
  if (await executer(async () => { sortie = await api.fusionnerIdees({ gardee: gardee.value, absorbee: absorbee.id }) }) && sortie !== undefined) emit('fusionne', sortie)
}
</script>

<template>
  <Dialogue
    :titre="t('rapprochement.fusion.titre')"
    variante="simple"
    largeur="large"
    @ferme="emit('ferme')"
  >
    <p class="note">
      {{ t('rapprochement.fusion.intro') }}
    </p>
    <div
      class="deux"
      role="radiogroup"
      :aria-label="t('rapprochement.fusion.titre')"
    >
      <label
        v-for="i in idees"
        :key="i.id"
        class="choix"
        :class="{ retenu: gardee === i.id }"
      >
        <input
          v-model="gardee"
          type="radio"
          name="gardee"
          :value="i.id"
        >
        <strong>{{ gardee === i.id ? t('rapprochement.fusion.reste', { id: i.id }) : t('rapprochement.fusion.archivee', { id: i.id }) }}</strong>
        <span>{{ i.titre }}</span>
        <span
          v-if="i.statut !== 'a_l_etude'"
          class="note"
        >{{ t(`ideation.statut.${i.statut}`) }}</span>
      </label>
    </div>
    <h4>{{ t('rapprochement.fusion.regroupe') }}</h4>
    <ul v-if="a && b">
      <li>{{ t('rapprochement.fusion.soutiens', { a: a.votes, b: b.votes }) }}</li>
      <li>{{ t('rapprochement.fusion.commentaires', { a: a.commentaires, b: b.commentaires }) }}</li>
      <li>{{ t('rapprochement.fusion.documents') }}</li>
    </ul>
    <p class="note">
      {{ t('rapprochement.fusion.prevenus', { noms }) }} {{ t('rapprochement.fusion.annulable') }}
    </p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('rapprochement.fusion.annuler') }}
      </button>
      <button
        type="button"
        class="bouton principal"
        :disabled="envoi"
        @click="fusionner"
      >
        {{ t('rapprochement.fusion.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.note { margin: 0 0 0.8rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.8rem; }
.choix { display: grid; gap: 0.2rem; padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; font-size: 0.9rem; }
@media (max-width: 56.25rem) { .choix { grid-template-columns: minmax(0, 1fr); } }
.choix.retenu { border: 2px solid var(--statut-conforme); }
.choix input { position: absolute; opacity: 0; pointer-events: none; }
.choix:focus-within { outline: 2px solid var(--couleur-accent); }
h4 { margin: 1rem 0 0.3rem; }
ul { margin: 0 0 0.8rem; padding-left: 1.2rem; }
</style>
