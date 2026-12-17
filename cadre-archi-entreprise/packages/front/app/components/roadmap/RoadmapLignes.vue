<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import PisteTrimestres, { type BandePiste } from '~/components/roadmap/PisteTrimestres.vue'
import BarreTemps, { type EtatBarre } from '~/components/socle/BarreTemps.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import type { LigneEcartEquipesApi } from '~/utils/equipes'
import { placeDansFenetre } from '~/utils/piste'
import type { PrioriteApi } from '~/utils/priorisation'
import type { BandeLectureApi, LigneRoadmapApi, LotRoadmapApi } from '~/utils/roadmap'

/**
 * Vues Simple et Détaillée de la Roadmap (UX-E12-L2) : une bande par portefeuille (avec Budget) ou par priorité (sans), une rangée par initiative
 * (barre unique du socle : pleine = planifiée ; contour = retenue ; pointillé = non retenue) et, en Détaillée, une rangée par lot (équipe dans la barre, pointillé : « à la
 * suite », contour rouge : avant le démarrage). Les placements, les situations et les badges viennent du serveur ; ici, de la géométrie et des textes.
 */
const props = defineProps<{ ecarts?: ReadonlyMap<string, LigneEcartEquipesApi> | undefined; trimestreEcart?: string | undefined; bandes: readonly BandeLectureApi[]; trimestres: readonly string[]; annee: number; detail: boolean; libellePortefeuille: (code: string) => string; libelleTrimestre: (t: string) => string }>()
const emit = defineEmits<{ equipes: [portefeuille: string] }>()
const { t } = useI18n()
const f = useFormatBudget()

type Rangee = { cle: string; ligne: LigneRoadmapApi; lot: LotRoadmapApi | null }
const rangees = (b: BandeLectureApi): readonly Rangee[] => b.lignes.flatMap((ligne) => [
  { cle: ligne.initiative, ligne, lot: null },
  ...(props.detail ? ligne.lots.map((lot) => ({ cle: lot.lot, ligne, lot })) : []),
])
const bandesPiste = computed<BandePiste[]>(() => props.bandes.map((b) => ({ cle: `${b.genre}-${b.code ?? '_'}`, lignes: 1 + rangees(b).length, aria: t('roadmap.bande.aria', { portefeuille: nomBande(b) }) })))
const bandeDe = (i: number): BandeLectureApi => props.bandes[i] as BandeLectureApi
const nomBande = (b: BandeLectureApi): string => (b.genre === 'priorite' ? t(`roadmap.priorite.${b.code ?? 'p3'}`) : b.code === null ? t('roadmap.sans_portefeuille') : props.libellePortefeuille(b.code))
const teinteBande = (b: BandeLectureApi): number => b.lignes[0]?.teinte ?? 0
const place = (debut: string, duree: number) => placeDansFenetre(props.trimestres, debut, duree)
const vide = computed(() => props.bandes.length === 0)
const texteBarre = (l: LigneRoadmapApi): string => l.titre
const etatBarre = (l: LigneRoadmapApi): EtatBarre => (l.situation === 'non_retenue' ? 'non_retenue' : l.situation === 'projetee' ? 'retenue' : 'planifiee')
const etiquetteBarre = (titre: string, debut: string, fin: string, situation: string, total = ''): string => `${titre}, ${props.libelleTrimestre(debut)} → ${props.libelleTrimestre(fin)}${situation === '' ? '' : `, ${situation}`}${total === '' ? '' : `, ${total}`}`
</script>

