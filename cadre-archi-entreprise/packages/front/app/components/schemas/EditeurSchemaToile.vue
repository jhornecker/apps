<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Selection } from '~/composables/useEditeurSchema'
import {
  bord, HAUTEUR, LARGEUR, teinteDe, traitDe, type Calque, type DonneesCalque, type ElementEdite, type EtatSchema, type RelationEditee,
} from '~/utils/editeur-schema'
import { couper } from '~/utils/schemas'

/**
 * Toile de l'éditeur de schéma (SVG, aucune bibliothèque de graphe) : boîtes déplaçables à la souris et au clavier,
 * « + » d'une boîte sélectionnée à tirer vers une autre pour tracer un flux, libellés de flux lisibles en entier.
 * Elle ne décide de rien : elle émet des gestes, l'état et ses contrôles sont dans `useEditeurSchema`.
 */
const props = defineProps<{
  etat: EtatSchema
  cadre: { x: number; y: number; l: number; h: number } | null
  selection: Selection
  calque: Calque
  donnees: Readonly<Record<string, DonneesCalque>>
  retires: readonly ElementEdite[]
  fluxRetires: readonly RelationEditee[]
  ajoutes: ReadonlySet<string>
  zoom: number
  titre: string
  systeme: string
  lectureSeule: boolean
  /**
   * Habillage facultatif (graphe de circulation d'une donnée maître, UX-E23) : étiquette d'une boîte (`marques`, par clé), classe de chaque flux
   * dans l'ordre des relations (`flux` : `role-cree`, `role-modifie`, `role-lit`), dernière ligne d'une boîte à la place de `[type] · APP` (`types`,
   * par clé), boîtes claires (`clair`) et hauteur ajustée aux boîtes (`compact`). Absent : rendu inchangé.
   */
  habillage?: {
    marques?: Readonly<Record<string, { ton: 'ok' | 'attente'; libelle: string }>>
    flux?: readonly string[]
    types?: Readonly<Record<string, string>>
    clair?: boolean
    compact?: boolean
  }
}>()
const emit = defineEmits<{
  choisir: [s: Selection]
  commencer: []
  deplacer: [cle: string, x: number, y: number]
  relier: [de: string, vers: string]
  supprimer: []
}>()
const { t } = useI18n()
const fleche = `fleche-${useId()}`
const svg = ref<SVGSVGElement | null>(null)

/** Marge à droite et en bas : réduite quand l'habillage demande une toile ajustée aux boîtes (`compact`). */
/** Titre d'une boîte : au-delà, coupé par « … » (titre complet au survol) pour tenir dans les 190 px, en gras 17 px. */
const MAX_NOM = 18
const marge = computed(() => (props.habillage?.compact ? 20 : 80))
const largeur = computed(() => Math.max(props.habillage?.compact ? 0 : 960, ...props.etat.elements.map((e) => e.x + LARGEUR + marge.value)))
const hauteur = computed(() => Math.max(props.habillage?.compact ? 0 : 620, ...props.etat.elements.map((e) => e.y + HAUTEUR + marge.value)))
const parCle = computed(() => new Map([...props.etat.elements, ...props.retires].map((e) => [e.cle, e])))

const flux = computed(() => props.etat.relations.map((r, index) => {
  const de = parCle.value.get(r.de)
  const vers = parCle.value.get(r.vers)
  return de === undefined || vers === undefined ? null : { r, index, ...traitDe(de, vers) }
}).filter((x) => x !== null))
const fantomes = computed(() => props.fluxRetires.map((r) => {
  const de = parCle.value.get(r.de)
  const vers = parCle.value.get(r.vers)
  return de === undefined || vers === undefined ? null : { r, ...traitDe(de, vers) }
}).filter((x) => x !== null))

/** Points d'un flux : départ, point de passage d'une boucle (flux vers soi), arrivée. */
const pts = (f: { x1: number; y1: number; x2: number; y2: number; via: { x: number; y: number } | null }): string =>
  [[f.x1, f.y1], ...(f.via === null ? [] : [[f.via.x, f.via.y]]), [f.x2, f.y2]].map(([x, y]) => `${String(x)},${String(y)}`).join(' ')
