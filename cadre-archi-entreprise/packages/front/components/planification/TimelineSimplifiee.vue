<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import { teinteOrigine } from '~/utils/parametrage'
import { ecartEnTrimestres, estImplicite, gesteDeTouche, placeDansFenetre, SEUIL_GLISSEMENT, tailleApresEtirement, type BlocInitiativeApi, type VuePlanificationApi } from '~/utils/planification'
import GrilleTemps from './GrilleTemps.vue'
import LigneOccupation from './LigneOccupation.vue'
import { decaler, indexTrimestre } from '~/utils/trimestres'

/**
 * Vue simplifiée (L4-E04-F01) : une ligne par initiative rangée automatiquement par le serveur, blocs dimensionnés en trimestres et
 * colorés par origine. Seul écran où l'on glisse : déplacer par le pointeur (souris, stylet, tactile, sans l'API HTML5), étirer par la
 * poignée de droite, ramener au bac en lâchant sur lui. **Alternative clavier complète** : flèches (un trimestre), Maj + flèches
 * (durée), Suppr (retour au bac). Le composant n'écrit rien : il émet des gestes, l'écran les envoie au serveur qui revalide.
 */
const props = defineProps<{ vue: VuePlanificationApi; origines: readonly string[]; libelleTrimestre: (t: string) => string }>()
const emit = defineEmits<{ deplacer: [initiative: string, delta: number]; etirer: [initiative: string, delta: number]; retirer: [initiative: string] }>()
const { t } = useI18n()

const grille = ref<InstanceType<typeof GrilleTemps> | null>(null)
defineExpose({ zone: (): HTMLElement | null => grille.value?.zone ?? null })

type Glisse = { genre: 'deplacer' | 'etirer'; initiative: string; x0: number; dx: number; colonne: number; actif: boolean }
const glisse = ref<Glisse | null>(null)

const fenetre = computed(() => props.vue.fenetre.trimestres)
const premier = computed(() => indexTrimestre(fenetre.value[0] ?? '2026-T1'))
const dernier = computed(() => premier.value + fenetre.value.length - 1)
const modifiable = computed(() => props.vue.modifiable)

const delta = (g: Glisse): number => ecartEnTrimestres(g.dx, g.colonne)
/**
 * Début, durée et reste affichés : ceux du serveur, ou l'aperçu du geste en cours (aimanté au trimestre, borné à la fenêtre). Étirer une initiative
 * à lots ne change pas ses lots : cela règle son reste à découper (jamais sous la somme des lots) ; sans lot, cela règle sa durée.
 */
const affiche = (b: BlocInitiativeApi): { debut: string; duree: number; reste: number } => {
  const g = glisse.value
  if (g === null || !g.actif || g.initiative !== b.initiative) return { debut: b.debut, duree: b.duree, reste: b.reste }
  const d = delta(g)
  const finBloc = (duree: number): number => indexTrimestre(b.debut) + duree - 1
  if (g.genre === 'etirer') {
    if (estImplicite(b)) return { debut: b.debut, duree: Math.max(1, Math.min(tailleApresEtirement(b, d), dernier.value - indexTrimestre(b.debut) + 1)), reste: 0 }
    const reste = Math.max(0, Math.min(tailleApresEtirement(b, d) - b.minimum, dernier.value - finBloc(b.duree)))
    return { debut: b.debut, duree: b.duree, reste }
  }
  const debut = Math.min(dernier.value - b.duree + 1, Math.max(premier.value, indexTrimestre(b.debut) + d))
  return { debut: decaler(b.debut, debut - indexTrimestre(b.debut)), duree: b.duree, reste: b.reste }
}
const place = (b: BlocInitiativeApi) => {
  const a = affiche(b)
  return placeDansFenetre(fenetre.value, a.debut, a.duree)
}
/** Reste à découper à dessiner à la suite du bloc (borné à la fenêtre) ; `null` quand il n'y en a pas ou que le bloc est coupé à droite. */
const reste = (b: BlocInitiativeApi): { colonne: number; etendue: number; n: number } | null => {
  const a = affiche(b)
  const p = place(b)
  if (a.reste <= 0 || p === null || p.coupeApres) return null
  const colonne = p.colonne + p.etendue
  const etendue = Math.min(a.reste, fenetre.value.length - colonne + 1)
  return etendue <= 0 ? null : { colonne, etendue, n: a.reste }
}
const visibles = computed(() => props.vue.initiatives.filter((b) => !b.horsFenetre))
const teinte = (b: BlocInitiativeApi): number => teinteOrigine(props.origines, b.origine)
const etiquette = (b: BlocInitiativeApi): string => {
  const court = t(`priorisation.court.${b.priorite}`)
  return t('planification.bloc.etiquette', { titre: `${b.initiative} ${b.titre} (${court})`, debut: props.libelleTrimestre(b.debut), fin: props.libelleTrimestre(b.fin), duree: t('planification.duree_trimestres', { n: b.duree }, b.duree) })
}
const peutEtirer = (b: BlocInitiativeApi): boolean => modifiable.value && !b.horsFenetre

