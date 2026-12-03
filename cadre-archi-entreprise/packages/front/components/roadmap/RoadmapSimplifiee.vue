<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EnteteBudgetPortefeuille from '~/components/budget/roadmap/EnteteBudgetPortefeuille.vue'
import LignesBudgetTrimestre from '~/components/budget/roadmap/LignesBudgetTrimestre.vue'
import GrilleTemps from '~/components/planification/GrilleTemps.vue'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import Pill from '~/components/socle/Pill.vue'
import { teinteOrigine } from '~/utils/parametrage'
import { budgetDe, ligneDe, type BudgetRoadmapApi } from '~/utils/budget-roadmap'
import { formaterMontant } from '~/utils/budget'
import { dateIsoVersDate } from '~/utils/dates'
import { placeDansFenetre } from '~/utils/planification'
import { couleurEtatRoadmapBarre, pourcentMois, rangeesDesBandes, type BarreRoadmapApi, type BandeRoadmapApi, type VueRoadmapApi } from '~/utils/roadmap'
import { couleurStatutScenario } from '~/utils/scenarios'

/**
 * Vue simplifiée de la roadmap (L4-E09-F01) : une bande par portefeuille, des barres d'initiative rangées par le serveur sur le moins
 * de lignes possible, colorées par origine. **Lecture seule** : aucun glisser-déposer, un lien mène à la planification du portefeuille.
 * À gauche, le scénario affiché et son statut ; dates souhaitées non arbitrées en pointillé ; badges ⛓ (dépendance entre portefeuilles
 * non tenue) et ⚠ (adhérence) ; losanges de porte (plein : franchie, vide : prévue). Rien n'est calculé ici.
 *
 * Budget (UX-E03-F03, extension Budget) : avec `budget`, chaque barre porte sa bulle (capex · charge), chaque bande un en-tête de
 * portefeuille (capex et opex comparés aux enveloppes, squads, charge) et le pied rend le capex, l'opex et le revex par trimestre.
 * Sans `budget`, rien de tout cela n'existe à l'écran. `portefeuille` restreint les lignes du pied à ce portefeuille (page portefeuille).
 */
const props = defineProps<{ vue: VueRoadmapApi; origines: readonly string[]; libelleTrimestre: (t: string) => string; libellePortefeuille: (code: string) => string; budget?: BudgetRoadmapApi | undefined; sansEntetes?: boolean; portefeuillePied?: string | undefined }>()
const { t, d, n } = useI18n()

/** Une rangée de plus par bande quand l'en-tête de budget est affiché. */
const decalage = computed(() => (props.budget !== undefined && props.sansEntetes !== true ? 1 : 0))
/**
 * Bulle de coût d'une barre. Toujours rendue quand le budget est lu et que l'initiative est placée : « capex · charge » (forme pleine) et
 * « capex » seul (forme compacte, choisie par la largeur de la barre en CSS) ; sans chiffrage, « non chiffré » (compacte : « — »), jamais 0.
 */
type Bulle = { complet: string; compact: string; aria: string; nonChiffre: boolean; estime: boolean }
const bulle = (initiative: string): Bulle | null => {
  const l = ligneDe(props.budget, initiative)
  if (l === undefined) return null
  if (l.capex === null) return { complet: t('budget.roadmap.bulle.non_chiffre'), compact: t('budget.roadmap.lignes.aucun'), aria: t('budget.roadmap.bulle.non_chiffre_aria'), nonChiffre: true, estime: false }
  const capex = formaterMontant(l.capex, props.budget?.devise)
  if (l.chargeJh === null) return { complet: capex, compact: capex, aria: t('budget.roadmap.bulle.capex_seul_aria', { capex }), nonChiffre: false, estime: l.estime }
  const charge = t('budget.roadmap.charge_unite', { n: n(l.chargeJh) })
  return { complet: `${capex} · ${charge}`, compact: capex, aria: t('budget.roadmap.bulle.capex_charge_aria', { capex, charge }), nonChiffre: false, estime: l.estime }
}

/** Une bande occupe au moins deux rangées : son étiquette (portefeuille, scénario, statut, lien) y tient sans déborder sur la bande voisine. */
const RANGEES_MIN = 2
const rangees = computed(() => rangeesDesBandes(props.vue.bandes.map((b) => Math.max(RANGEES_MIN, b.lignes) + decalage.value)))
const nbLignes = computed(() => rangees.value.reduce((s, r) => s + r.nombre, 0))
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
const statutScenario = (bande: BandeRoadmapApi): string => (bande.source.type === 'scenario' ? t(`statut.scenario.${bande.source.statut}`) : t('roadmap.bande.souhaitees'))
</script>