/** Technologie du flux suivie de son mode d'échange quand il est précisé : « [Kafka · événement] ». */
const techno = (r: { technologie: string; mode: string | null }): string => {
  const parts = [r.technologie, r.mode === null ? '' : t(`schemas.editeur.modes.${r.mode}`).toLocaleLowerCase()].filter((x) => x !== '')
  return parts.length === 0 ? '' : `[${parts.join(' · ')}]`
}
const largeurLibelle = (r: { libelle: string; technologie: string; mode: string | null }): number => Math.max(r.libelle.length, techno(r).length) * 7.4 + 22

const point = (e: PointerEvent): { x: number; y: number } => {
  const b = svg.value?.getBoundingClientRect()
  return { x: (e.clientX - (b?.left ?? 0)) / props.zoom, y: (e.clientY - (b?.top ?? 0)) / props.zoom }
}
const sousLePoint = (p: { x: number; y: number }, sauf: string): string | null =>
  props.etat.elements.find((e) => e.cle !== sauf && p.x >= e.x && p.x <= e.x + LARGEUR && p.y >= e.y && p.y <= e.y + HAUTEUR)?.cle ?? null

// Déplacement d'une boîte
const glisse = ref<{ cle: string; dx: number; dy: number; commence: boolean } | null>(null)
const debutBoite = (e: PointerEvent, el: ElementEdite): void => {
  emit('choisir', { genre: 'boite', cle: el.cle })
  if (props.lectureSeule) return
  const p = point(e)
  glisse.value = { cle: el.cle, dx: p.x - el.x, dy: p.y - el.y, commence: false }
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
}
// Tracé d'un flux depuis le « + »
const trace = ref<{ de: string; x: number; y: number; vers: string | null } | null>(null)
const debutTrace = (e: PointerEvent, el: ElementEdite): void => {
  e.stopPropagation()
  const p = point(e)
  trace.value = { de: el.cle, x: p.x, y: p.y, vers: null }
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
}
const bouge = (e: PointerEvent): void => {
  const p = point(e)
  if (trace.value !== null) trace.value = { ...trace.value, x: p.x, y: p.y, vers: sousLePoint(p, trace.value.de) }
  else if (glisse.value !== null) {
    if (!glisse.value.commence) { emit('commencer'); glisse.value.commence = true }
    emit('deplacer', glisse.value.cle, p.x - glisse.value.dx, p.y - glisse.value.dy)
  }
}
const fin = (): void => {
  if (trace.value?.vers != null) emit('relier', trace.value.de, trace.value.vers)
  trace.value = null
  glisse.value = null
}
const touche = (e: KeyboardEvent, el: ElementEdite): void => {
  // Lecture : ni déplacement ni suppression, seule la sélection (Entrée, Espace) reste possible au clavier.
  if (props.lectureSeule) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); emit('choisir', { genre: 'boite', cle: el.cle }) }
    return
  }
  const pas = e.shiftKey ? 50 : 10
  const d: Record<string, [number, number]> = { ArrowLeft: [-pas, 0], ArrowRight: [pas, 0], ArrowUp: [0, -pas], ArrowDown: [0, pas] }
  const v = d[e.key]
  if (v !== undefined) { e.preventDefault(); emit('commencer'); emit('deplacer', el.cle, el.x + v[0], el.y + v[1]) }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); emit('supprimer') }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); emit('choisir', { genre: 'boite', cle: el.cle }) }
}
/** Flux tracé qui attend son libellé (panneau « Nouveau flux ») : reste dessiné en pointillé jusqu'à « Ajouter le flux » ou « Annuler ». */
const enAttente = computed(() => {
  const s = props.selection
  if (s?.genre !== 'nouveau_flux') return null
  const de = parCle.value.get(s.de)
  const vers = parCle.value.get(s.vers)
  return de === undefined || vers === undefined ? null : traitDe(de, vers)
})
const cibleTrace = computed(() => (trace.value?.vers == null ? null : parCle.value.get(trace.value.vers) ?? null))
/**
 * Trait du tracé en cours : au-dessus d'une boîte d'arrivée, exactement le trait du flux qui sera créé (`traitDe`), pour que rien ne saute au
 * relâcher ; sinon, du bord de la boîte de départ, côté souris, jusqu'à la souris.
 */
