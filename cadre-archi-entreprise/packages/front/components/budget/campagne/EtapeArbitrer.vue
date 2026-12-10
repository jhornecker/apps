<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CoutValeurCampagne from '~/components/budget/campagne/CoutValeurCampagne.vue'
import GrilleCampagne from '~/components/budget/campagne/GrilleCampagne.vue'
import SansBudgetCampagne from '~/components/budget/campagne/SansBudgetCampagne.vue'
import Chargement from '~/components/socle/Chargement.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import type { CriteresCampagneApi, GrilleCampagneApi } from '~/utils/grille-campagne'

/**
 * Étape « 1 · Arbitrer » (UX-E04-F17), extraite de la page en L11 : l'interrupteur « Vue : Coût × valeur / Grille » (UX-E08-F04), la matrice Coût × valeur par défaut
 * (la vue principale), les initiatives sans budget en accordéon fermé, puis la grille de la campagne ou la vue Coût × valeur (même campagne, même fiche latérale). Les critères (vue et filtre portefeuille compris), l'ouverture de
 * la fiche et les écritures remontent à la page, qui tient l'URL et relit.
 */
const props = defineProps<{ grille: GrilleCampagneApi | undefined; criteres: CriteresCampagneApi; nom: string; portee: string; libelle: (code: string) => string; edition: boolean }>()
const emit = defineEmits<{ criteres: [c: CriteresCampagneApi]; modifie: []; ouvrir: [id: string] }>()
const { t } = useI18n()
const vue = computed(() => props.criteres.presentation ?? 'cout_valeur')
const vues = computed(() => [{ cle: 'cout_valeur', libelle: t('valeur.cout_valeur.cout_valeur') }, { cle: 'grille', libelle: t('valeur.cout_valeur.grille') }])
/** Critères émis par une vue : ceux de la page, complétés (la grille ne connaît que son affichage et son tri) ; une clé à `undefined` est retirée. */
const changer = (c: { [K in keyof CriteresCampagneApi]?: CriteresCampagneApi[K] | undefined }): void => {
  emit('criteres', Object.fromEntries(Object.entries({ ...props.criteres, ...c }).filter(([, v]) => v !== undefined)) as CriteresCampagneApi)
}
const choisirVue = (cle: string): void => changer({ presentation: cle === 'grille' ? 'grille' : undefined })
const choisirPortefeuille = (code: string | null): void => changer({ portefeuille: code ?? undefined })
</script>

<template>
  <div class="vue-choix">
    <span class="discret">{{ t('valeur.cout_valeur.vue') }}</span>
    <InterrupteurChoix
      :model-value="vue"
      :options="vues"
      :etiquette="t('valeur.cout_valeur.etiquette')"
      @update:model-value="choisirVue"
    />
    <span class="discret">{{ t(vue === 'cout_valeur' ? 'valeur.cout_valeur.aide_cout_valeur' : 'valeur.cout_valeur.aide_grille') }}</span>
  </div>
  <SansBudgetCampagne
    v-if="grille"
    :initiatives="grille.sansBudget"
    :portee="portee"
  />
  <template v-if="grille">
    <CoutValeurCampagne
      v-if="vue === 'cout_valeur'"
      :campagne="grille.campagne"
      :version="grille"
      :portefeuille="criteres.portefeuille ?? null"
      :nom="nom"
      :portee="portee"
      :libelle="libelle"
      @portefeuille="choisirPortefeuille"
      @ouvrir="(id) => emit('ouvrir', id)"
    />
    <GrilleCampagne
      v-else
      :grille="grille"
      :portee="portee"
      :libelle="libelle"
      :edition="edition"
      @criteres="changer"
      @modifie="emit('modifie')"
      @ouvrir="(id) => emit('ouvrir', id)"
    />
  </template>
  <Chargement v-else />
</template>

<style scoped>
.vue-choix { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; }
.discret { color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
