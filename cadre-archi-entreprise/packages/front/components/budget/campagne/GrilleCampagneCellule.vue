<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { periodeDeCampagne, type LigneGrilleCampagneApi } from '~/utils/grille-campagne'
import { teintePortefeuille } from '~/utils/roadmap'

/**
 * Cellules de l'étape Arbitrer (UX-E04-F17) : case Retenue ou Projetée (ou la pastille d'une engagée, d'une retenue vue de l'annuelle), ID qui ouvre la fiche,
 * titre et icône d'alerte (Q1), portefeuille, build (« dont T1 »), cumul. Mise en forme seulement ; la case et le build annoncent le geste, l'appelant écrit.
 */
const props = withDefaults(defineProps<{
  colonne: 'choix' | 'initiative' | 'titre' | 'portefeuille' | 'build' | 'cumul'
  ligne: LigneGrilleCampagneApi
  annuelle: boolean
  /** Libellé court de la campagne (« T1 ») : « dont T1 ». */
  court: string
  portefeuilles: readonly string[]
  libelle: (code: string) => string
  edition: boolean
  refus?: string
}>(), { refus: '' })
const emit = defineEmits<{ choix: [coche: boolean]; retention: [retenir: boolean]; ouvrir: []; build: [kEuros: number | string | null] }>()
const { t } = useI18n()
const { formaterK } = useFormatBudget()
const l = computed(() => props.ligne)
const courtDe = (campagne: string | null): string => { const p = periodeDeCampagne(campagne); return p === null ? '' : t(`budget.periode_campagne.${p}`) }
const teinte = computed(() => `teinte-${String(teintePortefeuille(props.portefeuilles, l.value.portefeuille ?? ''))}`)
</script>

