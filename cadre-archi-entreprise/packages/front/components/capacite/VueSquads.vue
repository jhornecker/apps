<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import GrilleTemps from '~/components/planification/GrilleTemps.vue'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import type { BlocSquadApi, LigneSquadApi, VueCapacitaireSquadsApi } from '~/utils/capacitaire'
import { finDeBloc, placeDansFenetre } from '~/utils/planification'
import { teinteOrigine } from '~/utils/parametrage'

/**
 * Vue capacitaire de la planification (L4-E04-F03, extension Capacité) : **une ligne par squad**, avec son occupation dans l'étiquette, les lots
 * qu'elle porte (blocs colorés par origine), les étiquettes de relais entre squads (« relais ← 012-L1 ») et la ligne « hors capacité ». Lecture
 * seule : le serveur répartit les lots (`GET /capacite/:scenario/squads`, calcul pur du domaine), ce composant ne fait que dessiner. Bascule
 * compacte ou détaillée.
 */
const props = defineProps<{
  vue: VueCapacitaireSquadsApi
  origines: readonly string[]
  detaillee: boolean
  libelleTrimestre: (t: string) => string
}>()
const { t, n } = useI18n()
const trimestres = computed(() => props.vue.trimestres)
const r = computed(() => props.vue.repartition)

/** Rangées de la grille : chaque squad occupe autant de voies que de lots simultanés, la ligne hors capacité vient en dernier. */
const lignes = computed(() => {
  let debut = 1
  const sortie = r.value.lignes.map((l) => {
    const e = { ligne: l, debut, voies: l.voies }
    debut += l.voies
    return e
  })
  const hors = r.value.horsCapacite.length > 0 ? { debut, voies: r.value.voiesHorsCapacite } : null
  return { squads: sortie, hors, total: debut - 1 + (hors?.voies ?? 0) }
})

const teinte = (cle: string): number => teinteOrigine(props.origines, props.vue.origines[cle] ?? null)
const titre = (b: BlocSquadApi): string => (b.titreLot === null ? b.titreInitiative : `${b.titreInitiative} · ${b.titreLot}`)
const fin = (b: BlocSquadApi): string => finDeBloc(b.debut, b.duree)
const etiquette = (b: BlocSquadApi): string =>
  t('capacite.squads.bloc', { lot: b.cle, titre: titre(b), debut: props.libelleTrimestre(b.debut), fin: props.libelleTrimestre(fin(b)), dev: n(b.dev, 'decimal') })
const place = (b: BlocSquadApi) => placeDansFenetre(trimestres.value, b.debut, b.duree)

const nomSquad = (l: LigneSquadApi): string => (l.origine === 'enveloppe' ? t('capacite.squads.squad', { n: l.numero }) : l.code)
const sousTitre = (l: LigneSquadApi): string => {
  if (l.empruntee) return t('capacite.squads.squad_sous_empruntee')
  if (l.origine === 'enveloppe') return t('capacite.squads.squad_sous_enveloppe')
  return t(`capacite.squads.squad_sous_${l.etat ?? 'engagee'}`)
}
const pourcentage = (v: number | null): string => (v === null ? t('capacite.bande_transverse.sans_capacite') : n(Math.round(v * 100)))
const titreOccupation = (l: LigneSquadApi): string => t('capacite.squads.occupation_titre', { pourcentage: pourcentage(l.occupation), pic: pourcentage(l.pic) })
/** Trimestres où une squad du scénario n'existe pas encore (ou plus) : fond hachuré. */
const absences = (l: LigneSquadApi) => l.parTrimestre.flatMap((q, i) => (q.etat === 'absente' ? [i + 1] : []))
const causeTitre = (c: 'capacite' | 'fragmentation'): string => t(`capacite.squads.cause_${c}`)
</script>

