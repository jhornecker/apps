<script setup lang="ts">
import { computed, resolveComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { moisExercice, placeDansFrise, type LigneCampagne } from '~/utils/exercice-campagnes'

/**
 * Frise de l'exercice (F16) : une ligne pour l'annuelle, une par portefeuille ; un bloc par campagne de période (en cours, clôturée, prévue hachurée), avec sa
 * base, celle du serveur (figée si la campagne est clôturée). Un bloc en cours mène à la grille de l'exercice. Positions en classes (aucun style en ligne : CSP).
 */
const props = defineProps<{
  exercice: string
  annee: number
  debutMois: number
  trimestres: readonly string[]
  lignes: readonly LigneCampagne[]
  portefeuilles: readonly string[]
  libelle: (code: string) => string
}>()
const { t, locale } = useI18n()
const NuxtLink = resolveComponent('NuxtLink')
const { formaterK, formaterMontantK } = useFormatBudget()
const mois = computed(() => {
  const f = new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' })
  return moisExercice(props.annee, props.debutMois).map((m) => f.format(m))
})
const lienGrille = computed(() => `/arbitrage?exercice=${encodeURIComponent(props.exercice)}`)
const annuelle = computed(() => props.lignes.find((l) => l.annuelle))
const place = (l: LigneCampagne): string[] => {
  const p = placeDansFrise(l.trimestres, props.trimestres)
  return [`debut-${p.debut}`, `duree-${p.duree}`]
}
const rangees = computed(() =>
  props.portefeuilles.map((code) => ({ code, blocs: props.lignes.filter((l) => !l.annuelle && l.portefeuilles.includes(code)) })),
)
/** Bloc d'un portefeuille : sa base dans la campagne (Q2 : base de la campagne, figée si clôturée) ; une période prévue sur plusieurs portefeuilles n'a que sa base totale, non répartie ici. */
const texteBloc = (b: LigneCampagne, code: string): string => {
  const periode = t(`budget.periode_campagne.${b.periode}`)
  const base = b.bases[code]
  return base == null ? t('budget.exercice_campagnes.frise.bloc_sans_base', { periode }) : t('budget.exercice_campagnes.frise.bloc', { periode, base: formaterK(base) })
}
const texteAnnuelle = computed(() => {
  const a = annuelle.value
  if (a === undefined || a.etat === 'prevue') return t('budget.exercice_campagnes.frise.bloc_annuelle_prevue', { annee: props.annee })
  return t('budget.exercice_campagnes.frise.bloc_annuelle', {
    annee: props.annee, etat: t(`budget.exercice_campagnes.frise.etat.${a.etat}`), retenu: formaterK(a.retenu ?? 0),
    base: a.base === null ? t('budget.exercice_campagnes.frise.sans_base') : formaterMontantK(a.base),
  })
})
</script>

<template>
  <section
    class="frise"
    :aria-label="t('budget.exercice_campagnes.frise.titre')"
    data-testid="frise"
  >
    <div class="rangee entete">
      <span />
      <span
        v-for="(m, k) in mois"
        :key="k"
        class="mois"
      >{{ m }}</span>
    </div>
    <div class="rangee">
      <span class="lib">{{ t('budget.exercice_campagnes.frise.annuelle') }}<small>{{ t('budget.exercice_campagnes.frise.projection') }}</small></span>
      <component
        :is="annuelle?.etat === 'en_cours' ? NuxtLink : 'span'"
        class="bloc annuelle debut-0 duree-12"
        :class="annuelle?.etat ?? 'prevue'"
        v-bind="annuelle?.etat === 'en_cours' ? { to: lienGrille } : {}"
      >
        {{ texteAnnuelle }}
      </component>
    </div>
    <div
      v-for="r in rangees"
      :key="r.code"
      class="rangee"
      :data-portefeuille="r.code"
    >
      <span class="lib">{{ libelle(r.code) }}</span>
      <component
        :is="b.etat === 'en_cours' ? NuxtLink : 'span'"
        v-for="b in r.blocs"
        :key="b.campagne"
        class="bloc"
        :class="[b.etat, ...place(b)]"
        :data-campagne="b.campagne"
        v-bind="b.etat === 'en_cours' ? { to: lienGrille } : {}"
      >
        {{ texteBloc(b, r.code) }}
      </component>
    </div>
    <p class="legende">
      <span class="pastille en_cours" />{{ t('budget.exercice_campagnes.frise.etat.en_cours') }}
      <span class="pastille cloturee" />{{ t('budget.exercice_campagnes.frise.etat.cloturee') }}
      <span class="pastille prevue" />{{ t('budget.exercice_campagnes.frise.etat.prevue') }}
    </p>
  </section>
</template>

<style scoped>
.frise { display: grid; gap: 0.3rem; overflow-x: auto; }
.rangee { display: grid; grid-template-columns: 8rem repeat(12, minmax(2.6rem, 1fr)); gap: 0.15rem; align-items: center; min-width: 40rem; }
.mois { font-size: 0.75rem; color: var(--texte-secondaire); text-align: center; }
.lib { grid-column: 1; font-weight: 600; font-size: 0.88rem; display: grid; }
.lib small { font-weight: 400; color: var(--texte-secondaire); }
a.bloc { color: inherit; text-decoration: none; }
a.bloc:hover, a.bloc:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.bloc { grid-row: 1; padding: 0.35rem 0.5rem; border-radius: var(--rayon-petit); font-size: 0.8rem; border: 1px solid var(--bordure); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bloc.en_cours, .pastille.en_cours { background: color-mix(in srgb, var(--couleur-accent) 18%, var(--surface)); border-color: var(--couleur-accent); }
.bloc.cloturee, .pastille.cloturee { background: color-mix(in srgb, var(--statut-conforme) 16%, var(--surface)); border-color: var(--statut-conforme); }
.bloc.prevue, .pastille.prevue { background: repeating-linear-gradient(135deg, var(--surface), var(--surface) 6px, var(--surface-douce) 6px, var(--surface-douce) 12px); border-style: dashed; color: var(--texte-secondaire); }
.debut-0 { grid-column-start: 2; } .debut-3 { grid-column-start: 5; } .debut-6 { grid-column-start: 8; } .debut-9 { grid-column-start: 11; }
.duree-3 { grid-column-end: span 3; } .duree-6 { grid-column-end: span 6; } .duree-9 { grid-column-end: span 9; } .duree-12 { grid-column-end: span 12; }
.legende { margin: 0.3rem 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.9rem; font-size: 0.8rem; color: var(--texte-secondaire); }
.pastille { display: inline-block; width: 1rem; height: 0.7rem; border: 1px solid var(--bordure); border-radius: 2px; margin-right: -0.5rem; }
</style>
