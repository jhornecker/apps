<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CoutValeurCampagne from '~/components/budget/campagne/CoutValeurCampagne.vue'
import GrilleCampagne from '~/components/budget/campagne/GrilleCampagne.vue'
import SansBudgetCampagne from '~/components/budget/campagne/SansBudgetCampagne.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import type { CriteresCampagneApi, GrilleCampagneApi } from '~/utils/grille-campagne'

/**
 * Étape « 1 · Arbitrer » (UX-E04-F17) : la grille de la campagne, seule vue affichée, et les initiatives sans budget en accordéon fermé. La matrice Coût × valeur
 * (UX-E08-F04, même campagne, même fiche latérale) s'ouvre en popin depuis son bouton. Les critères (filtre portefeuille compris), l'ouverture de la fiche et les écritures
 * remontent à la page, qui tient l'URL et relit.
 */
const props = defineProps<{ grille: GrilleCampagneApi | undefined; criteres: CriteresCampagneApi; nom: string; portee: string; libelle: (code: string) => string; edition: boolean; campagnesPeriode?: readonly { campagne: string; ouverte?: boolean; portefeuilles?: readonly string[] }[] }>()
const emit = defineEmits<{ criteres: [c: CriteresCampagneApi]; modifie: []; ouvrir: [id: string] }>()
const { t } = useI18n()
const popin = ref(false)
/** Critères émis par une vue : ceux de la page, complétés (la grille ne connaît que son affichage et son tri) ; une clé à `undefined` est retirée. */
const changer = (c: { [K in keyof CriteresCampagneApi]?: CriteresCampagneApi[K] | undefined }): void => {
  emit('criteres', Object.fromEntries(Object.entries({ ...props.criteres, ...c }).filter(([, v]) => v !== undefined)) as CriteresCampagneApi)
}
const choisirPortefeuille = (code: string | null): void => changer({ portefeuille: code ?? undefined })
// Ouvrir une fiche depuis la popin : elle se ferme, la fiche latérale reprend la main.
const ouvrirDepuisPopin = (id: string): void => { popin.value = false; emit('ouvrir', id) }
</script>

<template>
  <div class="vue-choix">
    <button
      type="button"
      class="bouton"
      data-testid="ouvrir-cout-valeur"
      :disabled="!grille"
      @click="popin = true"
    >
      {{ t('valeur.cout_valeur.cout_valeur') }}
    </button>
    <span class="discret">{{ t('valeur.cout_valeur.aide_popin') }}</span>
  </div>
  <SansBudgetCampagne
    v-if="grille"
    :initiatives="grille.sansBudget"
    :portee="portee"
  />
  <GrilleCampagne
    v-if="grille"
    :grille="grille"
    :portee="portee"
    :libelle="libelle"
    :edition="edition"
    :campagnes-periode="campagnesPeriode ?? []"
    @criteres="changer"
    @modifie="emit('modifie')"
    @ouvrir="(id) => emit('ouvrir', id)"
  />
  <Chargement v-else />
  <Dialogue
    v-if="popin && grille"
    class="popin-cv"
    :titre="t('valeur.cout_valeur.cout_valeur')"
    croix
    @ferme="popin = false"
  >
    <CoutValeurCampagne
      :campagne="grille.campagne"
      :version="grille"
      :portefeuille="criteres.portefeuille ?? null"
      :nom="nom"
      :portee="portee"
      :libelle="libelle"
      @portefeuille="choisirPortefeuille"
      @ouvrir="ouvrirDepuisPopin"
    />
  </Dialogue>
</template>

<style scoped>
.vue-choix { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; }
.discret { color: var(--texte-secondaire); font-size: 0.875rem; }
.popin-cv.popin-cv { width: min(80rem, 96vw); }
</style>
