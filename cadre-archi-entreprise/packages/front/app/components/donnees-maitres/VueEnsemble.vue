<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FicheDonneeMaitreApi, RoleFluxApi } from '~/api/donnees-maitres.types'
import BarreZoom from '~/components/donnees-maitres/BarreZoom.vue'
import { CLE_CENTRE } from '~/utils/donnees-maitres'

/**
 * Vue « Ensemble » de la fiche d'une donnée maître (maquette, 17 déc.) : le cœur (la donnée), ses pétales (les Value objects, noms seuls) et les
 * dépendances autour : applications qui l'alimentent à gauche, celles qui la lisent à droite, références vers d'autres données maîtres en bas.
 * Lecture seule : tout vient du serveur (circulation et structure servies). Les données qui citent celle-ci (« référencée par ») sont calculées par le
 * serveur et montrées sous le dessin, avec un style distinct des références sortantes.
 */
const props = defineProps<{ fiche: FicheDonneeMaitreApi }>()
const emit = defineEmits<{ 'ouvrir-vo': [string] }>()
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const
const rang = ref(2)
const plein = ref(false)
const pas = (sens: -1 | 1): void => { rang.value = Math.min(ZOOMS.length - 1, Math.max(0, rang.value + sens)) }
/** Nom long : police réduite d'abord, tronqué ensuite (le nom entier reste en infobulle). */
const longueur = (nom: string): string => (nom.length > 17 ? 'long' : '')
const { t } = useI18n()
const L = 1100
const H = 600
const CX = L / 2
const CY = 320
type Boite = { cle: string; nom: string; id: string | null; role: RoleFluxApi; maitre: boolean }
/** Rôle de chaque application, lu sur les flux (rôle servi, sinon le sens du flux : vers la donnée = écrit, depuis la donnée = lit). */
const boites = computed<Boite[]>(() => {
  const c = props.fiche.circulation
  const vues = new Map<string, Boite>()
  c.relations.forEach((r, i) => {
    const autre = r.de === CLE_CENTRE ? r.vers : r.de
    if (autre === CLE_CENTRE) return
    const el = c.elements.find((x) => x.cle === autre)
    if (!el) return
    const role = c.roles[i] ?? (r.vers === CLE_CENTRE ? 'modifie' : 'lit')
    const avant = vues.get(autre)
    if (avant === undefined || (avant.role === 'lit' && role !== 'lit')) vues.set(autre, { cle: autre, nom: el.nom, id: el.application, role, maitre: c.maitres.includes(autre) })
  })
  return [...vues.values()]
})
const ecrivent = computed(() => boites.value.filter((b) => b.role !== 'lit'))
const lisent = computed(() => boites.value.filter((b) => b.role === 'lit'))
const COTE_W = 230
const COTE_H = 56
const posY = (i: number, n: number): number => {
  const pas = Math.min(96, 330 / Math.max(n, 1))
  return CY - ((n - 1) * pas) / 2 + i * pas - COTE_H / 2
}
const petales = computed(() => props.fiche.structure.valueObjects.slice(0, 6))
const reste = computed(() => Math.max(0, props.fiche.structure.valueObjects.length - 6))
const PW = 160
const PG = 14
const pX = (i: number): number => CX - (petales.value.length * PW + (petales.value.length - 1) * PG) / 2 + i * (PW + PG)
/** Référence servie : une donnée retirée est dite « retirée », une donnée disparue (titre et statut nuls) « introuvable ». */
const refs = computed(() => props.fiche.structure.references.slice(0, 4).map((r) => ({ id: r.id, nom: r.titre ?? r.id, etat: r.statut === null ? 'disparue' : r.statut })))
const RW = 180
const rX = (i: number): number => CX - (refs.value.length * RW + (refs.value.length - 1) * 30) / 2 + i * (RW + 30)
/** Couleurs des rôles : jetons du thème, les mêmes que la palette et l'éditeur de circulation. */
const couleur = (r: RoleFluxApi): string => (r === 'cree' ? 'var(--statut-nuance)' : r === 'modifie' ? 'var(--statut-attente)' : 'var(--couleur-accent)')
const marqueur = (r: RoleFluxApi): string => `url(#fleche-${r})`
const tronque = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
</script>