const traitTrace = computed(() => {
  const t = trace.value
  const de = t === null ? undefined : parCle.value.get(t.de)
  if (t === null || de === undefined) return null
  if (cibleTrace.value !== null) return traitDe(de, cibleTrace.value)
  const [x1, y1] = bord(de, t.x, t.y)
  return { x1, y1, x2: t.x, y2: t.y }
})
const bulleX = computed(() => (cibleTrace.value === null ? 0 : Math.min(Math.max(4, cibleTrace.value.x + LARGEUR / 2 - 120), largeur.value - 244)))
const choisi = (cle: string): boolean => props.selection?.genre === 'boite' && props.selection.cle === cle
const fluxChoisi = (i: number): boolean => props.selection?.genre === 'flux' && props.selection.index === i
/** Ton d'une boîte : un calque grise les boîtes libres, « Nouveau » colore une boîte ajoutée sans valeur de calque. */
const teinte = (el: ElementEdite): { ton: string; code: string } | null => {
  if (props.calque === 'aucun') return null
  const t0 = el.application === null ? { ton: 'libre', code: '' } : teinteDe(props.calque, props.donnees[el.application])
  return t0 !== null && t0.ton === 'libre' && props.ajoutes.has(el.cle) ? { ton: 'ok', code: '' } : t0
}
const badgeCode = (el: ElementEdite): string => teinte(el)?.code ?? ''
const detail = (el: ElementEdite): string => el.technologies || el.description
const marque = (el: ElementEdite): { ton: 'ok' | 'attente'; libelle: string } | undefined => props.habillage?.marques?.[el.cle]
const typeAffiche = (el: ElementEdite): string => props.habillage?.types?.[el.cle] ?? `[${t(`schemas.type.${el.type}`)}]${el.application ? ` · ${el.application}` : ''}`
defineExpose({ svg })
</script>