<template>
  <div class="roadmap-lignes">
    <PisteTrimestres
      class="piste-roadmap"
      :annee="annee"
      :trimestres="trimestres"
      :bandes="bandesPiste"
      :vide="vide"
      par-rangee
    >
      <template #etiquette="{ index }">
        <strong
          class="ligne-etiquette nom-bande"
          :class="`teinte-${String(teinteBande(bandeDe(index)))}`"
        >
          <PastillePriorite
            v-if="bandeDe(index).genre === 'priorite'"
            :priorite="(bandeDe(index).code ?? 'p3') as PrioriteApi"
          />
          <i
            v-else
            class="point"
            aria-hidden="true"
          />
          <span
            class="texte-bande"
            :title="nomBande(bandeDe(index))"
          >{{ nomBande(bandeDe(index)) }}</span>
          <button
            v-if="bandeDe(index).genre === 'portefeuille' && bandeDe(index).code !== null && ecarts !== undefined && trimestreEcart !== undefined"
            type="button"
            class="ouvrir-equipes"
            :aria-label="t('budget.exercice_budgetaire.popin.titre', { portefeuille: nomBande(bandeDe(index)) })"
            @click="emit('equipes', bandeDe(index).code as string)"
          >
            <PastilleEcartEquipes
              :ligne="ecarts.get(bandeDe(index).code as string)"
              :trimestre="trimestreEcart"
              court
              annuel
            />
          </button>
        </strong>
        <span
          v-for="r in rangees(bandeDe(index))"
          :key="r.cle"
          class="ligne-etiquette"
          :class="{ sous: r.lot !== null }"
        >
          <IdLink
            :id="r.lot?.lot ?? r.ligne.initiative"
            :titre="r.lot?.titre ?? r.ligne.titre"
            en-ligne
          />
          <Infobulle
            v-if="r.lot === null && r.ligne.dependances"
            :titre="t('roadmap.dependance.badge', { n: r.ligne.dependances.nombre }, r.ligne.dependances.nombre)"
          >
            <span
              class="badge"
              role="img"
              :aria-label="t('roadmap.dependance.badge', { n: r.ligne.dependances.nombre }, r.ligne.dependances.nombre)"
            >{{ r.ligne.dependances.nombre }}</span>
          </Infobulle>
        </span>
      </template>
      <template #vide>
        {{ t('roadmap.vide') }}
      </template>
      <template #bande="{ index, rangee }">
        <template
          v-for="(r, k) in rangees(bandeDe(index))"
          :key="r.cle"
        >
          <template v-if="r.lot === null">
            <BarreTemps
              v-if="place(r.ligne.debut, r.ligne.duree)"
              :etat="etatBarre(r.ligne)"
              :teinte="r.ligne.teinte"
              :texte="texteBarre(r.ligne)"
              :montant="r.ligne.montantExercice === null ? undefined : t('roadmap.montant_annee', { montant: f.formaterMontantK(r.ligne.montantExercice), annee })"
              :detail="etiquetteBarre(`${r.ligne.initiative} ${r.ligne.titre}`, r.ligne.debut, r.ligne.fin, r.ligne.situation === null ? '' : t(`situation_exercice.situation.${r.ligne.situation}`), r.ligne.montantTotal === null || r.ligne.montantTotal === undefined ? '' : t('roadmap.montant_total', { montant: f.formaterMontantK(r.ligne.montantTotal) }))"
              :coupe-avant="place(r.ligne.debut, r.ligne.duree)?.coupeAvant"
              :coupe-apres="place(r.ligne.debut, r.ligne.duree)?.coupeApres"
              :style="{ gridColumn: `${String(place(r.ligne.debut, r.ligne.duree)?.colonne ?? 1)} / span ${String(place(r.ligne.debut, r.ligne.duree)?.etendue ?? 1)}`, gridRow: String(rangee + 1 + k) }"
            />
            <span
              v-else
              class="hors"
              :style="{ gridRow: String(rangee + 1 + k) }"
            >{{ t('roadmap.hors_fenetre') }}</span>
          </template>
          <template v-else>
            <div
              v-if="place(r.lot.debut, r.lot.duree)"
              class="barre lot"
              :class="[`teinte-${String(r.ligne.teinte)}`, { suite: r.lot.aLaSuite, alerte: r.lot.avantDemarrage, 'coupe-avant': place(r.lot.debut, r.lot.duree)?.coupeAvant, 'coupe-apres': place(r.lot.debut, r.lot.duree)?.coupeApres }]"
              role="img"
              :title="r.lot.equipe ?? undefined"
              :aria-label="etiquetteBarre(`${r.lot.lot} ${r.lot.titre}`, r.lot.debut, r.lot.fin, [r.lot.equipe ?? '', r.lot.aLaSuite ? t('roadmap.lot.a_la_suite') : '', r.lot.avantDemarrage ? t('roadmap.lot.avant_demarrage') : ''].filter((s) => s !== '').join(', '))"
              :style="{ gridColumn: `${String(place(r.lot.debut, r.lot.duree)?.colonne ?? 1)} / span ${String(place(r.lot.debut, r.lot.duree)?.etendue ?? 1)}`, gridRow: String(rangee + 1 + k) }"
            >
              {{ r.lot.titre }}<span
                v-if="r.lot.avantDemarrage"
                :title="t('roadmap.lot.avant_demarrage')"
                aria-hidden="true"
              > {{ t('roadmap.glyphe.adherence') }}</span>
            </div>
            <span
              v-else
              class="hors"
              :style="{ gridRow: String(rangee + 1 + k) }"
            >{{ t('roadmap.hors_fenetre') }}</span>
          </template>
        </template>
      </template>
    </PisteTrimestres>
  </div>