<template>
  <section
    :class="['ensemble', { plein }]"
    data-testid="vue-ensemble"
  >
    <div class="barre">
      <p class="aide">
        {{ t('donnees_maitres.ensemble.aide') }}
      </p>
      <BarreZoom
        :rang="rang"
        :zooms="ZOOMS"
        :plein="plein"
        @pas="pas"
        @plein="plein = !plein"
      />
    </div>
    <div class="defile">
      <svg
        :class="['dessin', { grand: plein }]"
        :style="{ width: `${String(ZOOMS[rang]! * 100)}%` }"
        :viewBox="`0 0 ${L} ${H}`"
        role="group"
        :aria-label="t('donnees_maitres.ensemble.titre')"
      >
        <defs>
          <marker
            v-for="r in (['cree', 'modifie', 'lit'] as const)"
            :id="`fleche-${r}`"
            :key="r"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto"
          >
            <path
              d="M0 0L10 5L0 10z"
              :fill="couleur(r)"
            />
          </marker>
        </defs>
        <!-- pétales -->
        <g
          v-for="(p, i) in petales"
          :key="p.cle"
          class="clic"
          role="button"
          tabindex="0"
          :aria-label="p.nom"
          @click="emit('ouvrir-vo', p.cle)"
          @keydown.enter="emit('ouvrir-vo', p.cle)"
          @keydown.space.prevent="emit('ouvrir-vo', p.cle)"
        >
          <title>{{ p.nom }}</title>
          <line
            :x1="CX - 100 + (i * 200) / Math.max(petales.length - 1, 1)"
            :y1="CY - 45"
            :x2="pX(i) + PW / 2"
            :y2="96"
            class="lien-vo"
          />
          <rect
            :x="pX(i)"
            y="44"
            :width="PW"
            height="52"
            rx="26"
            class="petale"
          />
          <text
            :x="pX(i) + PW / 2"
            y="76"
            :class="['petale-nom', longueur(p.nom)]"
          >{{ tronque(p.nom, 18) }}</text>
        </g>
        <text
          v-if="reste > 0"
          :x="pX(petales.length - 1) + PW + 14"
          y="76"
          class="legende"
        >{{ t('donnees_maitres.ensemble.plus', { n: reste }) }}</text>
        <!-- applications qui écrivent -->
        <text
          x="30"
          :y="Math.max(posY(0, ecrivent.length) - 16, 132)"
          class="titre-colonne"
        >{{ t('donnees_maitres.ensemble.alimentent') }}</text>
        <g
          v-for="(b, i) in ecrivent"
          :key="b.cle"
        >
          <line
            :x1="30 + COTE_W"
            :y1="posY(i, ecrivent.length) + COTE_H / 2"
            :x2="CX - 112"
            :y2="CY - 20 + (i * 40) / Math.max(ecrivent.length - 1, 1)"
            :stroke="couleur(b.role)"
            class="flux"
            :marker-end="marqueur(b.role)"
          />
          <rect
            x="30"
            :y="posY(i, ecrivent.length)"
            :width="COTE_W"
            :height="COTE_H"
            rx="10"
            :class="['boite', { maitre: b.maitre }]"
          />
          <title>{{ b.nom }}</title>
          <text
            :x="30 + COTE_W / 2"
            :y="posY(i, ecrivent.length) + 25"
            :class="['boite-nom', longueur(b.nom)]"
          >{{ tronque(b.nom, 28) }}</text>
          <text
            :x="30 + COTE_W / 2"
            :y="posY(i, ecrivent.length) + 45"
            class="boite-id"
          >{{ [b.id ?? '', b.maitre ? t('donnees_maitres.maitre.etiquette') : ''].filter((x) => x !== '').join(' · ') }}</text>
        </g>
        <!-- applications qui lisent -->
        <text
          :x="L - 30 - COTE_W"
          :y="Math.max(posY(0, lisent.length) - 16, 132)"
          class="titre-colonne"
        >{{ t('donnees_maitres.ensemble.lisent') }} ({{ t('donnees_maitres.ensemble.lisent_n', { n: boites.length }, boites.length) }})</text>
        <g
          v-for="(b, i) in lisent"
          :key="b.cle"
        >
          <line
            :x1="CX + 112"
            :y1="CY - 20 + (i * 40) / Math.max(lisent.length - 1, 1)"
            :x2="L - 30 - COTE_W"
            :y2="posY(i, lisent.length) + COTE_H / 2"
            :stroke="couleur('lit')"
            class="flux"
            :marker-end="marqueur('lit')"
          />
          <rect
            :x="L - 30 - COTE_W"
            :y="posY(i, lisent.length)"
            :width="COTE_W"
            :height="COTE_H"
            rx="10"
            class="boite"
          />
          <text
            :x="L - 30 - COTE_W / 2"
            :y="posY(i, lisent.length) + 25"
            :class="['boite-nom', longueur(b.nom)]"
          >{{ tronque(b.nom, 28) }}</text>
          <text
            :x="L - 30 - COTE_W / 2"
            :y="posY(i, lisent.length) + 45"
            class="boite-id"
          >{{ b.id ?? '' }}</text>
        </g>
        <!-- références vers d'autres données maîtres -->
        <g
          v-for="(r, i) in refs"
          :key="r.id"
        >
          <line
            :x1="CX - 60 + (i * 120) / Math.max(refs.length - 1, 1)"
            :y1="CY + 45"
            :x2="rX(i) + RW / 2"
            y2="505"
            class="lien-ref"
          />
          <rect
            :x="rX(i)"
            y="505"
            :width="RW"
            height="58"
            rx="10"
            class="boite-ref"
          />
          <text
            :x="rX(i) + RW / 2"
            y="531"
            class="boite-nom"
          >{{ tronque(r.nom, 22) }}</text>
          <text
            :x="rX(i) + RW / 2"
            y="553"
            class="boite-id"
          >{{ r.etat === 'active' ? r.id : t(`donnees_maitres.ensemble.reference_${r.etat}`, { id: r.id }) }}</text>
        </g>
        <text
          v-if="refs.length > 0"
          :x="CX"
          y="592"
          class="titre-colonne centre"
        >{{ t('donnees_maitres.ensemble.liees') }}</text>
        <!-- cœur -->
        <rect
          :x="CX - 120"
          :y="CY - 45"
          width="240"
          height="90"
          rx="14"
          class="coeur"
        />
        <text
          :x="CX"
          :y="CY - 6"
          class="coeur-nom"
        >{{ tronque(fiche.titre, 18) }}</text>
        <text
          :x="CX"
          :y="CY + 18"
          class="boite-id"
        >{{ t('donnees_maitres.agregat') }} · {{ t('donnees_maitres.ensemble.petales', { n: fiche.structure.valueObjects.length }, fiche.structure.valueObjects.length) }}</text>
        <text
          :x="CX"
          :y="CY + 36"
          class="boite-id"
        >{{ fiche.domaine }}</text>
      </svg>
    </div>
    <p
      v-if="boites.length === 0"
      class="aide"
    >
      {{ t('donnees_maitres.ensemble.aucune_application') }}
    </p>
    <div
      class="legende-roles"
      role="group"
      :aria-label="t('donnees_maitres.ensemble.legende')"
    >
      <span
        v-for="r in (['cree', 'modifie', 'lit'] as const)"
        :key="r"
        :style="{ color: couleur(r) }"
      >{{ t('donnees_maitres.ensemble.fleche') }} {{ t(`donnees_maitres.role.${r}`) }}</span>
    </div>
    <div
      class="citee-par"
      data-testid="referencee-par"
    >
      <h3>{{ t('donnees_maitres.ensemble.referencee_par') }}</h3>
      <ul v-if="fiche.structure.referenceePar.length > 0">
        <li
          v-for="c in fiche.structure.referenceePar"
          :key="c.id"
        >
          <NuxtLink :to="`/donnees-maitres/${c.id}`">
            {{ c.titre }}
          </NuxtLink>
          <span class="id">{{ c.id }}</span>
          <span
            v-if="c.statut === 'retiree'"
            class="id"
          >{{ t('donnees_maitres.fiche.retiree') }}</span>
        </li>
      </ul>
      <p v-else>
        {{ t('donnees_maitres.ensemble.aucune_citation') }}
      </p>
    </div>
  </section>
