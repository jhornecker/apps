<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { lirePlanning } from '~/composables/planning/contexte'

/** Blocs du graphique : barre de l'initiative (déplaçable), reste à découper, lots (poignée de durée), lot fantôme, projets liés. */
const { t } = useI18n()
const {
  lots, modifiable, aDesLots, blocEnveloppe, tirageDepart, resteBloc, resteAffiche, tailleTotale, placement, choisi, modeLien, lignes, fantome,
  n, rangeeLot, rangeeNouveau, rangeeExterne, placeLot, blocExterne, bordExterne, colonnes, libelleDuree, choisir, ouvrirNouveau, choisirCible,
  commencerDepart, tirerDepart, finirDepart, commencerTaille, tirerTaille, finirTaille, surFlecheTaille, commencerTirage, tirer, finirTirage, surFleche,
} = lirePlanning()
const numeroLot = (id: string): string => id.slice(id.lastIndexOf('-') + 1)
</script>

<template>
  <div
    v-if="blocEnveloppe"
    class="bloc enveloppe"
    :class="{ deplacable: modifiable, 'en-tirage': tirageDepart !== undefined }"
    :title="modifiable ? t('planning.deplacer_aide') : undefined"
    :style="{ gridColumn: colonnes(blocEnveloppe), gridRow: '1' }"
    @pointerdown.prevent="commencerDepart"
    @pointermove="tirerDepart"
    @pointerup="finirDepart"
    @pointercancel="finirDepart"
  >
    <span class="titre-bloc">{{ t('planning.enveloppe', { duree: libelleDuree(tailleTotale) }) }}</span>
  </div>
  <div
    v-if="resteBloc"
    class="bloc reste"
    :title="t('planning.reste_aide', { n: resteAffiche })"
    :style="{ gridColumn: colonnes(resteBloc), gridRow: '1' }"
  >
    <span class="titre-bloc">{{ t('planning.reste', { n: resteAffiche }) }}</span>
    <span
      v-if="modifiable"
      class="poignee dans-bloc"
      role="slider"
      tabindex="0"
      :aria-label="t('planning.poignee_taille')"
      aria-valuemin="0"
      :aria-valuenow="resteAffiche"
      :aria-valuetext="t('planning.reste', { n: resteAffiche })"
      @pointerdown.prevent.stop="commencerTaille"
      @pointermove="tirerTaille"
      @pointerup="finirTaille"
      @pointercancel="finirTaille"
      @keydown="surFlecheTaille"
    />
  </div>
  <span
    v-else-if="modifiable && blocEnveloppe"
    class="poignee"
    role="slider"
    tabindex="0"
    :aria-label="t('planning.poignee_taille')"
    :aria-valuemin="aDesLots ? lots?.minimum : 1"
    :aria-valuenow="tailleTotale"
    :aria-valuetext="libelleDuree(tailleTotale)"
    :style="{ gridColumn: colonnes(blocEnveloppe), gridRow: '1' }"
    @pointerdown.prevent.stop="commencerTaille"
    @pointermove="tirerTaille"
    @pointerup="finirTaille"
    @pointercancel="finirTaille"
    @keydown="surFlecheTaille"
  />
  <template
    v-for="(l, i) in placement"
    :key="l.id"
  >
    <template v-if="placeLot(l)">
      <button
        type="button"
        class="bloc lot"
        :class="{ choisi: choisi === l.id, source: modeLien === l.id }"
        :aria-pressed="choisi === l.id"
        :title="`${numeroLot(l.id)} · ${l.titre}`"
        :aria-label="t('planning.lot_aria', { id: l.id, titre: l.titre, debut: l.debut ?? '', fin: l.fin ?? '' })"
        :style="{ gridColumn: colonnes(placeLot(l) as { colonne: number; etendue: number }), gridRow: String(rangeeLot(i) + 1) }"
        @click="choisir(l.id)"
      >
        <span class="titre-bloc">{{ numeroLot(l.id) }}<template v-if="(placeLot(l)?.etendue ?? 1) > 1"> · {{ l.titre }}</template></span>
      </button>
      <span
        v-if="(placeLot(l)?.etendue ?? 1) <= 1 && (placeLot(l)?.colonne ?? 1) + (placeLot(l)?.etendue ?? 1) <= n"
        class="etiquette-droite"
        aria-hidden="true"
        :style="{ gridColumn: `${String((placeLot(l)?.colonne ?? 1) + (placeLot(l)?.etendue ?? 1))} / -1`, gridRow: String(rangeeLot(i) + 1) }"
      >{{ l.titre }}</span>
      <span
        v-if="modifiable"
        class="poignee"
        role="slider"
        tabindex="0"
        :aria-label="t('planning.poignee', { id: l.id })"
        aria-valuemin="1"
        aria-valuemax="40"
        :aria-valuenow="l.duree"
        :aria-valuetext="libelleDuree(l.duree)"
        :style="{ gridColumn: colonnes(placeLot(l) as { colonne: number; etendue: number }), gridRow: String(rangeeLot(i) + 1) }"
        @pointerdown.prevent="commencerTirage($event, l.id, l.duree)"
        @pointermove="tirer"
        @pointerup="finirTirage"
        @pointercancel="finirTirage"
        @keydown="surFleche($event, l.id, l.duree)"
      />
    </template>
  </template>
  <button
    v-if="modifiable && fantome"
    type="button"
    class="bloc fantome"
    :style="{ gridColumn: colonnes(fantome), gridRow: String(rangeeNouveau + 1) }"
    @click="ouvrirNouveau()"
  >
    <span class="titre-bloc">{{ aDesLots && (lots?.reste ?? 0) > 0 ? t('planning.lot_plus_reste', { n: lots?.reste }) : t('planning.lot_plus') }}</span>
  </button>
  <template
    v-for="x in lignes"
    :key="x.cle"
  >
    <component
      :is="modeLien ? 'button' : 'div'"
      v-if="blocExterne(x.cle)"
      class="bloc externe"
      :class="{ estimee: x.periodeAffichee?.estimee, cible: modeLien, 'hors-periode': bordExterne(x.cle) !== null }"
      :title="`${x.cle} · ${x.titre}`"
      :style="{ gridColumn: colonnes(blocExterne(x.cle) as { colonne: number; etendue: number }), gridRow: String(rangeeExterne(x.cle) + 1) }"
      @click="modeLien && choisirCible(x.cle)"
    >
      <span class="titre-bloc">{{ bordExterne(x.cle) === 'gauche' ? t('planning.bord_gauche') : '' }}{{ x.cle }}{{ bordExterne(x.cle) === 'droite' ? ' ' + t('planning.bord_droit', { debut: x.periodeAffichee?.debut ?? '' }) : '' }}</span>
    </component>
  </template>
