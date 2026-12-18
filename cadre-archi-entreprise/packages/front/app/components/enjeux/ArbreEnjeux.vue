<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import { libellePersonne, type PersonneApi } from '~/utils/personnes'
import { largeurProgression, type ArbreEnjeuxApi, type EnjeuOperationnelApi, type EnjeuStrategiqueApi } from '~/utils/enjeux-okr'
import { lienFiche } from '~/utils/ids'

/**
 * Carte des enjeux : un enjeu stratégique par colonne, ses enjeux opérationnels dessous en tuiles compactes (une barre par résultat clé, statut,
 * nombre d'écarts). Un clic sur une tuile ouvre le détail (`ouvrir`) ; son code (S1, O1.3) est un lien vers la fiche (UX-E42) ; « + Enjeu opérationnel » ferme chaque colonne. Sur mobile, les colonnes
 * deviennent des blocs repliables, seul le premier est ouvert. Les boutons n'apparaissent que si `peutAjouter` (le serveur décide des droits).
 * Présentation seulement.
 */
const props = defineProps<{ arbre: ArbreEnjeuxApi; peutAjouter: boolean }>()
const nomPorteur = (p: PersonneApi | null): string => libellePersonne(p, props.arbre.noms)
const emit = defineEmits<{ operationnel: [EnjeuStrategiqueApi]; ouvrir: [EnjeuOperationnelApi] }>()
const { t } = useI18n()
const replies = ref<Set<string>>(new Set())
const basculer = (code: string): void => {
  const suite = new Set(replies.value)
  if (!suite.delete(code)) suite.add(code)
  replies.value = suite
}
const ouvert = (code: string): boolean => !replies.value.has(code)
onMounted(() => {
  if (typeof window.matchMedia !== 'function' || !window.matchMedia('(max-width: 56.25rem)').matches) return
  replies.value = new Set(props.arbre.strategiques.slice(1).map((s) => s.code))
})
</script>

<template>
  <div class="carte">
    <section
      v-for="s in arbre.strategiques"
      :key="s.code"
      class="strat"
      :data-strategique="s.code"
    >
      <header class="entete">
        <NuxtLink
          :to="lienFiche(s.id)"
          class="code code--strat"
          :title="t('enjeux.ouvrir_fiche', { titre: s.titre })"
        >{{ s.code }}</NuxtLink>
        <div class="titres">
          <h2 class="titre-strat">
            {{ s.titre }}
          </h2>
          <span class="muted">{{ t('enjeux.porteur', { porteur: nomPorteur(s.porteur), horizon: s.horizon }) }}</span>
        </div>
        <button
          type="button"
          class="chevron"
          :aria-expanded="ouvert(s.code)"
          :aria-controls="`ops-${s.code}`"
          :aria-label="ouvert(s.code) ? t('enjeux.plier', { titre: s.titre }) : t('enjeux.deplier', { titre: s.titre })"
          @click="basculer(s.code)"
        >
          {{ ouvert(s.code) ? '▾' : '▸' }}
        </button>
      </header>
      <div
        v-show="ouvert(s.code)"
        :id="`ops-${s.code}`"
        class="ops"
      >
        <div
          v-for="o in s.operationnels"
          :key="o.id"
          class="tuile"
          :data-operationnel="o.code"
        >
          <button
            type="button"
            class="ouvrir"
            :aria-label="t('enjeux.ouvrir_detail', { titre: o.titre })"
            @click="emit('ouvrir', o)"
          />
          <span class="tuile-titre">
            <NuxtLink
              :to="lienFiche(o.id)"
              class="code"
              :title="t('enjeux.ouvrir_fiche', { titre: o.titre })"
            >{{ o.code }}</NuxtLink>
            <span class="intitule">{{ o.titre }}</span>
          </span>
          <span
            v-for="r in o.resultatsCles"
            :key="r.id"
            class="kr"
          >
            <span class="kr-ligne">
              <span class="kr-libelle">{{ r.libelle }}</span>
              <b class="kr-pct">{{ r.progression === null ? t('enjeux.a_mesurer') : `${largeurProgression(r.progression)} %` }}</b>
            </span>
            <span
              class="barre"
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-valuenow="r.progression === null ? undefined : largeurProgression(r.progression)"
              :aria-valuetext="r.progression === null ? t('enjeux.a_mesurer') : undefined"
              :aria-label="r.libelle"
            >
              <progress
                aria-hidden="true"
                :value="largeurProgression(r.progression)"
                max="100"
              />
            </span>
          </span>
          <span
            v-if="o.resultatsCles.length === 0"
            class="muted vide"
          >{{ t('enjeux.aucun_resultat') }}</span>
          <span class="pied">
            <Pill
              type="enjeu"
              :code="o.statut"
            />
            <span class="gaps">
              <template v-if="o.nbGaps > 0"><b>{{ o.nbGaps }}</b> {{ t('enjeux.nb_gaps', { n: o.nbGaps }, o.nbGaps).replace(/^\d+\s/, '') }}</template>
              <span
                v-else
                class="sans-gap"
              >{{ t('enjeux.sans_gap') }}</span>
            </span>
          </span>
        </div>
        <button
          v-if="peutAjouter"
          type="button"
          class="ajout"
          :aria-label="t('enjeux.ajouter_operationnel', { titre: s.titre })"
          @click="emit('operationnel', s)"
        >
          <BoutonPlus
            tabindex="-1"
            aria-hidden="true"
            petit
          />
          {{ t('enjeux.ajouter_operationnel_court') }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.carte { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(19rem, 100%), 1fr)); gap: 1rem; align-items: start; }
