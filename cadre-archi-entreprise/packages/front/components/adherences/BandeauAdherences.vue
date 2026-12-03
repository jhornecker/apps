<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MatriceAdherencesApi } from '~/utils/adherences'

/** Carte « Lecture » : le bandeau calculé par le serveur (jamais par le front) et la légende des symboles. */
defineProps<{ bandeau: MatriceAdherencesApi['bandeau'] }>()
const { t } = useI18n()
</script>

<template>
  <Carte :titre="t('adherences.lecture')">
    <ul
      class="bandeau"
    >
      <li>
        <Pill
          :libelle="t('adherences.lecture_non_qualifiees', { n: bandeau.nonQualifiees })"
          :couleur="bandeau.nonQualifiees > 0 ? 'attente' : 'conforme'"
        />
      </li>
      <li>
        <Pill
          :libelle="t('adherences.lecture_non_tenues', { n: bandeau.dependancesNonTenues })"
          :couleur="bandeau.dependancesNonTenues > 0 ? 'ecart' : 'conforme'"
        />
      </li>
      <li>
        <Pill
          :libelle="t('adherences.lecture_conflits', { n: bandeau.conflitsOuverts })"
          :couleur="bandeau.conflitsOuverts > 0 ? 'ecart' : 'conforme'"
        />
      </li>
    </ul>
    <h3>{{ t('adherences.lecture_plus_adherentes') }}</h3>
    <ol
      v-if="bandeau.plusAdherentes.length > 0"
      class="classement"
    >
      <li
        v-for="p in bandeau.plusAdherentes"
        :key="p.id"
      >
        <IdLink
          :id="p.id"
          :titre="p.titre"
        /> <span class="score">{{ t('adherences.score', { n: p.score }) }}</span>
      </li>
    </ol>
    <p
      v-else
      class="aucune"
    >
      {{ t('adherences.lecture_aucune') }}
    </p>
    <h3>{{ t('adherences.legende') }}</h3>
    <ul
      class="legende"
    >
      <li><span class="fleche pleine">{{ t('adherences.fleche') }}</span> {{ t('adherences.legende_fleche_pleine') }}</li>
      <li><span class="pastille-conflit" /> {{ t('adherences.legende_conflit_priorite') }}</li>
      <li><span class="fleche pointillee">{{ t('adherences.fleche_souhaitable') }}</span> {{ t('adherences.legende_fleche_pointillee') }}</li>
      <li><span class="echelle n1" /><span class="echelle n2" /><span class="echelle n3" /> {{ t('adherences.legende_proposee') }}</li>
      <li><span class="point s-conflit_ouvert" /> {{ t('adherences.legende_conflit') }}</li>
      <li><span class="point s-doublon" /> {{ t('adherences.legende_doublon') }}</li>
      <li><span class="point s-voisinage" /> {{ t('adherences.legende_voisinage') }}</li>
      <li><span class="carre" /> {{ t('adherences.legende_non_tenue') }}</li>
    </ul>
  </Carte>
</template>

<style scoped>
.bandeau, .legende, .classement { list-style: none; margin: 0 0 0.75rem; padding: 0; display: grid; gap: 0.4rem; }
.bandeau { gap: 0.5rem; }
h3:first-of-type { margin-top: 1.2rem; }
.classement li { padding: 0.3rem 0; border-bottom: 1px solid var(--bordure); }
.classement { list-style: decimal; padding-left: 1.2rem; }
h3 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--texte-secondaire); margin: 0.9rem 0 0.4rem; }
.score { color: var(--texte-secondaire); font-size: 0.85rem; }
.aucune { color: var(--texte-secondaire); margin: 0; }
.legende { font-size: 0.85rem; color: var(--texte-secondaire); }
.fleche { font-size: 1rem; }
.fleche.pleine { font-weight: 800; color: var(--couleur-accent); }
.fleche.pointillee { opacity: 0.75; }
.point { display: inline-flex; align-items: center; justify-content: center; width: 1.2rem; height: 1.2rem; border-radius: 50%; font-size: 0.65rem; font-weight: 700; border: 2px solid transparent; box-sizing: border-box; vertical-align: middle; color: var(--couleur-sur-statut); }
.echelle { display: inline-block; width: 1.2rem; height: 1.2rem; margin-right: 0.15rem; vertical-align: middle; border-radius: 4px; }
.n1 { background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); border: 1px solid var(--bordure); }
.n2 { background: color-mix(in srgb, var(--couleur-accent) 42%, var(--surface)); }
.n3 { background: var(--couleur-accent); }
.s-conflit_ouvert { background: var(--statut-ecart); }
.s-doublon { background: var(--statut-derogation); }
.s-voisinage { background: transparent; border-color: var(--statut-brouillon); }
.carre { display: inline-block; width: 1.2rem; height: 1.2rem; vertical-align: middle; background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); border: 1px solid var(--bordure); }
.pastille-conflit { display: inline-block; width: 1rem; height: 0.8rem; border-radius: 3px; background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 30%, var(--bordure)); vertical-align: middle; }
</style>
