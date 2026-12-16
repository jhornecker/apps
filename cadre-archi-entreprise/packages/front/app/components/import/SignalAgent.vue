<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import IdLink from '~/components/socle/IdLink.vue'
import type { ObjetImporteApi, SignalApi } from '~/utils/import'

/**
 * Signaux de l'agent d'un objet proposé : doublon, contradiction, lien supposé (pastilles aux couleurs de statut), puis les
 * erreurs de cellules et les doublons calculés par le serveur. Le détail d'un signal vient d'un modèle lisant un document :
 * c'est une donnée, rendue par interpolation (échappée), jamais en HTML.
 */
const props = defineProps<{ objet: ObjetImporteApi }>()
const { t, te } = useI18n()
const couleur = (s: SignalApi): 'attente' | 'ecart' | 'brouillon' => {
  if (s.nature === 'contradiction') return 'ecart'
  if (s.nature === 'doublon') return 'attente'
  return 'brouillon'
}
const lien = (code: string): string => (te(`import.lien.${code}`) ? t(`import.lien.${code}`) : code)
</script>

<template>
  <div class="signaux">
    <span
      v-for="(s, i) in props.objet.signaux"
      :key="`s${i}`"
      class="signal"
    >
      <Pill
        :libelle="t(`import.signal.${s.nature}`)"
        :couleur="couleur(s)"
      />
      <span v-if="s.nature === 'lien_suppose'">{{ lien(s.detail) }}</span>
      <span v-else-if="s.avec.length > 0">{{ t(s.nature === 'doublon' ? 'import.signal.proche_de' : 'import.signal.avec') }}</span>
      <IdLink
        v-for="id in s.avec"
        :id="id"
        :key="id"
      />
      <span
        v-if="s.nature !== 'lien_suppose' && s.detail"
        class="detail"
      >{{ s.detail }}</span>
    </span>
    <span
      v-for="(e, i) in props.objet.erreurs"
      :key="`e${i}`"
      class="signal"
    >
      <Pill
        :libelle="t('import.signal.erreur')"
        couleur="ecart"
      />
      <span>{{ e.colonne }} : {{ t(`import.erreur.${e.code}`) }}</span>
    </span>
    <span
      v-for="(a, i) in props.objet.avertissements"
      :key="`a${i}`"
      class="signal"
    >
      <Pill
        :libelle="t('import.signal.avertissement')"
        couleur="attente"
      />
      <span>{{ a.colonne }} : {{ t(`import.avertissement.${a.code}`) }}</span>
    </span>
    <span
      v-for="(d, i) in props.objet.doublons"
      :key="`d${i}`"
      class="signal"
    >
      <Pill
        :libelle="t('import.signal.doublon')"
        couleur="attente"
      />
      <span>{{ t(`import.doublon.${d.nature}`) }}</span>
      <IdLink :id="d.avec" />
    </span>
    <span
      v-if="props.objet.signaux.length === 0 && props.objet.erreurs.length === 0 && props.objet.doublons.length === 0 && props.objet.avertissements.length === 0"
      class="aucun"
      aria-hidden="true"
    >—</span>
  </div>
</template>

<style scoped>
.signaux { display: grid; gap: 0.35rem; }
@media (max-width: 56.25rem) { .signaux { grid-template-columns: minmax(0, 1fr); } }
.signal { display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: baseline; }
.detail { color: var(--texte-secondaire); font-size: 0.8125rem; overflow-wrap: anywhere; }
.aucun { color: var(--texte-secondaire); }
</style>
