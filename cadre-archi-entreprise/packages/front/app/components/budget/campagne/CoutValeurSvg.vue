<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Infobulle from '~/components/socle/Infobulle.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { CADRE_CV, echelleCv, graduationsCv, marqueCv, pourcentCv, quadrantsCv, reperesCv, traceCv, VUE_CV, type CoutValeurApi, type PointCoutValeurApi } from '~/utils/cout-valeur'
import { nomCourt } from '~/utils/carte-time'
import { AXES_VALEUR } from '~/utils/valeur'

/**
 * Nuage Coût × valeur (UX-E08-F04, maquette `docs/maquettes/valeur/arbitrer.html`, écran 4) : coût total en abscisse, valeur sur 5 en ordonnée, zone Quick wins
 * teintée, médiane et seuil en pointillé, effectif de chaque quadrant (rendus par le serveur). Charte des visualisations : dégradé continu (coin visé le plus bleu), quatre cases séparées par un filet blanc, points ronds à la couleur du portefeuille, nom court à côté. Marque pleine : retenue (annuelle : retenue ou projetée), contour :
 * les autres. Le dessin est `aria-hidden` ; chaque point a une cible focalisable (bouton) posée par-dessus, avec son `Infobulle` : clic, Entrée ou Espace ouvrent
 * la fiche latérale. Aucun `style` en ligne : la place des cibles est posée par le CSSOM. Le tableau équivalent est à côté (`CoutValeurTableau`).
 */
const props = defineProps<{ donnees: CoutValeurApi; libelle: (code: string) => string }>()
const emit = defineEmits<{ ouvrir: [id: string] }>()
const { t, n } = useI18n()
const { formaterK } = useFormatBudget()
const idTitre = useId()
const idDegrade = `degrade-${useId()}`
const echelle = computed(() => echelleCv(props.donnees.points))
const graduations = computed(() => graduationsCv(echelle.value))
const reperes = computed(() => (props.donnees.medianeCout === null ? null : reperesCv(echelle.value, props.donnees.medianeCout, props.donnees.seuilValeur)))
const cases = computed(() => quadrantsCv(reperes.value))
const nomPtf = (code: string | null): string => (code === null ? t('valeur.cout_valeur.sans_portefeuille') : props.libelle(code))
const points = computed(() => props.donnees.points.map((p) => {
  const x = echelle.value.x(p.cout)
  const y = echelle.value.y(p.valeur)
  const m = marqueCv(props.donnees.ordrePortefeuilles, p.portefeuille)
  return { p, x, y, trace: traceCv('rond', x, y), teinte: m.teinte, place: pourcentCv(x, y) }
}))
const valeur = (p: PointCoutValeurApi): string => n(p.valeur, 'dixieme')
const quadrant = (p: PointCoutValeurApi): string => t(`valeur.cout_valeur.quadrant.${p.quadrant}`)
const situation = (p: PointCoutValeurApi): string => t(`situation_exercice.situation.${p.situation}`)
const etiquette = (p: PointCoutValeurApi): string => t('valeur.cout_valeur.point', {
  id: p.initiative, titre: p.titre, portefeuille: nomPtf(p.portefeuille), cout: formaterK(p.cout), valeur: valeur(p), quadrant: quadrant(p), situation: situation(p),
})
const bulle = (p: PointCoutValeurApi): string[] => [
  t('valeur.cout_valeur.bulle_quadrant', { quadrant: quadrant(p), situation: situation(p) }),
  t('valeur.cout_valeur.bulle_cout', { portefeuille: nomPtf(p.portefeuille), cout: formaterK(p.cout) }),
  t('valeur.cout_valeur.bulle_valeur', { valeur: valeur(p) }),
  AXES_VALEUR.map((a) => t('valeur.detail.note_axe', { axe: t(`valeur.axe.${a}.court`), note: p.notes[a] ?? t('valeur.detail.sans_note') })).join(t('valeur.detail.separateur')),
]
/** Pose la cible d'un point par le CSSOM (pourcentage du dessin, qui garde ses proportions). */
const placer = (el: unknown, place: { gauche: number; haut: number }): void => {
  if (!(el instanceof HTMLElement)) return
  el.style.left = `${place.gauche}%`
  el.style.top = `${place.haut}%`
}
</script>