</template>

<style scoped>
.citee-par { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; padding-top: 0.5rem; border-top: 1px solid var(--bordure); }
.citee-par h3 { margin: 0; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); }
.citee-par ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
.citee-par li { display: inline-flex; align-items: center; gap: 0.35rem; padding: 0.15rem 0.6rem; border-radius: 999px; background: var(--surface-douce); border: 1px solid var(--bordure); }
.citee-par p { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.citee-par .id { font-family: var(--police-mono); font-size: 0.75rem; color: var(--texte-secondaire); }
.ensemble { display: grid; gap: 0.5rem; padding: 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.dessin { width: 100%; height: auto; max-height: 40rem; font-family: inherit; }
.dessin.grand { max-height: none; }
.defile { overflow: auto; }
.dessin { display: block; }
.barre { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
.ensemble.plein { position: fixed; inset: 0; z-index: 60; overflow: auto; border-radius: 0; align-content: start; background: var(--surface); }
.clic { cursor: pointer; }
.clic:hover .petale, .clic:focus .petale { stroke-width: 4; }
.petale-nom.long, .boite-nom.long { font-size: 15px; }
.coeur { fill: var(--surface-douce); stroke: var(--texte-secondaire); stroke-width: 3; }
.coeur-nom { text-anchor: middle; font-size: 28px; font-weight: 700; fill: var(--texte); }
.boite { fill: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); stroke: var(--couleur-accent); stroke-width: 2.5; }
.boite.maitre { stroke: var(--statut-conforme); }
.boite-ref { fill: var(--surface); stroke: var(--texte-secondaire); stroke-width: 2.5; stroke-dasharray: 7 5; }
.boite-nom { text-anchor: middle; font-size: 18px; font-weight: 700; fill: var(--texte); }
.boite-id { text-anchor: middle; font-size: 15px; fill: var(--texte-secondaire); }
.petale { fill: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); stroke: var(--couleur-accent); stroke-width: 2.5; }
.petale-nom { text-anchor: middle; font-size: 18px; font-weight: 700; fill: var(--texte); }
.lien-vo { stroke: var(--couleur-accent); stroke-width: 2.5; }
.lien-ref { stroke: var(--texte-secondaire); stroke-width: 2.5; stroke-dasharray: 7 5; }
.flux { stroke-width: 3; }
.titre-colonne { font-size: 14px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; fill: var(--texte-secondaire); }
.titre-colonne.centre { text-anchor: middle; }
.legende { font-size: 16px; fill: var(--texte-secondaire); }
.legende-roles { display: flex; gap: 1rem; font-size: 0.875rem; font-weight: 600; }
</style>
