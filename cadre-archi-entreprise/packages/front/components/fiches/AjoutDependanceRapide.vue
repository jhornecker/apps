<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import { lireErreurApi } from '~/utils/actions'
import PopupLot from './PopupLot.vue'

/**
 * Ajout direct d'une dépendance depuis la carte d'un lot, sans ouvrir la modification : « dépend de » (le lot est la source) ou
 * « requis par » (le lot est la cible). La cible se cherche par initiative, puis un lot de cette initiative ; jamais une décision.
 */
const props = defineProps<{ lot: string; sens: 'depend_de' | 'requis_par'; initiative: string }>()
const emit = defineEmits<{ fait: []; annule: [] }>()
const { t, te } = useI18n()
const api = useApi()
const base = useId()

const autre = ref('')
const lots = ref<readonly { id: string; titre: string }[]>([])
const choisi = ref('')
const criticite = ref('bloquante')
const erreur = ref('')
const envoi = ref(false)

watch(autre, async (id) => {
  choisi.value = ''
  lots.value = []
  if (id === '') return
  try {
    const liste = await api.lire<{ id: string; titre: string }[]>(`lots?initiative=${encodeURIComponent(id)}`)
    lots.value = liste.filter((l) => l.id !== props.lot)
  } catch {
    lots.value = []
  }
})
const autreRetenu = computed(() => (choisi.value === '' ? autre.value : choisi.value))

const ajouter = async (): Promise<void> => {
  if (envoi.value || autre.value === '') return
  envoi.value = true
  erreur.value = ''
  try {
    const corps = props.sens === 'depend_de'
      ? { source: props.lot, cible: autreRetenu.value }
      : { source: autreRetenu.value, cible: props.lot }
    await api.ecrire('commandes/declarerDependance', 'POST', { ...corps, nature: 'fin_debut', criticite: criticite.value })
    emit('fait')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <PopupLot
    :titre="t(`lots.ajout_rapide.titre_${sens}`, { lot })"
    @ferme="emit('annule')"
  >
    <form
      class="rapide"
      @submit.prevent="ajouter"
    >
      <label :for="`${base}-ini`">{{ t('lots.formulaire.dependance_initiative') }}</label>
      <ReferenceRecherche
        :id="`${base}-ini`"
        v-model="autre"
        :types="['initiative']"
      />
      <template v-if="autre !== ''">
        <label :for="`${base}-lot`">{{ t('lots.formulaire.dependance_cible') }}</label>
        <select
          :id="`${base}-lot`"
          v-model="choisi"
        >
          <option value="">
            {{ t('lots.formulaire.dependance_entiere') }}
          </option>
          <option
            v-for="o in lots"
            :key="o.id"
            :value="o.id"
          >
            {{ o.id }} · {{ o.titre }}
          </option>
        </select>
      </template>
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
      <p
        v-if="erreur"
        class="erreur"
        role="alert"
      >
        {{ erreur }}
      </p>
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
  </PopupLot>
</template>

<style scoped>
.rapide { display: grid; gap: 0.5rem; }
select { font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
.criticite { display: flex; gap: 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.5rem 0.75rem; }
.actions { display: flex; gap: 0.5rem; }
button { font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
button:disabled { opacity: 0.6; cursor: default; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
