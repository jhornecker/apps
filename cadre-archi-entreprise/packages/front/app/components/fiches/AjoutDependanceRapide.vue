<script setup lang="ts">
import { computed, ref } from 'vue'
import { useApiAdherences } from '~/api/adherences'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import ChoixDependance from '~/components/dependances/ChoixDependance.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Ajout direct d'une dépendance depuis la carte d'un lot, sans ouvrir la modification : « dépend de » (le lot est la source) ou
 * « requis par » (le lot est la cible). La cible se cherche par initiative, puis un lot de cette initiative ; jamais une décision.
 */
const props = defineProps<{ lot: string; sens: 'depend_de' | 'requis_par'; initiative: string }>()
const emit = defineEmits<{ fait: []; annule: [] }>()
const { t } = useI18n()
const api = useApiAdherences()

const autre = ref('')
const choisi = ref('')
const criticite = ref('bloquante')
const { envoi, erreur, executer } = useEnvoi()
const autreRetenu = computed(() => (choisi.value === '' ? autre.value : choisi.value))

const ajouter = async (): Promise<void> => {
  if (envoi.value || autre.value === '') return
  await executer(async () => {
    const corps = props.sens === 'depend_de'
      ? { source: props.lot, cible: autreRetenu.value }
      : { source: autreRetenu.value, cible: props.lot }
    await api.declarerDependance({ ...corps, nature: 'fin_debut', criticite: criticite.value })
    emit('fait')
  })
}
</script>

<template>
  <Dialogue
    variante="popup"
    croix
    :titre="t(`lots.ajout_rapide.titre_${sens}`, { lot })"
    @ferme="emit('annule')"
  >
    <form
      class="rapide"
      @submit.prevent="ajouter"
    >
      <ChoixDependance
        v-model:initiative="autre"
        v-model:lot="choisi"
        :libelle="t('lots.formulaire.dependance_initiative')"
        :exclure="lot"
      />
      <fieldset class="criticite">
        <legend>{{ t('lots.formulaire.dependance_criticite') }}</legend>
        <label
          v-for="c in ['bloquante', 'souhaitable']"
          :key="c"
        >
          <input
            v-model="criticite"
            type="radio"
            :value="c"
          >
          {{ t(`lots.criticite.${c}`) }}
        </label>
      </fieldset>
      <MessageErreur
        :message="erreur"
      />
      <div class="actions">
        <button
          type="submit"
          :disabled="envoi || autre === ''"
        >
          {{ t('lots.formulaire.dependance_valider') }}
        </button>
        <button
          type="button"
          class="secondaire"
          @click="emit('annule')"
        >
          {{ t('lots.formulaire.annuler') }}
        </button>
      </div>
    </form>
  </Dialogue>
</template>

<style scoped>
.rapide { display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .rapide { grid-template-columns: minmax(0, 1fr); } }
.criticite { display: flex; gap: 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.5rem 0.75rem; }
.actions { display: flex; gap: 0.5rem; }
button { font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
button:disabled { opacity: 0.6; cursor: default; }
.erreur { margin: 0; }
</style>
