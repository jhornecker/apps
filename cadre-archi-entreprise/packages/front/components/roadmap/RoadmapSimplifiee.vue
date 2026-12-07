<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PisteTrimestres, { type BandePiste } from '~/components/roadmap/PisteTrimestres.vue'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import Pill from '~/components/socle/Pill.vue'
import { teinteOrigine } from '~/utils/parametrage'
import { dateIsoVersDate } from '~/utils/dates'
import { placeDansFenetre } from '~/utils/planification'
import { couleurEtatRoadmapBarre, pourcentMois, type BarreRoadmapApi, type BandeRoadmapApi, type VueRoadmapApi } from '~/utils/roadmap'
import { couleurStatutScenario } from '~/utils/scenarios'
import { pct } from '~/utils/pourcentage'

/**
 * Vue simplifiée de la roadmap (L4-E09-F01) : une bande par portefeuille, des barres d'initiative rangées par le serveur sur le moins
 * de lignes possible, colorées par origine. **Lecture seule** : aucun glisser-déposer, un lien mène à la planification du portefeuille.
 * À gauche, le scénario affiché et son statut ; dates souhaitées non arbitrées en pointillé ; badges ⛓ (dépendance entre portefeuilles
 * non tenue) et ⚠ (adhérence) ; losanges de porte (plein : franchie, vide : prévue). Rien n'est calculé ici.
 */
const props = defineProps<{ vue: VueRoadmapApi; origines: readonly string[]; libelleTrimestre: (t: string) => string; libellePortefeuille: (code: string) => string }>()
const { t, d } = useI18n()

const bandesPiste = computed<BandePiste[]>(() => props.vue.bandes.map((b) => ({ cle: b.portefeuille, lignes: b.lignes, aria: t('roadmap.bande.aria', { portefeuille: props.libellePortefeuille(b.portefeuille) }) })))
const nbTrimestres = computed(() => props.vue.fenetre.trimestres.length)
const vide = computed(() => props.vue.bandes.every((b) => b.barres.length === 0))

const teinte = (b: BarreRoadmapApi): number => teinteOrigine(props.origines, b.origine)
const place = (b: BarreRoadmapApi) => placeDansFenetre(props.vue.fenetre.trimestres, b.debut, b.duree)
const barresVisibles = (bande: BandeRoadmapApi): readonly BarreRoadmapApi[] => bande.barres.filter((b) => !b.horsFenetre && b.ligne >= 0)
/** Reste à découper de l'initiative, à la suite de sa barre (borné à la fenêtre) ; `null` sans reste ou quand la barre est coupée à droite. Lecture seule. */
const reste = (b: BarreRoadmapApi): { colonne: number; etendue: number } | null => {
  const p = place(b)
  if (b.reste <= 0 || p === null || p.coupeApres) return null
  const colonne = p.colonne + p.etendue
  const etendue = Math.min(b.reste, nbTrimestres.value - colonne + 1)
  return etendue <= 0 ? null : { colonne, etendue }
}
const dateCourte = (iso: string): string => {
  const date = dateIsoVersDate(iso)
  return date === null ? iso : d(date, 'court')
}
const libelleLosange = (b: BarreRoadmapApi, l: BarreRoadmapApi['losanges'][number]): string =>
  l.etat === 'franchie' ? t('roadmap.barre.porte_franchie', { porte: l.porte.toUpperCase(), date: dateCourte(l.date) }) : t('roadmap.barre.porte_prevue', { porte: l.porte.toUpperCase(), date: dateCourte(l.date) })
/** Libellé complet de la barre : dates, maturité, badges et portes (la barre est focalisable et se lit au clavier). */
const etiquette = (b: BarreRoadmapApi): string =>
  [
    t('roadmap.barre.etiquette', { titre: `${b.initiative} ${b.titre}`, debut: props.libelleTrimestre(b.debut), fin: props.libelleTrimestre(b.fin), maturite: t(`roadmap.maturite.${b.maturite}`) }),
    t(b.priorite === 'p1' && b.rang !== null ? 'priorisation.pastille_rang' : 'priorisation.priorite_seule', { priorite: t(`priorisation.court.${b.priorite}`), rang: b.rang ?? '' }),
    b.pointille ? t('roadmap.barre.pointille') : '',
    b.reste > 0 ? t('roadmap.barre.reste', { n: b.reste }) : '',
    b.nonTenu === null ? '' : t(`roadmap.barre.non_tenu_${b.nonTenu}`),
    b.adherences > 0 ? t('roadmap.barre.adherence') : '',
    ...b.losanges.map((l) => libelleLosange(b, l)),
  ].filter((x) => x !== '').join(', ')
