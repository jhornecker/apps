<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { NATURES_MONTANT, type LigneEnveloppeApi, type NatureMontant } from '~/utils/budget'

/**
 * Saisie d'une enveloppe en lignes (UX-E04-F21, RG-VEN-01), partagée par la carte « Enveloppe globale » et la fenêtre d'enveloppe d'un portefeuille, sur le modèle
 * de `SousEnveloppesInitiative` : libellé, nature (pastille CAPEX / OPEX, capex par défaut) et montant en euros, « + » et retrait par ligne. Le composant n'écrit pas :
 * chaque geste annonce la liste complète des lignes (`changer`), que l'appelant envoie à la commande. Le total est celui du serveur (`total`, euros) : le front n'additionne rien.
 */
const props = defineProps<{ lignes: readonly LigneEnveloppeApi[]; total: number | null; modifiable: boolean; nom: string }>()
const emit = defineEmits<{ changer: [liste: readonly LigneEnveloppeApi[]] }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()

const lignesVue = computed(() => props.lignes.map((l, i) => ({ cle: String(i), indice: i, ...l })))
const colonnes = computed(() => [
  { cle: 'libelle', libelle: t('budget_ventile.lignes.libelle'), tri: false, filtre: false },
  { cle: 'nature', libelle: t('budget_ventile.lignes.nature'), tri: false, filtre: false },
  { cle: 'montant', libelle: `${t('budget_ventile.lignes.montant')} (${t('budget.unite.euros')})`, tri: false, filtre: false },
])
const ajout = computed(() => (props.modifiable ? { libelle: t('budget_ventile.lignes.ajouter') } : undefined))
const nomLigne = (l: { libelle: string | null; indice: number }): string => l.libelle ?? `${t('budget_ventile.lignes.libelle_defaut')} ${String(l.indice + 1)}`
const libelleNature = (c: string): string => t(`budget_ventile.nature.${c}`)
const remplacer = (indice: number, champs: Partial<LigneEnveloppeApi>): void => emit('changer', props.lignes.map((l, i) => (i === indice ? { ...l, ...champs } : l)))
// Première ligne d'une enveloppe déjà saisie sans ligne : le total existant devient une ligne CAPEX (comme une enveloppe sans lignes = tout CAPEX), sinon le « + » le remettrait à 0.
const ajouter = (): void => {
  const reprise: readonly LigneEnveloppeApi[] = props.lignes.length === 0 && props.total !== null && props.total > 0
    ? [{ libelle: null, nature: 'capex', montant: props.total }]
    : props.lignes
  emit('changer', [...reprise, { libelle: null, nature: 'capex', montant: 0 }])
}
const retirer = (indice: number): void => emit('changer', props.lignes.filter((_, i) => i !== indice))
</script>

<template>
  <ListeGeree
    :titre="`${t('budget_ventile.lignes.titre')} · ${nom}`"
    :colonnes="colonnes"
    :lignes="lignesVue"
    cle-ligne="cle"
    :ajout="ajout"
    :vide="{ titre: t('budget_ventile.lignes.vide_titre'), texte: t('budget_ventile.lignes.vide_texte') }"
    data-testid="lignes-enveloppe"
    @ajouter="ajouter"
  >
    <template #avant>
      <p class="aide">
        {{ t('budget_ventile.lignes.aide') }}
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
        :etiquette="`${t('budget_ventile.lignes.libelle')} · ${nomLigne(ligne as { libelle: string | null; indice: number })}`"
        @valider="(v) => remplacer(ligne['indice'] as number, { libelle: v === null ? null : String(v) })"
      />
    </template>
    <template #cell-nature="{ ligne }">
      <PastilleValeur
        :valeur="(ligne['nature'] as string)"
        :options="NATURES_MONTANT"
        :libelles="libelleNature"
        :vide="t('socle.cellule.vide')"
        :etiquette="t('budget_ventile.lignes.changer_nature', { valeur: libelleNature(ligne['nature'] as string) })"
        :menu="t('budget_ventile.lignes.menu_nature')"
        :modifiable="modifiable"
        @choisi="(v) => v !== null && remplacer(ligne['indice'] as number, { nature: v as NatureMontant })"
      />
    </template>
    <template #cell-montant="{ ligne }">
      <ChampSaisie
        :model-value="(ligne['montant'] as number) / 1000"
        unite="k€"
        :largeur="9"
        :modifiable="modifiable"
        :etiquette="`${t('budget_ventile.lignes.montant')} · ${nomLigne(ligne as { libelle: string | null; indice: number })}`"
        @valider="(v) => v !== null && remplacer(ligne['indice'] as number, { montant: Math.round(Number(v) * 1000) })"
      />
    </template>
    <template
      v-if="modifiable"
      #gestes="{ ligne }"
    >
      <button
        type="button"
        class="retirer"
        :aria-label="t('budget_ventile.lignes.retirer', { libelle: nomLigne(ligne as { libelle: string | null; indice: number }) })"
        @click="retirer(ligne['indice'] as number)"
      >
        {{ t('budget.symbole.retirer') }}
      </button>
    </template>
    <p
      class="total"
      data-testid="lignes-total"
    >
      {{ total === null ? t('budget_ventile.lignes.total_vide') : t('budget_ventile.lignes.total', { total: formaterMontantK(total) }) }}
    </p>
  </ListeGeree>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.82rem; }
.total { margin: 0.6rem 0 0; font-weight: 600; font-variant-numeric: tabular-nums; }
.retirer { font: inherit; padding: 0.1rem 0.4rem; border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; border-radius: var(--rayon-petit); }
.retirer:hover, .retirer:focus-visible { background: var(--surface-douce); color: var(--texte); }
</style>
