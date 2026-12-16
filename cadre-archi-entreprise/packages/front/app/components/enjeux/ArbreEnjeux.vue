<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import { libellePersonne, type PersonneApi } from '~/utils/personnes'
import { largeurProgression, valeurActuelle, valeurCibleFormatee, type ArbreEnjeuxApi, type EnjeuOperationnelApi, type EnjeuStrategiqueApi, type CibleResultat } from '~/utils/enjeux-okr'
import { lienFiche } from '~/utils/ids'

/**
 * Arbre des enjeux (maquette 08) : un enjeu stratégique par carte repliable, ses enjeux opérationnels dessous avec leurs résultats clés (valeur
 * actuelle, cible, progression, mode de mesure). « + » ajoute un enjeu opérationnel, « + gap » ouvre la création d'un gap depuis un résultat clé.
 * Les boutons n'apparaissent que si `peutAjouter` (le serveur décide des droits, le front ne fait que masquer). Présentation seulement.
 */
const props = defineProps<{ arbre: ArbreEnjeuxApi; peutAjouter: boolean }>()
/** Nom affiché du porteur : texte libre, ou nom de l'annuaire (repli sur l'identifiant). */
const nomPorteur = (p: PersonneApi | null): string => libellePersonne(p, props.arbre.noms)
const emit = defineEmits<{ operationnel: [EnjeuStrategiqueApi]; resultat: [CibleResultat]; rattacher: [EnjeuOperationnelApi] }>()
const { t } = useI18n()
const replies = ref<Set<string>>(new Set())
const basculer = (code: string): void => {
  const suite = new Set(replies.value)
  if (!suite.delete(code)) suite.add(code)
  replies.value = suite
}
const ouvert = (code: string): boolean => !replies.value.has(code)
</script>

<template>
  <div class="arbre">
    <section
      v-for="s in arbre.strategiques"
      :key="s.code"
      class="strat"
      :data-strategique="s.code"
    >
      <header class="entete">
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
        <span class="code code--strat">{{ s.code }}</span>
        <h2 class="titre-strat">
          {{ s.titre }}
        </h2>
        <span class="etiquette-strat">{{ t('enjeux.strategique') }}</span>
        <span class="muted">{{ t('enjeux.porteur', { porteur: nomPorteur(s.porteur), horizon: s.horizon }) }}</span>
        <span class="espace" />
        <span class="muted">{{ t('enjeux.nb_operationnels', { n: s.operationnels.length }, s.operationnels.length) }}</span>
        <BoutonPlus
          v-if="peutAjouter"
          :libelle="t('enjeux.ajouter_operationnel', { titre: s.titre })"
          @click="emit('operationnel', s)"
        />
      </header>
      <div
        v-show="ouvert(s.code)"
        :id="`ops-${s.code}`"
        class="ops"
      >
        <div
          v-for="o in s.operationnels"
          :key="o.id"
          class="op"
          :data-operationnel="o.code"
        >
          <div class="op-titre">
            <NuxtLink
              :to="lienFiche(o.id)"
              class="code"
            >
              {{ o.code }}
            </NuxtLink>
            <span class="intitule">{{ o.titre }}</span>
          </div>
          <div class="krs">
            <div class="krs-entete">
              <span class="muted">{{ t('enjeux.resultats_cles') }}</span>
              <BoutonPlus
                v-if="peutAjouter"
                :libelle="t('enjeux.ajouter_resultat', { titre: o.titre })"
                @click="emit('resultat', { enjeu: o })"
              />
            </div>
            <p
              v-if="o.resultatsCles.length === 0"
              class="muted vide"
            >
              {{ t('enjeux.aucun_resultat') }}
            </p>
            <div
              v-for="r in o.resultatsCles"
              :key="r.id"
              class="kr"
            >
              <div class="kr-ligne">
                <span class="kr-libelle">{{ r.libelle }}</span>
                <span class="kr-droite">
                  <span
                    class="mode"
                    :class="`mode--${r.mode}`"
                  >{{ t(`enjeux.mode.${r.mode}`) }}</span>
                  <button
                    v-if="peutAjouter"
                    type="button"
                    class="stylo"
                    :aria-label="t('enjeux.modifier_resultat', { libelle: r.libelle })"
                    :title="t('enjeux.modifier_resultat', { libelle: r.libelle })"
                    @click="emit('resultat', { enjeu: o, resultat: r })"
                  >
                    <span aria-hidden="true">{{ "✎" }}</span>
                  </button>
                </span>
              </div>
              <div class="kr-valeur">
                <b>{{ valeurActuelle(r) ?? t('enjeux.a_mesurer') }}</b> <span v-if="valeurCibleFormatee(r) !== null">{{ t('enjeux.cible', { cible: valeurCibleFormatee(r) }) }}</span> <span
                  v-if="r.progression !== null"
                  class="muted"
                  data-testid="progression-resultat"
                >{{ t('enjeux.progression_atteinte', { n: r.progression }) }}</span>
              </div>
              <div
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
              </div>
            </div>
          </div>
          <span class="muted">{{ nomPorteur(o.porteur) }}{{ o.horizon === null ? '' : ` · ${o.horizon}` }}</span>
          <span class="gaps">
            <template v-if="o.nbGaps > 0"><b>{{ o.nbGaps }}</b> {{ t('enjeux.nb_gaps', { n: o.nbGaps }, o.nbGaps).replace(/^\d+\s/, '') }}</template>
            <span
              v-else
              class="sans-gap"
            >{{ t('enjeux.sans_gap') }}</span>
            <button
              v-if="peutAjouter"
              type="button"
              class="gap-bouton rattacher"
              :aria-label="t('enjeux.rattacher_gap_a', { titre: o.titre })"
              @click="emit('rattacher', o)"
            >
              <b aria-hidden="true">+</b> {{ t('enjeux.rattacher_gap') }}
            </button>
          </span>
          <Pill
            type="enjeu"
            :code="o.statut"
          />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.arbre { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .arbre { grid-template-columns: minmax(0, 1fr); } }
