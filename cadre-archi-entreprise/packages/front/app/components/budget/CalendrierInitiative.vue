<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import Carte from '~/components/socle/Carte.vue'
import { STATUTS_BUDGET, dureesProposees, trimestresDemarrage, type StatutBudget } from '~/utils/budget'
import type { CouleurStatut } from '~/utils/statuts'
import { lireTrimestre } from '~/utils/trimestres'

/**
 * Calendrier de l'initiative (maquette 31) : trimestre de démarrage, durée, trimestre souhaité (pour mémoire) et statut budget.
 * Le démarrage et la durée se saisissent ensemble (une commande) ; le statut budget est une commande à part, réservée à l'architecte
 * et au décideur. Le composant n'écrit pas : il annonce `demarrer` et `statuer`.
 */
const props = defineProps<{
  demarrage: string | null
  duree: number | null
  souhaite: string | null
  statut: StatutBudget | null
  annee: number
  modifiable: boolean
  statutModifiable: boolean
}>()
const emit = defineEmits<{ demarrer: [demarrage: string | null, duree: number | null]; statuer: [statut: StatutBudget | null] }>()
const { t } = useI18n()

const trimestre = (q: string): string => {
  const l = lireTrimestre(q)
  return l === undefined ? q : t('budget.trimestre', { rang: l.rang, annee: l.annee })
}
const COULEURS: Readonly<Record<string, CouleurStatut>> = { entrant_roadmap: 'brouillon', qualifiee: 'attente', engagee: 'conforme', non_retenue: 'ecart' }
const libelleStatut = (c: string): string => t(`budget.statut.${c}`)
const choisirDemarrage = (v: string | null): void => emit('demarrer', v, props.duree)
const saisirDuree = (v: number | string | null): void => {
  if (v !== null) emit('demarrer', props.demarrage, Number(v))
}
</script>

<template>
  <Carte :titre="t('budget.initiative.calendrier')">
    <div class="lignes">
      <span>{{ t('budget.initiative.demarrage') }}</span>
      <PastilleValeur
        :valeur="demarrage"
        :options="trimestresDemarrage(annee)"
        :groupe="(q) => q.slice(0, 4)"
        :libelles="trimestre"
        :vide="t('budget.initiative.non_place')"
        :etiquette="t('budget.initiative.changer_demarrage', { valeur: demarrage === null ? t('budget.initiative.non_place') : trimestre(demarrage) })"
        :menu="t('budget.initiative.menu_demarrage')"
        :modifiable="modifiable"
        effacable
        @choisi="choisirDemarrage"
      />
      <span>{{ t('budget.initiative.duree') }}</span>
      <PastilleValeur
        :valeur="duree === null ? null : String(duree)"
        :options="dureesProposees(duree)"
        :libelles="(n) => t('budget.initiative.duree_valeur', { n: Number(n) }, Number(n))"
        :vide="t('budget.initiative.duree_vide')"
        :etiquette="t('budget.initiative.changer_duree', { valeur: duree === null ? t('budget.initiative.duree_vide') : t('budget.initiative.duree_valeur', { n: duree }, duree) })"
        :menu="t('budget.initiative.menu_duree')"
        :modifiable="modifiable"
        @choisi="saisirDuree"
      />
      <span>{{ t('budget.initiative.souhaite') }} <span class="aide">· {{ t('budget.initiative.souhaite_aide') }}</span></span>
      <span class="aide">{{ souhaite === null ? t('socle.cellule.vide') : trimestre(souhaite) }}</span>
      <span>{{ t('budget.initiative.statut_budget') }}</span>
      <PastilleValeur
        :valeur="statut"
        :options="STATUTS_BUDGET"
        :libelles="libelleStatut"
        :vide="t('budget.initiative.non_defini')"
        :couleurs="COULEURS"
        :etiquette="t('budget.initiative.changer_statut', { valeur: statut === null ? t('budget.initiative.non_defini') : libelleStatut(statut) })"
        :menu="t('budget.initiative.menu_statut')"
        :modifiable="statutModifiable"
        effacable
        @choisi="(v) => emit('statuer', v as StatutBudget | null)"
      />
    </div>
  </Carte>
</template>

<style scoped>
.lignes { display: grid; grid-template-columns: 1fr auto; gap: 0.75rem 1rem; align-items: center; justify-items: end; }
.lignes > span:nth-child(odd) { justify-self: start; }
.valeur { display: inline-flex; align-items: center; gap: 0.4rem; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