</template>

<style scoped>
.bloc { position: relative; z-index: 1; display: flex; align-items: center; min-width: 0; margin: 0.35rem 0.1rem; padding: 0 0.7rem; overflow: hidden; font: inherit; font-size: 0.8125rem; font-weight: 600; white-space: nowrap; border-radius: var(--rayon-petit); }
.bloc.hors-periode { border-style: dashed; opacity: 0.85; }
.bloc .titre-bloc { overflow: hidden; text-overflow: ellipsis; }
.bloc.enveloppe { color: var(--couleur-sur-accent); background: var(--couleur-accent); border: 1.5px solid var(--couleur-accent); }
.bloc.enveloppe.deplacable { cursor: grab; touch-action: none; }
.bloc.enveloppe.en-tirage { cursor: grabbing; box-shadow: 0 0 0 3px color-mix(in srgb, var(--couleur-accent) 28%, transparent); }
/* Reste à découper : la taille de l'initiative au-delà de ses lots, à remplir par des lots complémentaires. */
.bloc.reste { position: relative; color: var(--texte-secondaire); border: 1.5px dashed var(--couleur-accent); border-left: 0; border-radius: 0 var(--rayon-petit) var(--rayon-petit) 0; background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--couleur-accent) 14%, var(--surface)) 0 4px, var(--surface) 4px 8px); }
.poignee.dans-bloc { position: absolute; inset: 0 0 0 auto; margin: 0; }
.bloc.lot { padding-right: 1.1rem; color: var(--texte); background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); border: 1.5px solid var(--couleur-accent); cursor: pointer; transition: box-shadow var(--duree-effet) ease; }
.etiquette-droite { z-index: 1; align-self: center; min-width: 0; margin-left: 0.3rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.8125rem; color: var(--texte-secondaire); pointer-events: none; }
.bloc.lot:hover { box-shadow: 0 0 0 3px color-mix(in srgb, var(--couleur-accent) 28%, transparent); }
.bloc.lot.choisi { outline: 3px solid var(--couleur-accent); outline-offset: 2px; }
.bloc.lot.source { outline: 3px solid var(--statut-nuance); outline-offset: 2px; }
.bloc.fantome { color: var(--couleur-accent); background: transparent; border: 1.5px dashed var(--couleur-accent); cursor: pointer; justify-content: center; }
.bloc.fantome:hover { background: color-mix(in srgb, var(--couleur-accent) 8%, transparent); }
.bloc.externe { color: var(--texte-secondaire); background: var(--surface-douce); border: 1.5px dashed var(--bordure-controle); }
.bloc.externe.estimee { background: repeating-linear-gradient(135deg, var(--surface-douce) 0 4px, var(--surface) 4px 8px); }
.bloc.externe.cible { cursor: pointer; border-color: var(--statut-nuance); color: var(--texte); outline: 2px dashed var(--statut-nuance); outline-offset: 2px; }
.bloc.externe.cible:hover { background: color-mix(in srgb, var(--statut-nuance) 14%, var(--surface)); }
/* Poignée : bande au bord droit du lot, que l'on tire pour changer la durée (un cran = un trimestre) ou que l'on règle aux flèches. */
.poignee { z-index: 2; justify-self: end; align-self: stretch; width: 0.9rem; margin: 0.35rem 0.1rem; border-radius: 0 var(--rayon-petit) var(--rayon-petit) 0; cursor: ew-resize; touch-action: none; background: repeating-linear-gradient(to right, transparent 0 2px, color-mix(in srgb, var(--couleur-accent) 70%, transparent) 2px 3px) center / 6px 40% no-repeat; }
.poignee:hover, .poignee:focus-visible { background-color: color-mix(in srgb, var(--couleur-accent) 22%, transparent); }
</style>