const largeurColonne = (): number => {
  const z = grille.value?.zone
  return z === null || z === undefined ? 0 : z.getBoundingClientRect().width / Math.max(1, fenetre.value.length)
}

let nettoyer: (() => void) | null = null
const ecouter = (g: Glisse): void => {
  const bouge = (e: PointerEvent): void => {
    const cur = glisse.value
    if (cur === null) return
    const dx = e.clientX - cur.x0
    glisse.value = { ...cur, dx, actif: cur.actif || Math.abs(dx) >= SEUIL_GLISSEMENT }
  }
  const fin = (e: PointerEvent): void => {
    const cur = glisse.value
    arreter()
    if (!cur?.actif) return
    if (cur.genre === 'deplacer' && document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-depot="bac"]') != null) {
      emit('retirer', cur.initiative)
      return
    }
    const d = delta(cur)
    if (d === 0) return
    if (cur.genre === 'deplacer') emit('deplacer', cur.initiative, d)
    else emit('etirer', cur.initiative, d)
  }
  const annule = (): void => arreter()
  globalThis.window.addEventListener('pointermove', bouge)
  globalThis.window.addEventListener('pointerup', fin)
  globalThis.window.addEventListener('pointercancel', annule)
  nettoyer = () => {
    globalThis.window.removeEventListener('pointermove', bouge)
    globalThis.window.removeEventListener('pointerup', fin)
    globalThis.window.removeEventListener('pointercancel', annule)
  }
  glisse.value = g
}
const arreter = (): void => {
  nettoyer?.()
  nettoyer = null
  glisse.value = null
}
onBeforeUnmount(arreter)

const commencer = (e: PointerEvent, b: BlocInitiativeApi, genre: Glisse['genre']): void => {
  if (!modifiable.value || e.button !== 0 || (e.target as HTMLElement).closest('a') !== null) return
  if (genre === 'etirer' && !peutEtirer(b)) return
  e.preventDefault()
  ecouter({ genre, initiative: b.initiative, x0: e.clientX, dx: 0, colonne: largeurColonne(), actif: false })
}

const clavier = (e: KeyboardEvent, b: BlocInitiativeApi): void => {
  if (!modifiable.value || e.target !== e.currentTarget) return
  const geste = gesteDeTouche(e)
  if (geste === null) return
  e.preventDefault()
  if (geste.type === 'retirer') emit('retirer', b.initiative)
  else if (geste.type === 'etirer') {
    if (peutEtirer(b)) emit('etirer', b.initiative, geste.delta)
  } else emit('deplacer', b.initiative, geste.delta)
}

const fantome = computed(() => {
  const g = glisse.value
  if (g === null || !g.actif || g.genre !== 'deplacer') return null
  const b = props.vue.initiatives.find((x) => x.initiative === g.initiative)
  const p = b === undefined ? null : place(b)
  return b === undefined || p === null ? null : { colonne: p.colonne, etendue: p.etendue, ligne: b.ligne + 1 }
})
const lignesAffichees = computed(() => Math.max(props.vue.lignes + 2, 5))
</script>

