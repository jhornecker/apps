<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useApiObjets } from '~/api/objets'
import { lienFiche } from '~/utils/ids'
import { useI18n } from 'vue-i18n'
import CoutValeurCampagne from '~/components/budget/campagne/CoutValeurCampagne.vue'
import SimulationQuickWins from '~/components/budget/campagne/SimulationQuickWins.vue'
import GrilleCampagne from '~/components/budget/campagne/GrilleCampagne.vue'
import IconeExport from '~/components/socle/IconeExport.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { CriteresCampagneApi, GrilleCampagneApi } from '~/utils/grille-campagne'

/**
 * Étape « 1 · Arbitrer » (UX-E04-F17) : la grille de la campagne, seule vue affichée, et les initiatives sans budget en accordéon fermé. La matrice Coût × valeur
 * (UX-E08-F04, même campagne, même fiche latérale) s'ouvre en popin depuis son bouton. Les critères (filtre portefeuille compris), l'ouverture de la fiche et les écritures
 * remontent à la page, qui tient l'URL et relit.
 */
const props = defineProps<{ grille: GrilleCampagneApi | undefined; criteres: CriteresCampagneApi; nom: string; portee: string; libelle: (code: string) => string; edition: boolean; exportEnCours?: boolean }>()
const emit = defineEmits<{ criteres: [c: CriteresCampagneApi]; modifie: []; ouvrir: [id: string]; exporter: [] }>()
/** Rangée de pastilles (E4) : détail du calcul, non chiffrées, Coût × valeur, export. Les deux premières déplient un panneau ; elles sont exclusives. */
const detail = ref(false)
const hors = ref(false)
const colonnesHors = computed<readonly Colonne[]>(() => [
  { cle: 'id', libelle: t('budget.arbitrer.bandeau.col_id'), entete: true },
  { cle: 'titre', libelle: t('budget.arbitrer.bandeau.col_initiative') },
  { cle: 'portefeuille', libelle: t('budget.arbitrer.bandeau.col_portefeuille'), secondaire: true },
  { cle: 'porteur', libelle: t('budget.arbitrer.bandeau.col_porteur'), secondaire: true },
  { cle: 'action', libelle: '', carte: 'masque' },
])
const lignesHors = computed(() => (props.grille?.sansBudget ?? []).map((i) => ({ id: i.id, titre: i.titre, portefeuille: detailsHors.value[i.id]?.portefeuille ?? '', porteur: detailsHors.value[i.id]?.porteur ?? '', action: '' })))
/** Portefeuille et porteur (sponsor) des initiatives non chiffrées : la grille ne les porte pas, la liste des initiatives, si (lue à l'ouverture du panneau, jamais calculée). */
const apiObjets = useApiObjets()
const detailsHors = ref<Readonly<Record<string, { portefeuille: string; porteur: string }>>>({})
watch(hors, async (ouvert) => {
  if (!ouvert || Object.keys(detailsHors.value).length > 0) return
  try {
    const lignes = await apiObjets.listerObjets<{ id: string; extrait?: Record<string, unknown> }>({ type: 'initiative', statut: '', filtres: {} })
    detailsHors.value = Object.fromEntries(lignes.map((l) => [l.id, { portefeuille: props.libelle(String(l.extrait?.['portefeuille'] ?? '')), porteur: String(l.extrait?.['sponsor'] ?? '') }]))
  } catch { /* sans détail : l'identifiant et le titre suffisent */ }
})
const nbHors = computed(() => props.grille?.sansBudget.length ?? 0)
const { t } = useI18n()
const popin = ref(false)
const simulation = ref(false)
/** Critères émis par une vue : ceux de la page, complétés (la grille ne connaît que son affichage et son tri) ; une clé à `undefined` est retirée. */
const changer = (c: { [K in keyof CriteresCampagneApi]?: CriteresCampagneApi[K] | undefined }): void => {
  emit('criteres', Object.fromEntries(Object.entries({ ...props.criteres, ...c }).filter(([, v]) => v !== undefined)) as CriteresCampagneApi)
}
const choisirPortefeuille = (code: string | null): void => changer({ portefeuille: code ?? undefined })
// Ouvrir une fiche depuis la popin : elle se ferme, la fiche latérale reprend la main.
const ouvrirDepuisPopin = (id: string): void => { popin.value = false; emit('ouvrir', id) }
</script>

