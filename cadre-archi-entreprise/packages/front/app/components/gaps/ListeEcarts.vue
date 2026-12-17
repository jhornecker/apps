<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { lienFiche } from '~/utils/ids'
import type { GapMatrice, InitiativeColonne, MatriceGapsApi, NiveauGap } from '~/utils/matrice-gaps'

/**
 * Écarts aux enjeux, en liste (E26) : chaque écart (gap) sous son enjeu, avec ses initiatives en pastilles (identifiant, titre, priorité, niveau).
 * Un écart sans initiative est en rouge avec « + Rattacher une initiative » (réservé à l'architecte : le geste passe par la matrice, où l'on choisit l'initiative).
 * Aucun calcul ici : la liste lit la même réponse serveur que la matrice.
 */
const props = defineProps<{ matrice: MatriceGapsApi; peutLier: boolean }>()
const emit = defineEmits<{ rattacher: [gap: string] }>()
const { t, te } = useI18n()

const initiativesDe = (g: GapMatrice): { i: InitiativeColonne; niveau: NiveauGap }[] =>
  props.matrice.initiatives.flatMap((i) => { const niveau = g.cellules[i.id]; return niveau === undefined ? [] : [{ i, niveau }] })
const priorGap = (g: GapMatrice): string => (te(`code.priorite.${g.priorite}`) ? t(`code.priorite.${g.priorite}`) : g.priorite)
const priorInit = (i: InitiativeColonne): string => t(`adherences.priorite.${i.priorite}`)
const couleur = (g: GapMatrice): 'conforme' | 'attente' | 'ecart' | 'brouillon' =>
  g.couverture === 'couvert' ? 'conforme' : g.couverture === 'partiel' ? 'attente' : g.sansInitiative ? 'ecart' : 'brouillon'
</script>

<template>
  <div
    class="liste-ecarts"
    data-testid="liste-ecarts"
  >
    <section
      v-for="g in matrice.groupes"
      :key="g.enjeu?.id ?? 'sans'"
      class="groupe"
    >
      <h3>
        <template v-if="g.enjeu">
          <IdLink :id="g.enjeu.id" /> {{ g.enjeu.titre }}
        </template>
        <template v-else>
          {{ t('matrice.sans_enjeu') }}
        </template>
      </h3>
      <ul>
        <li
          v-for="gap in g.gaps"
          :key="gap.id"
          :class="{ 'sans-initiative': gap.sansInitiative }"
          :data-gap="gap.id"
        >
          <div class="ecart">
            <b>{{ gap.titre }}</b>
            <span class="meta">
              <IdLink :id="gap.id" />
              <span><span class="visuel-cache">{{ t('matrice.priorite') }}&nbsp;</span>{{ priorGap(gap) }}</span>
              <Pill
                :libelle="t(`matrice.couverture_${gap.couverture}`)"
                :couleur="couleur(gap)"
              />
            </span>
          </div>
          <div class="initiatives">
            <template v-if="gap.sansInitiative || initiativesDe(gap).length === 0">
              <span class="aucune"><span
                class="picto"
                aria-hidden="true"
              >{{ t('matrice.picto_alerte') }}</span>{{ t('matrice.liste_aucune') }}</span>
              <button
                v-if="peutLier"
                type="button"
                class="bouton"
                :data-testid="`rattacher-${gap.id}`"
                @click="emit('rattacher', gap.id)"
              >
                {{ t('matrice.liste_rattacher') }}
              </button>
            </template>
            <NuxtLink
              v-for="{ i, niveau } in initiativesDe(gap)"
              v-else
              :key="i.id"
              :to="lienFiche(i.id)"
              class="pastille"
            >
              <code>{{ i.id }}</code>
              <span class="titre">{{ i.titre }}</span>
              <span class="detail">· {{ priorInit(i) }} · {{ t(`code.lien_niveau.${niveau}`) }}</span>
            </NuxtLink>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.liste-ecarts { display: grid; gap: 0.75rem; min-width: 0; }
.groupe h3 { margin: 0; padding: 0.4rem 0.75rem; font-size: 0.9rem; background: var(--surface-douce); border-left: 3px solid var(--couleur-accent); }
ul { margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 0.4rem 1rem; align-items: center; padding: 0.55rem 0.75rem; border-bottom: 1px solid var(--bordure); }
li.sans-initiative { background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); box-shadow: inset 3px 0 0 var(--statut-ecart); }
.ecart { display: grid; gap: 0.15rem; min-width: 0; }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem 0.5rem; font-size: 0.8rem; color: var(--texte-secondaire); }
.initiatives { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; min-width: 0; }
.pastille { display: inline-flex; align-items: baseline; gap: 0.4rem; max-width: 100%; padding: 0.2rem 0.7rem; font-size: 0.82rem; color: var(--texte); text-decoration: none; border: 1px solid var(--bordure-forte); border-radius: 999px; background: var(--surface); }
.pastille:hover { background: var(--surface-douce); }
.pastille code { flex: none; font-size: 0.78rem; }
.pastille .titre { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pastille .detail { flex: none; color: var(--texte-secondaire); }
.aucune { color: var(--texte); font-weight: 600; font-size: 0.88rem; }
.aucune .picto { margin-right: 0.35rem; }
@media (max-width: 40rem) {
  li { grid-template-columns: minmax(0, 1fr); }
  .pastille { flex-wrap: wrap; border-radius: var(--rayon-petit); }
  .pastille .titre { white-space: normal; }
}
</style>
