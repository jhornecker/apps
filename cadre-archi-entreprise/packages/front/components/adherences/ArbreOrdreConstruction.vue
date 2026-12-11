<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { OrdreConstructionApi } from '~/utils/adherences'
import { calculerArbre, DIM, liees, tronquer } from '~/utils/ordre-arbre'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * MAQUETTE SEULEMENT : arbre graphique de l'ordre de construction (SVG), mise en page calculée par `utils/ordre-arbre.ts` à partir des données (aucune coordonnée en dur).
 * Flèche grise = « à construire avant », cadre bleu pointillé = adhérence (à construire ensemble), cadre rouge = boucle de dépendances (à trancher).
 * Mise en évidence d'une initiative (survol, focus clavier, toucher) : ses flèches et ses initiatives liées restent pleines, le reste est grisé ; Échap ou toucher ailleurs l'annule.
 * Le SVG est une image (`role="img"`) : son équivalent accessible est la vue liste, proposée juste au-dessus.
 */
const props = defineProps<{ ordre: OrdreConstructionApi; avecSansLien?: boolean }>()
const emit = defineEmits<{ liste: [] }>()
const { t } = useI18n()

const arbre = computed(() => calculerArbre(props.ordre, (v) => Math.ceil(t(v === 'bloque' ? 'maquette.ordre.arbre.bloque' : 'maquette.ordre.arbre.ensemble').length * DIM.caractereL), props.avecSansLien === true))
const etiquetteConflit = (n: number): string => t('maquette.ordre.conflits.ecart_court', n)
const survol = ref<string | null>(null)
const epingle = ref<string | null>(null)
const actif = computed(() => survol.value ?? epingle.value)
const proches = computed(() => (actif.value === null ? null : liees(arbre.value, actif.value)))
const carteEstPleine = (id: string): boolean => proches.value === null || proches.value.has(id)
const flecheEstPleine = (de: string, vers: string): boolean => actif.value === null || de === actif.value || vers === actif.value
const cadreEstPlein = (membres: readonly string[]): boolean => proches.value === null || membres.some((m) => proches.value?.has(m) === true)
const libelleRangee = (r: { type: 'etape' | 'bloque' | 'sans_lien'; rang: number }): string =>
  r.type === 'bloque' ? t('maquette.ordre.arbre.a_trancher') : r.type === 'sans_lien' ? t('maquette.ordre.arbre.sans_lien') : t('maquette.ordre.arbre.etape', { n: r.rang })
const demarrage = (d: string | null): string =>
  d === null ? t('maquette.ordre.arbre.non_place') : t('maquette.ordre.arbre.demarrage', { t: t('budget.grille.trimestre', { n: partiesTrimestre(d).trimestre, annee: partiesTrimestre(d).annee }) })
const resume = computed(() =>
  t('maquette.ordre.arbre.resume', {
    etapes: t('maquette.ordre.arbre.resume_etapes', props.ordre.niveaux.length),
    initiatives: t('maquette.ordre.arbre.resume_initiatives', arbre.value.cartes.length),
    ensembles: t('maquette.ordre.arbre.resume_ensembles', arbre.value.cadres.filter((c) => c.variante === 'ensemble').length),
    bloques: t('maquette.ordre.arbre.resume_bloques', props.ordre.bloques.length),
  }),
)
const libelleCarte = (c: { id: string; titre: string; priorite: string; demarrage: string | null }): string =>
  t('maquette.ordre.arbre.carte_aria', { id: c.id, titre: c.titre, priorite: t(`priorisation.court.${c.priorite}`), demarrage: demarrage(c.demarrage) })
const annuler = (): void => {
  survol.value = null
  epingle.value = null
}
const toucher = (id: string): void => {
  epingle.value = epingle.value === id ? null : id
}
const touche = (e: KeyboardEvent, id: string): void => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    toucher(id)
  }
}
</script>

