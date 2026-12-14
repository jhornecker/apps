<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IconeInfo from '~/components/socle/IconeInfo.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import { CRITICITES, type CarteTimeApi } from '~/utils/notation'

/** Légende de la carte TIME (charte des visualisations) : une ligne, cinq éléments au plus (couleurs du mode choisi, taille) ; tailles, contour, forcé, à revoir passent dans l'infobulle « i ». */
/** `echelle` : celle du dessin, pour que les bulles de taille aient la taille de celles de la carte. */
const props = defineProps<{ legende: CarteTimeApi['legende']; mode: 'criticite' | 'fin'; echelle?: number }>()
const { t, n } = useI18n()
const reste = computed(() => [
  ...props.legende.tailles.map((x) => t('notation.carte.legende.taille', { n: n(x.utilisateurs, 'entier') })),
  t('notation.carte.legende.inconnus'), t('notation.carte.legende.ecart'), t('notation.carte.legende.a_revoir'), t('notation.carte.legende.marques'),
])
const couleurs = computed(() => (props.mode === 'criticite'
  ? [...CRITICITES].reverse().map((c) => ({ cle: c, libelle: t(`code.criticite.${c}`) }))
  : props.legende.tranches.map((tr) => ({ cle: tr.code, libelle: t(`notation.carte.legende.tranche.${tr.code}`, { de: tr.de ?? '', a: tr.a ?? '' }) }))))
</script>

<template>
  <div class="legende">
    <span class="couleurs">
      <span
        v-for="c in couleurs"
        :key="c.cle"
      ><svg
        class="pt"
        viewBox="0 0 12 12"
        aria-hidden="true"
      ><circle
        cx="6"
        cy="6"
        r="6"
        :class="`t-${c.cle}`"
      /></svg>{{ c.libelle }}</span>
    </span>
    <span>{{ t('notation.carte.legende.taille_bulle') }}</span>
    <Infobulle
      :titre="t('notation.carte.legende.plus')"
      :liste="reste"
      position="haut"
    >
      <span
        class="plus"
        role="img"
        :aria-label="t('notation.carte.legende.plus')"
      >
        <IconeInfo :taille="16" />
      </span>
    </Infobulle>
  </div>
</template>

<style scoped>
.legende { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.9rem; margin-top: 0.6rem; font-size: 0.8rem; color: var(--texte-secondaire); }
.legende > span, .couleurs > span { display: inline-flex; align-items: center; gap: 0.3rem; }
.couleurs { display: inline-flex; flex-wrap: wrap; gap: 0.4rem 0.9rem; }
.pt { width: 0.75rem; height: 0.75rem; }
.t-haute, .t-proche { fill: var(--niveau-3); }
.t-moyenne { fill: var(--niveau-2); }
.t-basse, .t-lointaine { fill: var(--niveau-1); }
.t-sans_objet { fill: var(--carte-time-sans-objet); }
.plus { display: inline-flex; align-items: center; cursor: help; }
</style>
