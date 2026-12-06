<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import OngletArbitrer from '~/components/budget/fiche/OngletArbitrer.vue'
import OngletDetail from '~/components/budget/fiche/OngletDetail.vue'
import OngletAjuster from '~/components/budget/fiche/OngletAjuster.vue'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Onglets from '~/components/socle/Onglets.vue'
import Pill from '~/components/socle/Pill.vue'
import { COULEURS_PRIORITE } from '~/composables/useGrilleGestes'
import { useModeEdition } from '~/composables/useModeEdition'
import { lireErreurApi } from '~/utils/actions'
import { ongletFiche, urlFiche, type FicheArbitrageApi, type OngletFiche } from '~/utils/fiche-arbitrage'

/**
 * Fiche d'arbitrage commune (UX-E04-F07) : le panneau qui s'ouvre depuis la grille et les autres vues de la campagne (Arbitrer, Détail, Ajuster).
 * Elle n'a aucune règle : elle lit `GET /budget/initiatives/:id/fiche-arbitrage`, relit après chaque écriture et prévient la page (`modifie`)
 * pour que la vue et le bandeau soient relus. Lecture / Édition n'est qu'un masque ; les droits viennent du serveur.
 */
const props = defineProps<{ id: string; exercice: string; onglet: OngletFiche; libelle: (code: string) => string }>()
const emit = defineEmits<{ ferme: []; onglet: [onglet: OngletFiche]; modifie: [] }>()
const { t } = useI18n()
const api = useApi()
const { edition } = useModeEdition()
const fiche = ref<FicheArbitrageApi | undefined>(undefined)
const racine = ref<HTMLElement | null>(null)
const etat = ref<'chargement' | 'erreur' | 'introuvable' | 'pret'>('chargement')
let numero = 0

const charger = async (): Promise<void> => {
  const mien = ++numero
  try {
    const lue = await api.lire<FicheArbitrageApi>(urlFiche(props.id, props.exercice))
    if (mien !== numero) return
    const ouverture = etat.value !== 'pret'
    fiche.value = lue
    etat.value = 'pret'
    // À l'ouverture (et au changement d'initiative), le focus va sur le premier onglet ; une relecture après écriture ne le déplace pas.
    if (ouverture) {
      await nextTick()
      racine.value?.querySelector<HTMLElement>('[role="tab"]')?.focus()
    }
  } catch (e) {
    if (mien !== numero) return
    // Un ID inconnu (lien collé, initiative supprimée) n'a rien à réessayer : on le dit et on propose de fermer. Une erreur technique garde « Réessayer ».
    etat.value = lireErreurApi(e).code === 'objet_introuvable' ? 'introuvable' : 'erreur'
  }
}
onMounted(charger)
watch(() => [props.id, props.exercice], () => {
  etat.value = 'chargement'
  void charger()
})
/** Après une écriture : la fiche est relue, la page est prévenue. */
const modifie = async (): Promise<void> => {
  await charger()
  emit('modifie')
}
/** Ajuster n'existe que pour qui peut ajuster, ou quand il y a un écart à montrer (coût alloué différent du coût demandé, à la hausse ou à la baisse). */
const ajusterVisible = computed(() => fiche.value !== undefined && (fiche.value.droits.ajustement || Math.abs(fiche.value.budget.montants.reduction) > 0.5))
const onglets = computed(() => (['arbitrer', 'detail', 'ajuster'] as const).filter((cle) => cle !== 'ajuster' || ajusterVisible.value).map((cle) => ({ cle, libelle: t(`budget.fiche.onglet.${cle}`) })))
/** Un lien vers l'onglet Ajuster (ou l'ancien `reduire`) d'une fiche qui n'en a pas retombe sur Arbitrer. */
const ongletAffiche = computed<OngletFiche>(() => (ongletFiche(props.onglet) === 'ajuster' && !ajusterVisible.value ? 'arbitrer' : ongletFiche(props.onglet)))
</script>

<template>
  <Dialogue
    :titre="t('budget.fiche.titre', { id })"
    variante="tiroir"
    voile
    croix
    @ferme="emit('ferme')"
  >
    <div
      ref="racine"
      class="fiche"
      data-testid="fiche-arbitrage"
    >
      <Chargement v-if="etat === 'chargement'" />
      <EtatVide
        v-else-if="etat === 'introuvable'"
        :titre="t('budget.fiche.introuvable')"
        :texte="t('budget.fiche.introuvable_texte', { id })"
        data-testid="fiche-introuvable"
      >
        <template #action>
          <button
            type="button"
            class="fermer-introuvable"
            data-testid="fiche-fermer"
            @click="emit('ferme')"
          >
            {{ t('budget.fiche.fermer') }}
          </button>
        </template>
      </EtatVide>
      <Erreur
        v-else-if="etat === 'erreur'"
        :texte="t('budget.fiche.erreur_chargement')"
        @reessayer="charger"
      />
      <template v-else-if="fiche">
        <header class="entete">
          <p class="ligne-id">
            <IdLink :id="fiche.initiative" />
            <span
              v-if="fiche.portefeuille !== null"
              class="discret"
            >{{ libelle(fiche.portefeuille) }}</span>
            <Pill
              :libelle="fiche.arbitrage.retenue ? t(`priorisation.court.${fiche.arbitrage.priorite}`) : t('budget.grille.non_retenue')"
              :couleur="COULEURS_PRIORITE[fiche.arbitrage.retenue ? fiche.arbitrage.priorite : 'non_retenue'] ?? 'brouillon'"
            />
            <Pill
              v-if="fiche.arbitrage.reliquat"
              :libelle="t('budget.fiche.reliquat')"
              couleur="brouillon"
            />
          </p>
          <h3>{{ fiche.titre }}</h3>
          <div class="mode">
            <BasculeEdition compact />
            <NuxtLink
              :to="`/fiches/${fiche.initiative}`"
              class="complete"
            >
              {{ t('budget.fiche.fiche_complete') }}
            </NuxtLink>
          </div>
        </header>
        <Onglets
          :onglets="onglets"
          :model-value="ongletAffiche"
          :etiquette="t('budget.fiche.onglets')"
          @update:model-value="(o) => emit('onglet', ongletFiche(o))"
        >
          <OngletArbitrer
            v-if="ongletAffiche === 'arbitrer'"
            :fiche="fiche"
            :edition="edition"
            @modifie="modifie"
          />
          <OngletDetail
            v-else-if="ongletAffiche === 'detail'"
            :id="fiche.initiative"
            :exercice="fiche.exercice"
            :lots="fiche.lots"
            :chiffrage="fiche.droits.chiffrage"
            @modifie="modifie"
          />
          <OngletAjuster
            v-else
            :fiche="fiche"
            :edition="edition"
            @modifie="modifie"
          />
        </Onglets>
      </template>
    </div>
  </Dialogue>
</template>

<style scoped>
.fiche { display: grid; gap: 0.9rem; min-width: 0; }
.entete h3 { margin: 0.2rem 0 0; font-size: 1.1rem; overflow-wrap: anywhere; }
.ligne-id { margin: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem; }
.discret { color: var(--texte-secondaire); font-size: 0.85rem; }
.mode { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; margin-top: 0.4rem; }
.complete { color: var(--couleur-accent); font-size: 0.85rem; }
.fermer-introuvable { font: inherit; padding: 0.4rem 1rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
</style>
