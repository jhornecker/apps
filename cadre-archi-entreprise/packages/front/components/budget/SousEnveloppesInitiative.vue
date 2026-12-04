<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { eurosVersK, kVersEuros, NATURES_MONTANT, SOURCES_MONTANT, type ComplementsInitiativeApi, type MontantsInitiativeApi, type NatureMontant, type SousEnveloppeApi, type SourceMontant } from '~/utils/budget'

/**
 * Sous-enveloppes de l'initiative (maquette 31) : libellé, nature, source et montant saisissables, ajout (« + ») et retrait par ligne ;
 * puis la ligne d'accompagnement calculée, le coût total et les ventilations, tous rendus par le serveur. Le composant n'écrit pas :
 * chaque geste annonce la liste complète des sous-enveloppes (`changer`), que l'appelant envoie à la commande.
 */
const props = defineProps<{
  sousEnveloppes: readonly SousEnveloppeApi[]
  montants: MontantsInitiativeApi
  complements: ComplementsInitiativeApi
  annee: number
  modifiable: boolean
}>()
const emit = defineEmits<{ changer: [liste: readonly SousEnveloppeApi[]] }>()
const { t } = useI18n()
const { formaterK } = useFormatBudget()

const lignes = computed(() =>
  props.sousEnveloppes.map((s, i) => ({ cle: String(i), indice: i, ...s, part: props.complements.partsExercice.sousEnveloppes[i] ?? 0 })),
)
const colonnes = computed(() => [
  { cle: 'libelle', libelle: t('budget.initiative.libelle'), tri: false, filtre: false },
  { cle: 'nature', libelle: t('budget.initiative.nature'), tri: false, filtre: false },
  { cle: 'source', libelle: t('budget.initiative.source'), tri: false, filtre: false },
  { cle: 'montant', libelle: `${t('budget.initiative.montant')} (${t('budget.unite.k_euros')})`, tri: false, filtre: false },
  { cle: 'part', libelle: t('budget.initiative.part_exercice', { annee: props.annee }), tri: false, filtre: false },
])
const ajout = computed(() => (props.modifiable ? { libelle: t('budget.initiative.ajouter_sous_enveloppe') } : undefined))
const nomLigne = (l: { libelle: string | null; indice: number }): string => l.libelle ?? `${t('budget.initiative.libelle_defaut')} ${String(l.indice + 1)}`

const remplacer = (indice: number, champs: Partial<SousEnveloppeApi>): void =>
  emit('changer', props.sousEnveloppes.map((s, i) => (i === indice ? { ...s, ...champs } : s)))
const ajouter = (): void => emit('changer', [...props.sousEnveloppes, { libelle: null, montant: 0, nature: 'capex', source: 'interne' }])
const retirer = (indice: number): void => emit('changer', props.sousEnveloppes.filter((_, i) => i !== indice))
const libelleNature = (c: string): string => t(`budget.nature.${c}`)
const libelleSource = (c: string): string => t(`budget.source.${c}`)
const comp = (): ComplementsInitiativeApi['composition'] => props.complements.composition
const k = (v: number): string => formaterK(v)
</script>