<template>
  <div
    class="pastilles"
    data-testid="pastilles-arbitrage"
  >
    <button
      type="button"
      class="pastille"
      :aria-expanded="detail"
      data-testid="pastille-detail"
      @click="detail = !detail"
    >
      {{ detail ? '▾' : '▸' }} {{ t('budget.arbitrer.bandeau.detail_calcul') }}
    </button>
    <button
      v-if="nbHors > 0"
      type="button"
      class="pastille"
      :class="{ ouverte: hors }"
      :aria-expanded="hors"
      data-testid="pastille-hors-campagne"
      @click="hors = !hors"
    >
      {{ hors ? '▾' : '▸' }} {{ t('budget.arbitrer.bandeau.hors_campagne', { n: nbHors }, nbHors) }}
    </button>
    <button
      type="button"
      class="pastille"
      data-testid="ouvrir-cout-valeur"
      :disabled="!grille"
      :title="t('valeur.cout_valeur.aide_popin')"
      @click="popin = true"
    >
      {{ t('budget.arbitrer.bandeau.cout_valeur') }}
    </button>
    <button
      v-if="edition"
      type="button"
      class="pastille"
      data-testid="ouvrir-simulation"
      :disabled="!grille"
      @click="simulation = true"
    >
      {{ t('budget_simulation.bouton') }}
    </button>
    <button
      type="button"
      class="pastille"
      :disabled="exportEnCours"
      data-testid="exporter-slide-pastille"
      @click="emit('exporter')"
    >
      <IconeExport /> {{ t('budget.arbitrer.bandeau.exporter_slide') }}
    </button>
  </div>
  <div v-show="detail">
    <slot name="detail" />
  </div>
  <section
    v-if="hors && grille"
    class="hors-campagne"
    data-testid="sans-budget"
  >
    <h3>
      {{ t('budget.arbitrer.bandeau.hors_campagne_titre', { n: nbHors }, nbHors) }}
      <small>{{ t('budget.arbitrer.bandeau.hors_campagne_aide') }}</small>
    </h3>
    <Tableau
      :colonnes="colonnesHors"
      :lignes="lignesHors"
      cle-ligne="id"
      lisible
      :cartes="false"
    >
      <template #cell-id="{ valeur }">
        <code>{{ valeur }}</code>
      </template>
      <template #cell-action="{ ligne }">
        <NuxtLink
          :to="{ path: lienFiche(String(ligne['id'])), query: { onglet: 'planning-budget' } }"
          class="bouton"
          :data-testid="`chiffrer-${String(ligne['id'])}`"
        >
          {{ t('budget.arbitrer.bandeau.chiffrer_fiche') }}
        </NuxtLink>
      </template>
    </Tableau>
  </section>
  <GrilleCampagne
    v-if="grille"
    :grille="grille"
    :portee="portee"
    :libelle="libelle"
    :edition="edition"
    @criteres="changer"
    @modifie="emit('modifie')"
    @ouvrir="(id) => emit('ouvrir', id)"
  />
  <Chargement v-else />
  <Dialogue
    v-if="simulation && grille"
    :titre="t('budget_simulation.titre')"
    croix
    @ferme="simulation = false"
  >
    <SimulationQuickWins
      :grille="grille"
      @ferme="simulation = false"
      @modifie="emit('modifie')"
    />
  </Dialogue>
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
.pastilles { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.pastille { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.3rem 0.8rem; font: inherit; font-size: 0.85rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-forte); border-radius: 999px; cursor: pointer; }
.pastille:hover:not(:disabled) { border-color: var(--couleur-accent); }
.pastille.ouverte, .pastille[aria-expanded='true'] { color: var(--couleur-accent); border-color: var(--couleur-accent); }
.pastille :deep(svg) { width: 1rem; height: 1rem; flex: none; }
.pastille:disabled { opacity: 0.55; cursor: default; }
.pastille:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.hors-campagne { padding: 0.9rem 1rem; background: var(--surface); border: 2px solid var(--couleur-accent); border-radius: var(--rayon); overflow-x: auto; }
.hors-campagne :deep(code), .hors-campagne :deep(.bouton) { white-space: nowrap; }
.hors-campagne h3 { margin: 0 0 0.6rem; font-size: 0.95rem; }
.hors-campagne h3 small { margin-left: 0.5rem; font-size: 0.78rem; font-weight: 400; color: var(--texte-secondaire); }
.hors-campagne a { text-decoration: none; }
.popin-cv.popin-cv { width: min(80rem, 96vw); }
</style>
