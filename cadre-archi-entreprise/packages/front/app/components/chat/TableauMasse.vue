<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CelluleMasse from '~/components/chat/CelluleMasse.vue'
import IdLink from '~/components/socle/IdLink.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useLignesMasse, type FiltreLignes } from '~/composables/useLignesMasse'
import type { LigneMasseApi, PropositionVueApi } from '~/utils/chat'
import { choixFiltre, pastilleLigne, phaseMasse, segmentDeMasse } from '~/utils/masse'
import { champsDeSource, sourceDeMasse } from '~/utils/source-tableau'
import { libelleChampSaisie, type FormateurSaisie } from '~/utils/saisie'

/**
 * Les lignes d'une masse (UX-E13-L4, F08, scénarios 17, 19 et 21) : filtre par issue (effectifs du serveur), nombre de lignes affichées annoncé,
 * `Tableau` du socle (objet, une colonne « avant → après » par champ de la consigne, issue, raison) et pagination de 100 au clavier. La première
 * page est celle de la proposition ; les autres et les filtres se lisent à part (`useLignesMasse`, dernière réponse gagnante). Le serveur range les
 * lignes (refusées, modifiées, inchangées ; en échec d'abord après le « oui ») : le front n'ordonne et ne compte rien.
 */
const props = defineProps<{ conversation: string; proposition: PropositionVueApi }>()
const { t, te, n, d } = useI18n()
const { libelle } = useParametrage()
const f = computed<FormateurSaisie>(() => ({ t: (c, p) => t(c, p ?? {}), te, n, d, portefeuille: libelle }))
const m = computed(() => props.proposition.masse)
const segment = computed(() => (m.value === null ? null : segmentDeMasse(m.value)))
const source = computed(() => (m.value === null ? null : sourceDeMasse(m.value)))
const type = computed(() => segment.value?.segment.type ?? source.value?.type ?? '')
const phase = computed(() => phaseMasse(props.proposition))
const champs = computed(() => (source.value === null ? (segment.value?.consigne ?? []).map((c) => c.champ) : champsDeSource(source.value)))

const sel = useLignesMasse({
  conversation: () => props.conversation,
  proposition: () => props.proposition.id,
  masse: () => props.proposition.masse as NonNullable<PropositionVueApi['masse']>,
  version: () => `${props.proposition.statut}:${m.value?.traitees}:${Object.values(m.value?.effectifs ?? {}).join('.')}`,
})

const options = computed(() => (m.value === null ? [] : choixFiltre(m.value, phase.value, f.value).map((c) => ({ cle: c.cle, libelle: c.libelle }))))
const colonnes = computed<Colonne[]>(() => [
  { cle: 'objet', libelle: t(`fiche.type.${type.value}`), tri: false, entete: true },
  ...champs.value.map((c) => ({ cle: `v_${c}`, libelle: libelleChampSaisie(c, f.value), tri: false })),
  { cle: 'issue', libelle: t('chat.masse.colonne.issue'), tri: false },
  { cle: 'raison', libelle: t('chat.masse.colonne.raison'), tri: false },
])
const rangees = computed(() => sel.lignes.value.map((l) => ({ cle: l.cible, ligne: l, pastille: pastilleLigne(l, f.value) })))
const ligneDe = (r: Record<string, unknown>): LigneMasseApi => r['ligne'] as LigneMasseApi
const nombre = computed(() => {
  const k = sel.lignes.value.length
  const total = sel.total.value
  return k < total ? t('chat.masse.lignes_affichees_sur', { n: n(k, 'entier'), total: n(total, 'entier') }, k) : t('chat.masse.lignes_affichees', { n: n(k, 'entier') }, k)
})

const defile = ref<HTMLElement | null>(null)
const precedente = ref<HTMLButtonElement | null>(null)
const suivante = ref<HTMLButtonElement | null>(null)
/** Change de page : le tableau revient en haut, et le focus ne se perd pas si le bouton cliqué devient inactif (première ou dernière page). */
const aller = async (cible: number): Promise<void> => {
  await sel.aller(cible)
  await nextTick()
  if (defile.value !== null) defile.value.scrollTop = 0
  const actif = document.activeElement
  if (actif === precedente.value && sel.page.value <= 1) suivante.value?.focus()
  else if (actif === suivante.value && sel.page.value >= sel.pages.value) precedente.value?.focus()
}
</script>

