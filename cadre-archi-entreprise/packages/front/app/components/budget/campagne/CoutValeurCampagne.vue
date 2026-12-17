<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import CoutValeurSvg from '~/components/budget/campagne/CoutValeurSvg.vue'
import CoutValeurTableau from '~/components/budget/campagne/CoutValeurTableau.vue'
import IconeInfo from '~/components/socle/IconeInfo.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import { marqueCv, traceCv, type CoutValeurApi } from '~/utils/cout-valeur'

/**
 * Vue « Coût × valeur » de l'étape Arbitrer (UX-E08-F04, maquette `docs/maquettes/valeur/arbitrer.html`, écran 4) : même campagne et même périmètre que la grille,
 * filtre portefeuille propre à la vue (dans l'URL), légende, nuage, initiatives non placées, tableau équivalent. Lit `GET /budget/campagnes/:id/cout-valeur` et se
 * relit à chaque nouvelle grille (écriture dans la fiche, autre campagne) ou autre filtre ; le dernier appel gagne. Aucun calcul : tout vient du serveur.
 */
const props = defineProps<{ campagne: string; version: object; portefeuille: string | null; nom: string; portee: string; libelle: (code: string) => string }>()
const emit = defineEmits<{ portefeuille: [code: string | null]; ouvrir: [id: string] }>()
const { t, n } = useI18n()
const { formaterK } = useFormatBudget()
const api = useApiBudget()
const donnees = ref<CoutValeurApi | null>(null)
const erreur = ref(false)
let numero = 0
const lire = async (): Promise<void> => {
  const moi = ++numero
  try {
    const r = await api.lireCoutValeurCampagne({ campagne: props.campagne, portefeuille: props.portefeuille })
    if (moi !== numero) return
    donnees.value = r
    erreur.value = false
  } catch {
    if (moi === numero) erreur.value = true
  }
}
watch(() => [props.campagne, props.version, props.portefeuille], () => void lire(), { immediate: true })

const TOUS = '__tous'
const options = computed(() => [{ cle: TOUS, libelle: t('valeur.cout_valeur.tous') }, ...(donnees.value?.portefeuilles ?? []).map((p) => ({ cle: p, libelle: props.libelle(p) }))])
const choisir = (cle: string): void => emit('portefeuille', cle === TOUS ? null : cle)
const annuelle = computed(() => donnees.value?.nature === 'annuelle')
/** Charte : une ligne, cinq éléments au plus. Quatre portefeuilles + « plein · contour » ; les autres portefeuilles, la médiane et le seuil passent dans l'infobulle « i ». */
const LEGENDE_MAX = 4
const marques = computed(() => (donnees.value?.portefeuilles ?? []).map((p) => {
  const m = marqueCv(donnees.value?.ordrePortefeuilles ?? [], p)
  return { code: p, trace: traceCv('rond', 9, 9, 6), teinte: m.teinte }
}))
const legende = computed(() => marques.value.slice(0, LEGENDE_MAX))
const reste = computed(() => [
  ...marques.value.slice(LEGENDE_MAX).map((l) => props.libelle(l.code)),
  ...(donnees.value?.medianeCout == null ? [] : [t('valeur.cout_valeur.mediane', { montant: formaterK(donnees.value.medianeCout) }), t('valeur.cout_valeur.seuil', { seuil: n(donnees.value.seuilValeur, 'dixieme') })]),
])
const rond = traceCv('rond', 9, 9, 6)
</script>

