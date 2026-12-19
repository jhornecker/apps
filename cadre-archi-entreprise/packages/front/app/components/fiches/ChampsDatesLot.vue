<script setup lang="ts">
import { computed, onMounted, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { GROUPES_CHOIX, TEXTE_NON_RECONNU, texteEquipe, type ChoixEquipeApi, type EquipeLueApi } from '~/utils/equipes'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Les deux champs de datation d'un lot, sans envoi (`v-model`) : le trimestre (vide : « à la suite du précédent ») et l'équipe (le code d'une équipe
 * déclarée ; vide : celle de l'initiative). Les équipes proposées et leurs groupes viennent du serveur ; un ancien texte non reconnu reste choisi tant qu'on n'en
 * change pas et porte un badge. Partagés par l'édition sur place (`DatesLot`) et le formulaire du lot.
 */
const demarrage = defineModel<string>('demarrage', { required: true })
const equipe = defineModel<string>('equipe', { required: true })
const props = defineProps<{ trimestres: readonly string[]; choix: readonly ChoixEquipeApi[]; equipeInitiative: EquipeLueApi | null; actuelle: EquipeLueApi | null; desactive?: boolean }>()
const emit = defineEmits<{ valide: [champ: 'demarrage' | 'equipe'] }>()
const { t } = useI18n()
const base = useId()
const { libelle: libellePortefeuille, charger: chargerParametrage } = useParametrage()
onMounted(() => { void chargerParametrage() })
/** Une équipe se dit avec son portefeuille quand elle en a un : deux équipes de même nom se distinguent. */
const nomEquipe = (e: ChoixEquipeApi): string => (e.portefeuille === null ? e.libelle : t('lots.dates.equipe_et_portefeuille', { equipe: e.libelle, portefeuille: libellePortefeuille(e.portefeuille) }))
const parGroupe = computed(() => GROUPES_CHOIX.map((g) => ({ groupe: g, equipes: props.choix.filter((c) => c.groupe === g) })).filter((x) => x.equipes.length > 0))
/** L'équipe actuelle d'un lot peut avoir été désactivée depuis : elle reste choisie, signalée, tant qu'on ne la change pas. */
const desactivee = computed(() => {
  const a = props.actuelle
  return a?.genre === 'declaree' && !props.choix.some((c) => c.code === a.code) ? a : null
})
const nonReconnue = computed(() => (props.actuelle?.genre === 'non_reconnue' ? props.actuelle : null))
const libelle = (q: string): string => t('lots.dates.trimestre_valeur', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
</script>

<template>
  <div class="champs">
    <label :for="`${base}-trim`">{{ t('lots.dates.trimestre') }}</label>
    <select
      :id="`${base}-trim`"
      v-model="demarrage"
      :disabled="desactive"
      @change="emit('valide', 'demarrage')"
    >
      <option value="">
        {{ t('lots.dates.a_la_suite') }}
      </option>
      <option
        v-for="q in trimestres"
        :key="q"
        :value="q"
      >
        {{ libelle(q) }}
      </option>
    </select>
    <label :for="`${base}-equipe`">{{ t('lots.dates.equipe') }}</label>
    <select
      :id="`${base}-equipe`"
      v-model="equipe"
      :disabled="desactive"
      :title="t('lots.dates.equipe_aide')"
      @change="emit('valide', 'equipe')"
    >
      <option value="">
        {{ equipeInitiative === null ? t('lots.dates.equipe_aucune') : t('lots.dates.equipe_initiative', { equipe: texteEquipe(equipeInitiative) }) }}
      </option>
      <option
        v-if="nonReconnue"
        :value="TEXTE_NON_RECONNU"
      >
        {{ t('lots.dates.equipe_non_reconnue_option', { texte: nonReconnue.texte }) }}
      </option>
      <option
        v-if="desactivee"
        :value="desactivee.code"
      >
        {{ t('lots.dates.equipe_desactivee', { equipe: desactivee.libelle }) }}
      </option>
      <optgroup
        v-for="g in parGroupe"
        :key="g.groupe"
        :label="t(`lots.dates.groupe.${g.groupe}`)"
      >
        <option
          v-for="e in g.equipes"
          :key="e.code"
          :value="e.code"
        >
          {{ nomEquipe(e) }}
        </option>
      </optgroup>
    </select>
    <p
      v-if="nonReconnue"
      class="non-reconnue"
      role="status"
    >
      <span class="badge">{{ t('lots.dates.non_reconnue') }}</span>
      {{ t('lots.dates.non_reconnue_aide', { texte: nonReconnue.texte }) }}
    </p>
  </div>
</template>

<style scoped>
.champs { display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
label { color: var(--texte-secondaire); font-size: 0.8125rem; }
select { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
.non-reconnue { margin: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: baseline; font-size: 0.8125rem; color: var(--texte-secondaire); }
.badge { padding: 0 0.45rem; border: 1px solid var(--statut-ecart); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-weight: 600; }
</style>