<template>
  <template v-if="colonne === 'choix'">
    <!-- Annuelle : la pastille « retenue / non retenue » est un bouton (mêmes commandes et mêmes droits que la case de la période ; le serveur choisit la campagne de période). -->
    <button
      v-if="annuelle && l.choix.nature === 'retenue'"
      type="button"
      class="retention"
      :disabled="!(edition && l.modifiable.retention)"
      :title="t('budget.arbitrer.choix.retirer_retenue', { campagne: courtDe(l.choix.campagne) })"
      :data-testid="`retention-${l.initiative}`"
      @click="emit('retention', false)"
    >
      <Pill
        :libelle="l.reliquat ? t('budget.grille.reliquat') : t('budget.arbitrer.choix.retenue', { campagne: courtDe(l.choix.campagne) })"
        couleur="conforme"
      />
    </button>
    <Infobulle
      v-else-if="l.choix.nature !== 'case'"
      :titre="l.choix.nature === 'engagee' ? t('budget.arbitrer.choix.engagee', { campagne: courtDe(l.choix.campagne) }) : t('budget.arbitrer.choix.retenue_dans', { campagne: courtDe(l.choix.campagne) })"
    >
      <Pill
        :libelle="l.choix.nature === 'engagee' ? courtDe(l.choix.campagne) : t('budget.arbitrer.choix.retenue', { campagne: courtDe(l.choix.campagne) })"
        :couleur="l.choix.nature === 'engagee' ? 'brouillon' : 'conforme'"
      />
    </Infobulle>
    <span
      v-else
      class="choix-case"
    >
      <input
        type="checkbox"
        :checked="l.choix.coche"
        :disabled="!(edition && l.modifiable.choix)"
        :aria-label="t(annuelle ? 'budget.arbitrer.choix.projeter' : 'budget.arbitrer.choix.retenir', { id: l.initiative })"
        :data-testid="`choix-${l.initiative}`"
        @change="emit('choix', ($event.target as HTMLInputElement).checked)"
      >
      <button
        v-if="annuelle"
        type="button"
        class="retention"
        :disabled="!(edition && l.modifiable.retention)"
        :title="l.choix.coche ? t('budget.arbitrer.choix.projeter_retirer', { id: l.initiative }) : t('budget.arbitrer.choix.projeter', { id: l.initiative })"
        :data-testid="`retention-${l.initiative}`"
        @click="emit('choix', !l.choix.coche)"
      >
        <Pill
          :libelle="l.choix.coche ? t('budget.arbitrer.choix.retenue_annuelle') : t('budget.arbitrer.choix.non_retenue')"
          :couleur="l.choix.coche ? 'accent' : 'brouillon'"
        />
      </button>
    </span>
  </template>
  <button
    v-else-if="colonne === 'initiative'"
    :id="`ligne-${l.initiative}`"
    type="button"
    class="id"
    :aria-label="t('budget.grille.ouvrir_fiche', { id: l.initiative })"
    :data-testid="`ouvrir-${l.initiative}`"
    @click="emit('ouvrir')"
  >
    {{ l.initiative }}
  </button>
  <span
    v-else-if="colonne === 'titre'"
    class="titre"
  >
    {{ l.titre }}
    <Pill
      v-if="l.reliquat && !(annuelle && l.choix.nature === 'retenue')"
      :libelle="t('budget.grille.reliquat')"
      couleur="brouillon"
    />
    <Infobulle
      v-if="l.alertes.length > 0"
      :titre="t('budget.arbitrer.alertes')"
      :liste="[...l.alertes.map((a) => t(`budget.grille.alerte.${a}`)), ...l.dependancesNonTenues]"
    >
      <span
        class="alerte"
        role="img"
        :aria-label="t('budget.arbitrer.alertes_ligne', { n: l.alertes.length })"
        :data-testid="`alerte-${l.initiative}`"
      >{{ t('budget.symbole.alerte') }}</span>
    </Infobulle>
  </span>
  <span
    v-else-if="colonne === 'portefeuille'"
    class="portefeuille"
    :class="teinte"
  >{{ l.portefeuille === null ? '—' : libelle(l.portefeuille) }}</span>
  <template v-else-if="colonne === 'build'">
    <ChampSaisie
      v-if="edition && l.modifiable.etalement"
      :model-value="l.buildExercice / 1000"
      :etiquette="t('budget.grille.changer_build', { id: l.initiative })"
      :largeur="5"
      :erreur="refus"
      modifiable
      effacable
      @valider="(v) => emit('build', v)"
    />
    <template v-else>
      {{ formaterK(l.buildExercice) }}
    </template>
    <small
      v-if="l.partPeriode !== null"
      class="discret"
    >{{ t('budget.arbitrer.dont', { periode: court, montant: formaterK(l.partPeriode) }) }}</small>
  </template>
  <template v-else>
    <span
      v-if="l.cumul === null"
      class="discret"
    >{{ l.reliquat ? t('budget.grille.hors_cumul') : '—' }}</span>
    <template v-else>
      {{ formaterK(l.cumul) }}
    </template>
  </template>
</template>

<style scoped>
.discret { color: var(--texte-secondaire); display: block; font-size: 0.78rem; }
.id { font: inherit; border: 0; background: none; padding: 0; cursor: pointer; color: var(--couleur-accent); font-weight: 600; text-decoration: underline; white-space: nowrap; }
.titre { overflow-wrap: break-word; }
.alerte { margin-left: 0.3rem; font-weight: 700; color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.portefeuille { display: inline-flex; align-items: center; gap: 0.35rem; white-space: nowrap; --teinte: var(--portefeuille-0); }
.portefeuille::before { content: ''; flex: none; width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--teinte); }
.teinte-1 { --teinte: var(--portefeuille-1); } .teinte-2 { --teinte: var(--portefeuille-2); } .teinte-3 { --teinte: var(--portefeuille-3); }
.teinte-4 { --teinte: var(--portefeuille-4); } .teinte-5 { --teinte: var(--portefeuille-5); } .teinte-6 { --teinte: var(--portefeuille-6); }
.choix-case { display: inline-flex; align-items: center; gap: 0.5rem; }
.retention { padding: 0; border: 0; background: none; font: inherit; cursor: pointer; }
.retention:disabled { cursor: default; }
</style>
