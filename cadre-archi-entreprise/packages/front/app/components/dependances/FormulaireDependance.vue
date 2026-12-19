<script setup lang="ts">
import { ref, useId } from 'vue'
import { useApiAdherences } from '~/api/adherences'
import { useI18n } from 'vue-i18n'
import ChoixDependance from './ChoixDependance.vue'
import type { NoeudDependancesApi } from '~/utils/dependances'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Déclarer une dépendance : la source (l'initiative ou l'un de ses lots), la cible choisie par recherche (initiative ou décision, puis un
 * de ses lots si on veut), la nature, la criticité. Rien ne bloque : un cycle est accepté et signalé par l'alerte. Le serveur valide.
 */
const props = defineProps<{ initiative: string; noeuds: readonly NoeudDependancesApi[]; sourceInitiale?: string | undefined; cibleInitiale?: string | undefined }>()
const emit = defineEmits<{ fait: []; annule: [] }>()
const { t } = useI18n()
const api = useApiAdherences()
const base = useId()

const source = ref(props.sourceInitiale ?? props.noeuds[0]?.noeud ?? props.initiative)
/** Cible choisie dans le graphique (initiative ou lot) : la recherche est préremplie, le lot sélectionné une fois ses lots lus. */
const cibleRecherche = ref((props.cibleInitiale ?? '').replace(/-L\d+$/, ''))
const lotCible = ref('')
const nature = ref('fin_debut')
const criticite = ref('bloquante')
const livrable = ref('')
const justification = ref('')
const { envoi, erreur, executer } = useEnvoi()

const enregistrer = async (): Promise<void> => {
  if (envoi.value || cibleRecherche.value === '') return
  await executer(async () => {
    await api.declarerDependance({
      source: source.value, cible: lotCible.value === '' ? cibleRecherche.value : lotCible.value, nature: nature.value, criticite: criticite.value,
      ...(justification.value.trim() === '' ? {} : { justification: justification.value.trim() }),
      ...(nature.value === 'livrable' ? { livrableAttendu: livrable.value.trim() } : {}),
    })
    emit('fait')
  })
}
</script>

<template>
  <form
    class="formulaire"
    @submit.prevent="enregistrer"
    @keydown.esc="emit('annule')"
  >
    <h3>{{ t('dependances.formulaire.titre') }}</h3>
    <label :for="`${base}-source`">{{ t('dependances.formulaire.source') }}</label>
    <select
      :id="`${base}-source`"
      v-model="source"
    >
      <option
        v-for="n in noeuds"
        :key="n.noeud"
        :value="n.noeud"
      >
        {{ n.noeud }} · {{ n.titre }}
      </option>
    </select>
    <ChoixDependance
      v-model:initiative="cibleRecherche"
      v-model:lot="lotCible"
      :libelle="t('dependances.formulaire.cible')"
      :lot-initial="cibleInitiale"
    />
    <template v-if="cibleRecherche !== ''">
      <label :for="`${base}-nature`">{{ t('lots.formulaire.dependance_nature') }}</label>
      <select
        :id="`${base}-nature`"
        v-model="nature"
      >
        <option
          v-for="n in ['fin_debut', 'debut_debut', 'livrable']"
          :key="n"
          :value="n"
        >
          {{ t(`lots.nature.${n}`) }}
        </option>
      </select>
      <template v-if="nature === 'livrable'">
        <label :for="`${base}-livrable`">{{ t('dependances.formulaire.livrable') }} *</label>
        <input
          :id="`${base}-livrable`"
          v-model="livrable"
          type="text"
          maxlength="500"
          required
        >
      </template>
      <label :for="`${base}-crit`">{{ t('lots.formulaire.dependance_criticite') }}</label>
      <select
        :id="`${base}-crit`"
        v-model="criticite"
      >
        <option
          v-for="c in ['bloquante', 'souhaitable']"
          :key="c"
          :value="c"
        >
          {{ t(`lots.criticite.${c}`) }}
        </option>
      </select>
      <label :for="`${base}-just`">{{ t('lots.formulaire.dependance_justification') }}</label>
      <input
        :id="`${base}-just`"
        v-model="justification"
        type="text"
        maxlength="1000"
      >
    </template>
    <MessageErreur
      :message="erreur"
    />
    <div class="actions">
      <button
        type="submit"
        :disabled="envoi || cibleRecherche === ''"
      >
        {{ t('dependances.formulaire.enregistrer') }}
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
</template>

<style scoped>
.formulaire { display: grid; gap: 0.5rem; padding: 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
@media (max-width: 56.25rem) { .formulaire { grid-template-columns: minmax(0, 1fr); } }
h3 { margin: 0; }
input, select { font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
.actions { display: flex; gap: 0.5rem; }
button { font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
button:disabled { opacity: 0.6; cursor: default; }
.erreur { margin: 0; }
</style>