.strat { background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.7rem; min-width: 0; }
.entete { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.1rem 0.15rem 0.6rem; }
.titres { flex: 1; min-width: 0; display: grid; gap: 0.15rem; }
.titre-strat { margin: 0; font-size: 1rem; line-height: 1.25; }
.muted { color: var(--texte-secondaire); font-size: 0.8rem; }
.code { font-family: var(--police-mono); font-size: 0.75rem; padding: 0.1rem 0.4rem; border-radius: 4px; background: var(--surface-douce); color: var(--texte); white-space: nowrap; }
.code--strat { background: var(--couleur-accent); color: var(--couleur-sur-accent); font-weight: 700; margin-top: 0.15rem; }
.chevron { display: none; border: 0; background: none; color: var(--texte-secondaire); font: inherit; width: 1.75rem; height: 1.75rem; cursor: pointer; padding: 0; }
.chevron:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.ops { display: grid; gap: 0.5rem; }
.tuile { position: relative; display: grid; gap: 0.4rem; text-align: left; padding: 0.6rem 0.7rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: 9px; cursor: pointer; }
.tuile:hover { border-color: var(--couleur-accent); }
/* Toute la tuile ouvre le détail ; seul le code, posé au-dessus, mène à la fiche. */
.ouvrir { position: absolute; inset: 0; border: 0; background: none; border-radius: 9px; cursor: pointer; padding: 0; }
.ouvrir:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.tuile .code { position: relative; z-index: 1; text-decoration: none; }
.tuile .code:hover, .code--strat:hover { text-decoration: underline; }
.code--strat { text-decoration: none; }
.tuile-titre { display: flex; align-items: flex-start; gap: 0.5rem; }
.intitule { font-weight: 600; line-height: 1.28; min-width: 0; overflow-wrap: anywhere; }
.kr { display: grid; gap: 0.2rem; }
.kr-ligne { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; font-size: 0.78rem; }
.kr-libelle { color: var(--texte-secondaire); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kr-pct { font-size: 0.78rem; white-space: nowrap; }
.barre { display: block; }
progress { display: block; width: 100%; height: 5px; border: 0; border-radius: 3px; background: var(--bordure); accent-color: var(--couleur-accent); }
progress::-webkit-progress-bar { background: var(--bordure); border-radius: 3px; }
progress::-webkit-progress-value { background: var(--couleur-accent); border-radius: 3px; }
progress::-moz-progress-bar { background: var(--couleur-accent); border-radius: 3px; }
.pied { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.gaps { font-size: 0.8rem; white-space: nowrap; }
.sans-gap { color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); font-weight: 600; }
.vide { font-style: italic; }
.ajout { display: flex; align-items: center; justify-content: center; gap: 0.4rem; font: inherit; font-size: 0.85rem; font-weight: 600; color: var(--couleur-accent); background: color-mix(in srgb, var(--surface) 55%, transparent); border: 1.5px dashed color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); border-radius: 9px; padding: 0.45rem; cursor: pointer; }
.ajout:hover { border-color: var(--couleur-accent); }
.ajout:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.ajout :deep(.plus) { pointer-events: none; }
@media (max-width: 56.25rem) {
  .carte { grid-template-columns: minmax(0, 1fr); }
  .chevron { display: block; }
}
@media (min-width: 56.26rem) { .ops { display: grid !important; } }
</style>
