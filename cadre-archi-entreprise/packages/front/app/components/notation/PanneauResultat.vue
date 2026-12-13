<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Brouillon } from '~/composables/useNotationBrouillon'
import { COULEUR_PRIORITE, COULEUR_TIME, type ApercuNotation, type Axe, type OptionRetenue } from '~/utils/notation'

/**
 * « Résultat, en direct » (maquette 06) : notes proposées, choix de la note retenue parmi les options du serveur, motif quand la note
 * est forcée (le serveur dit quand le demander), TIME et priorité de refonte de l'aperçu.
 */
defineProps<{ apercu: ApercuNotation; modifiable: boolean }>()
const brouillon = defineModel<Brouillon>('brouillon', { required: true })
const { t } = useI18n()
const AXES = ['sante', 'adequation'] as const satisfies readonly Axe[]
const libelleOption = (o: OptionRetenue): string => t(`notation.resultat.option_${o.mode}`, { note: o.note })
</script>

<template>
  <Carte
    class="resultat"
    :titre="t('notation.resultat.titre')"
  >
    <template
      v-for="axe in AXES"
      :key="axe"
    >
      <div class="ligne">
        <span>{{ t(`notation.resultat.${axe}_proposee`) }}</span>
        <b :data-proposee="axe">{{ apercu[axe].proposition.note ?? t('notation.tiret') }}</b>
      </div>
      <div class="ligne">
        <label :for="`retenue-${axe}`">{{ t(`notation.resultat.${axe}_retenue`) }}</label>
        <select
          :id="`retenue-${axe}`"
          v-model="brouillon[axe]"
          class="selecteur"
          :disabled="!modifiable"
        >
          <option
            v-if="brouillon[axe] === '' || apercu[axe].options.length === 0"
            value=""
          >
            {{ t('notation.resultat.option_aucune') }}
          </option>
          <option
            v-for="o in apercu[axe].options"
            :key="o.valeur"
            :value="o.valeur"
          >
            {{ libelleOption(o) }}
          </option>
        </select>
      </div>
      <div
        v-if="apercu[axe].motifDemande"
        class="motif"
      >
        <label :for="`motif-${axe}`">{{ t('notation.resultat.motif') }} <span class="discret">{{ t('notation.resultat.motif_conseil') }}</span></label>
        <textarea
          :id="`motif-${axe}`"
          v-model="brouillon.motifs[axe]"
          :aria-label="t(`notation.resultat.motif_${axe}`)"
          :readonly="!modifiable"
          maxlength="500"
        />
      </div>
    </template>
    <div class="ligne">
      <span>{{ t('notation.resultat.time') }}<br><span class="discret">{{ t('notation.resultat.time_source') }}</span></span>
      <span class="pastilles">
        <Pill
          v-if="apercu.time.propose"
          :libelle="t(`notation.time.${apercu.time.propose}`)"
          :couleur="COULEUR_TIME[apercu.time.propose]"
        />
        <Pill
          v-else
          :libelle="t('notation.resultat.time_a_saisir')"
          couleur="ecart"
        />
        <span
          v-if="apercu.time.ecart && apercu.time.decide"
          class="ecart"
        >{{ t('notation.resultat.time_decide', { time: t(`notation.time.${apercu.time.decide}`) }) }}</span>
      </span>
    </div>
    <div class="ligne">
      <span>{{ t('notation.resultat.priorite') }}<br><span class="discret">{{ t('notation.resultat.priorite_aide') }}</span></span>
      <Pill
        v-if="apercu.prioriteRefonte"
        :libelle="t(`notation.priorite.${apercu.prioriteRefonte}`)"
        :couleur="COULEUR_PRIORITE[apercu.prioriteRefonte]"
      />
      <b v-else>{{ t('notation.priorite.aucune') }}</b>
    </div>
  </Carte>
</template>

<style scoped>
.ligne { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; padding: 0.35rem 0; font-size: 0.88rem; border-bottom: 1px solid var(--bordure); }
.ligne:last-child { border-bottom: 0; }
.ligne b { font-size: 1.05rem; }
.ligne .selecteur { max-width: 10rem; font-size: 0.85rem; padding: 0.3rem 0.5rem; }
.motif { display: grid; gap: 0.3rem; padding: 0.4rem 0; font-size: 0.82rem; font-weight: 600; }
.motif textarea { font: inherit; font-weight: 400; font-size: 0.88rem; min-height: 3.2rem; resize: vertical; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; font-weight: 400; }
.pastilles { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; justify-content: flex-end; }
.ecart { color: var(--texte-ecart); font-size: 0.8rem; font-weight: 700; }
</style>
