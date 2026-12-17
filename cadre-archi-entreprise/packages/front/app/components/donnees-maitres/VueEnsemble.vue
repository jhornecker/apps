<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FicheDonneeMaitreApi, RoleFluxApi } from '~/api/donnees-maitres.types'
import { CLE_CENTRE } from '~/utils/donnees-maitres'
import type { Structure } from '~/utils/donnees-maitres-structure'

/**
 * Vue « Ensemble » de la fiche d'une donnée maître (maquette, 17 déc.) : le cœur (la donnée), ses pétales (les Value objects, noms seuls) et les
 * dépendances autour : applications qui l'alimentent à gauche, celles qui la lisent à droite, références vers d'autres données maîtres en bas.
 * Lecture seule : les applications et leurs rôles viennent du serveur (circulation servie), les pétales et références de la structure simulée.
 */
const props = defineProps<{ fiche: FicheDonneeMaitreApi; structure: Structure; grand?: boolean }>()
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
const COTE_W = 210
const COTE_H = 56
const posY = (i: number, n: number): number => {
  const pas = Math.min(96, 330 / Math.max(n, 1))
  return CY - ((n - 1) * pas) / 2 + i * pas - COTE_H / 2
}
const petales = computed(() => props.structure.valueObjects.slice(0, 6))
const reste = computed(() => Math.max(0, props.structure.valueObjects.length - 6))
const PW = 150
const PG = 14
const pX = (i: number): number => CX - (petales.value.length * PW + (petales.value.length - 1) * PG) / 2 + i * (PW + PG)
const refs = computed(() => props.structure.references.slice(0, 4))
const RW = 180
const rX = (i: number): number => CX - (refs.value.length * RW + (refs.value.length - 1) * 30) / 2 + i * (RW + 30)
const couleur = (r: RoleFluxApi): string => (r === 'cree' ? 'var(--role-cree, #0f766e)' : r === 'modifie' ? 'var(--role-modifie, #c27803)' : 'var(--role-lit, #2f55d4)')
const marqueur = (r: RoleFluxApi): string => `url(#fleche-${r})`
const tronque = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
</script>

<template>
  <section
    class="ensemble"
    data-testid="vue-ensemble"
  >
    <p class="aide">
      {{ t('donnees_maitres.ensemble.aide') }}
    </p>
    <svg
      :class="['dessin', { grand }]"
      :viewBox="`0 0 ${L} ${H}`"
      role="img"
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
      >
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
          class="petale-nom"
        >{{ tronque(p.nom, 16) }}</text>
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
        <text
          :x="30 + COTE_W / 2"
          :y="posY(i, ecrivent.length) + 25"
          class="boite-nom"
        >{{ tronque(b.nom, 19) }}</text>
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
          class="boite-nom"
        >{{ tronque(b.nom, 19) }}</text>
        <text
          :x="L - 30 - COTE_W / 2"
          :y="posY(i, lisent.length) + 45"
          class="boite-id"
        >{{ b.id ?? '' }}</text>
      </g>
      <!-- références vers d'autres données maîtres -->
      <g
        v-for="(r, i) in refs"
        :key="r"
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
        >{{ tronque(r, 22) }}</text>
        <text
          :x="rX(i) + RW / 2"
          y="553"
          class="boite-id"
        >{{ t('donnees_maitres.ensemble.reference_identifiant') }}</text>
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
      >{{ t('donnees_maitres.agregat') }} · {{ t('donnees_maitres.ensemble.petales', { n: structure.valueObjects.length }, structure.valueObjects.length) }}</text>
      <text
        :x="CX"
        :y="CY + 36"
        class="boite-id"
      >{{ fiche.domaine }}</text>
    </svg>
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
  </section>
</template>

<style scoped>
.ensemble { display: grid; gap: 0.5rem; padding: 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.dessin { width: 100%; height: auto; max-height: 40rem; font-family: inherit; }
.dessin.grand { max-height: none; }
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