<template>
  <div
    class="arbre"
    data-test="ordre-arbre"
    @keydown.esc="annuler"
  >
    <p class="aide">
      {{ t('maquette.ordre.arbre.legende') }}
      <button
        type="button"
        class="lien"
        data-test="ordre-vers-liste"
        @click="emit('liste')"
      >
        {{ t('maquette.ordre.arbre.vers_liste') }}
      </button>
    </p>
    <div class="defile">
      <svg
        role="group"
        :aria-label="resume"
        :width="arbre.largeur"
        :height="arbre.hauteur"
        :viewBox="`0 0 ${arbre.largeur} ${arbre.hauteur}`"
        @click.self="annuler"
      >
        <g
          v-for="(r, k) in arbre.rangees"
          :key="`r${k}`"
        >
          <line
            v-if="k > 0"
            class="separation"
            :x1="DIM.marge"
            :x2="arbre.largeur - DIM.marge"
            :y1="r.y - DIM.rangeeEcart / 2"
            :y2="r.y - DIM.rangeeEcart / 2"
          />
          <text
            class="rangee"
            :x="DIM.marge"
            :y="r.milieu + 4"
          >{{ libelleRangee(r) }}</text>
        </g>
        <g
          v-for="(c, k) in arbre.cadres"
          :key="`c${k}`"
          class="cadre"
          :class="[`cadre--${c.variante}`, { grise: !cadreEstPlein(c.membres) }]"
        >
          <rect
            :x="c.x"
            :y="c.y"
            :width="c.l"
            :height="c.h"
            rx="14"
          />
          <text
            v-if="c.etiquette"
            :x="c.etiquette.x"
            :y="c.etiquette.y"
          >{{ t(c.variante === 'bloque' ? 'maquette.ordre.arbre.bloque' : 'maquette.ordre.arbre.ensemble') }}</text>
        </g>
        <g
          v-for="(f, k) in arbre.fleches"
          :key="`f${k}`"
          class="fleche"
          :class="{ rouge: f.rouge, conflit: f.conflit !== null, grise: !flecheEstPleine(f.de, f.vers) }"
        >
          <path :d="f.d" />
          <polygon :points="f.pointe" />
          <g
            v-if="f.etiquette !== null && f.conflit !== null"
            class="ecart"
            :transform="`translate(${f.etiquette.x} ${f.etiquette.y})`"
          >
            <rect
              x="-34"
              y="-10"
              width="68"
              height="20"
              rx="10"
            />
            <text
              y="4"
              text-anchor="middle"
            >{{ etiquetteConflit(f.conflit) }}</text>
          </g>
        </g>
        <g
          v-for="c in arbre.cartes"
          :key="c.id"
          class="carte"
          :class="{ grise: !carteEstPleine(c.id), actif: actif === c.id, conflit: c.enConflit }"
          role="button"
          tabindex="0"
          :aria-label="libelleCarte(c)"
          :aria-pressed="epingle === c.id"
          :data-id="c.id"
          :transform="`translate(${c.x} ${c.y})`"
          @pointerenter="(e: PointerEvent) => { if (e.pointerType === 'mouse') survol = c.id }"
          @pointerleave="survol = null"
          @focus="epingle = c.id"
          @blur="epingle = epingle === c.id ? null : epingle"
          @click.stop="toucher(c.id)"
          @keydown="touche($event, c.id)"
        >
          <title>{{ t('maquette.ordre.arbre.titre_carte', { id: c.id, titre: c.titre }) }}</title>
          <rect
            class="fond"
            :width="DIM.carteL"
            :height="DIM.carteH"
            rx="10"
          />
          <text
            class="id"
            x="14"
            y="26"
          >{{ c.id }}</text>
          <g :transform="`translate(${DIM.carteL - 14} 12)`">
            <rect
              class="pastille"
              :class="`p-${c.priorite}`"
              x="-34"
              y="0"
              width="34"
              height="20"
              rx="10"
            />
            <text
              class="pastille-texte"
              x="-17"
              y="14"
              text-anchor="middle"
            >{{ t(`priorisation.court.${c.priorite}`) }}</text>
          </g>
          <text
            class="titre"
            x="14"
            y="52"
          >{{ tronquer(c.titre, Math.floor((DIM.carteL - 28) / 7.3)) }}</text>
          <text
            class="demarrage"
            x="14"
            y="73"
          >{{ demarrage(c.demarrage) }}</text>
        </g>
      </svg>
    </div>
  </div>
</template>

<style scoped>
.arbre { display: grid; gap: 0.5rem; min-width: 0; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.9rem; }
.lien { font: inherit; padding: 0; border: 0; background: none; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; }
.lien:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.defile { max-width: 100%; overflow-x: auto; padding-bottom: 0.25rem; }
svg { display: block; font-family: inherit; }
text { fill: var(--texte); font-size: 13px; }
.separation { stroke: var(--bordure); stroke-width: 1; }
.rangee { fill: var(--texte-secondaire); font-size: 12px; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; }
.cadre rect { stroke-width: 1.5; stroke-dasharray: 7 5; }
.cadre text { font-size: 12px; font-weight: 600; }
.cadre--ensemble rect { stroke: var(--couleur-accent); fill: color-mix(in srgb, var(--couleur-accent) 8%, transparent); }
.cadre--ensemble text { fill: var(--couleur-accent); }
.cadre--bloque rect { stroke: var(--statut-ecart); fill: color-mix(in srgb, var(--statut-ecart) 9%, transparent); }
.cadre--bloque text { fill: var(--texte-ecart); }
.fleche path { fill: none; stroke: var(--texte-secondaire); stroke-width: 2; }
.fleche polygon { fill: var(--texte-secondaire); }
.fleche.rouge path { stroke: var(--statut-ecart); }
.fleche.rouge polygon { fill: var(--statut-ecart); }
.fleche.conflit path { stroke: var(--statut-ecart); stroke-width: 2.5; stroke-dasharray: 7 5; }
.fleche.conflit polygon { fill: var(--statut-ecart); }
.fleche .ecart rect { fill: var(--statut-ecart); }
.fleche .ecart text { fill: var(--surface); font-size: 11.5px; font-weight: 700; }
.carte.conflit .fond { stroke: var(--statut-ecart); stroke-width: 2; }
.carte { cursor: pointer; outline: none; }
.carte .fond { fill: var(--surface); stroke: var(--bordure-forte); stroke-width: 1.5; }
.carte.actif .fond, .carte:hover .fond { stroke: var(--couleur-accent); }
.carte:focus-visible .fond { stroke: var(--couleur-accent); stroke-width: 3; }
.carte .id { fill: var(--couleur-accent); font-size: 15px; font-weight: 700; }
.carte .titre { font-size: 13.5px; }
.carte .demarrage { fill: var(--texte-secondaire); font-size: 12.5px; }
.pastille { fill: var(--priorite-couleur, var(--statut-brouillon)); }
.pastille.p-p1 { --priorite-couleur: var(--priorite-1); }
.pastille.p-p2 { --priorite-couleur: var(--priorite-2); }
.pastille.p-p3 { --priorite-couleur: var(--priorite-3); }
.carte .pastille-texte { fill: var(--surface); font-size: 11.5px; font-weight: 700; }
.cadre, .fleche, .carte { transition: opacity 0.12s; }
.grise { opacity: 0.22; }
.cadre.grise { opacity: 0.45; }
@media (prefers-reduced-motion: reduce) { .cadre, .fleche, .carte { transition: none; } }
</style>
