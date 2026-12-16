<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EtpArrondi from '~/components/budget/roadmap/EtpArrondi.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { RoadmapCapacitaireApi } from '~/utils/roadmap-campagne'

/**
 * Panneau de détail d'un trimestre, vue Capacitaire (UX-E04-F18) : par portefeuille, besoin (arrondi au demi-ETP en gras, calculé en petit) face à sa capacité du trimestre (équipes actives),
 * pastille de l'excédent (« +1,5 ») quand le serveur dit qu'il dépasse ; total ; message (surcharge sans compensation, surcharge, surcharge seulement avec
 * les projetées de l'annuelle, ou capacité suffisante) ; part des projetées (annuelle) ; initiatives du trimestre, chacune ouvre sa fiche. Aucune somme ni
 * comparaison ici : tout vient du serveur.
 */
const props = withDefaults(defineProps<{ donnees: RoadmapCapacitaireApi; index: number; libelleTrimestre: string; nom: (code: string | null) => string; lectureSeule?: boolean }>(), { lectureSeule: false })
const emit = defineEmits<{ ouvrir: [id: string] }>()
const { t } = useI18n()
const f = useFormatBudget()
const q = (s: RoadmapCapacitaireApi['total']) => s.trimestres[props.index]
const trimestre = computed(() => props.donnees.total.trimestres[props.index]?.trimestre)
const compensation = computed(() => props.donnees.sansCompensation.find((s) => s.trimestre === trimestre.value))
const surcharge = computed(() => props.donnees.series.some((s) => q(s)?.depasse === true) || q(props.donnees.total)?.depasse === true)
const avecProjetees = computed(() => props.donnees.series.some((s) => q(s)?.depasseAvecProjetees === true) || q(props.donnees.total)?.depasseAvecProjetees === true)
const projete = computed(() => props.donnees.barres[props.index]?.infobulle.projete ?? null)
const message = computed(() => {
  if (compensation.value) return t('budget.roadmap.panneau.sans_compensation', { surcharges: compensation.value.surcharges.map((c) => props.nom(c)).join(t('budget.roadmap.panneau.separateur')) })
  if (surcharge.value) return t('budget.roadmap.panneau.surcharge')
  return avecProjetees.value ? t('budget.roadmap.panneau.surcharge_projetees') : t('budget.roadmap.panneau.suffisante')
})
const initiatives = computed(() => (props.donnees.barres[props.index]?.infobulle.groupes ?? []).flatMap((g) => g.lignes.map((l) => ({ ...l, portefeuille: g.portefeuille }))))
</script>

<template>
  <div
    class="panneau-capacite"
    data-testid="panneau-capacite"
  >
    <strong>{{ libelleTrimestre }}</strong>
    <div class="ligne discret">
      <span>{{ t('budget.param.portefeuille') }}</span><span>{{ t('budget.roadmap.panneau.besoin_capacite') }}</span>
    </div>
    <div
      v-for="s in donnees.series"
      :key="s.portefeuille ?? '_'"
      class="ligne"
      :data-serie="s.portefeuille ?? '_'"
    >
      <span>{{ nom(s.portefeuille) }}</span>
      <span>
        <EtpArrondi
          v-if="q(s)"
          :arrondi="q(s)?.arrondi ?? 0"
          :besoin="q(s)?.besoin ?? 0"
          :depasse="q(s)?.depasse ?? false"
        />
        <span
          v-if="q(s)?.capaciteEtp != null"
          class="sur"
        >{{ t('budget.roadmap.panneau.sur_capacite', { capacite: f.formaterNombre(q(s)?.capaciteEtp ?? 0, 1) }) }}</span>
        <Pill
          v-if="q(s)?.depasse && q(s)?.excedent != null"
          class="sur"
          :libelle="t('budget.roadmap.panneau.excedent', { valeur: f.formaterNombre(q(s)?.excedent ?? 0, 1) })"
          couleur="ecart"
        />
      </span>
    </div>
    <hr>
    <div class="ligne">
      <span>{{ t('budget.roadmap.total') }}</span>
      <span>
        <EtpArrondi
          :arrondi="q(donnees.total)?.arrondi ?? 0"
          :besoin="q(donnees.total)?.besoin ?? 0"
          :depasse="false"
        />
        <span
          v-if="q(donnees.total)?.capaciteEtp != null"
          class="sur"
        >{{ t('budget.roadmap.panneau.sur_capacite', { capacite: f.formaterNombre(q(donnees.total)?.capaciteEtp ?? 0, 1) }) }}</span>
      </span>
    </div>
    <p
      class="alerte"
      :class="{ ok: !surcharge && !avecProjetees }"
      role="status"
      data-testid="message-capacite"
    >
      {{ message }}
    </p>
    <div
      v-if="projete !== null"
      class="ligne discret"
      data-testid="dont-projetees"
    >
      <span>{{ t('budget.roadmap.panneau.dont_projetees') }}</span><span>{{ t('budget.roadmap.etp', { valeur: f.formaterNombre(projete, 1) }) }}</span>
    </div>
    <hr>
    <span class="discret">{{ t('budget.roadmap.panneau.initiatives') }}</span>
    <component
      :is="lectureSeule ? 'span' : 'button'"
      v-for="l in initiatives"
      :key="l.initiative"
      :type="lectureSeule ? undefined : 'button'"
      class="ini"
      :class="{ 'lecture-seule': lectureSeule }"
      :data-fiche="l.initiative"
      @click="lectureSeule ? undefined : emit('ouvrir', l.initiative)"
    >
      <span><b>{{ l.initiative }}</b> {{ l.titre }}<em v-if="l.projetee"> · {{ t('budget.roadmap.infobulle.projetee') }}</em></span>
      <span>{{ t('budget.roadmap.etp', { valeur: f.formaterNombre(l.valeur, 2) }) }}</span>
    </component>
    <span
      v-if="initiatives.length === 0"
      class="discret"
    >{{ t('budget.roadmap.panneau.aucune') }}</span>
  </div>
</template>

<style scoped>
.panneau-capacite { display: grid; gap: 0.35rem; font-size: 0.85rem; font-variant-numeric: tabular-nums; }
@media (max-width: 56.25rem) { .panneau-capacite { grid-template-columns: minmax(0, 1fr); } }
.ligne { display: flex; justify-content: space-between; gap: 0.6rem; align-items: baseline; flex-wrap: wrap; }
.sur { margin-left: 0.3em; }
.discret { color: var(--texte-secondaire); font-size: 0.8rem; }
hr { width: 100%; margin: 0.1rem 0; border: 0; border-top: 1px solid var(--bordure); }
.alerte { margin: 0; padding: 0.4rem 0.6rem; border-radius: var(--rayon-petit); border-left: 3px solid var(--statut-ecart); background: var(--surface-douce); }
.alerte.ok { border-left-color: var(--statut-conforme); }
.ini { all: unset; cursor: pointer; display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.8rem; padding: 0.15rem 0.25rem; border-radius: var(--rayon-petit); }
.ini.lecture-seule { cursor: default; }
.ini:not(.lecture-seule):hover, .ini:not(.lecture-seule):focus-visible { background: var(--surface-douce); outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
em { color: var(--texte-secondaire); }
</style>
