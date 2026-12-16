<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import OngletArbitrer from '~/components/budget/fiche/OngletArbitrer.vue'
import OngletDetail from '~/components/budget/fiche/OngletDetail.vue'
import OngletResteAFaire from '~/components/budget/fiche/OngletResteAFaire.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Onglets from '~/components/socle/Onglets.vue'
import Pill from '~/components/socle/Pill.vue'
import { COULEURS_PRIORITE } from '~/composables/useGrilleGestes'
import { useModeEdition } from '~/composables/useModeEdition'
import { lireErreurApi } from '~/utils/actions'
import { lienFiche } from '~/utils/ids'
import { ongletFiche, type FicheArbitrageApi, type OngletFiche } from '~/utils/fiche-arbitrage'

/**
 * Fiche latérale (UX-E04-F07, F20) : le panneau qui s'ouvre depuis la grille et les autres vues de la campagne (Arbitrer, Détail, Ajuster = revue du reste à
 * faire). Elle n'a aucune règle : elle lit `GET /budget/initiatives/:id/fiche-arbitrage` (avec la campagne de la page), relit après chaque écriture et prévient
 * la page (`modifie`). Le stylo ✎ (Q4) modifie cette initiative seule sans passer la page en Édition : un masque local à la fiche, absent quand la page est déjà
 * en Édition, relâché à la fermeture. L'ID ouvre la fiche complète dans un nouvel onglet. Les droits viennent du serveur.
 */
const props = withDefaults(defineProps<{ id: string; exercice: string; onglet: OngletFiche; libelle: (code: string) => string; campagne?: string | null }>(), { campagne: null })
const emit = defineEmits<{ ferme: []; onglet: [onglet: OngletFiche]; modifie: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { edition } = useModeEdition()
const fiche = ref<FicheArbitrageApi | undefined>(undefined)
const racine = ref<HTMLElement | null>(null)
const etat = ref<'chargement' | 'erreur' | 'introuvable' | 'pret'>('chargement')
/** Stylo de la fiche : relâché à chaque ouverture (nouvelle initiative). */
const stylo = ref(false)
const editionFiche = computed(() => edition.value || stylo.value)
let numero = 0

const charger = async (): Promise<void> => {
  const mien = ++numero
  try {
    const lue = await api.lireFicheArbitrage({ id: props.id, exercice: props.exercice, campagne: props.campagne })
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
  stylo.value = false
  void charger()
})
watch(() => props.campagne, () => { void charger() })
/** Après une écriture : la fiche est relue, la page est prévenue. */
const modifie = async (): Promise<void> => {
  await charger()
  emit('modifie')
}
const onglets = computed(() => (['arbitrer', 'detail', 'ajuster'] as const).map((cle) => ({ cle, libelle: t(`budget.fiche.onglet.${cle}`) })))
const ongletAffiche = computed<OngletFiche>(() => ongletFiche(props.onglet))
/** « retenue », « projetée » ou « ni retenue ni projetée » (sous-titre de la maquette). */
const situation = computed(() => (fiche.value === undefined ? '' : fiche.value.campagne.retenueDans !== null ? 'retenue' : fiche.value.campagne.projetee ? 'projetee' : 'ni_ni'))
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
          <div class="identite">
            <a
              :href="lienFiche(fiche.initiative)"
              target="_blank"
              rel="noopener"
              class="id"
              data-testid="fiche-id"
            >{{ fiche.initiative }}<span class="visuel-cache"> {{ t('budget.fiche.ouvrir_nouvel_onglet') }}</span></a>
            <h3>{{ fiche.titre }}</h3>
            <p class="sous">
              <span v-if="fiche.portefeuille !== null">{{ libelle(fiche.portefeuille) }} {{ t('budget.symbole.point') }} </span>
              <Pill
                :libelle="t(`priorisation.court.${fiche.arbitrage.priorite}`)"
                :couleur="COULEURS_PRIORITE[fiche.arbitrage.priorite] ?? 'brouillon'"
              />
              {{ t('budget.symbole.point') }} {{ t(`situation_exercice.situation.${situation}`) }}
              <Pill
                v-if="fiche.arbitrage.reliquat"
                :libelle="t('budget.fiche.reliquat')"
                couleur="brouillon"
              />
            </p>
          </div>
          <button
            v-if="!edition"
            type="button"
            class="stylo"
            :class="{ actif: stylo }"
            :aria-pressed="stylo"
            :aria-label="t('budget.fiche.stylo')"
            data-testid="fiche-stylo"
            @click="stylo = !stylo"
          >
            {{ t('budget.symbole.edition') }}
          </button>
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
            :edition="editionFiche"
            :campagne="campagne"
            @modifie="modifie"
          />
          <OngletDetail
            v-else-if="ongletAffiche === 'detail'"
            :fiche="fiche"
          />
          <OngletResteAFaire
            v-else
            :fiche="fiche"
            :edition="editionFiche"
            @modifie="modifie"
          />
        </Onglets>
      </template>
    </div>
  </Dialogue>
</template>

<style scoped>
.fiche { display: grid; gap: 0.9rem; min-width: 0; }
@media (max-width: 56.25rem) { .fiche { grid-template-columns: minmax(0, 1fr); } }
.entete { display: flex; align-items: flex-start; gap: 0.6rem; }
.identite { min-width: 0; flex: 1; }
.id { color: var(--couleur-accent); font-weight: 700; }
.entete h3 { margin: 0.2rem 0 0; font-size: 1.1rem; overflow-wrap: anywhere; }
.sous { margin: 0.2rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; }
.stylo { font: inherit; font-size: 1rem; border: 1px solid var(--bordure); background: none; border-radius: var(--rayon-petit); padding: 0.1rem 0.45rem; cursor: pointer; color: var(--texte-secondaire); }
.stylo.actif { background: var(--couleur-accent); border-color: transparent; color: var(--surface); }
.fermer-introuvable { font: inherit; padding: 0.4rem 1rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