<template>
  <ListeGeree
    :titre="t('budget.initiative.sous_enveloppes')"
    :colonnes="colonnes"
    :lignes="lignes"
    cle-ligne="cle"
    :ajout="ajout"
    :vide="{ titre: t('budget.initiative.vide_titre'), texte: t('budget.initiative.vide_texte') }"
    @ajouter="ajouter"
  >
    <template #avant>
      <p class="aide">
        {{ t('budget.initiative.sous_enveloppes_aide') }}
      </p>
    </template>
    <template #cell-libelle="{ ligne }">
      <ChampSaisie
        :model-value="(ligne['libelle'] as string | null)"
        :modifiable="modifiable"
        type="texte"
        gauche
        effacable
        :largeur="22"
        :repli="nomLigne(ligne as { libelle: string | null; indice: number })"
        :etiquette="`${t('budget.initiative.libelle')} · ${nomLigne(ligne as { libelle: string | null; indice: number })}`"
        @valider="(v) => remplacer(ligne['indice'] as number, { libelle: v === null ? null : String(v) })"
      />
    </template>
    <template #cell-nature="{ ligne }">
      <PastilleValeur
        :valeur="(ligne['nature'] as string)"
        :options="NATURES_MONTANT"
        :libelles="libelleNature"
        :vide="t('socle.cellule.vide')"
        :etiquette="t('budget.initiative.changer_nature', { valeur: libelleNature(ligne['nature'] as string) })"
        :menu="t('budget.initiative.menu_nature')"
        :modifiable="modifiable"
        @choisi="(v) => v !== null && remplacer(ligne['indice'] as number, { nature: v as NatureMontant })"
      />
    </template>
    <template #cell-source="{ ligne }">
      <PastilleValeur
        :valeur="(ligne['source'] as string)"
        :options="SOURCES_MONTANT"
        :libelles="libelleSource"
        :vide="t('socle.cellule.vide')"
        :etiquette="t('budget.initiative.changer_source', { valeur: libelleSource(ligne['source'] as string) })"
        :menu="t('budget.initiative.menu_source')"
        :modifiable="modifiable"
        @choisi="(v) => v !== null && remplacer(ligne['indice'] as number, { source: v as SourceMontant })"
      />
    </template>
    <template #cell-montant="{ ligne }">
      <ChampSaisie
        :model-value="eurosVersK(ligne['montant'] as number)"
        :modifiable="modifiable"
        :etiquette="`${t('budget.initiative.montant')} · ${nomLigne(ligne as { libelle: string | null; indice: number })}`"
        @valider="(v) => v !== null && remplacer(ligne['indice'] as number, { montant: kVersEuros(Number(v)) })"
      />
    </template>
    <template #cell-part="{ ligne }">
      <span class="n">{{ k(ligne['part'] as number) }}</span>
    </template>
    <template
      v-if="modifiable"
      #gestes="{ ligne }"
    >
      <button
        type="button"
        class="retirer"
        :aria-label="t('budget.initiative.retirer_sous_enveloppe', { libelle: nomLigne(ligne as { libelle: string | null; indice: number }) })"
        @click="retirer(ligne['indice'] as number)"
      >
        {{ t('budget.symbole.retirer') }}
      </button>
    </template>
    <div
      v-if="sousEnveloppes.length > 0"
      class="calcul"
    >
      <dl>
        <dt>
          <i>{{ t('budget.initiative.accompagnement') }}</i>
          <span class="aide"> · {{ t('budget.initiative.accompagnement_aide', { pct: complements.accompagnementPct, externe: k(comp().externe) }) }}</span>
        </dt>
        <dd data-testid="accompagnement">
          {{ k(montants.accompagnement.demande) }} <span class="aide">{{ k(complements.partsExercice.accompagnement) }}</span>
        </dd>
        <dt class="total">
          {{ t('budget.initiative.cout_total') }}
        </dt>
        <dd
          class="total"
          data-testid="cout-total"
        >
          {{ k(montants.coutTotalDemande) }} <span class="aide">{{ k(montants.buildExercice) }}</span>
        </dd>
        <dt class="aide">
          {{ t('budget.initiative.dont_capex_opex') }}
        </dt>
        <dd class="aide">
          <span data-testid="capex-opex">{{ k(comp().capex) }} · {{ k(comp().opex) }}</span>{{ ' ' }}<span
            class="aide"
            data-testid="capex-opex-exercice"
          >{{ k(montants.compositionExercice.capex) }} · {{ k(montants.compositionExercice.opex) }}</span>
        </dd>
        <dt class="aide">
          {{ t('budget.initiative.dont_interne_externe') }}
        </dt>
        <dd class="aide">
          <span data-testid="interne-externe">{{ k(complements.chargeInterne.euros) }} · {{ k(comp().externe) }}</span>{{ ' ' }}<span
            class="aide"
            data-testid="interne-externe-exercice"
          >{{ k(montants.compositionExercice.chargeInterneEuros) }} · {{ k(montants.compositionExercice.externe) }}</span>
        </dd>
      </dl>
      <p class="aide note">
        {{ t('budget.initiative.sous_enveloppes_note', { pct: complements.accompagnementPct }) }}
      </p>
    </div>
  </ListeGeree>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.82rem; }
.n { font-variant-numeric: tabular-nums; }
.retirer { font: inherit; padding: 0.1rem 0.4rem; border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; border-radius: var(--rayon-petit); }
.retirer:hover, .retirer:focus-visible { background: var(--surface-douce); color: var(--texte); }
.calcul { margin-top: 0.75rem; }
dl { display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 1rem; margin: 0; padding: 0.8rem 1rem; background: var(--surface-douce); border-radius: var(--rayon); font-variant-numeric: tabular-nums; }
dt, dd { margin: 0; }
dd [data-testid="capex-opex-exercice"], dd [data-testid="interne-externe-exercice"] { margin-left: 0.6rem; opacity: 0.8; }
dd { text-align: right; }
.total { font-weight: 700; border-top: 1px solid var(--bordure); padding-top: 0.4rem; }
.note { margin: 0.75rem 0 0; }
</style>
