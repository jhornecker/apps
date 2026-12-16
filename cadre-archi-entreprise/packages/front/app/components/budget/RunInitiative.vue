<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { DEBUTS_RUN, NATURES_RUN, type RunApi } from '~/utils/budget'

/**
 * Run nouveau de l'initiative (maquette 31) : montant annuel (négatif pour un décommissionnement), début et nature. Sans run, un seul
 * champ propose d'en saisir un (début « livraison », nature « autre » par défaut) ; vider le montant retire le run. Le composant
 * n'écrit pas : il annonce `changer` avec le run complet, ou `null`.
 */
const props = defineProps<{ run: RunApi | null; modifiable: boolean }>()
const emit = defineEmits<{ changer: [run: RunApi | null] }>()
const { t } = useI18n()
const libelleDebut = (c: string): string => t(`budget.run_debut.${c}`)
const libelleNature = (c: string): string => t(`budget.run_nature.${c}`)
const saisirMontant = (v: number | string | null): void => {
  if (v === null) emit('changer', null)
  else emit('changer', { debut: 'livraison', nature: 'autre', ...props.run, annuel: Math.round(Number(v)) })
}
const choisir = (champs: Partial<RunApi>): void => {
  if (props.run !== null) emit('changer', { ...props.run, ...champs })
}
</script>

<template>
  <Carte :titre="t('budget.initiative.run')">
    <template #action>
      <small class="aide">{{ t('budget.initiative.run_aide') }}</small>
    </template>
    <div class="lignes">
      <span>{{ t('budget.initiative.run_montant') }} <span class="aide">· {{ t('budget.initiative.run_montant_aide') }}</span></span>
      <span class="valeur">
        <ChampSaisie
          :model-value="run?.annuel ?? null"
          unite="€"
          :largeur="9"
          :modifiable="modifiable"
          :etiquette="t('budget.initiative.run_montant')"
          :repli="t('budget.initiative.run_aucun')"
          effacable
          @valider="saisirMontant"
        /> {{ t('budget.unite.euros') }}
      </span>
      <template v-if="run !== null">
        <span>{{ t('budget.initiative.run_debut') }} <span class="aide">· {{ t('budget.initiative.run_debut_aide') }}</span></span>
        <PastilleValeur
          :valeur="run.debut"
          :options="DEBUTS_RUN"
          :libelles="libelleDebut"
          :vide="t('socle.cellule.vide')"
          :etiquette="t('budget.initiative.changer_run_debut', { valeur: libelleDebut(run.debut) })"
          :menu="t('budget.initiative.menu_run_debut')"
          :modifiable="modifiable"
          @choisi="(v) => v !== null && choisir({ debut: v as RunApi['debut'] })"
        />
        <span>{{ t('budget.initiative.run_nature') }} <span class="aide">· {{ t('budget.initiative.run_nature_aide') }}</span></span>
        <PastilleValeur
          :valeur="run.nature"
          :options="NATURES_RUN"
          :libelles="libelleNature"
          :vide="t('socle.cellule.vide')"
          :etiquette="t('budget.initiative.changer_run_nature', { valeur: libelleNature(run.nature) })"
          :menu="t('budget.initiative.menu_run_nature')"
          :modifiable="modifiable"
          @choisi="(v) => v !== null && choisir({ nature: v as RunApi['nature'] })"
        />
      </template>
    </div>
    <p
      v-if="modifiable && run !== null && run.nature === 'autre' && run.debut === 'livraison'"
      class="aide"
      role="status"
      data-testid="run-valeurs-par-defaut"
    >
      {{ t('budget.initiative.run_par_defaut') }}
    </p>
  </Carte>
</template>

<style scoped>
.lignes { display: grid; grid-template-columns: 1fr auto; gap: 0.75rem 1rem; align-items: center; justify-items: end; }
.lignes > span:nth-child(odd) { justify-self: start; }
.valeur { display: inline-flex; align-items: center; gap: 0.4rem; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
</style>
