<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import { MODES_MESURE, type CibleResultat, type ModeMesure } from '~/utils/enjeux-okr'

/**
 * Création (« + ») ou modification (petit stylo) d'un résultat clé d'un enjeu opérationnel : libellé, mode de mesure, valeur actuelle, cible et
 * progression. Le serveur valide chaque champ. En maquette, le résultat clé est simulé (à remonter côté serveur).
 */
const props = defineProps<{ cible: CibleResultat }>()
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const existant = props.cible.resultat
const libelle = ref(existant?.libelle ?? '')
const mode = ref<ModeMesure>(existant?.mode ?? 'saisi')
const actuel = ref(existant?.actuel ?? '')
const objectif = ref(existant?.cible ?? '')
const progression = ref(existant?.progression ?? 0)
const modification = computed(() => existant !== undefined)
const pret = computed(() => libelle.value.trim() !== '' && actuel.value.trim() !== '' && objectif.value.trim() !== '')
const enregistrer = async (): Promise<void> => {
  const valeurs = { libelle: libelle.value.trim(), mode: mode.value, actuel: actuel.value.trim(), cible: objectif.value.trim(), progression: progression.value }
  const ok = await executer(() => modification.value
    ? api.ecrire('enjeux/resultat-cle/modifier', 'POST', { id: existant?.id, ...valeurs })
    : api.ecrire('enjeux/resultat-cle', 'POST', { enjeu: props.cible.enjeu.id, ...valeurs }))
  if (ok) emit('enregistre')
}
</script>

<template>
  <Dialogue
    :titre="modification ? t('enjeux.resultat.titre_modification') : t('enjeux.resultat.titre_creation')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="enregistrer"
  >
    <p class="sous">
      {{ t('enjeux.resultat.sous', { enjeu: `${cible.enjeu.code} · ${cible.enjeu.titre}` }) }}
    </p>
    <div class="champs">
      <label>{{ t('enjeux.resultat.libelle') }}
        <input
          v-model="libelle"
          maxlength="120"
          required
        >
      </label>
      <label>{{ t('enjeux.resultat.mode') }}
        <select v-model="mode">
          <option
            v-for="m in MODES_MESURE"
            :key="m"
            :value="m"
          >{{ t(`enjeux.mode.${m}`) }}</option>
        </select>
      </label>
      <div class="deux">
        <label>{{ t('enjeux.resultat.actuel') }}
          <input
            v-model="actuel"
            maxlength="40"
            required
          >
        </label>
        <label>{{ t('enjeux.resultat.cible') }}
          <input
            v-model="objectif"
            maxlength="60"
            required
            :placeholder="t('enjeux.resultat.cible_exemple')"
          >
        </label>
      </div>
      <label>{{ t('enjeux.resultat.progression') }}
        <span class="progression">
          <input
            v-model.number="progression"
            type="range"
            min="0"
            max="100"
            step="1"
          >
          <output>{{ progression }} %</output>
        </span>
      </label>
      <p class="note">
        {{ t('enjeux.resultat.note') }}
      </p>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('enjeux.resultat.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !pret"
      >
        {{ modification ? t('enjeux.resultat.valider_modification') : t('enjeux.resultat.valider_creation') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.sous { margin: 0 0 1rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.champs { display: grid; gap: 1rem; }
.deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
input, select { font: inherit; font-weight: 400; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
input[type='range'] { padding: 0; border: 0; flex: 1; accent-color: var(--couleur-accent); }
.progression { display: flex; align-items: center; gap: 0.75rem; font-weight: 400; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.78rem; }
</style>