<template>
  <div class="defile">
    <div class="dessin">
      <svg
        class="nuage"
        :viewBox="`0 0 ${VUE_CV.largeur} ${VUE_CV.hauteur}`"
        role="img"
        :aria-labelledby="idTitre"
      >
        <title :id="idTitre">{{ t('valeur.cout_valeur.svg_titre') }}</title>
        <defs>
          <linearGradient
            :id="idDegrade"
            gradientUnits="userSpaceOnUse"
            :x1="CADRE_CV.x0"
            :y1="CADRE_CV.y1"
            :x2="CADRE_CV.x1"
            :y2="CADRE_CV.y0"
          >
            <stop
              offset="0"
              class="coin-debut"
            />
            <stop
              offset="1"
              class="coin-vise"
            />
          </linearGradient>
        </defs>
        <g aria-hidden="true">
          <rect
            v-for="c in cases"
            :key="c.code"
            class="case"
            :x="c.x"
            :y="c.y"
            :width="c.largeur"
            :height="c.hauteur"
            rx="8"
            :fill="`url(#${idDegrade})`"
          />
          <template
            v-for="g in graduations.valeurs"
            :key="`v${g.n}`"
          >
            <line
              class="grille"
              :x1="CADRE_CV.x0"
              :x2="CADRE_CV.x1"
              :y1="g.y"
              :y2="g.y"
            />
            <text
              class="axe"
              :x="CADRE_CV.x0 - 10"
              :y="g.y + 4"
              text-anchor="end"
            >{{ g.n }}</text>
          </template>
          <text
            v-for="g in graduations.couts"
            :key="`c${g.euros}`"
            class="axe"
            :x="g.x"
            :y="CADRE_CV.y1 + 18"
            text-anchor="middle"
          >{{ formaterK(g.euros) }}</text>
          <line
            class="abscisse"
            :x1="CADRE_CV.x0"
            :x2="CADRE_CV.x1"
            :y1="CADRE_CV.y1"
            :y2="CADRE_CV.y1"
          />
          <text
            class="axe"
            :x="(CADRE_CV.x0 + CADRE_CV.x1) / 2"
            :y="VUE_CV.hauteur - 6"
            text-anchor="middle"
          >{{ t('valeur.cout_valeur.axe_cout') }}</text>
          <text
            class="axe"
            text-anchor="middle"
            :transform="`translate(15 ${(CADRE_CV.y0 + CADRE_CV.y1) / 2}) rotate(-90)`"
          >{{ t('valeur.cout_valeur.axe_valeur') }}</text>
          <template v-if="reperes && donnees.medianeCout !== null">
            <text
              v-for="q in reperes.titres"
              :key="q.code"
              class="quadrant"
              :x="q.x"
              :y="q.y"
              :text-anchor="q.ancre"
            >{{ t(`valeur.cout_valeur.quadrant.${q.code}`) }}</text>
          </template>
          <g
            v-for="m in points"
            :key="m.p.initiative"
            :data-id="m.p.initiative"
            class="marque"
          >
            <path
              :d="m.trace"
              :class="[`teinte-${m.teinte}`, m.p.dedans ? 'plein' : 'creux']"
            />
            <text
              class="id"
              :x="m.x + 11"
              :y="m.y + 4"
            >{{ nomCourt(m.p.titre) }}</text>
          </g>
        </g>
      </svg>
      <div class="cibles">
        <span
          v-for="m in points"
          :key="m.p.initiative"
          :ref="(el) => placer(el, m.place)"
          class="cible"
        >
          <Infobulle
            :titre="t('valeur.cout_valeur.bulle_titre', { id: m.p.initiative, titre: m.p.titre })"
            :liste="bulle(m.p)"
            :focalisable="false"
            :position="m.place.haut > 45 ? 'haut' : 'bas'"
            :alignement="m.place.gauche > 60 ? 'droite' : 'gauche'"
          >
            <button
              type="button"
              class="point"
              :data-id="m.p.initiative"
              :aria-label="etiquette(m.p)"
              @click="emit('ouvrir', m.p.initiative)"
            />
          </Infobulle>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Sous 40rem, le dessin garde une largeur lisible et défile (maquette) ; la marge intérieure, rendue par une marge négative et sans capter le pointeur, laisse
   aux infobulles la place de s'ouvrir dans la zone qui défile. */
.dessin { position: relative; }
@media (max-width: 40rem) {
  .defile { overflow-x: auto; padding: 9rem 0; margin: -9rem 0; pointer-events: none; }
  .dessin { min-width: 34rem; pointer-events: auto; }
}
.nuage { display: block; width: 100%; height: auto; }
.coin-debut { stop-color: var(--matrice-coin-debut); }
.coin-vise { stop-color: var(--matrice-coin-vise); }
.grille { stroke: var(--matrice-filet); stroke-opacity: 0.7; }
.abscisse { stroke: var(--texte-secondaire); stroke-opacity: 0.5; }
.axe { font-size: 12px; fill: var(--texte-secondaire); }
.quadrant { font-size: 12.5px; font-weight: 700; fill: var(--texte-secondaire); }
.id { font-size: 11.5px; fill: var(--texte); paint-order: stroke; stroke: var(--surface); stroke-width: 3px; stroke-linejoin: round; }
.marque path { stroke-width: 2; stroke-linejoin: round; }
.teinte-0 { --cv: var(--portefeuille-0); }
.teinte-1 { --cv: var(--portefeuille-1); } .teinte-2 { --cv: var(--portefeuille-2); } .teinte-3 { --cv: var(--portefeuille-3); }
.teinte-4 { --cv: var(--portefeuille-4); } .teinte-5 { --cv: var(--portefeuille-5); } .teinte-6 { --cv: var(--portefeuille-6); }
.marque path { stroke: var(--cv); }
.creux { fill: var(--surface); }
.plein { fill: var(--cv); }
.cibles { position: absolute; inset: 0; pointer-events: none; }
.cible { position: absolute; width: 1.9rem; height: 1.9rem; transform: translate(-50%, -50%); pointer-events: auto; }
.cible :deep(.infobulle) { display: block; width: 100%; height: 100%; }
.point { display: block; width: 100%; height: 100%; padding: 0; border: 0; border-radius: 50%; background: transparent; cursor: pointer; }
.point:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 0; }
</style>
