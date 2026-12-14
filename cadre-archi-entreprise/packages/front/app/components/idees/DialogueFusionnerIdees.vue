<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { IdeePossible } from '~/utils/rapprochement-simule'

/** Une idée de la comparaison, avec ce que la fusion regroupe. */
export type IdeeComparee = IdeePossible & { corps: string; enjeuxNoms: readonly string[]; commentaires: number; portefeuille: string | null; demandeurNom: string }
/** Fusion de deux idées (SIMULÉE) : on choisit celle qui reste, soutiens et commentaires s'additionnent (une personne ne compte qu'une fois : au plus la somme ici). */
const props = defineProps<{ idees: readonly IdeeComparee[] }>()
const emit = defineEmits<{ ferme: []; fusionne: [gardee: string] }>()
const { t } = useI18n()
const gardee = ref(props.idees[0]?.id ?? '')
const [a, b] = [computed(() => props.idees[0]), computed(() => props.idees[1])]
const noms = computed(() => [...new Set(props.idees.map((i) => i.demandeurNom))].join(` ${t('rapprochement.fusion.et')} `))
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
      <li>{{ t('rapprochement.fusion.soutiens', { a: a.votes, b: b.votes, total: a.votes + b.votes }) }}</li>
      <li>{{ t('rapprochement.fusion.commentaires', { a: a.commentaires, b: b.commentaires }) }}</li>
      <li>{{ t('rapprochement.fusion.documents') }}</li>
    </ul>
    <p class="note">
      {{ t('rapprochement.fusion.prevenus', { noms }) }} {{ t('rapprochement.fusion.annulable') }}
    </p>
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
        @click="emit('fusionne', gardee)"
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
.choix.retenu { border: 2px solid var(--statut-conforme); }
.choix input { position: absolute; opacity: 0; pointer-events: none; }
.choix:focus-within { outline: 2px solid var(--couleur-accent); }
h4 { margin: 1rem 0 0.3rem; }
ul { margin: 0 0 0.8rem; padding-left: 1.2rem; }
</style>
