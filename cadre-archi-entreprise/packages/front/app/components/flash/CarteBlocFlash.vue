<script setup lang="ts">
import { titreLisible } from '~/utils/dates'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Colonne } from '~/components/socle/Tableau.vue'
import type { BlocFlash, LienFlash, LigneBarreFlash, PastilleFlash } from '~/utils/flash-profil'
import { useFormatBudget } from '~/composables/useFormatBudget'

/** Un bloc du Flash par profil : échéances (tableau), barres (budget, qualification), liste de lignes ou dette. Le serveur dit quoi, quand et vers où. */
const props = defineProps<{ bloc: BlocFlash; derniereVisite?: string }>()
const { t } = useI18n()
const { formaterMontant } = useFormatBudget()
const { nombre, date } = useFormat()
const { libelleStatut } = useI18nStatut()

const pastille = (p: PastilleFlash): string => {
  if (p.code.startsWith('statut:')) return libelleStatut('initiative', p.code.slice('statut:'.length))
  return t(`flash.pastille.${p.code}${p.periode === undefined ? '' : '_periode'}`, { n: nombre(p.n ?? 0), periode: (p.periode ?? '').split('-').toReversed().join(' ') })
}
const texteLien = (l: LienFlash): string => t(`flash.lien.${l.cle}`)
const colonnes = computed<Colonne[]>(() => [
  { cle: 'date', libelle: t('flash.echeance.date') },
  { cle: 'instance', libelle: t('flash.echeance.instance') },
  { cle: 'objet', libelle: t('flash.echeance.objet') },
  { cle: 'preparer', libelle: t('flash.echeance.preparer') },
  { cle: 'lien', libelle: t('flash.echeance.action') },
])
const lignesEcheances = computed(() => (props.bloc.type === 'echeances' ? props.bloc.lignes.map((l, i) => ({ ...l, cle: String(i) })) : []))
const euros = (n: number): string => formaterMontant(n)
const montants = (l: LigneBarreFlash): string => (l.montants ? t('flash.engage_sur', { engage: euros(l.montants.engage), enveloppe: euros(l.montants.enveloppe) }) : '')
/** Texte de la barre pour les lecteurs d'écran : chaque segment, en euros pour un budget. */
const descriptionBarre = (l: LigneBarreFlash): string => l.segments.map((s) => `${l.montants ? euros(s.valeur) : nombre(s.valeur)} ${t(`flash.segment.${s.code}`)}`).join(t('flash.virgule'))
const largeur = (segments: { valeur: number }[], valeur: number): number => {
  const total = segments.reduce((s, x) => s + x.valeur, 0)
  return total === 0 ? 0 : (valeur / total) * 100
}
const debut = (segments: { valeur: number }[], index: number): number => segments.slice(0, index).reduce((s, x) => s + largeur(segments, x.valeur), 0)
const totalDette = computed(() => (props.bloc.type === 'dette' ? props.bloc.dette.assumee + props.bloc.dette.subie + props.bloc.dette.enResorption : 0))
const partDette = (n: number): number => (totalDette.value === 0 ? 0 : (n / totalDette.value) * 100)
const descriptionDette = computed(() =>
  props.bloc.type === 'dette' ? t('flash.dette_description', { assumee: nombre(props.bloc.dette.assumee), subie: nombre(props.bloc.dette.subie), resorption: nombre(props.bloc.dette.enResorption) }) : '',
)
const vide = computed(() => {
  const b = props.bloc
  return b.type === 'dette' ? false : b.lignes.length === 0
})
</script>