<template>
  <GrilleTemps
    ref="grille"
    :annee="vue.fenetre.annee"
    :trimestres="vue.fenetre.trimestres"
    :lignes="lignesAffichees"
  >
    <p
      v-if="vue.initiatives.length === 0"
      class="vide"
    >
      {{ t('planification.timeline.ligne_vide') }}
    </p>
    <div
      v-if="fantome"
      class="fantome"
      aria-hidden="true"
      :style="{ gridColumn: `${fantome.colonne} / span ${fantome.etendue}`, gridRow: String(fantome.ligne) }"
    />
    <div
      v-for="b in visibles"
      :key="b.initiative"
      class="bloc"
      :class="[
        `origine--${teinte(b)}`,
        { modifiable, 'en-glisse': glisse?.actif && glisse.initiative === b.initiative, rouge: b.nonTenu === 'rouge', orange: b.nonTenu === 'orange',
          'coupe-avant': place(b)?.coupeAvant, 'coupe-apres': place(b)?.coupeApres },
      ]"
      role="group"
      :aria-roledescription="t('planification.bloc.role')"
      :tabindex="0"
      :aria-label="etiquette(b)"
      :aria-describedby="modifiable ? 'aide-clavier-planification' : undefined"
      :title="`${b.initiative} · ${b.titre}`"
      :style="{
        gridColumn: `${place(b)?.colonne ?? 1} / span ${place(b)?.etendue ?? 1}`,
        gridRow: String(b.ligne + 1),
        '--dx': glisse?.actif && glisse.genre === 'deplacer' && glisse.initiative === b.initiative ? `${String(glisse.dx)}px` : '0px',
      }"
      @pointerdown="commencer($event, b, 'deplacer')"
      @keydown="clavier($event, b)"
    >
      <IdLink :id="b.initiative" />
      <span class="titre">{{ b.titre }}</span>
      <PastillePriorite
        :priorite="b.priorite"
        :rang="b.rang"
      />
      <span
        v-if="b.lots.length > 1"
        class="groupe"
      >{{ t('planification.bloc.groupe', { n: b.lots.length }) }}</span>
      <span class="duree">{{ t('planification.bloc.duree', { n: affiche(b).duree + affiche(b).reste }) }}</span>
      <span
        v-if="b.nonTenu"
        class="tenon"
        role="img"
        :aria-label="t(`planification.bloc.non_tenu_${b.nonTenu}`)"
        :title="t(`planification.bloc.non_tenu_${b.nonTenu}`)"
      >!</span>
      <span
        v-if="peutEtirer(b) && !reste(b)"
        class="poignee"
        aria-hidden="true"
        :title="t('planification.timeline.poignee', { titre: b.titre })"
        @pointerdown.stop="commencer($event, b, 'etirer')"
      />
    </div>
    <template
      v-for="b in visibles"
      :key="`reste-${b.initiative}`"
    >
      <div
        v-if="reste(b)"
        class="reste"
        :class="`origine--${teinte(b)}`"
        :title="t('planification.bloc.reste', { n: reste(b)?.n ?? 0 })"
        :style="{ gridColumn: `${reste(b)?.colonne ?? 1} / span ${reste(b)?.etendue ?? 1}`, gridRow: String(b.ligne + 1) }"
      >
        <span class="libelle-reste">{{ t('planification.bloc.reste_court', { n: reste(b)?.n ?? 0 }) }}</span>
        <span
          v-if="peutEtirer(b)"
          class="poignee"
          aria-hidden="true"
          :title="t('planification.timeline.poignee', { titre: b.titre })"
          @pointerdown.stop="commencer($event, b, 'etirer')"
        />
      </div>
    </template>
    <template #pied>
      <LigneOccupation
        :etiquette="t('planification.timeline.en_parallele')"
        :valeurs="vue.occupation.initiatives.enParallele"
        :trimestres="vue.fenetre.trimestres"
        ton="parallele"
        :libelle-trimestre="libelleTrimestre"
      />
      <LigneOccupation
        :etiquette="t('planification.timeline.mises_en_prod')"
        :valeurs="vue.occupation.initiatives.livraisons"
        :trimestres="vue.fenetre.trimestres"
        ton="livraison"
        :libelle-trimestre="libelleTrimestre"
      />
    </template>
  </GrilleTemps>
  <p
    v-if="modifiable"
    id="aide-clavier-planification"
    class="aide"
  >
    {{ t('planification.timeline.mode_emploi_clavier') }}
  </p>
