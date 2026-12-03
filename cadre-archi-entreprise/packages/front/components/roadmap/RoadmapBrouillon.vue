<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { apresGeste, colonne, fenetre, largeur, type LigneBrouillonApi, type PeriodeApi } from '~/utils/brouillon-roadmap'
import { partiesTrimestre } from '~/utils/planification'

/**
 * Roadmap en brouillon (UX-E02-F02) : une ligne par initiative, une colonne par trimestre. La barre se déplace (glisser, ou flèches),
 * se redimensionne (poignées, Maj + flèches pour la fin, Alt + flèches pour le début) et se calque sur le trimestre. La position en
 * vigueur reste visible en pointillé. Le geste est envoyé au serveur, qui enregistre l'écart ; rien d'autre ici que de la présentation.
 * Positions et largeurs posées par le CSSOM (jamais d'attribut `style` : CSP).
 */
const props = defineProps<{ lignes: readonly LigneBrouillonApi[]; modifiable: boolean; notes: boolean }>()
const emit = defineEmits<{
  geste: [{ initiative: string; debut: string; fin: string }]
  annulee: [{ initiative: string; annulee: boolean }]
  note: [string]
}>()
const { t } = useI18n()

const fen = computed(() => fenetre(props.lignes))
const libelle = (q: string): string => t('brouillon.grille.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })

/** Aperçu pendant un glissement : la période affichée avant que le geste soit envoyé. */
const apercu = ref<{ initiative: string; periode: PeriodeApi } | null>(null)
const periodeAffichee = (l: LigneBrouillonApi): PeriodeApi | null => (apercu.value?.initiative === l.initiative ? apercu.value.periode : l.brouillon)

const pose = (el: unknown, debut: number, nb: number): void => {
  if (!(el instanceof HTMLElement)) return
  el.style.setProperty('--debut', String(debut))
  el.style.setProperty('--largeur', String(nb))
}
const poseGrille = (el: unknown): void => {
  if (el instanceof HTMLElement) el.style.setProperty('--n', String(fen.value.length))
}

const envoyer = (l: LigneBrouillonApi, p: PeriodeApi): void => {
  emit('geste', { initiative: l.initiative, debut: p.debut, fin: p.fin })
}

const clavier = (e: KeyboardEvent, l: LigneBrouillonApi): void => {
  const base = l.brouillon
  if (!props.modifiable || base === null || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
  e.preventDefault()
  const delta = e.key === 'ArrowLeft' ? -1 : 1
  const geste = e.shiftKey ? 'fin' : e.altKey ? 'debut' : 'deplacer'
  const apres = apresGeste(base, geste, delta)
  if (apres.debut !== base.debut || apres.fin !== base.fin) envoyer(l, apres)
}

let glissement: { l: LigneBrouillonApi; geste: 'deplacer' | 'debut' | 'fin'; x0: number; largeurTrimestre: number; base: PeriodeApi } | null = null

const demarrer = (e: PointerEvent, l: LigneBrouillonApi, geste: 'deplacer' | 'debut' | 'fin'): void => {
  const base = l.brouillon
  const grille = (e.currentTarget as HTMLElement).closest('.piste')
  if (!props.modifiable || base === null || !(grille instanceof HTMLElement) || fen.value.length === 0) return
  e.preventDefault()
  glissement = { l, geste, x0: e.clientX, largeurTrimestre: grille.getBoundingClientRect().width / fen.value.length, base }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const bouger = (e: PointerEvent): void => {
  if (glissement === null) return
  const delta = Math.round((e.clientX - glissement.x0) / glissement.largeurTrimestre)
  apercu.value = { initiative: glissement.l.initiative, periode: apresGeste(glissement.base, glissement.geste, delta) }
}
const finir = (): void => {
  const g = glissement
  const a = apercu.value
  glissement = null
  apercu.value = null
  if (g !== null && a !== null && (a.periode.debut !== g.base.debut || a.periode.fin !== g.base.fin)) envoyer(g.l, a.periode)
}

const etiquette = (l: LigneBrouillonApi, p: PeriodeApi): string => t('brouillon.grille.barre', { titre: `${l.initiative} ${l.titre}`, debut: libelle(p.debut), fin: libelle(p.fin) })
</script>

<template>
  <div
    class="brouillon"
    role="table"
    :aria-label="t('brouillon.grille.aria')"
  >
    <p
      v-if="lignes.length === 0"
      class="vide"
    >
      {{ t('brouillon.grille.vide') }}
    </p>
    <template v-else>
      <div
        class="entete"
        role="row"
      >
        <span
          class="titre"
          role="columnheader"
        >{{ t('brouillon.grille.initiative') }}</span>
        <div
          :ref="poseGrille"
          class="trimestres"
        >
          <span
            v-for="q in fen"
            :key="q"
            class="trimestre"
            role="columnheader"
          >{{ libelle(q) }}</span>
        </div>
      </div>
      <div
        v-for="l in lignes"
        :key="l.initiative"
        class="ligne"
        :class="{ annulee: l.annulee, modifiee: l.modifiee }"
        role="row"
      >
        <span
          class="titre"
          role="rowheader"
        >
          <span class="id">{{ l.initiative }}</span> {{ l.titre }}
          <button
            v-if="l.notes > 0"
            type="button"
            class="indicateur-note"
            :aria-label="t('brouillon.grille.note', { titre: l.titre, n: l.notes })"
            @click="emit('note', l.initiative)"
          >
            {{ l.notes }}
          </button>
          <button
            v-if="modifiable"
            type="button"
            class="lien"
            @click="emit('annulee', { initiative: l.initiative, annulee: !l.annulee })"
          >{{ l.annulee ? t('brouillon.grille.garder_initiative') : t('brouillon.grille.annuler_initiative') }}</button>
        </span>
        <div
          :ref="poseGrille"
          class="piste"
          role="cell"
        >
          <span
            v-if="l.vigueur !== null && l.modifiee"
            :ref="(el) => pose(el, colonne(fen, l.vigueur?.debut ?? ''), l.vigueur === null ? 1 : largeur(l.vigueur))"
            class="barre vigueur"
            :title="t('brouillon.grille.barre_vigueur', { titre: l.titre, debut: libelle(l.vigueur.debut), fin: libelle(l.vigueur.fin) })"
          />
          <template v-if="periodeAffichee(l) !== null">
            <div
              :ref="(el) => { const p = periodeAffichee(l); if (p !== null) pose(el, colonne(fen, p.debut), largeur(p)) }"
              class="barre active"
              :class="{ modifiee: l.modifiee }"
              :tabindex="modifiable ? 0 : -1"
              role="group"
              :aria-label="etiquette(l, periodeAffichee(l) ?? { debut: '', fin: '' })"
              @keydown="clavier($event, l)"
              @pointerdown="demarrer($event, l, 'deplacer')"
              @pointermove="bouger"
              @pointerup="finir"
              @pointercancel="finir"
            >
              <span
                v-if="modifiable"
                class="poignee debut"
                :title="t('brouillon.grille.poignee_debut')"
                @pointerdown.stop="demarrer($event, l, 'debut')"
                @pointermove="bouger"
                @pointerup="finir"
                @pointercancel="finir"
              />
              <span class="libelle">{{ l.titre }}</span>
              <span
                v-if="modifiable"
                class="poignee fin"
                :title="t('brouillon.grille.poignee_fin')"
                @pointerdown.stop="demarrer($event, l, 'fin')"
                @pointermove="bouger"
                @pointerup="finir"
                @pointercancel="finir"
              />
            </div>
          </template>
          <span
            v-else-if="l.annulee && l.vigueur !== null"
            :ref="(el) => pose(el, colonne(fen, l.vigueur?.debut ?? ''), l.vigueur === null ? 1 : largeur(l.vigueur))"
            class="barre grisee"
          >{{ t('brouillon.grille.annulee') }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.brouillon { display: grid; gap: 0; overflow-x: auto; }
.entete, .ligne { display: grid; grid-template-columns: 16rem minmax(36rem, 1fr); align-items: stretch; border-bottom: 1px solid var(--bordure); }
.titre { padding: 0.45rem 0.75rem 0.45rem 0; font-size: 0.875rem; display: flex; gap: 0.4rem; align-items: center; flex-wrap: wrap; min-width: 0; }
.id { font-weight: 700; color: var(--texte-secondaire); }
.trimestres, .piste { display: grid; grid-template-columns: repeat(var(--n, 1), 1fr); position: relative; }
.piste { min-height: 2.6rem; background: repeating-linear-gradient(to right, transparent 0, transparent calc(100% / var(--n, 1) - 1px), var(--bordure) calc(100% / var(--n, 1) - 1px), var(--bordure) calc(100% / var(--n, 1))); }
.trimestre { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--texte-secondaire); padding: 0.4rem 0.25rem; text-align: center; }
.barre { grid-column: var(--debut) / span var(--largeur); grid-row: 1; align-self: center; height: 1.7rem; border-radius: var(--rayon-petit); display: flex; align-items: center; min-width: 0; }
.barre.active { background: color-mix(in srgb, var(--couleur-accent) 18%, var(--surface)); border: 1.5px solid var(--couleur-accent); cursor: grab; position: relative; touch-action: none; user-select: none; }
.barre.active.modifiee { border-left: 5px solid var(--post-it-bord); }
.barre.active:focus-visible { outline: 3px solid var(--couleur-accent); outline-offset: 2px; }
.barre.vigueur { border: 1.5px dashed var(--texte-secondaire); background: transparent; opacity: 0.8; }
.barre.grisee { background: repeating-linear-gradient(135deg, var(--bordure) 0 6px, transparent 6px 12px); border: 1.5px solid var(--bordure-forte); color: var(--texte-secondaire); font-size: 0.75rem; justify-content: center; }
.libelle { padding: 0 0.5rem; font-size: 0.8125rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; pointer-events: none; }
.poignee { width: 0.6rem; align-self: stretch; cursor: ew-resize; background: color-mix(in srgb, var(--couleur-accent) 40%, transparent); }
.ligne.annulee .titre { text-decoration: line-through; color: var(--texte-secondaire); }
.indicateur-note { background: var(--post-it-fond); color: var(--post-it-texte); border: 1px solid var(--post-it-bord); border-radius: 3px; font-size: 0.72rem; padding: 0 0.35rem; cursor: pointer; }
.vide { color: var(--texte-secondaire); padding: 1rem 0; }
</style>
