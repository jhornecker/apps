<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import FiltresAccordeon from '~/components/socle/FiltresAccordeon.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import { FILTRES_PLANIFICATION, FILTRES_PRIORITE, nombreFiltres, type AlertesGrilleApi, type CriteresGrilleApi, type FiltrePriorite } from '~/utils/grille'

/**
 * Barre d'outils de la grille : affichage (classique / par portefeuille), ordre (construction / arbitrage), filtres, compteur et alertes.
 * Chaque changement est annoncé (`update:criteres`) : la page relit la grille, c'est le serveur qui filtre et ordonne.
 * Une alerte est cliquable : elle pose le filtre qui la montre, ou amène sur la première ligne concernée.
 */
const props = defineProps<{
  criteres: CriteresGrilleApi
  portefeuilles: readonly string[]
  compteurs: { affichees: number; total: number }
  alertes: AlertesGrilleApi
  libelle: (code: string) => string
}>()
const emit = defineEmits<{ 'update:criteres': [criteres: CriteresGrilleApi]; aller: [ids: readonly string[]] }>()
const { t } = useI18n()
const change = (partiel: Partial<CriteresGrilleApi>): void => emit('update:criteres', { ...props.criteres, ...partiel })
const basculerPriorite = (p: FiltrePriorite): void =>
  change({ priorites: props.criteres.priorites.includes(p) ? props.criteres.priorites.filter((x) => x !== p) : [...props.criteres.priorites, p] })
const affichages = computed(() => (['classique', 'portefeuille'] as const).map((cle) => ({ cle, libelle: t(`budget.grille.affichage.${cle}`) })))
const ordres = computed(() => (['construction', 'arbitrage'] as const).map((cle) => ({ cle, libelle: t(`budget.grille.ordre.${cle}`) })))
const plafonds = computed(() => props.alertes.plafonds.map((p) => t('budget.grille.alerte.plafond_ligne', { portefeuille: props.libelle(p.portefeuille), p1: p.p1, plafond: p.plafond })))
/** Alertes à ids : une entrée par type non vide, dans l'ordre de lecture de la barre. */
const aAlertes = computed(() => [
  { cle: 'p1_non_qualifiee', ids: props.alertes.p1NonQualifiees, icone: '⚠' },
  { cle: 'dependance_non_tenue', ids: props.alertes.dependancesNonTenues, icone: '⛓' },
  { cle: 'datee_sans_p1', ids: props.alertes.dateesSansP1, icone: '↑' },
  { cle: 'lots_sur_non_retenue', ids: props.alertes.lotsSurNonRetenue, icone: '⚠' },
].filter((a) => a.ids.length > 0))
</script>

<template>
  <div
    class="outils"
    data-testid="grille-outils"
  >
    <div class="rangee">
      <InterrupteurChoix
        :model-value="criteres.affichage"
        :options="affichages"
        :etiquette="t('budget.grille.affichage.etiquette')"
        @update:model-value="(v) => change({ affichage: v === 'portefeuille' ? 'portefeuille' : 'classique' })"
      />
      <InterrupteurChoix
        :model-value="criteres.ordre"
        :options="ordres"
        :etiquette="t('budget.grille.ordre.etiquette')"
        @update:model-value="(v) => change({ ordre: v === 'arbitrage' ? 'arbitrage' : 'construction', tri: null })"
      />
      <span
        class="compteur"
        role="status"
        data-testid="grille-compteur"
      >{{ t('budget.grille.compteur', { affichees: compteurs.affichees, total: compteurs.total }) }}</span>
    </div>
    <FiltresAccordeon :nombre="nombreFiltres(criteres)">
      <label class="filtre">{{ t('budget.grille.filtre.portefeuille') }}
        <select
          class="selecteur"
          :value="criteres.portefeuille ?? ''"
          data-testid="filtre-portefeuille"
          @change="change({ portefeuille: ($event.target as HTMLSelectElement).value || null })"
        >
          <option value="">{{ t('budget.grille.filtre.tous') }}</option>
          <option
            v-for="p in portefeuilles"
            :key="p"
            :value="p"
          >{{ libelle(p) }}</option>
        </select>
      </label>
      <fieldset class="filtre">
        <legend>{{ t('budget.grille.filtre.priorite') }}</legend>
        <label
          v-for="p in FILTRES_PRIORITE"
          :key="p"
          class="case"
        >
          <input
            type="checkbox"
            :checked="criteres.priorites.includes(p)"
            :data-testid="`filtre-priorite-${p}`"
            @change="basculerPriorite(p)"
          >
          {{ t(`budget.grille.filtre.priorites.${p}`) }}
        </label>
      </fieldset>
      <label class="filtre">{{ t('budget.grille.filtre.planification') }}
        <select
          class="selecteur"
          :value="criteres.planification ?? ''"
          data-testid="filtre-planification"
          @change="change({ planification: (($event.target as HTMLSelectElement).value || null) as CriteresGrilleApi['planification'] })"
        >
          <option value="">{{ t('budget.grille.filtre.toutes') }}</option>
          <option
            v-for="p in FILTRES_PLANIFICATION"
            :key="p"
            :value="p"
          >{{ t(`budget.grille.filtre.planifications.${p}`) }}</option>
        </select>
      </label>
    </FiltresAccordeon>
    <div
      class="alertes"
      data-testid="grille-alertes"
    >
      <Infobulle
        :titre="t('budget.grille.alerte.p1')"
        :liste="plafonds"
        :focalisable="false"
      >
        <button
          type="button"
          class="alerte"
          :class="{ ko: alertes.plafonds.length > 0 }"
          data-testid="alerte-p1"
          @click="change({ priorites: ['p1'] })"
        >
          {{ alertes.plafonds.length > 0 ? '⚠ ' : '' }}{{ t('budget.grille.alerte.p1_nombre', { n: alertes.p1 }) }}
        </button>
      </Infobulle>
      <Infobulle
        v-for="a in aAlertes"
        :key="a.cle"
        :titre="t(`budget.grille.alerte.${a.cle}`)"
        :liste="a.ids"
        :focalisable="false"
      >
        <button
          type="button"
          class="alerte ko"
          :data-testid="`alerte-${a.cle}`"
          @click="emit('aller', a.ids)"
        >
          {{ a.icone }} {{ t(`budget.grille.alerte.${a.cle}_nombre`, { n: a.ids.length }, a.ids.length) }}
        </button>
      </Infobulle>
      <button
        v-if="alertes.aPlacerPriorisees.length > 0"
        type="button"
        class="alerte"
        data-testid="alerte-a-placer"
        @click="change({ planification: 'a_placer' })"
      >
        {{ t('budget.grille.alerte.a_placer_nombre', { n: alertes.aPlacerPriorisees.length }, alertes.aPlacerPriorisees.length) }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.outils { display: grid; gap: 0.6rem; }
.rangee { display: flex; align-items: center; flex-wrap: wrap; gap: 0.75rem 1rem; }
.compteur { color: var(--texte-secondaire); margin-left: auto; }
.filtre { display: grid; gap: 0.3rem; font-weight: 600; border: 0; padding: 0; margin: 0; }
.case { display: flex; align-items: center; gap: 0.4rem; font-weight: 400; }
.alertes { display: flex; flex-wrap: wrap; gap: 0.4rem 0.9rem; }
.alerte { font: inherit; padding: 0.15rem 0.6rem; border: 1px solid var(--bordure-controle); border-radius: 999px; background: var(--surface); color: var(--texte); cursor: pointer; }
.alerte.ko { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); border-color: var(--statut-ecart); }
.alerte:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