</template>

<style scoped>
.bloc {
  --c: var(--origine-0);
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0.2rem 0.1rem;
  padding: 0 0.55rem;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  font-size: 0.8125rem;
  border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--surface));
  border-radius: var(--rayon-petit);
  background: color-mix(in srgb, var(--c) 14%, var(--surface));
  color: var(--texte);
  touch-action: none;
  user-select: none;
  transform: translateX(var(--dx, 0px));
}
.bloc.modifiable { cursor: grab; }
.bloc.en-glisse { cursor: grabbing; z-index: 3; box-shadow: var(--ombre-panneau); transform: translateX(var(--dx)) rotate(-0.6deg); }
.bloc.rouge { border-color: var(--statut-ecart); }
.bloc.orange { border-color: var(--statut-attente); }
.bloc.coupe-avant { border-top-left-radius: 0; border-bottom-left-radius: 0; border-left-style: dashed; }
.bloc.coupe-apres { border-top-right-radius: 0; border-bottom-right-radius: 0; border-right-style: dashed; }
.origine--1 { --c: var(--origine-1); }
.origine--2 { --c: var(--origine-2); }
.origine--3 { --c: var(--origine-3); }
.origine--4 { --c: var(--origine-4); }
.origine--5 { --c: var(--origine-5); }
.origine--6 { --c: var(--origine-6); }
.bloc :deep(.id-link) { background: transparent; padding: 0; font-weight: 700; }
.titre { overflow: hidden; text-overflow: ellipsis; flex: 1 1 auto; min-width: 0; }
.duree { margin-left: auto; color: var(--texte-secondaire); font-size: 0.75rem; flex: none; }
.groupe { flex: none; font-size: 0.6875rem; padding: 0 0.35rem; border-radius: 999px; background: color-mix(in srgb, var(--c) 22%, var(--surface)); }
.tenon { flex: none; width: 1.1rem; height: 1.1rem; display: inline-grid; place-items: center; border-radius: 50%; font-weight: 700; font-size: 0.75rem; background: var(--statut-ecart); color: var(--couleur-sur-statut); }
.bloc.orange .tenon { background: var(--statut-attente); }
.poignee { position: absolute; top: 0; right: 0; bottom: 0; width: 0.6rem; cursor: ew-resize; background: transparent; }
.bloc:hover .poignee, .bloc:focus-visible .poignee, .bloc.en-glisse .poignee { background: color-mix(in srgb, var(--c) 40%, transparent); }
.fantome { margin: 0.2rem 0.1rem; border: 2px dashed var(--couleur-accent); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--couleur-accent) 8%, transparent); pointer-events: none; }
.vide { grid-column: 1 / -1; grid-row: 2 / span 2; align-self: center; text-align: center; color: var(--texte-secondaire); margin: 0; }
.aide { margin: 0.5rem 0 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.reste {
  --c: var(--origine-0);
  position: relative; z-index: 1; display: flex; align-items: center; min-width: 0; margin: 0.2rem 0.1rem; padding: 0 0.5rem; overflow: hidden; white-space: nowrap; font-size: 0.75rem;
  border: 1.5px dashed color-mix(in srgb, var(--c) 70%, var(--surface)); border-left: 0; border-radius: 0 var(--rayon-petit) var(--rayon-petit) 0; color: var(--texte-secondaire);
  background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 12%, var(--surface)) 0 4px, var(--surface) 4px 8px);
}
.reste .libelle-reste { overflow: hidden; text-overflow: ellipsis; }
.reste .poignee { opacity: 1; }
</style>