const statutScenario = (bande: BandeRoadmapApi): string => (bande.source.type === 'scenario' ? t(`statut.scenario.${bande.source.statut}`) : bande.source.type === 'initiatives' ? t('roadmap.bande.initiatives') : t('roadmap.bande.souhaitees'))
</script>

<template>
  <PisteTrimestres
    :annee="vue.fenetre.annee"
    :trimestres="vue.fenetre.trimestres"
    :bandes="bandesPiste"
    :vide="vide"
  >
    <template #etiquette="{ index }">
      <template v-if="vue.bandes[index]">
        <strong>{{ libellePortefeuille(vue.bandes[index].portefeuille) }}</strong>
        <div class="meta">
          <Pill
            v-if="vue.bandes[index].source.type === 'scenario'"
            :couleur="couleurStatutScenario(vue.bandes[index].source.statut)"
            :libelle="t('roadmap.bande.scenario', { titre: vue.bandes[index].source.titre })"
          />
          <Pill
            v-else
            :couleur="couleurEtatRoadmapBarre('non_arbitree')"
            :libelle="t('roadmap.bande.non_arbitre')"
          />
          <span class="statut">{{ statutScenario(vue.bandes[index]) }}</span>
        </div>
        <NuxtLink
          v-if="vue.bandes[index].source.type === 'scenario'"
          class="lien-planification"
          :to="`/planification?scenario=${vue.bandes[index].source.id}`"
        >
          {{ t('roadmap.bande.planification') }}
        </NuxtLink>
      </template>
    </template>
    <template #vide>
      {{ t('roadmap.etat_vide.texte') }}
    </template>
    <template #bande="{ index, rangee }">
      <template
        v-for="b in barresVisibles(vue.bandes[index] as BandeRoadmapApi)"
        :key="b.initiative"
      >
        <div
          class="barre"
          :class="[`origine--${teinte(b)}`, { pointille: b.pointille, rouge: b.nonTenu === 'rouge', orange: b.nonTenu === 'orange', 'coupe-avant': place(b)?.coupeAvant, 'coupe-apres': place(b)?.coupeApres }]"
          role="group"
          tabindex="0"
          :aria-label="etiquette(b)"
          :title="`${b.initiative} · ${b.titre}`"
          :data-initiative="b.initiative"
          :style="{ gridColumn: `${String(place(b)?.colonne ?? 1)} / span ${String(place(b)?.etendue ?? 1)}`, gridRow: String(rangee + b.ligne) }"
        >
          <IdLink :id="b.initiative" />
          <span class="titre">{{ b.titre }}</span>
          <PastillePriorite
            :priorite="b.priorite"
            :rang="b.rang"
          />
          <span
            v-if="b.nonTenu !== null"
            class="badge nontenu"
            :class="b.nonTenu"
            role="img"
            :aria-label="t(`roadmap.barre.non_tenu_${b.nonTenu}`)"
            :title="t(`roadmap.barre.non_tenu_${b.nonTenu}`)"
          >{{ t('roadmap.glyphe.nontenu') }}</span>
          <span
            v-if="b.adherences > 0"
            class="badge adherence"
            role="img"
            :aria-label="t('roadmap.barre.adherence')"
            :title="t('roadmap.barre.adherence')"
          >{{ t('roadmap.glyphe.adherence') }}</span>
        </div>
        <div
          v-if="reste(b)"
          class="reste"
          aria-hidden="true"
          :class="`origine--${teinte(b)}`"
          :title="t('roadmap.barre.reste', { n: b.reste })"
          :style="{ gridColumn: `${String(reste(b)?.colonne ?? 1)} / span ${String(reste(b)?.etendue ?? 1)}`, gridRow: String(rangee + b.ligne) }"
        >
          {{ t('roadmap.barre.reste_court', { n: b.reste }) }}
        </div>
        <div
          v-if="b.losanges.some((l) => l.mois !== null)"
          class="losanges"
          aria-hidden="true"
          :style="{ gridRow: String(rangee + b.ligne) }"
        >
          <template
            v-for="l in b.losanges"
            :key="l.porte"
          >
            <span
              v-if="l.mois !== null"
              class="losange"
              :class="[l.etat === 'franchie' ? 'plein' : 'vide', `porte-${l.porte}`, { decale: b.losanges.filter((x) => x.mois === l.mois).length > 1 }]"
              :title="libelleLosange(b, l)"
              :style="{ left: pct(pourcentMois(l.mois, nbTrimestres * 3)) }"
            />
          </template>
        </div>
      </template>
    </template>
  </PisteTrimestres>
