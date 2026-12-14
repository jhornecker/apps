<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Infobulle from '~/components/socle/Infobulle.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { CouleurStatut } from '~/utils/statuts'
import { moisExercice, placeDansFrise, sensEcartCampagne, type LigneCampagne, type PeriodeCampagneApi } from '~/utils/exercice-campagnes'

/**
 * Tableau des campagnes (F16) : chaque campagne ouverte, clôturée ou prévue, sa base, son retenu et l'écart, tels que le serveur les donne. Gestes : Arbitrer ou
 * Projeter (la grille), Ouvrir une période prévue ; Clôturer et Voir la clôture attendent leur écran (F19, lot L11) : affichés, désactivés, ils disent pourquoi.
 */
const props = defineProps<{
  exercice: string
  annee: number
  debutMois: number
  trimestres: readonly string[]
  lignes: readonly LigneCampagne[]
  modifiable: boolean
  libelle: (code: string) => string
}>()
const emit = defineEmits<{ ouvrir: [periode: PeriodeCampagneApi] }>()
const { t, locale } = useI18n()
const { formaterK, resteOuDepassement } = useFormatBudget()

// RG-VEX-08 : tri par le `Tableau` (clic sur l'en-tête) sur les valeurs portées par chaque ligne ; gestes non triables.
const colonnes = computed<Colonne[]>(() => (['campagne', 'portee', 'periode', 'etat', 'base', 'retenu', 'ecart', 'gestes'] as const).map((cle) => ({
  cle, libelle: t(`budget.exercice_campagnes.campagnes.colonne.${cle}`), tri: cle !== 'gestes', filtre: false, entete: cle === 'campagne',
  ...(['base', 'retenu', 'ecart', 'gestes'].includes(cle) ? { aligne: 'droite' as const } : {}),
})))
const parCle = computed(() => new Map(props.lignes.map((l) => [l.campagne, l])))
const ligneDe = (l: Readonly<Record<string, unknown>>): LigneCampagne | undefined => parCle.value.get(String(l['campagne']))
const nom = (l: LigneCampagne): string =>
  l.annuelle ? t('budget.exercice_campagnes.campagnes.nom_annuelle', { annee: props.annee }) : t('budget.exercice_campagnes.campagnes.nom', { periode: t(`budget.periode_campagne.${l.periode}`), annee: props.annee })
const mois = computed(() => {
  const f = new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' })
  return moisExercice(props.annee, props.debutMois).map((m) => f.format(m))
})
const periode = (l: LigneCampagne): string => {
  const p = placeDansFrise(l.trimestres, props.trimestres)
  return t('budget.exercice_campagnes.campagnes.mois', { debut: mois.value[p.debut] ?? '', fin: mois.value[p.debut + p.duree - 1] ?? '' })
}
const COULEUR: Readonly<Record<LigneCampagne['etat'], CouleurStatut>> = { en_cours: 'accent', cloturee: 'conforme', prevue: 'brouillon' }
const lignes = computed(() => props.lignes.map((l) => ({
  campagne: l.campagne, nom: nom(l), portee: l.annuelle ? '' : l.portefeuilles.map(props.libelle).join(' · '), periode: placeDansFrise(l.trimestres, props.trimestres).debut,
  etat: t(`budget.exercice_campagnes.frise.etat.${l.etat}`), base: l.base, retenu: l.retenu, ecart: l.annuelle ? null : l.ecart,
})))
/** Étape « 1 · Arbitrer » de la campagne (UX-E04-F17). */
const lienGrille = (campagne: string): string => `/budget?exercice=${encodeURIComponent(props.exercice)}&etape=arbitrage&campagne=${encodeURIComponent(campagne)}&vue=grille`
/** Étape « 3 · Clôturer » de la campagne (UX-E04-F19, lot L11). */
const lienCloture = (campagne: string): string => `/budget?exercice=${encodeURIComponent(props.exercice)}&etape=cloture&campagne=${encodeURIComponent(campagne)}`
</script>