</template>

<style scoped>
.ligne-etiquette { display: flex; align-items: center; gap: 0.4rem; align-self: center; justify-self: stretch; min-width: 0; overflow: hidden; font-size: 0.8125rem; }
.ligne-etiquette.sous { padding-left: 1rem; color: var(--texte-secondaire); }
/* Colonne des étiquettes plus large que celle du socle : l'identifiant et un titre lisible tiennent sur la rangée. */
.piste-roadmap.avec-etiquettes.serree { --etiquettes: 18rem; }
/* Une rangée = une ligne : l'identifiant, puis le titre tronqué (le titre entier est dans l'infobulle et dans le tableau équivalent). */
.ligne-etiquette :deep(.ref.en-ligne) { flex-wrap: nowrap; align-items: center; min-width: 0; overflow: hidden; }
.ligne-etiquette :deep(.ref.en-ligne .id-libelle) { display: block; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.nom-bande { --c: var(--portefeuille-0); font-size: 0.875rem; }
/* Nom du portefeuille sur une seule ligne, tronqué ; le nom entier est dans l'infobulle. */
.nom-bande { min-width: 0; flex-wrap: nowrap; }
.texte-bande { min-width: 0; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow-wrap: anywhere; }
.teinte-1 { --c: var(--portefeuille-1); }
.teinte-2 { --c: var(--portefeuille-2); }
.teinte-3 { --c: var(--portefeuille-3); }
.teinte-4 { --c: var(--portefeuille-4); }
.teinte-5 { --c: var(--portefeuille-5); }
.teinte-6 { --c: var(--portefeuille-6); }
.point { display: inline-block; width: 0.7rem; height: 0.7rem; border-radius: 50%; background: var(--c); flex: none; }
.ouvrir-equipes { flex: none; display: block; margin-top: -0.1rem; font: inherit; font-size: 0.72rem; border: 0; background: none; padding: 0; cursor: pointer; }
.badge { display: inline-flex; align-items: center; justify-content: center; min-width: 1.15rem; height: 1.15rem; border-radius: 999px; background: var(--statut-ecart); color: var(--couleur-sur-statut); font-size: 0.7rem; font-weight: 700; }
.barre {
  --c: var(--portefeuille-0); z-index: 1; min-width: 0; margin: 0.25rem 0.1rem; padding: 0 0.45rem; display: flex; align-items: center; overflow: hidden; white-space: nowrap;
  font-size: 0.76rem; font-weight: 600; border-radius: var(--rayon-petit); color: var(--bloc-retenu-texte); background: linear-gradient(var(--bloc-retenu-voile), var(--bloc-retenu-voile)), var(--c);
}
.barre.lot { margin: 0.4rem 0.1rem; font-weight: 500; opacity: 0.85; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.barre.suite { outline: 2px dashed color-mix(in srgb, var(--bloc-retenu-texte) 75%, transparent); outline-offset: -3px; }
.barre.alerte { box-shadow: 0 0 0 2px var(--statut-ecart); }
.coupe-avant { border-top-left-radius: 0; border-bottom-left-radius: 0; }
.coupe-apres { border-top-right-radius: 0; border-bottom-right-radius: 0; }
.hors { grid-column: 1 / -1; align-self: center; padding-left: 0.5rem; font-size: 0.75rem; color: var(--texte-secondaire); }
</style>