<template>
  <svg
    ref="svg"
    :class="['toile', { clair: habillage?.clair, lecture: lectureSeule }]"
    role="application"
    :aria-label="titre"
    :width="largeur * zoom"
    :height="hauteur * zoom"
    :viewBox="`0 0 ${String(largeur)} ${String(hauteur)}`"
    @pointermove="bouge"
    @pointerup="fin"
    @pointercancel="fin"
    @pointerdown.self="emit('choisir', null)"
  >
    <defs>
      <marker
        :id="fleche"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="8"
        markerHeight="8"
        orient="auto"
      >
        <path
          class="fleche"
          d="M0 0L10 5L0 10z"
        />
      </marker>
    </defs>
    <g
      v-if="cadre"
      class="perimetre"
    >
      <rect
        :x="cadre.x"
        :y="cadre.y"
        :width="cadre.l"
        :height="cadre.h"
        rx="8"
      />
      <text
        :x="cadre.x + 14"
        :y="cadre.y + 22"
      >{{ systeme === '' ? t('schemas.perimetre') : `${t('schemas.perimetre')} · ${couper(systeme, 48)}` }}</text>
    </g>

    <g
      v-for="(f, i) in fantomes"
      :key="`retire-${String(i)}`"
      class="relation retire"
    >
      <polyline
        :points="pts(f)"
        :marker-end="`url(#${fleche})`"
      />
      <rect
        class="etiquette"
        :x="f.lx - largeurLibelle(f.r) / 2"
        :y="f.ly - 17"
        :width="largeurLibelle(f.r)"
        height="34"
        rx="6"
      />
      <text
        class="libelle"
        :x="f.lx"
        :y="f.ly - 3"
        text-anchor="middle"
      >{{ f.r.libelle }}</text>
      <text
        class="techno"
        :x="f.lx"
        :y="f.ly + 11"
        text-anchor="middle"
      >{{ techno(f.r) }}</text>
    </g>
    <g
      v-for="el in retires"
      :key="`retire-${el.cle}`"
      class="element retire"
    >
      <rect
        :x="el.x"
        :y="el.y"
        :width="LARGEUR"
        :height="HAUTEUR"
        rx="10"
      />
      <text
        class="nom"
        :x="el.x + LARGEUR / 2"
        :y="el.y + 30"
        text-anchor="middle"
      >{{ couper(el.nom, MAX_NOM) }}</text>
      <text
        v-if="detail(el)"
        class="detail"
        :x="el.x + LARGEUR / 2"
        :y="el.y + 50"
        text-anchor="middle"
      >{{ couper(detail(el), 24) }}</text>
      <text
        class="detail"
        :x="el.x + LARGEUR / 2"
        :y="el.y + 70"
        text-anchor="middle"
      >[{{ t(`schemas.type.${el.type}`) }}]{{ el.application ? ` · ${el.application}` : '' }}</text>
      <g class="badge ton-ecart">
        <rect
          :x="el.x + LARGEUR - 84"
          :y="el.y - 11"
          width="76"
          height="22"
          rx="11"
        />
        <text
          :x="el.x + LARGEUR - 46"
          :y="el.y + 4"
          text-anchor="middle"
        >{{ t('schemas.editeur.retire') }}</text>
      </g>
    </g>

    <polyline
      v-if="enAttente"
      class="en-attente"
      :points="pts(enAttente)"
      :marker-end="`url(#${fleche})`"
    />
    <g
      v-for="f in flux"
      :key="`${f.r.de}-${f.r.vers}-${String(f.index)}`"
      :class="['relation', habillage?.flux?.[f.index] ?? '', { choisi: fluxChoisi(f.index) }]"
      @pointerdown.stop="emit('choisir', { genre: 'flux', index: f.index })"
    >
      <polyline
        class="large"
        :points="pts(f)"
      />
      <polyline
        :points="pts(f)"
        :marker-end="`url(#${fleche})`"
      />
      <rect
        class="etiquette"
        :x="f.lx - largeurLibelle(f.r) / 2"
        :y="f.ly - 17"
        :width="largeurLibelle(f.r)"
        height="34"
        rx="6"
      />
      <text
        class="libelle"
        :x="f.lx"
        :y="f.ly - 3"
        text-anchor="middle"
      >{{ f.r.libelle }}</text>
      <text
        class="techno"
        :x="f.lx"
        :y="f.ly + 11"
        text-anchor="middle"
      >{{ techno(f.r) }}</text>
    </g>

    <g
      v-for="el in etat.elements"
      :key="el.cle"
      :class="['element', `element--${el.type}`, { choisi: choisi(el.cle), cible: cibleTrace?.cle === el.cle }]"
      tabindex="0"
      role="button"
      :aria-label="`${el.nom || t('schemas.editeur.sans_nom')} · ${t(`schemas.type.${el.type}`)}`"
      :aria-pressed="choisi(el.cle)"
      @pointerdown.stop="debutBoite($event, el)"
      @keydown="touche($event, el)"
    >
      <rect
        :class="['corps', teinte(el)?.ton ? `ton-${teinte(el)?.ton}` : '', marque(el) ? `marque-${marque(el)?.ton}` : '', { ajoute: ajoutes.has(el.cle) }]"
        :x="el.x"
        :y="el.y"
        :width="LARGEUR"
        :height="HAUTEUR"
        rx="10"
      />
      <text
        class="nom"
        :x="el.x + LARGEUR / 2"
        :y="el.y + 30"
        text-anchor="middle"
      ><title>{{ el.nom }}</title>{{ el.nom === '' ? t('schemas.editeur.sans_nom') : couper(el.nom, MAX_NOM) }}</text>
      <text
        v-if="detail(el)"
        class="detail"
        :x="el.x + LARGEUR / 2"
        :y="el.y + 49"
        text-anchor="middle"
      >{{ couper(detail(el), 24) }}</text>
      <text
        class="detail"
        :x="el.x + LARGEUR / 2"
        :y="el.y + 72"
        text-anchor="middle"
      >{{ typeAffiche(el) }}</text>
      <g
        v-if="marque(el)"
        :class="['badge', `ton-${marque(el)?.ton}`]"
      >
        <rect
          :x="el.x + LARGEUR - 100"
          :y="el.y - 11"
          width="92"
          height="22"
          rx="11"
        />
        <text
          :x="el.x + LARGEUR - 54"
          :y="el.y + 4"
          text-anchor="middle"
        >{{ marque(el)?.libelle }}</text>
      </g>
      <g
        v-else-if="teinte(el) && teinte(el)?.ton !== 'libre' && badgeCode(el) !== ''"
        :class="['badge', `ton-${teinte(el)?.ton}`]"
      >
        <rect
          :x="el.x + LARGEUR - 84"
          :y="el.y - 11"
          width="76"
          height="22"
          rx="11"
        />
        <text
          :x="el.x + LARGEUR - 46"
          :y="el.y + 4"
          text-anchor="middle"
        >{{ t(`schemas.editeur.code.${teinte(el)?.code ?? ''}`) }}</text>
      </g>
      <g
        v-else-if="ajoutes.has(el.cle)"
        class="badge ton-ok"
      >
        <rect
          :x="el.x + LARGEUR - 84"
          :y="el.y - 11"
          width="76"
          height="22"
          rx="11"
        />
        <text
          :x="el.x + LARGEUR - 46"
          :y="el.y + 4"
          text-anchor="middle"
        >{{ t('schemas.editeur.ajoute') }}</text>
      </g>
      <template v-if="choisi(el.cle)">
        <rect
          v-for="(c, i) in [[0, 0], [1, 0], [0, 1], [1, 1]]"
          :key="i"
          class="poignee"
          :x="el.x + (c[0] ?? 0) * LARGEUR - 5"
          :y="el.y + (c[1] ?? 0) * HAUTEUR - 5"
          width="10"
          height="10"
        />
        <g
          v-if="!lectureSeule"
          class="plus"
          role="button"
          :aria-label="t('schemas.editeur.tracer')"
          @pointerdown="debutTrace($event, el)"
        >
          <circle
            :cx="el.x + LARGEUR"
            :cy="el.y + HAUTEUR / 2"
            r="10"
          />
          <text
            :x="el.x + LARGEUR"
            :y="el.y + HAUTEUR / 2 + 5"
            text-anchor="middle"
          >+</text>
        </g>
      </template>
    </g>

    <g
      v-if="trace"
      class="trace"
    >
      <line
        v-if="traitTrace"
        :x1="traitTrace.x1"
        :y1="traitTrace.y1"
        :x2="traitTrace.x2"
        :y2="traitTrace.y2"
        :marker-end="`url(#${fleche})`"
      />
      <g v-if="cibleTrace">
        <rect
          class="bulle"
          :x="bulleX"
          :y="Math.max(4, cibleTrace.y - 36)"
          width="240"
          height="24"
          rx="6"
        />
        <text
          :x="bulleX + 120"
          :y="Math.max(4, cibleTrace.y - 36) + 16"
          text-anchor="middle"
        >{{ t('schemas.editeur.relacher', { nom: couper(cibleTrace.nom, 18) }) }}</text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.toile { display: block; font-family: var(--police); touch-action: none; }