<template>
  <Tableau
    :colonnes="colonnes"
    :lignes="lignes"
    cle-ligne="campagne"
    :classe-ligne="(l) => (ligneDe(l)?.annuelle ? 'annuelle' : undefined)"
    lisible
    data-testid="tableau-campagnes"
  >
    <template #cell-campagne="{ ligne }">
      <template v-if="ligneDe(ligne)">
        <b>{{ nom(ligneDe(ligne)!) }}</b>
        <span
          v-if="ligneDe(ligne)?.annuelle"
          class="m"
        >{{ t('budget.exercice_campagnes.campagnes.projection') }}</span>
      </template>
    </template>
    <template #cell-portee="{ ligne }">
      {{ ligneDe(ligne)?.annuelle ? t('budget.exercice_campagnes.campagnes.tous') : (ligneDe(ligne)?.portefeuilles ?? []).map(libelle).join(' · ') }}
    </template>
    <template #cell-periode="{ ligne }">
      {{ ligneDe(ligne) ? periode(ligneDe(ligne)!) : '' }}
    </template>
    <template #cell-etat="{ ligne }">
      <Pill
        v-if="ligneDe(ligne)"
        :libelle="t(`budget.exercice_campagnes.frise.etat.${ligneDe(ligne)!.etat}`)"
        :couleur="COULEUR[ligneDe(ligne)!.etat]"
      />
    </template>
    <template #cell-base="{ ligne }">
      <span class="n">{{ ligneDe(ligne)?.base == null ? t('budget.exercice_campagnes.frise.sans_base') : formaterK(ligneDe(ligne)!.base!) }}</span>
      <span
        v-if="ligneDe(ligne) && ligneDe(ligne)!.etat !== 'prevue' && !ligneDe(ligne)!.annuelle && ligneDe(ligne)!.trimestres[0] !== trimestres[0]"
        class="m"
      >{{ t('budget.exercice_campagnes.campagnes.base_prorata') }}</span>
    </template>
    <template #cell-retenu="{ ligne }">
      <span
        v-if="ligneDe(ligne)?.retenu == null"
        class="m"
      >{{ t('budget.exercice_campagnes.campagnes.a_venir') }}</span>
      <template v-else>
        <span class="n">{{ formaterK(ligneDe(ligne)!.retenu!) }}</span>
        <span
          v-if="ligneDe(ligne)!.annuelle"
          class="m"
        >{{ t('budget.exercice_campagnes.campagnes.retenu_annuelle') }}</span>
      </template>
    </template>
    <template #cell-ecart="{ ligne }">
      <span
        v-if="ligneDe(ligne)?.annuelle && ligneDe(ligne)?.resteAAffecter != null"
        class="m"
      >{{ t('budget.exercice_campagnes.campagnes.reste', { montant: formaterK(ligneDe(ligne)!.resteAAffecter!) }) }}</span>
      <span
        v-else
        class="n"
        :class="sensEcartCampagne(ligneDe(ligne)?.ecart ?? null)"
      >{{ resteOuDepassement(ligneDe(ligne)?.ecart ?? null) }}</span>
    </template>
    <template #cell-gestes="{ ligne }">
      <span
        v-if="ligneDe(ligne)"
        class="gestes"
      >
        <template v-if="ligneDe(ligne)!.etat === 'en_cours'">
          <NuxtLink
            class="bouton principal petit"
            :to="lienGrille(ligneDe(ligne)!.campagne)"
          >{{ t(ligneDe(ligne)!.annuelle ? 'budget.exercice_campagnes.campagnes.projeter' : 'budget.exercice_campagnes.campagnes.arbitrer') }}</NuxtLink>
          <Infobulle
            v-if="ligneDe(ligne)!.annuelle"
            :titre="t('budget.exercice_campagnes.campagnes.annuelle_fin')"
            :focalisable="false"
          >
            <NuxtLink
              class="bouton petit"
              :to="lienCloture(ligneDe(ligne)!.campagne)"
              data-cloturer
            >{{ t('budget.exercice_campagnes.campagnes.cloturer') }}</NuxtLink>
          </Infobulle>
          <NuxtLink
            v-else
            class="bouton petit"
            :to="lienCloture(ligneDe(ligne)!.campagne)"
            data-cloturer
          >{{ t('budget.exercice_campagnes.campagnes.cloturer') }}</NuxtLink>
        </template>
        <NuxtLink
          v-else-if="ligneDe(ligne)!.etat === 'cloturee'"
          class="bouton petit"
          :to="lienCloture(ligneDe(ligne)!.campagne)"
          data-voir-cloture
        >{{ t('budget.exercice_campagnes.campagnes.voir_cloture') }}</NuxtLink>
        <button
          v-else-if="modifiable"
          type="button"
          class="bouton petit"
          :data-ouvrir="ligneDe(ligne)!.periode"
          @click="emit('ouvrir', ligneDe(ligne)!.periode)"
        >{{ t('budget.exercice_campagnes.campagnes.ouvrir') }}</button>
      </span>
    </template>
  </Tableau>
</template>

<style scoped>
.m { display: block; font-size: 0.78rem; color: var(--texte-secondaire); }
.n { font-variant-numeric: tabular-nums; }
.depasse { color: var(--texte-ecart); font-weight: 600; }
.sous { color: var(--statut-conforme); font-weight: 600; }
.gestes { display: inline-flex; flex-wrap: wrap; gap: 0.35rem; justify-content: flex-end; }
a.bouton { text-decoration: none; display: inline-block; }
:deep(tr.annuelle) { background: var(--surface-douce); }
</style>