</template>

<style scoped>
.etiquette-bande strong { font-size: 1rem; }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; min-width: 0; }
.etiquette-bande :deep(.pill) { flex: none; max-width: 100%; white-space: nowrap; }
.statut { color: var(--texte-secondaire); font-size: 0.8125rem; }
.lien-planification { font-size: 0.8125rem; }
.barre {
  --c: var(--origine-0);
  position: relative; z-index: 1; display: flex; align-items: center; gap: 0.45rem; margin: 0.2rem 0.1rem; padding: 0 0.55rem; min-width: 0; overflow: hidden; white-space: nowrap; font-size: 0.8125rem;
  border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--surface)); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--c) 14%, var(--surface)); color: var(--texte);
}
.barre.pointille { border-style: dashed; background: color-mix(in srgb, var(--c) 9%, var(--surface)); }
.barre.coupe-avant { border-top-left-radius: 0; border-bottom-left-radius: 0; border-left-style: dashed; }
.barre.coupe-apres { border-top-right-radius: 0; border-bottom-right-radius: 0; border-right-style: dashed; }
.reste {
  --c: var(--origine-0);
  display: flex; align-items: center; min-width: 0; margin: 0.2rem 0.1rem; padding: 0 0.5rem; overflow: hidden; white-space: nowrap; font-size: 0.75rem; color: var(--texte-secondaire); z-index: 1;
  border: 1.5px dashed color-mix(in srgb, var(--c) 70%, var(--surface)); border-left: 0; border-radius: 0 var(--rayon-petit) var(--rayon-petit) 0;
  background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 12%, var(--surface)) 0 4px, var(--surface) 4px 8px);
}
.origine--1 { --c: var(--origine-1); }
.origine--2 { --c: var(--origine-2); }
.origine--3 { --c: var(--origine-3); }
.origine--4 { --c: var(--origine-4); }
.origine--5 { --c: var(--origine-5); }
.origine--6 { --c: var(--origine-6); }
.barre :deep(.id-link) { background: transparent; padding: 0; font-weight: 700; font-family: var(--police-mono); font-size: 0.75rem; }
.titre { overflow: hidden; text-overflow: ellipsis; flex: 1 1 auto; min-width: 0; }
.badge { flex: none; font-size: 0.8125rem; line-height: 1; }
.badge.nontenu { color: var(--statut-ecart); }
.badge.nontenu.orange { color: var(--statut-attente); }
.badge.adherence { color: var(--statut-ecart); }
.losanges { grid-column: 1 / -1; position: relative; z-index: 2; pointer-events: none; }
.losange {
  --pc: var(--texte);
  position: absolute; bottom: 0.1rem; width: 0.65rem; height: 0.65rem; transform: translateX(-50%) rotate(45deg); border: 1.5px solid var(--pc);
}
/* Une teinte par porte (A : accent, B : violet) ; plein : franchie, vide : prévue. Deux portes le même mois sont écartées l'une de l'autre. */
.losange.porte-a { --pc: var(--couleur-accent); }
.losange.porte-b { --pc: var(--statut-derogation); }
.losange.plein { background: var(--pc); }
.losange.vide { background: var(--surface); }
.losange.decale.porte-a { margin-left: -0.5rem; }
.losange.decale.porte-b { margin-left: 0.5rem; }
</style>
