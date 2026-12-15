<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { BandeLectureApi } from '~/utils/roadmap'

/**
 * Tableau équivalent des vues Simple et Détaillée (UX-E12-L2) : même contenu que la piste, lisible au clavier et par un lecteur d'écran, dans un
 * `details`. Initiative, portefeuille ou priorité, début, fin, situation, lots. Aucune donnée en plus de celles du serveur.
 */
const props = defineProps<{ bandes: readonly BandeLectureApi[]; libellePortefeuille: (code: string) => string; libelleTrimestre: (t: string) => string }>()
const { t } = useI18n()
const colonnes = computed<Colonne[]>(() => [
  { cle: 'initiative', libelle: t('roadmap.tableau.initiative'), entete: true, tri: false, filtre: false },
  { cle: 'groupe', libelle: props.bandes[0]?.genre === 'priorite' ? t('roadmap.tableau.priorite') : t('roadmap.tableau.portefeuille'), tri: false, filtre: false },
  { cle: 'debut', libelle: t('roadmap.tableau.debut'), tri: false, filtre: false },
  { cle: 'fin', libelle: t('roadmap.tableau.fin'), tri: false, filtre: false },
  { cle: 'situation', libelle: t('roadmap.tableau.situation'), tri: false, filtre: false },
  { cle: 'lots', libelle: t('roadmap.tableau.lots'), tri: false, filtre: false },
])
const lignes = computed(() => props.bandes.flatMap((b) => b.lignes.map((l) => ({
  initiative: l.initiative,
  titre: l.titre,
  groupe: b.genre === 'priorite' ? t(`roadmap.priorite.${l.priorite}`) : l.portefeuille === null ? t('roadmap.sans_portefeuille') : props.libellePortefeuille(l.portefeuille),
  debut: props.libelleTrimestre(l.debut),
  fin: props.libelleTrimestre(l.fin),
  situation: l.situation === null ? '' : t(`situation_exercice.situation.${l.situation}`),
  lots: l.lots.length === 0 ? t('roadmap.tableau.aucun_lot') : l.lots.map((x) => `${x.lot} ${x.titre} (${props.libelleTrimestre(x.debut)} → ${props.libelleTrimestre(x.fin)}${x.equipe === null ? '' : `, ${x.equipe}`})`).join(' ; '),
}))))
</script>

<template>
  <details
    v-if="lignes.length > 0"
    class="tableau-roadmap"
    data-testid="tableau-roadmap"
  >
    <summary>{{ t('roadmap.tableau.titre') }}</summary>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="initiative"
      lisible
      deborde
    >
      <template #cell-initiative="{ ligne }">
        <IdLink
          :id="String(ligne['initiative'])"
          :titre="String(ligne['titre'])"
          en-ligne
        />
      </template>
    </Tableau>
  </details>
</template>

<style scoped>
summary { cursor: pointer; color: var(--texte-secondaire); font-size: 0.875rem; margin-bottom: 0.5rem; }
</style>