<template>
  <Carte class="cv">
    <header class="tete">
      <h2>{{ t('valeur.cout_valeur.titre') }}</h2>
      <span class="aide">{{ t('valeur.cout_valeur.aide', { campagne: nom, portee }) }}</span>
      <InterrupteurChoix
        v-if="donnees"
        class="filtre"
        :model-value="donnees.portefeuille ?? TOUS"
        :options="options"
        :etiquette="t('valeur.cout_valeur.filtre')"
        @update:model-value="choisir"
      />
    </header>
    <div
      v-if="donnees"
      class="corps"
    >
      <p
        v-if="donnees.points.length === 0 && donnees.nonPlacees.length === 0"
        class="discret"
      >
        {{ t('valeur.cout_valeur.aucune') }}
      </p>
      <GrapheEnGrand
        v-else
        :titre="t('socle.graphe.titres.cout_valeur')"
      >
        <CoutValeurSvg
          :donnees="donnees"
          :libelle="libelle"
          @ouvrir="(id) => emit('ouvrir', id)"
        />
      </GrapheEnGrand>
      <div class="legende">
        <span
          v-for="l in legende"
          :key="l.code"
        ><svg
          viewBox="0 0 18 18"
          class="marque"
        ><path
          :d="l.trace"
          :class="`teinte-${l.teinte} plein`"
        /></svg>{{ libelle(l.code) }}</span>
        <span><svg
          viewBox="0 0 18 18"
          class="marque"
        ><path
          :d="rond"
          class="neutre plein"
        /></svg>{{ t(annuelle ? 'valeur.cout_valeur.plein_annuelle' : 'valeur.cout_valeur.plein') }}{{ t('valeur.cout_valeur.separateur_legende') }}<svg
          viewBox="0 0 18 18"
          class="marque"
        ><path
          :d="rond"
          class="neutre creux"
        /></svg>{{ t(annuelle ? 'valeur.cout_valeur.creux_annuelle' : 'valeur.cout_valeur.creux') }}</span>
        <Infobulle
          v-if="reste.length > 0"
          :titre="t('valeur.cout_valeur.legende_plus')"
          :liste="reste"
          position="bas"
        >
          <span
            class="plus"
            role="img"
            :aria-label="t('valeur.cout_valeur.legende_plus')"
          ><IconeInfo :taille="16" /></span>
        </Infobulle>
      </div>
      <p class="non-placees">
        <template v-if="donnees.nonPlacees.length > 0">
          {{ t('valeur.cout_valeur.non_placees', donnees.nonPlacees.length) }}
          <span
            v-for="(np, i) in donnees.nonPlacees"
            :key="np.initiative"
          ><button
            type="button"
            class="id"
            @click="emit('ouvrir', np.initiative)"
          >{{ np.initiative }}</button>{{ t('valeur.cout_valeur.titre_non_placee', { titre: np.titre }) }}{{ i < donnees.nonPlacees.length - 1 ? t('valeur.cout_valeur.separateur') : '' }}</span>
        </template>
        <template v-else-if="donnees.points.length > 0">
          {{ t('valeur.cout_valeur.toutes_notees') }}
        </template>
      </p>
    </div>
    <MessageErreur
      v-else-if="erreur"
      :message="t('valeur.cout_valeur.erreur')"
    />
    <Chargement v-else />
  </Carte>
  <CoutValeurTableau
    v-if="donnees && donnees.points.length + donnees.nonPlacees.length > 0"
    :donnees="donnees"
    :libelle="libelle"
    @ouvrir="(id) => emit('ouvrir', id)"
  />
</template>

<style scoped>
.cv { padding: 0; }
.tete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1rem; padding: 0.75rem 1.1rem; border-bottom: 1px solid var(--bordure); }
.tete h2 { margin: 0; font-size: 1rem; }
.aide { color: var(--texte-secondaire); font-size: 0.84rem; }
.filtre { margin-left: auto; }
.corps { display: grid; gap: 0.7rem; padding: 1rem 1.1rem; }
@media (max-width: 56.25rem) { .corps { grid-template-columns: minmax(0, 1fr); } }
.legende { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1.2rem; color: var(--texte-secondaire); font-size: 0.82rem; }
.legende > span { display: inline-flex; align-items: center; gap: 0.35rem; }
.marque { width: 18px; height: 18px; }
.marque path { stroke-width: 2; }
.teinte-0 { --cv: var(--portefeuille-0); }
.teinte-1 { --cv: var(--portefeuille-1); } .teinte-2 { --cv: var(--portefeuille-2); } .teinte-3 { --cv: var(--portefeuille-3); }
.teinte-4 { --cv: var(--portefeuille-4); } .teinte-5 { --cv: var(--portefeuille-5); } .teinte-6 { --cv: var(--portefeuille-6); }
.plus { display: inline-flex; align-items: center; cursor: help; }
.marque path[class*='teinte-'] { stroke: var(--cv); fill: var(--cv); }
.neutre { stroke: var(--texte-secondaire); }
.neutre.plein { fill: var(--texte-secondaire); }
.neutre.creux { fill: var(--surface); }
.non-placees { margin: 0; color: var(--texte-secondaire); font-size: 0.86rem; }
.discret { margin: 0; color: var(--texte-secondaire); }
.id { font: inherit; border: 0; background: none; padding: 0; margin: 0 0.15rem; cursor: pointer; color: var(--couleur-accent); font-weight: 600; text-decoration: underline; }
</style>