<template>
  <Carte :titre="t(`flash.bloc.${bloc.code}`)">
    <template
      v-if="bloc.lien"
      #action
    >
      <NuxtLink :to="bloc.lien.chemin">
        {{ texteLien(bloc.lien) }} <span aria-hidden="true">{{ t('flash.fleche') }}</span>
      </NuxtLink>
    </template>

    <EtatVide
      v-if="vide"
      :titre="t(bloc.code === 'changements' && derniereVisite === undefined ? 'flash.vide.changements_sans_date' : `flash.vide.${bloc.code}`, { date: derniereVisite === undefined ? '' : date(derniereVisite, 'court') })"
      :texte="''"
    />

    <Tableau
      v-else-if="bloc.type === 'echeances'"
      :colonnes="colonnes"
      :lignes="lignesEcheances"
      cle-ligne="cle"
    >
      <template #cell-date="{ valeur }">
        <strong class="sans-coupure">{{ date(String(valeur), 'jourSemaineCourt') }} {{ date(String(valeur), 'jourNumero') }}</strong>
      </template>
      <template #cell-instance="{ valeur }">
        <Pill
          :libelle="t(`flash.instance.${valeur}`)"
          couleur="accent"
        />
      </template>
      <template #cell-objet="{ valeur }">
        {{ titreLisible(String(valeur)) }}
      </template>
      <template #cell-preparer="{ valeur }">
        <Pill
          :libelle="pastille(valeur as unknown as PastilleFlash)"
          :couleur="(valeur as unknown as PastilleFlash).couleur"
        />
      </template>
      <template #cell-lien="{ ligne }">
        <NuxtLink :to="(ligne['lien'] as LienFlash).chemin">
          {{ texteLien(ligne['lien'] as LienFlash) }} <span aria-hidden="true">{{ t('flash.fleche') }}</span>
        </NuxtLink>
      </template>
    </Tableau>

    <div
      v-else-if="bloc.type === 'barres'"
      class="barres"
    >
      <div
        v-for="l in bloc.lignes"
        :key="l.libelle"
        class="barre-ligne"
      >
        <span class="nom">{{ bloc.code === 'qualification' ? t(`flash.objet.${l.libelle}`) : l.libelle }}</span>
        <svg
          class="barre"
          role="img"
          :aria-label="descriptionBarre(l)"
          viewBox="0 0 100 4"
          preserveAspectRatio="none"
        >
          <rect
            v-for="(s, i) in l.segments"
            :key="s.code"
            :class="`seg-${s.couleur}`"
            y="0"
            height="4"
            :x="debut(l.segments, i)"
            :width="largeur(l.segments, s.valeur)"
          />
        </svg>
        <span class="detail">{{ montants(l) }}</span>
        <NuxtLink
          v-if="l.lien"
          :to="l.lien.chemin"
        >
          {{ texteLien(l.lien) }} <span aria-hidden="true">{{ t('flash.fleche') }}</span>
        </NuxtLink>
        <ul
          v-if="!l.montants"
          class="legende"
        >
          <li
            v-for="s in l.segments"
            :key="s.code"
          >
            <span :class="`puce seg-${s.couleur}`" /> {{ nombre(s.valeur) }} {{ t(`flash.segment.${s.code}`) }}
          </li>
        </ul>
      </div>
      <ul
        v-if="bloc.lignes.some((l) => l.montants)"
        class="legende"
      >
        <li
          v-for="s in bloc.lignes[0]?.segments ?? []"
          :key="s.code"
        >
          <span :class="`puce seg-${s.couleur}`" /> {{ t(`flash.segment.${s.code}`) }}
        </li>
      </ul>
    </div>

    <template v-else>
      <template v-if="bloc.type === 'dette'">
        <svg
          class="barre"
          role="img"
          :aria-label="descriptionDette"
          viewBox="0 0 100 4"
          preserveAspectRatio="none"
        >
          <rect
            class="seg-nuance"
            y="0"
            height="4"
            x="0"
            :width="partDette(bloc.dette.assumee)"
          />
          <rect
            class="seg-ecart"
            y="0"
            height="4"
            :x="partDette(bloc.dette.assumee)"
            :width="partDette(bloc.dette.subie)"
          />
          <rect
            class="seg-conforme"
            y="0"
            height="4"
            :x="partDette(bloc.dette.assumee) + partDette(bloc.dette.subie)"
            :width="partDette(bloc.dette.enResorption)"
          />
        </svg>
        <ul class="legende">
          <li>
            <Pill
              :libelle="nombre(bloc.dette.assumee)"
              couleur="nuance"
            /> {{ t('flash.dette_assumee') }}
          </li>
          <li>
            <Pill
              :libelle="nombre(bloc.dette.subie)"
              couleur="ecart"
            /> {{ t('flash.dette_subie') }}
          </li>
          <li>
            <Pill
              :libelle="nombre(bloc.dette.enResorption)"
              couleur="conforme"
            /> {{ t('flash.dette_resorption') }}
          </li>
        </ul>
      </template>
      <ul
        v-if="bloc.lignes.length > 0"
        class="lignes"
      >
        <li
          v-for="l in bloc.lignes"
          :key="`${l.id}${l.titre}`"
        >
          <IdLink
            v-if="l.id"
            :id="l.id"
          />
          <span class="titre">{{ titreLisible(l.titre) }}</span>
          <Pill
            v-if="l.pastille"
            :libelle="pastille(l.pastille)"
            :couleur="l.pastille.couleur"
          />
          <span
            v-if="l.indication"
            class="indication"
          >{{ titreLisible(l.indication) }}</span>
          <NuxtLink
            class="sans-coupure"
            :to="l.lien.chemin"
          >
            {{ texteLien(l.lien) }} <span aria-hidden="true">{{ t('flash.fleche') }}</span>
          </NuxtLink>
        </li>
      </ul>
    </template>
  </Carte>
</template>

<style scoped>
.lignes { list-style: none; margin: 0; padding: 0; display: grid; }
@media (max-width: 56.25rem) { .lignes { grid-template-columns: minmax(0, 1fr); } }
.lignes li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem 0.6rem; padding: 0.45rem 0; border-top: 1px solid var(--bordure); }
.lignes li:first-child { border-top: 0; }
.sans-coupure { white-space: nowrap; }
.titre { flex: 1 1 10rem; min-width: 0; }
.indication { color: var(--texte-secondaire); font-size: 0.875rem; }
.barres { display: grid; gap: 0.9rem; }
@media (max-width: 56.25rem) { .barres { grid-template-columns: minmax(0, 1fr); } }
.barre-ligne { display: grid; grid-template-columns: 7rem minmax(6rem, 1fr) auto auto; gap: 0.6rem; align-items: center; }
.barre-ligne .legende { grid-column: 2 / -1; }
.nom { font-weight: 500; text-transform: capitalize; }
.detail { color: var(--texte-secondaire); font-size: 0.875rem; }
.barre { display: block; width: 100%; height: 0.7rem; border-radius: 999px; background: var(--bordure); }
.seg-conforme { fill: var(--statut-conforme); background: var(--statut-conforme); }
.seg-attente { fill: var(--statut-attente); background: var(--statut-attente); }
.seg-ecart { fill: var(--statut-ecart); background: var(--statut-ecart); }
.seg-nuance { fill: var(--statut-nuance); background: var(--statut-nuance); }
.seg-accent { fill: var(--couleur-accent); background: var(--couleur-accent); }
.seg-neutre { fill: var(--bordure); background: var(--bordure); }
.seg-brouillon { fill: var(--statut-brouillon); background: var(--statut-brouillon); }
.legende { list-style: none; margin: 0.5rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.puce { display: inline-block; width: 0.6rem; height: 0.6rem; border-radius: 2px; margin-right: 0.25rem; }
</style>