<template>
  <GrilleTemps
    :annee="vue.fenetre.annee"
    :trimestres="vue.fenetre.trimestres"
    :lignes="Math.max(nbLignes, 3)"
    etiquettes
  >
    <template #etiquettes>
      <div
        v-for="(bande, i) in vue.bandes"
        :key="bande.portefeuille"
        class="etiquette-bande"
        role="group"
        :aria-label="t('roadmap.bande.aria', { portefeuille: libellePortefeuille(bande.portefeuille) })"
        :style="{ gridRow: `${String((rangees[i]?.debut ?? 1) + decalage)} / span ${String((rangees[i]?.nombre ?? 1) - decalage)}` }"
      >
        <strong v-if="!decalage">{{ libellePortefeuille(bande.portefeuille) }}</strong>
        <div class="meta">
          <Pill
            v-if="bande.source.type === 'scenario'"
            :couleur="couleurStatutScenario(bande.source.statut)"
            :libelle="t('roadmap.bande.scenario', { titre: bande.source.titre })"
          />
          <Pill
            v-else
            :couleur="couleurEtatRoadmapBarre('non_arbitree')"
            :libelle="t('roadmap.bande.non_arbitre')"
          />
          <span class="statut">{{ statutScenario(bande) }}</span>
        </div>
        <NuxtLink
          v-if="bande.source.type === 'scenario'"
          class="lien-planification"
          :to="`/planification?scenario=${bande.source.id}`"
        >
          {{ t('roadmap.bande.planification') }}
        </NuxtLink>
        <NuxtLink
          v-if="budget && budgetDe(budget, bande.portefeuille)"
          class="lien-planification"
          :to="`/portefeuille/${bande.portefeuille}`"
        >
          {{ t('budget.roadmap.entete.page') }}
        </NuxtLink>
      </div>
    </template>
    <template
      v-if="budget"
      #pied
    >
      <LignesBudgetTrimestre
        :budget="budget"
        :portefeuille="portefeuillePied"
      />
    </template>
    <p
      v-if="vide"
      class="rien"
    >
      {{ t('roadmap.etat_vide.texte') }}
    </p>
    <template
      v-for="(bande, i) in vue.bandes"
      :key="bande.portefeuille"
    >
      <div
        v-if="i > 0"
        class="separateur"
        aria-hidden="true"
        :style="{ gridRow: String(rangees[i]?.debut ?? 1) }"
      />
      <div
        v-if="decalage && budget"
        class="bande-portefeuille"
        :style="{ gridRow: String(rangees[i]?.debut ?? 1) }"
        :data-bande="bande.portefeuille"
      >
        <div class="bande-contenu">
          <span class="bande-nom">{{ t('budget.roadmap.entete.portefeuille', { nom: libellePortefeuille(bande.portefeuille) }) }}</span>
          <EnteteBudgetPortefeuille
            :budget="budget"
            :portefeuille="bande.portefeuille"
          />
        </div>
      </div>
      <template
        v-for="b in barresVisibles(bande)"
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
          :style="{ gridColumn: `${String(place(b)?.colonne ?? 1)} / span ${String(place(b)?.etendue ?? 1)}`, gridRow: String((rangees[i]?.debut ?? 1) + decalage + b.ligne) }"
        >
          <div class="contenu">
            <IdLink :id="b.initiative" />
            <span class="titre">{{ b.titre }}</span>
            <PastillePriorite
              class="pastille"
              :priorite="b.priorite"
              :rang="b.rang"
            />
            <span
              v-if="bulle(b.initiative)"
              class="cout"
              :class="{ 'non-chiffre': bulle(b.initiative)?.nonChiffre }"
              role="img"
              :aria-label="bulle(b.initiative)?.aria"
              :data-initiative-cout="b.initiative"
            >
              <span class="cout-complet">{{ bulle(b.initiative)?.complet }}</span>
              <span class="cout-compact">{{ bulle(b.initiative)?.compact }}</span>
            </span>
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
        </div>
        <div
          v-if="reste(b)"
          class="reste"
          aria-hidden="true"
          :class="`origine--${teinte(b)}`"
          :title="t('roadmap.barre.reste', { n: b.reste })"
          :style="{ gridColumn: `${String(reste(b)?.colonne ?? 1)} / span ${String(reste(b)?.etendue ?? 1)}`, gridRow: String((rangees[i]?.debut ?? 1) + decalage + b.ligne) }"
        >
          {{ t('roadmap.barre.reste_court', { n: b.reste }) }}
        </div>
        <div
          v-if="b.losanges.some((l) => l.mois !== null)"
          class="losanges"
          aria-hidden="true"
          :style="{ gridRow: String((rangees[i]?.debut ?? 1) + decalage + b.ligne) }"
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
              :style="{ left: `${String(pourcentMois(l.mois, nbTrimestres * 3))}%` }"
            />
          </template>
        </div>
      </template>
    </template>
  </GrilleTemps>
