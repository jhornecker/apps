<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import { QUI_REMPLIT, RUBRIQUES_MEP, type PointChecklistApi, type QuiRemplitApi } from '~/utils/checklist-mep'
import type { RubriqueMepApi } from '~/utils/mep'

/**
 * Ajout ou modification d'un point de la checklist. Un point Cadre garde sa façon d'être rempli (seuls libellé et rubrique changent) ; un point manuel choisit qui
 * le remplit. La fenêtre rend le point à l'appelant, qui envoie la liste complète : le serveur revalide tout.
 */
const props = defineProps<{ point: PointChecklistApi | null; envoi: boolean; erreur: string }>()
const emit = defineEmits<{ valide: [valeurs: { libelle: string; rubrique: RubriqueMepApi; qui: QuiRemplitApi }]; ferme: [] }>()
const { t } = useI18n()
const libelle = ref(props.point?.libelle ?? '')
const rubrique = ref<RubriqueMepApi>(props.point?.rubrique ?? 'contenu')
const qui = ref<QuiRemplitApi>(props.point?.remplissage.par === 'manuel' ? props.point.remplissage.qui : 'porteur')
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const cadre = props.point?.remplissage.par === 'cadre'
defineExpose({ fermer: (): void => dialogue.value?.fermer() })
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="t(point === null ? 'checklist_mep.dialogue.titre_ajout' : 'checklist_mep.dialogue.titre_modif')"
    variante="simple"
    soumettre
    @ferme="emit('ferme')"
    @soumet="emit('valide', { libelle, rubrique, qui })"
  >
    <p
      v-if="cadre"
      class="aide"
    >
      {{ t('checklist_mep.dialogue.cadre_fixe') }}
    </p>
    <div class="champ">
      <label for="point-libelle">{{ t('checklist_mep.dialogue.libelle') }}</label>
      <input
        id="point-libelle"
        v-model="libelle"
        type="text"
        maxlength="120"
        required
      >
    </div>
    <div class="champ">
      <label for="point-rubrique">{{ t('checklist_mep.dialogue.rubrique') }}</label>
      <select
        id="point-rubrique"
        v-model="rubrique"
      >
        <option
          v-for="r in RUBRIQUES_MEP"
          :key="r"
          :value="r"
        >
          {{ t(`checklist_mep.rubrique.${r}`) }}
        </option>
      </select>
    </div>
    <div
      v-if="!cadre"
      class="champ"
    >
      <label for="point-qui">{{ t('checklist_mep.dialogue.qui') }}</label>
      <select
        id="point-qui"
        v-model="qui"
      >
        <option
          v-for="q in QUI_REMPLIT"
          :key="q"
          :value="q"
        >
          {{ t(`checklist_mep.qui.${q}`) }}
        </option>
      </select>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <PiedDialogue
        :valider="t(point === null ? 'checklist_mep.dialogue.valider_ajout' : 'checklist_mep.dialogue.valider_modif')"
        :envoi="envoi"
        @annule="dialogue?.fermer()"
      />
    </template>
  </Dialogue>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.champ { display: grid; gap: 0.25rem; margin-bottom: 0.75rem; }
input, select { font: inherit; padding: 0.4rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
</style>