<template>
  <div
    v-if="m !== null"
    class="lignes-masse"
  >
    <InterrupteurChoix
      pastilles
      :model-value="sel.filtre.value"
      :options="options"
      :etiquette="t('chat.masse.filtre_nom')"
      @update:model-value="(c) => sel.filtrer(c as FiltreLignes)"
    />
    <p
      class="nombre"
      role="status"
      aria-live="polite"
    >
      {{ sel.enCours.value ? t('chat.masse.chargement') : nombre }}
    </p>
    <p
      v-if="sel.erreur.value"
      class="erreur"
      role="alert"
    >
      {{ t('chat.masse.lecture_echec') }}
    </p>
    <section
      ref="defile"
      class="defile"
      tabindex="0"
      :aria-label="t('chat.masse.tableau_nom')"
      :aria-busy="sel.enCours.value"
    >
      <Tableau
        :colonnes="colonnes"
        :lignes="rangees"
        cle-ligne="cle"
        dense
      >
        <template #cell-objet="{ ligne }">
          <IdLink
            :id="ligneDe(ligne).cible"
            :titre="ligneDe(ligne).titre"
            en-ligne
          />
        </template>
        <template
          v-for="c in champs"
          :key="c"
          #[`cell-v_${c}`]="{ ligne }"
        >
          <CelluleMasse
            :ligne="ligneDe(ligne)"
            :champ="c"
            :type="type"
          />
        </template>
        <template #cell-issue="{ ligne }">
          <Pill
            :libelle="(ligne['pastille'] as { libelle: string }).libelle"
            :couleur="(ligne['pastille'] as { couleur: 'conforme' }).couleur"
          />
        </template>
        <template #cell-raison="{ ligne }">
          <span class="raison-ligne">{{ (ligne['pastille'] as { raison: string }).raison }}</span>
        </template>
      </Tableau>
    </section>
    <nav
      v-if="sel.pages.value > 1"
      class="pagination"
      :aria-label="t('chat.masse.pagination')"
    >
      <button
        ref="precedente"
        type="button"
        :disabled="sel.page.value <= 1 || sel.enCours.value"
        @click="aller(sel.page.value - 1)"
      >
        {{ t('chat.masse.page_precedente') }}
      </button>
      <span
        role="status"
        aria-live="polite"
      >{{ t('chat.masse.page', { page: n(sel.page.value, 'entier'), pages: n(sel.pages.value, 'entier') }) }}</span>
      <button
        ref="suivante"
        type="button"
        :disabled="sel.page.value >= sel.pages.value || sel.enCours.value"
        @click="aller(sel.page.value + 1)"
      >
        {{ t('chat.masse.page_suivante') }}
      </button>
    </nav>
  </div>
</template>

<style scoped>
/* Rejeu 19/12 (A4) : la raison d'une ligne se lit sans défilement horizontal (retour à la ligne dans la cellule). */
.raison-ligne { display: block; min-width: 12rem; max-width: 24rem; white-space: normal; overflow-wrap: anywhere; }
.lignes-masse { display: grid; gap: 0.5rem; min-width: 0; }
@media (max-width: 56.25rem) { .lignes-masse { grid-template-columns: minmax(0, 1fr); } }
.nombre { margin: 0; font-size: 0.82rem; color: var(--texte-secondaire); }
.erreur { margin: 0; font-size: 0.82rem; color: var(--texte-ecart); }
.defile { max-height: 22rem; overflow: auto; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.defile:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.pagination { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.8rem; font-size: 0.85rem; }
.pagination button { font: inherit; font-size: 0.85rem; padding: 0.3rem 0.8rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.pagination button:disabled { opacity: 0.55; cursor: not-allowed; }
.pagination button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
