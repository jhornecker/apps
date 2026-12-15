<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import TableauSousEnveloppes from '~/components/budget/TableauSousEnveloppes.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { NATURES_MONTANT, SOURCES_MONTANT, type ComplementsInitiativeApi, type MontantsInitiativeApi, type NatureMontant, type SousEnveloppeApi, type SourceMontant } from '~/utils/budget'

/**
 * Sous-enveloppes de l'initiative (maquette 31) : libellé, nature, source et montant saisissables, ajout (« + ») et retrait par ligne ;
 * puis le tableau des deux découpages du coût (UX-E04-F20, RV6 : `TableauSousEnveloppes`), rendu par le serveur. Le composant n'écrit pas :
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
  { cle: 'montant', libelle: `${t('budget.initiative.montant')} (${t('budget.unite.euros')})`, tri: false, filtre: false },
  { cle: 'part', libelle: t('budget.initiative.part_exercice', { annee: props.annee }), tri: false, filtre: false },
])
const ajout = computed(() => (props.modifiable ? { libelle: t('budget.initiative.ajouter_sous_enveloppe') } : undefined))
const nomLigne = (l: { libelle: string | null; indice: number }): string => l.libelle ?? `${t('budget.initiative.libelle_defaut')} ${String(l.indice + 1)}`

/**
 * Liste en cours de saisie : deux champs quittés l'un après l'autre (Tab) envoient deux listes avant que la relecture n'ait rendu la première.
 * Chaque geste part de la dernière liste envoyée, pas de celle, encore ancienne, que le parent affiche. Elle s'efface dès que le parent
 * affiche la liste envoyée (ou autre chose : un refus, une relecture).
 */
const envoyee = ref<readonly SousEnveloppeApi[] | null>(null)
watch(() => props.sousEnveloppes, (liste) => { if (envoyee.value === null || JSON.stringify(liste) === JSON.stringify(envoyee.value)) envoyee.value = null })
const base = (): readonly SousEnveloppeApi[] => envoyee.value ?? props.sousEnveloppes
const envoyer = (liste: readonly SousEnveloppeApi[]): void => {
  envoyee.value = liste
  emit('changer', liste)
}
const remplacer = (indice: number, champs: Partial<SousEnveloppeApi>): void =>
  envoyer(base().map((s, i) => (i === indice ? { ...s, ...champs } : s)))
const ajouter = (): void => envoyer([...base(), { libelle: null, montant: 0, nature: 'capex', source: 'interne' }])
const retirer = (indice: number): void => envoyer(base().filter((_, i) => i !== indice))
const libelleNature = (c: string): string => t(`budget.nature.${c}`)
const libelleSource = (c: string): string => t(`budget.source.${c}`)
const k = (v: number): string => formaterK(v)
</script>

<template>
  <ListeGeree
    data-testid="sous-enveloppes"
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
        data-champ-montant
        :model-value="(ligne['montant'] as number)"
        unite="€"
        :largeur="9"
        :modifiable="modifiable"
        :etiquette="`${t('budget.initiative.montant')} · ${nomLigne(ligne as { libelle: string | null; indice: number })}`"
        @valider="(v) => v !== null && remplacer(ligne['indice'] as number, { montant: Math.round(Number(v)) })"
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
      <TableauSousEnveloppes
        :tableau="complements.tableau"
        :annee="annee"
        :accompagnement-pct="complements.accompagnementPct"
      />
    </div>
  </ListeGeree>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.82rem; }
.n { font-variant-numeric: tabular-nums; }
.retirer { font: inherit; padding: 0.1rem 0.4rem; border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; border-radius: var(--rayon-petit); }
.retirer:hover, .retirer:focus-visible { background: var(--surface-douce); color: var(--texte); }
.calcul { margin-top: 0.75rem; }
</style>