.strat { background: var(--surface); border: 1px solid var(--bordure); border-left: 6px solid var(--couleur-accent); border-radius: var(--rayon); box-shadow: var(--ombre); overflow: hidden; }
.entete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 0.7rem; padding: 0.9rem 1.1rem; background: color-mix(in srgb, var(--couleur-accent) 12%, var(--surface)); }
.ops { display: grid; gap: 0.8rem; padding: 0.9rem 1rem 1rem; background: var(--surface-douce); }
@media (max-width: 56.25rem) { .ops { grid-template-columns: minmax(0, 1fr); } }
.titre-strat { margin: 0; font-size: 1.1rem; }
.espace { flex: 1; }
.muted { color: var(--texte-secondaire); font-size: 0.85rem; }
.chevron { border: 0; background: none; color: var(--texte-secondaire); font: inherit; width: 1.5rem; height: 1.5rem; cursor: pointer; padding: 0; }
.chevron:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.code { font-family: var(--police-mono); font-size: 0.78rem; padding: 0.1rem 0.4rem; border-radius: 4px; background: var(--surface-douce); color: var(--texte); text-decoration: none; white-space: nowrap; }
.code--strat { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.etiquette-strat { font-size: 0.72rem; color: var(--couleur-accent); border: 1px solid var(--couleur-accent); border-radius: 999px; padding: 0.05rem 0.5rem; }
.op { display: grid; grid-template-columns: minmax(0, 1fr) auto auto auto; grid-template-areas: 'titre porteur gaps statut' 'krs krs krs krs'; align-items: center; gap: 1rem 1.5rem; padding: 1.1rem 1.4rem 1.2rem 1.4rem; background: var(--surface); border: 1px solid var(--bordure); border-left: 4px solid color-mix(in srgb, var(--couleur-accent) 45%, var(--bordure)); border-radius: calc(var(--rayon) - 2px); }
.op-titre { grid-area: titre; }
.op > .muted { grid-area: porteur; }
.op > .gaps { grid-area: gaps; }
.op > .pill, .op > :last-child { grid-area: statut; }
.krs { grid-area: krs; }
.op-titre { display: flex; align-items: center; gap: 0.6rem; min-width: 0; }
.intitule { font-weight: 600; }
.krs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: 1rem 1.5rem; min-width: 0; padding-top: 0.9rem; border-top: 1px dashed var(--bordure); }
.kr { background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: 6px; padding: 0.55rem 0.7rem 0.65rem; }
.krs-entete { grid-column: 1 / -1; }
.kr-ligne { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.kr-libelle { font-size: 0.8rem; color: var(--texte-secondaire); }
.kr-droite { display: inline-flex; align-items: center; gap: 0.5rem; }
.kr-valeur b { font-size: 1.05rem; }
.kr-valeur span { color: var(--texte-secondaire); font-size: 0.8rem; }
.mode { font-size: 0.68rem; border: 1px solid; border-radius: 4px; padding: 0 0.4rem; white-space: nowrap; }
.mode--calcule { color: var(--couleur-accent); border-color: var(--couleur-accent); background: var(--surface-douce); }
.mode--saisi { color: var(--texte-secondaire); border-color: var(--bordure); }
.mode--jalon { color: var(--origine-2); border-color: var(--origine-2); }
.gap-bouton { font: inherit; font-size: 0.75rem; display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.02rem 0.55rem 0.02rem 0.35rem; border: 1px solid var(--couleur-accent); border-radius: 999px; background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.gap-bouton b { font-size: 0.95rem; line-height: 1; }
.gap-bouton:hover { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.gap-bouton:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.barre { margin-top: 0.3rem; }
progress { display: block; width: 100%; height: 5px; border: 0; border-radius: 3px; background: var(--bordure); accent-color: var(--couleur-accent); }
progress::-webkit-progress-bar { background: var(--bordure); border-radius: 3px; }
progress::-webkit-progress-value { background: var(--couleur-accent); border-radius: 3px; }
progress::-moz-progress-bar { background: var(--couleur-accent); border-radius: 3px; }
.gaps { font-size: 0.9rem; display: inline-flex; align-items: baseline; gap: 0.3rem; white-space: nowrap; }
.gaps .rattacher { grid-area: auto; }
.krs-entete { display: flex; align-items: center; justify-content: flex-start; gap: 0.6rem; }
.vide { font-style: italic; }
.stylo { border: 1px solid var(--bordure); background: var(--surface); color: var(--texte-secondaire); border-radius: 6px; width: 1.6rem; height: 1.6rem; cursor: pointer; font-size: 0.85rem; padding: 0; }
.stylo:hover { color: var(--couleur-accent); border-color: var(--couleur-accent); }
.stylo:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.rattacher { white-space: nowrap; }
.sans-gap { color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); font-weight: 600; font-size: 0.85rem; }
@media (max-width: 62rem) { .op { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'titre statut' 'porteur gaps' 'krs krs'; padding-left: 1.1rem; } }
</style>
