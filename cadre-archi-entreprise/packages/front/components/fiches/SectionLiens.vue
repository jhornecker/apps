<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Colonne } from '~/components/socle/Tableau.vue'
import type { LigneLienVue, SectionVue } from '~/utils/fiches/types'

/** Une section de liens de la configuration : un tableau (ID, titre, statut, attributs du lien) dans une carte. */
const props = defineProps<{ section: SectionVue }>()
const { t, te } = useI18n()
const formater = useFormatChamp()
const { libelleStatut } = useI18nStatut()

const titre = computed(() => {
  const cle = `fiche.section.${props.section.cle}`
  return te(cle) ? t(cle) : t('fiche.section.inconnue', { type: props.section.cle })
})
const colonnes = computed<Colonne[]>(() => [
  { cle: 'id', libelle: t('fiche.champ.id') },
  { cle: 'titre', libelle: t('fiche.champ.titre') },
  { cle: 'statut', libelle: t('fiche.champ.statut'), texte: (l) => String(l['statutTexte'] ?? '') },
  ...props.section.colonnes.map((c) => ({ cle: `c_${c.cle}`, libelle: t(`fiche.champ.${c.cle}`) })),
])
const lignes = computed(() =>
  props.section.lignes.map((l: LigneLienVue) => ({
    id: l.id,
    titre: l.titre ?? t('fiche.section.introuvable'),
    statut: l.statut,
    type: l.type,
    statutTexte: l.statut && l.type ? libelleStatut(l.type, l.statut) : '',
    ...Object.fromEntries(l.champs.map((c) => [`c_${c.cle}`, formater(c)])),
  })),
)
</script>

<template>
  <Carte :titre="titre">
    <Tableau
      v-if="lignes.length > 0"
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="id"
    >
      <template #cell-id="{ valeur }">
        <IdLink :id="String(valeur)" />
      </template>
      <template
        v-for="c in section.colonnes.filter((x) => x.format === 'texte')"
        :key="c.cle"
        #[`cell-c_${c.cle}`]="{ valeur }"
      >
        <TexteAvecIds :texte="String(valeur ?? '')" />
      </template>
      <template #cell-statut="{ ligne }">
        <Pill
          v-if="ligne['statut'] && ligne['type']"
          :type="ligne['type'] as never"
          :code="String(ligne['statut'])"
        />
      </template>
    </Tableau>
    <p
      v-else
      class="aucun"
    >
      {{ t('fiche.section.aucun') }}
    </p>
  </Carte>
</template>

<style scoped>
.aucun { margin: 0; color: var(--texte-secondaire); }
</style>
