<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { InfobulleTrimestreApi } from '~/utils/roadmap-campagne'

/**
 * Infobulle d'un trimestre, commune aux vues Budget et Capacitaire (UX-E04-L6, R4) : on affiche ce que le serveur rend, dans son ordre (groupes par portefeuille, puis le global :
 * run induit, accompagnement, pools). Aucune somme, aucun tri, aucun filtre. Deux colonnes (libellé, valeur), chiffres tabulaires.
 */
const props = withDefaults(defineProps<{
  libelle: string; infobulle: InfobulleTrimestreApi; formater: (valeur: number) => string; nom: (code: string | null) => string; unite: 'budget' | 'etp'
  /** UX-E04-F18 : chaque initiative est un bouton qui ouvre sa fiche (`ouvrir`), sans quitter la Roadmap. */
  ouvrable?: boolean
}>(), { ouvrable: false })
const emit = defineEmits<{ ouvrir: [id: string] }>()
const { t } = useI18n()
/** Écart = total − référence (audit L11, M4) : positif, le trimestre dépasse son repère ou sa capacité. */
const audela = (v: number): boolean => v > 0
const globalLibelle = (cle: string, code: string | null): string => (cle === 'transverse' ? t('budget.roadmap.infobulle.pool', { code: code ?? '' }) : t(`budget.roadmap.infobulle.${cle}`))
const reference = (): string => t(props.unite === 'budget' ? 'budget.roadmap.infobulle.repere' : 'budget.roadmap.infobulle.capacite', { valeur: props.formater(props.infobulle.reference ?? 0) })
</script>

<template>
  <div
    class="infobulle-trimestre"
    data-testid="infobulle-trimestre"
  >
    <div class="ligne entete">
      <strong>{{ libelle }} · {{ formater(infobulle.total) }}</strong>
      <span
        v-if="infobulle.reference !== null && infobulle.ecart !== null"
        class="ref"
      >{{ reference() }} · {{ t('budget.roadmap.ecart') }} <span :class="{ audela: audela(infobulle.ecart) }">{{ formater(infobulle.ecart) }}</span></span>
    </div>
    <div
      v-if="infobulle.projete !== null"
      class="ligne discret"
      data-projete
    >
      <span>{{ t('budget.roadmap.infobulle.dont_projete') }}</span>
      <span class="valeur">{{ formater(infobulle.projete) }}</span>
    </div>
    <template
      v-for="g in infobulle.groupes"
      :key="g.portefeuille ?? '_'"
    >
      <div
        class="ligne groupe"
        data-groupe
      >
        <span class="nom"><span :class="['pastille', `teinte-${String(g.teinte)}`]" /><strong>{{ nom(g.portefeuille) }}</strong></span>
        <span class="valeur">{{ formater(g.valeur) }}</span>
      </div>
      <div
        v-for="l in g.lignes"
        :key="l.initiative"
        class="ligne detail"
      >
        <span class="nom"><button
          v-if="ouvrable"
          type="button"
          class="ini"
          :data-fiche="l.initiative"
          @click="emit('ouvrir', l.initiative)"
        ><b>{{ l.initiative }}</b> {{ l.titre }}</button><IdLink
          v-else
          :id="l.initiative"
          :titre="l.titre"
          en-ligne
        /><em v-if="l.reliquat"> · {{ t('budget.roadmap.infobulle.reliquat') }}</em><em v-if="l.projetee"> · {{ t('budget.roadmap.infobulle.projetee') }}</em></span>
        <span class="valeur">{{ formater(l.valeur) }}</span>
      </div>
    </template>
    <hr v-if="infobulle.groupes.length > 0 && infobulle.global.length > 0">
    <template
      v-for="x in infobulle.global"
      :key="`${x.cle}-${x.code ?? ''}`"
    >
      <div
        class="ligne"
        :class="x.compte ? 'groupe' : 'discret'"
        :data-global="x.cle"
      >
        <span class="nom"><strong v-if="x.compte">{{ globalLibelle(x.cle, x.code) }}</strong><template v-else>{{ globalLibelle(x.cle, x.code) }}</template></span>
        <span class="valeur">{{ formater(x.valeur) }}<template v-if="x.capacite !== null"> / {{ formater(x.capacite) }}</template></span>
      </div>
      <div
        v-for="l in x.lignes"
        :key="l.initiative"
        class="ligne detail"
      >
        <span class="nom"><IdLink
          :id="l.initiative"
          :titre="l.titre"
          en-ligne
        /><span v-if="l.nature !== null"> · {{ t(`budget.run_nature.${l.nature}`) }}</span></span>
        <span class="valeur">{{ formater(l.valeur) }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.infobulle-trimestre { display: grid; gap: 0.2rem; max-width: 26rem; font-size: 0.875rem; color: var(--texte); font-variant-numeric: tabular-nums; }
@media (max-width: 56.25rem) { .infobulle-trimestre { grid-template-columns: minmax(0, 1fr); } }
.ligne { display: grid; grid-template-columns: 1fr auto; gap: 0.75rem; align-items: baseline; }
.entete { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.1rem 0.75rem; margin-bottom: 0.2rem; }
.ref { font-size: 0.8125rem; }
.audela { color: var(--texte-ecart); font-weight: 600; }
.valeur { text-align: right; }
.detail { padding-left: 1.2rem; }
.discret { color: var(--texte-secondaire); font-size: 0.8125rem; }
.nom { min-width: 0; }
.groupe .nom { display: inline-flex; align-items: baseline; gap: 0.4rem; }
.pastille { flex: none; width: 0.65rem; height: 0.65rem; border-radius: 50%; background: var(--graphe-run); align-self: center; }
.pastille.teinte-0 { background: var(--portefeuille-0); }
.pastille.teinte-1 { background: var(--portefeuille-1); }
.pastille.teinte-2 { background: var(--portefeuille-2); }
.pastille.teinte-3 { background: var(--portefeuille-3); }
.pastille.teinte-4 { background: var(--portefeuille-4); }
.pastille.teinte-5 { background: var(--portefeuille-5); }
.pastille.teinte-6 { background: var(--portefeuille-6); }
.ini { all: unset; cursor: pointer; border-radius: var(--rayon-petit); padding: 0 0.2rem; }
.ini:hover, .ini:focus-visible { background: var(--surface-douce); outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
em { color: var(--texte-secondaire); }
hr { width: 100%; margin: 0.25rem 0; border: 0; border-top: 1px solid var(--bordure); }
</style>