<template>
  <GrilleTemps
    :annee="vue.annee"
    :trimestres="trimestres"
    :lignes="Math.max(lignes.total, 1)"
    etiquettes
    :haute="detaillee"
  >
    <template #etiquettes>
      <div
        v-for="e in lignes.squads"
        :key="e.ligne.code"
        class="etiquette-ligne"
        :style="{ gridRow: `${String(e.debut)} / span ${String(e.voies)}` }"
      >
        <strong>{{ nomSquad(e.ligne) }}<span
          class="occupation"
          :title="titreOccupation(e.ligne)"
        > · {{ t('capacite.vue_squads_pourcentage', { pourcentage: pourcentage(e.ligne.occupation) }) }}</span></strong>
        <span>{{ sousTitre(e.ligne) }}</span>
      </div>
      <div
        v-if="lignes.hors"
        class="etiquette-ligne hors"
        :style="{ gridRow: `${String(lignes.hors.debut)} / span ${String(lignes.hors.voies)}` }"
      >
        <strong>{{ t('capacite.squads.hors_capacite') }}</strong>
        <span>{{ t('capacite.squads.hors_capacite_sous') }}</span>
      </div>
    </template>
    <template
      v-for="e in lignes.squads"
      :key="`fond-${e.ligne.code}`"
    >
      <div
        v-if="e.debut > 1"
        class="separateur"
        :style="{ gridRow: String(e.debut), gridColumn: '1 / -1' }"
        aria-hidden="true"
      />
      <div
        v-for="c in absences(e.ligne)"
        :key="`abs-${e.ligne.code}-${String(c)}`"
        class="absente"
        :style="{ gridRow: `${String(e.debut)} / span ${String(e.voies)}`, gridColumn: String(c) }"
        aria-hidden="true"
      />
    </template>
    <div
      v-if="lignes.hors"
      class="fond-hors"
      :style="{ gridRow: `${String(lignes.hors.debut)} / span ${String(lignes.hors.voies)}`, gridColumn: '1 / -1' }"
      aria-hidden="true"
    />
    <template
      v-for="e in lignes.squads"
      :key="`blocs-${e.ligne.code}`"
    >
      <div
        v-for="b in e.ligne.blocs.filter((x) => place(x) !== null)"
        :key="b.cle"
        class="bloc"
        :class="[`origine--${teinte(b.cle)}`, { 'coupe-avant': place(b)?.coupeAvant, 'coupe-apres': place(b)?.coupeApres, relais: b.relais.length > 0 }]"
        role="group"
        :aria-label="etiquette(b)"
        :title="`${b.cle} · ${titre(b)}`"
        :style="{ gridColumn: `${String(place(b)?.colonne ?? 1)} / span ${String(place(b)?.etendue ?? 1)}`, gridRow: String(e.debut + b.voie) }"
      >
        <span
          v-if="b.relais.length > 0"
          class="etiquette-relais"
        >{{ t('capacite.squads.relais', { lots: b.relais.join(', ') }) }}</span>
        <span class="ligne-1">
          <IdLink :id="b.cle" />
          <span class="titre">{{ titre(b) }}</span>
          <PastillePriorite
            :priorite="b.priorite"
            :rang="b.rang"
          />
        </span>
        <span
          v-if="detaillee"
          class="ligne-2"
        >{{ t('capacite.squads.bloc_detail', { dev: n(b.dev, 'decimal'), duree: t('planification.duree_trimestres', { n: b.duree }, b.duree) }) }}</span>
      </div>
    </template>
    <div
      v-for="b in r.horsCapacite.filter((x) => place(x) !== null)"
      :key="`hors-${b.cle}`"
      class="bloc hors-bloc"
      :class="[`origine--${teinte(b.cle)}`, { 'coupe-avant': place(b)?.coupeAvant, 'coupe-apres': place(b)?.coupeApres }]"
      role="group"
      :aria-label="`${etiquette(b)}. ${t('capacite.squads.hors_capacite')} : ${causeTitre(b.cause)}`"
      :title="`${b.cle} · ${titre(b)} : ${causeTitre(b.cause)}`"
      :style="{ gridColumn: `${String(place(b)?.colonne ?? 1)} / span ${String(place(b)?.etendue ?? 1)}`, gridRow: String((lignes.hors?.debut ?? 1) + b.voie) }"
    >
      <span class="ligne-1">
        <IdLink :id="b.cle" />
        <span class="titre">{{ titre(b) }}</span>
        <PastillePriorite
          :priorite="b.priorite"
          :rang="b.rang"
        />
      </span>
      <span
        v-if="detaillee"
        class="ligne-2"
      >{{ causeTitre(b.cause) }}</span>
    </div>
  </GrilleTemps>
</template>

<style scoped>
.etiquette-ligne { display: grid; align-content: center; padding-right: 0.5rem; font-size: 0.875rem; line-height: 1.25; }
.etiquette-ligne span { color: var(--texte-secondaire); font-size: 0.8125rem; }
.etiquette-ligne .occupation { font-weight: 600; font-size: inherit; color: var(--texte); }
.etiquette-ligne.hors strong { color: var(--statut-ecart); }
.separateur { border-top: 1px solid var(--bordure); pointer-events: none; }
.absente {
  background: repeating-linear-gradient(135deg, transparent 0, transparent 5px, color-mix(in srgb, var(--texte-secondaire) 16%, transparent) 5px, color-mix(in srgb, var(--texte-secondaire) 16%, transparent) 6px);
  pointer-events: none;
}
.fond-hors { background: color-mix(in srgb, var(--statut-ecart) 9%, var(--surface)); pointer-events: none; }
.bloc {
  --c: var(--origine-0);
  position: relative; z-index: 1; display: grid; align-content: center; gap: 0.1rem; margin: 0.2rem 0.1rem; padding: 0 0.55rem; min-width: 0; font-size: 0.8125rem;
  border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--surface)); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--c) 14%, var(--surface)); color: var(--texte);
}
.bloc.hors-bloc { border-color: var(--statut-ecart); }
.bloc.coupe-avant { border-top-left-radius: 0; border-bottom-left-radius: 0; border-left-style: dashed; }
.bloc.coupe-apres { border-top-right-radius: 0; border-bottom-right-radius: 0; border-right-style: dashed; }
.origine--1 { --c: var(--origine-1); }
.origine--2 { --c: var(--origine-2); }
.origine--3 { --c: var(--origine-3); }
.origine--4 { --c: var(--origine-4); }
.origine--5 { --c: var(--origine-5); }
.origine--6 { --c: var(--origine-6); }
.bloc :deep(.id-link) { background: transparent; padding: 0; font-weight: 700; }
.ligne-1 { display: flex; gap: 0.45rem; min-width: 0; align-items: center; white-space: nowrap; overflow: hidden; }
.titre { overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1 1 auto; }
.ligne-2 { color: var(--texte-secondaire); font-size: 0.75rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etiquette-relais {
  position: absolute; z-index: 2; top: -0.7rem; left: 0.4rem; max-width: calc(100% - 0.8rem); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  padding: 0 0.4rem; font-size: 0.6875rem; line-height: 1.3; color: var(--texte-secondaire); background: var(--surface); border: 1px solid var(--bordure); border-radius: 999px;
}
</style>