</template>

<style scoped>
.etiquette-bande { display: grid; align-content: center; justify-items: start; gap: 0.3rem; min-width: 0; padding: 0.5rem 0.75rem 0.5rem 0; font-size: 0.9375rem; border-bottom: 1px solid var(--bordure-forte); }
.etiquette-bande strong { font-size: 1rem; }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; min-width: 0; }
.etiquette-bande :deep(.pill) { flex: none; max-width: 100%; white-space: nowrap; }
.statut { color: var(--texte-secondaire); font-size: 0.8125rem; }
.lien-planification { font-size: 0.8125rem; }
.separateur { grid-column: 1 / -1; align-self: start; border-top: 1px solid var(--bordure-forte); margin-top: -0.25rem; pointer-events: none; }
.barre {
  --c: var(--origine-0);
  position: relative; z-index: 1; margin: 0.2rem 0.1rem; min-width: 0; overflow: hidden; container: barre / inline-size; font-size: 0.8125rem;
  border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--surface)); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--c) 14%, var(--surface)); color: var(--texte);
}
.contenu { display: flex; align-items: center; gap: 0.45rem; height: 100%; padding: 0 0.55rem; white-space: nowrap; }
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
/* Bande de portefeuille (maquette 21) : pleine largeur, du bord de la grille au bord droit, libellé à gauche et agrégats à droite. Le contenu est
   collant à gauche et large comme la partie visible (`100cqw` : le conteneur `.defile` de la page) : il reste lisible quand la grille défile. */
.bande-portefeuille { grid-column: 1 / -1; margin-left: calc(var(--etiquettes) * -1); z-index: 2; display: flex; align-items: center; background: color-mix(in srgb, var(--couleur-accent) 3%, var(--surface-douce)); border-top: 2px solid var(--bordure-forte); }
.bande-contenu { position: sticky; left: 0; box-sizing: border-box; width: 100cqw; max-width: 100%; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.2rem 1.5rem; padding: 0.25rem 1rem 0.25rem 0.75rem; }
.bande-nom { font-size: 0.8125rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: color-mix(in srgb, var(--texte) 80%, var(--surface-douce)); }
.cout { flex: none; margin-left: auto; padding: 0 0.5rem; border-radius: 999px; background: var(--surface); color: var(--texte); font-size: 0.75rem; font-weight: 600; font-variant-numeric: tabular-nums; }
.cout.non-chiffre { border: 1px dashed var(--bordure-forte); color: var(--texte-secondaire); font-weight: 500; }
.cout-compact { display: none; }
/* Barre étroite (un trimestre sur un petit écran) : le titre cède la place, l'ID et la priorité passent sur une ligne, la bulle sur la suivante. */
@container barre (max-width: 15rem) {
  .contenu { flex-wrap: wrap; align-content: center; gap: 0.1rem 0.4rem; padding-block: 0.15rem; }
  .titre { display: none; }
  .cout { margin-left: 0; }
}
/* Très étroite : la bulle se réduit au capex (ou « — ») ; la pastille de priorité cède la place (elle reste dans le libellé et l'infobulle de la barre). */
@container barre (max-width: 9rem) {
  .cout-complet { display: none; }
  .cout-compact { display: inline; }
  .pastille { display: none; }
}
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
.rien { grid-column: 1 / -1; grid-row: 1 / span 2; align-self: center; text-align: center; color: var(--texte-secondaire); margin: 0; }
</style>
