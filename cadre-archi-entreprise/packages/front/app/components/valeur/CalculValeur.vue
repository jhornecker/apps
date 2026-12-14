<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ApercuValeurApi } from '~/utils/valeur'

/**
 * Carte « Calculé » de l'onglet Valeur (UX-E08-F03, RG-OVA-04) : valeur moyenne, coût du retard, taille du brouillon, score WSJF, notes saisies. Tout vient
 * de l'aperçu serveur, rendu tel quel ; « — » quand une valeur est nulle. Le front ne calcule rien.
 */
const props = defineProps<{ apercu: ApercuValeurApi; taille: number | null; compact?: boolean; avant?: ApercuValeurApi | null; qualifiees?: number; qualifieesAvant?: number }>()
const { t, n } = useI18n()
const vide = computed(() => t('valeur.calcul.vide'))
const valeur = computed(() => (props.apercu.niveau.valeur === null ? vide.value : t('valeur.calcul.sur_cinq', { valeur: n(props.apercu.niveau.valeur, 'dixieme') })))
const nombre = (x: number | null): string => (x === null ? vide.value : n(x, 'decimal'))
/** « était … » : l'état enregistré, montré seulement quand le calcul en direct s'en écarte. */
const etait = (courant: number | null, avant: number | null | undefined): string | null => (props.avant == null || avant === undefined || courant === avant ? null : nombre(avant))
const etaitValeur = computed(() => (props.avant == null || props.avant.niveau.valeur === props.apercu.niveau.valeur ? null : props.avant.niveau.valeur === null ? vide.value : n(props.avant.niveau.valeur, 'dixieme')))
const wsjf = computed(() => t('valeur.wsjf.sigle'))
const notes = computed(() => (props.apercu.niveau.comptees === props.apercu.niveau.total ? t('valeur.calcul.toutes') : t('valeur.calcul.partielles', { n: props.apercu.niveau.comptees }, props.apercu.niveau.comptees)))
</script>

<template>
  <div>
    <ul
      v-if="compact"
      class="lignes"
    >
      <li>
        <span class="libelle"><b>{{ t('valeur.calcul.valeur_court') }}</b><small>{{ t('valeur.calcul.moyenne_de_notes', { n: apercu.niveau.comptees }, apercu.niveau.comptees) }}</small></span>
        <span class="chiffre">{{ valeur }}<small
          v-if="etaitValeur"
          class="etait"
        >{{ t('valeur.calcul.etait', { x: etaitValeur }) }}</small></span>
      </li>
      <li>
        <span class="libelle"><b>{{ t('valeur.calcul.cout_retard_titre') }}</b><small>{{ t('valeur.calcul.cout_retard_formule') }}</small></span>
        <span class="chiffre">{{ nombre(apercu.coutDuRetard) }}<small
          v-if="etait(apercu.coutDuRetard, avant?.coutDuRetard)"
          class="etait"
        >{{ t('valeur.calcul.etait', { x: etait(apercu.coutDuRetard, avant?.coutDuRetard) }) }}</small></span>
      </li>
      <li>
        <span class="libelle"><b>{{ t('valeur.calcul.score_titre') }}</b><small>{{ t('valeur.calcul.score_formule') }}</small></span>
        <span class="chiffre">{{ nombre(apercu.score) }}<small
          v-if="etait(apercu.score, avant?.score)"
          class="etait"
        >{{ t('valeur.calcul.etait', { x: etait(apercu.score, avant?.score) }) }}</small></span>
      </li>
      <li v-if="qualifiees !== undefined">
        <span class="libelle"><b>{{ t('valeur.calcul.qualification_titre') }}</b><small>{{ t('valeur.calcul.qualification_formule') }}</small></span>
        <span class="chiffre">{{ t('valeur.calcul.sur_dix', { n: qualifiees }) }}<small
          v-if="qualifieesAvant !== undefined && qualifieesAvant !== qualifiees"
          class="etait"
        >{{ t('valeur.calcul.etait', { x: t('valeur.calcul.sur_dix', { n: qualifieesAvant }) }) }}</small></span>
      </li>
    </ul>
    <dl
      v-else
      class="calcul"
    >
      <dt>{{ compact ? t('valeur.calcul.moyenne_de', { n: apercu.niveau.comptees }, apercu.niveau.comptees) : t('valeur.calcul.valeur') }}</dt>
      <dd class="fort">
        {{ valeur }}<small
          v-if="etaitValeur"
          class="etait"
        >{{ t('valeur.calcul.etait', { x: etaitValeur }) }}</small>
      </dd>
      <dt>{{ compact ? t('valeur.calcul.cout_du_retard_court') : t('valeur.calcul.cout_du_retard', { wsjf }) }}</dt>
      <dd>
        {{ nombre(apercu.coutDuRetard) }}<small
          v-if="etait(apercu.coutDuRetard, avant?.coutDuRetard)"
          class="etait"
        >{{ t('valeur.calcul.etait', { x: etait(apercu.coutDuRetard, avant?.coutDuRetard) }) }}</small>
      </dd>
      <dt v-if="!compact">
        {{ t('valeur.calcul.taille', { wsjf }) }}
      </dt>
      <dd v-if="!compact">
        {{ nombre(taille) }}
      </dd>
      <dt>{{ compact ? t('valeur.calcul.score_court') : t('valeur.calcul.score', { wsjf }) }}</dt>
      <dd>
        {{ nombre(apercu.score) }}<small
          v-if="etait(apercu.score, avant?.score)"
          class="etait"
        >{{ t('valeur.calcul.etait', { x: etait(apercu.score, avant?.score) }) }}</small>
      </dd>
      <template v-if="qualifiees !== undefined">
        <dt>{{ t('valeur.calcul.qualification') }}</dt>
        <dd>
          {{ t('valeur.calcul.sur_dix', { n: qualifiees }) }}<small
            v-if="qualifieesAvant !== undefined && qualifieesAvant !== qualifiees"
            class="etait"
          >{{ t('valeur.calcul.etait', { x: t('valeur.calcul.sur_dix', { n: qualifieesAvant }) }) }}</small>
        </dd>
      </template>
    </dl>
    <p
      v-if="!compact"
      class="notes"
    >
      {{ notes }}
    </p>
    <p
      v-if="!compact"
      class="renvoi"
    >
      {{ t('valeur.wsjf.renvoi', { traduction: t('valeur.wsjf.traduction') }) }}
    </p>
  </div>
</template>

<style scoped>
.calcul { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 0.8rem; margin: 0; font-size: 0.9rem; }
dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.fort { font-weight: 700; }
.lignes { list-style: none; margin: 0; padding: 0; display: grid; }
.lignes li { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.7rem 0; border-top: 1px solid var(--bordure); }
.lignes li:first-child { border-top: 0; padding-top: 0; }
.libelle { display: grid; gap: 0.1rem; }
.libelle b { font-size: 0.95rem; }
.libelle small { color: var(--texte-secondaire); font-size: 0.78rem; }
.chiffre { display: grid; justify-items: end; font-size: 1.5rem; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.chiffre .etait { margin: 0; }
.etait { margin-left: 0.4rem; font-size: 0.75rem; font-weight: 600; color: var(--statut-attente, #9a6700); }
.notes { margin: 0.5rem 0 0; color: var(--texte-secondaire); font-size: 0.84rem; }
.renvoi { margin: 0.4rem 0 0; color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