.perimetre rect { fill: none; stroke: var(--texte-secondaire); stroke-width: 1.5; stroke-dasharray: 7 5; }
.perimetre text { fill: var(--texte-secondaire); font-size: 13px; font-weight: 600; }
.element { cursor: grab; outline: none; }
.element:active { cursor: grabbing; }
.element .corps { stroke: var(--texte-secondaire); stroke-width: 1.2; fill: var(--surface-douce); }
.element text { fill: var(--texte); pointer-events: none; }
.element .nom { font-size: 17px; font-weight: 700; }
.element .detail { font-size: 13px; }
.element--systeme .corps, .element--application .corps { fill: var(--couleur-accent); stroke: var(--couleur-accent); }
.element--composant .corps { fill: color-mix(in srgb, var(--couleur-accent) 70%, var(--surface)); stroke: var(--couleur-accent); }
.element--systeme text, .element--application text, .element--composant text { fill: var(--couleur-sur-accent); }
.element--personne .corps { fill: color-mix(in srgb, var(--couleur-accent) 14%, var(--surface)); stroke: var(--couleur-accent); }
.element--base .corps { fill: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); stroke: var(--couleur-accent); }
.element .corps.ton-ok { fill: color-mix(in srgb, var(--statut-conforme) 18%, var(--surface)); stroke: var(--statut-conforme); }
.element .corps.ton-attente { fill: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); stroke: var(--statut-attente); }
.element .corps.ton-ecart { fill: color-mix(in srgb, var(--statut-ecart) 16%, var(--surface)); stroke: var(--statut-ecart); }
.element .corps.ton-libre { fill: color-mix(in srgb, var(--texte-secondaire) 16%, var(--surface)); stroke: var(--texte-secondaire); }
.element .corps.ton-libre ~ text, .element .corps.ton-ok ~ text, .element .corps.ton-attente ~ text, .element .corps.ton-ecart ~ text { fill: var(--texte); }
.element .corps.ajoute { stroke: var(--statut-conforme); stroke-width: 2.5; }
.element.choisi .corps, .element:focus-visible .corps { stroke: var(--couleur-accent); stroke-width: 3; }
.element.cible .corps { stroke: var(--couleur-accent); stroke-width: 3; stroke-dasharray: 6 4; }
.element.retire rect { fill: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); stroke: var(--statut-ecart); stroke-width: 1.5; stroke-dasharray: 7 5; }
.element.retire text { fill: var(--statut-ecart); }
.element.retire .badge text { fill: var(--couleur-sur-accent); }
.element .badge text { fill: var(--couleur-sur-accent); font-size: 12px; font-weight: 700; }
.element .badge.ton-ok rect { fill: var(--statut-conforme); }
.element .badge.ton-attente rect { fill: var(--statut-attente); }
.element .badge.ton-ecart rect { fill: var(--statut-ecart); }
.clair .element--application .corps { fill: color-mix(in srgb, var(--couleur-accent) 10%, var(--surface)); stroke: var(--couleur-accent); stroke-width: 2; }
.clair .element--systeme .corps { fill: var(--surface-douce); stroke: var(--texte-secondaire); stroke-width: 3; }
.clair .element--application text, .clair .element--systeme text { fill: var(--texte); }
.clair .element .badge text { fill: var(--couleur-sur-accent); }
.clair .element.choisi .corps, .clair .element:focus-visible .corps { stroke: var(--texte); stroke-width: 3; }
.element .corps.marque-ok { stroke: var(--statut-conforme); stroke-width: 4; }
.element .corps.marque-attente { stroke: var(--statut-attente); stroke-width: 4; }
.relation.role-cree :is(line, polyline):not(.large) { stroke: var(--statut-nuance); stroke-width: 2.2; }
.relation.role-modifie :is(line, polyline):not(.large) { stroke: var(--statut-attente); stroke-width: 2.2; stroke-dasharray: 8 4; }
.relation.role-lit :is(line, polyline):not(.large) { stroke: var(--couleur-accent); stroke-width: 2.2; }
.relation.role-cree .etiquette { stroke: var(--statut-nuance); }
.relation.role-modifie .etiquette { stroke: var(--statut-attente); }
.relation.role-lit .etiquette { stroke: var(--couleur-accent); }
.relation.en-question :is(line, polyline):not(.large) { stroke: var(--statut-ecart); stroke-dasharray: 5 5; }
.relation.en-question .libelle, .relation.en-question .techno { fill: var(--statut-ecart); }
.toile.lecture .element, .toile.lecture .element:active { cursor: default; }
.poignee { fill: var(--surface); stroke: var(--couleur-accent); stroke-width: 2; }
.plus { cursor: crosshair; }
.plus circle { fill: var(--couleur-accent); }
.plus text { fill: var(--couleur-sur-accent) !important; font-size: 16px; font-weight: 700; }
.relation line, .relation polyline { stroke: var(--texte); stroke-width: 1.6; fill: none; }
.relation .large { stroke: transparent; stroke-width: 16; }
.relation { cursor: pointer; }
.relation.choisi :is(line, polyline):not(.large) { stroke: var(--couleur-accent); stroke-width: 3; }
.relation .etiquette { fill: var(--surface); stroke: var(--bordure); }
.relation.choisi .etiquette { stroke: var(--couleur-accent); }
.relation .libelle { fill: var(--texte); font-size: 13px; font-weight: 600; }
.relation .techno { fill: var(--texte-secondaire); font-size: 12px; }
.relation.retire .etiquette { stroke: var(--statut-ecart); }
.relation.retire .libelle, .relation.retire .techno { fill: var(--statut-ecart); }
.relation.retire :is(line, polyline) { stroke: var(--statut-ecart); stroke-dasharray: 6 5; }
.fleche { fill: var(--texte); }
.en-attente { fill: none; stroke: var(--couleur-accent); stroke-width: 2.5; stroke-dasharray: 6 4; pointer-events: none; }
.trace line { stroke: var(--couleur-accent); stroke-width: 2.5; stroke-dasharray: 3 5; }
.trace .bulle { fill: var(--texte); }
.trace text { fill: var(--surface); font-size: 13px; font-weight: 600; }
</style>
