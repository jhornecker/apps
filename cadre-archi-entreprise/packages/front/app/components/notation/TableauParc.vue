<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import CelluleNote from '~/components/notation/CelluleNote.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useSignalRevue } from '~/composables/useSignalRevue'
import type { Ligne } from '~/utils/tableau'
import { COULEUR_CRITICITE, COULEUR_TIME, CRITICITES, type Criticite, type LigneParc, type NotationParcApi } from '~/utils/notation'

/**
 * Tableau de notation du parc (maquette 06, vue parc) : tri par le serveur (`triExterne`), saisie directe des cases annoncées modifiables
 * (criticité, utilisateurs, notes retenues). Chaque case écrit sa commande, puis le tableau se relit.
 */
defineProps<{ parc: NotationParcApi }>()
const emit = defineEmits<{ trier: [tri: { cle: string; sens: 'asc' | 'desc' }]; change: [] }>()
const { t } = useI18n()
const { texteSignal } = useSignalRevue()
const api = useApiNotation()
const apiObjets = useApiObjets()
const utilisateurs = useEnvoi()
const CLES = ['application', 'criticite', 'utilisateurs', 'sante', 'adequation', 'time', 'priorite', 'etat'] as const
const colonnes = computed(() => CLES.map((cle) => ({ cle, libelle: t(`notation.parc.colonne.${cle}`), ...(cle === 'application' ? { entete: true } : {}), ...(cle === 'utilisateurs' ? { aligne: 'droite' as const } : {}) })))
const ligne = (l: Ligne): LigneParc => l as LigneParc
const optionsCriticite = (l: LigneParc) => (l.modifiable ? CRITICITES.map((c) => ({ valeur: c, libelle: t(`code.criticite.${c}`), couleur: COULEUR_CRITICITE[c] })) : [])
const ecrireCriticite = (l: LigneParc) => async (valeur: string): Promise<boolean> => {
  if (valeur === l.criticite) return false
  await apiObjets.mettreAJourApplication({ id: l.application, criticite: valeur as Criticite })
  return true
}
const ecrireUtilisateurs = async (l: LigneParc, valeur: number | string | null): Promise<void> => {
  if (await utilisateurs.executer(() => api.renseignerCriteres({ id: l.application, nombreUtilisateurs: valeur === null ? null : Number(valeur) }))) emit('change')
}
/** « M » : une note saisie à la main, ou un TIME décidé sans note retenue (APP-010 de la maquette 06) ; faits rendus par le serveur. */
const timeLibelle = (l: LigneParc): string => {
  const code = l.time.propose ?? l.time.decide
  if (code === null) return t('notation.parc.non_placee')
  const main = l.marques.placeeALaMain || l.time.propose === null
  return [t(`notation.time.${code}`), ...(main ? [t('notation.parc.marque_main')] : [])].join(t('notation.symbole.point'))
}
const timeCouleur = (l: LigneParc) => {
  const code = l.time.propose ?? l.time.decide
  return code === null ? ('ecart' as const) : COULEUR_TIME[code]
}
const motifRevue = (l: LigneParc): string => {
  const s = l.revue.motifs[0]
  return s === undefined ? '' : texteSignal(s)
}
</script>

<template>
  <Tableau
    :colonnes="colonnes"
    :lignes="parc.lignes"
    cle-ligne="application"
    :tri-externe="parc.tri"
    dense
    @trier="emit('trier', $event)"
  >
    <template #cell-application="{ ligne: l }">
      <IdLink
        :id="ligne(l).application"
        :titre="ligne(l).titre"
        en-ligne
      />
    </template>
    <template #cell-criticite="{ ligne: l }">
      <PastilleEditable
        :libelle="t(`code.criticite.${ligne(l).criticite}`)"
        :couleur="COULEUR_CRITICITE[ligne(l).criticite]"
        :options="optionsCriticite(ligne(l))"
        :etiquette="t('notation.parc.changer_criticite', { app: ligne(l).application, valeur: t(`code.criticite.${ligne(l).criticite}`) })"
        :menu="t('notation.parc.menu')"
        :ecrire="ecrireCriticite(ligne(l))"
        @change="emit('change')"
      />
    </template>
    <template #cell-utilisateurs="{ ligne: l }">
      <ChampSaisie
        :model-value="ligne(l).utilisateurs"
        :etiquette="t('notation.parc.utilisateurs', { app: ligne(l).application })"
        :modifiable="ligne(l).modifiable"
        :repli="t('notation.parc.sans_objet')"
        effacable
        @valider="ecrireUtilisateurs(ligne(l), $event)"
      />
    </template>
    <template #cell-sante="{ ligne: l }">
      <CelluleNote
        :ligne="ligne(l)"
        axe="sante"
        :geste="parc.gestes.propositions"
        @change="emit('change')"
      />
    </template>
    <template #cell-adequation="{ ligne: l }">
      <CelluleNote
        :ligne="ligne(l)"
        axe="adequation"
        :geste="parc.gestes.propositions"
        @change="emit('change')"
      />
    </template>
    <template #cell-time="{ ligne: l }">
      <span class="time">
        <Pill
          :libelle="timeLibelle(ligne(l))"
          :couleur="timeCouleur(ligne(l))"
        />
        <span
          v-if="ligne(l).time.ecart && ligne(l).time.decide"
          class="ecart"
        >{{ t('notation.carte.decide', { time: t(`notation.time.${ligne(l).time.decide}`) }) }}</span>
      </span>
    </template>
    <template #cell-priorite="{ ligne: l }">
      {{ ligne(l).prioriteRefonte ? t(`notation.priorite.${ligne(l).prioriteRefonte}`) : t('notation.priorite.aucune') }}
    </template>
    <template #cell-etat="{ ligne: l }">
      <span
        v-if="ligne(l).revue.statut === 'a_revoir'"
        class="etat"
      >
        <Pill
          :libelle="t('notation.parc.a_revoir')"
          couleur="attente"
        />
        <span class="discret">{{ motifRevue(ligne(l)) }}</span>
      </span>
      <span
        v-else
        class="discret"
      >{{ t(`notation.statut_revue.${ligne(l).revue.statut}`) }}</span>
    </template>
  </Tableau>
  <MessageErreur :message="utilisateurs.erreur.value" />
</template>

<style scoped>
.time, .etat { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
.ecart { color: var(--texte-ecart); font-size: 0.78rem; font-weight: 700; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
