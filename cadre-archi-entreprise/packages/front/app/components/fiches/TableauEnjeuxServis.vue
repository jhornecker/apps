<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import { codeEnjeu, type LigneEnjeuServi } from '~/utils/enjeux-servis'

/** Vue « Tableau » de la branche Enjeux servis : un enjeu par ligne, son niveau, son lien (direct ou via un gap) et « Retirer » pour un lien direct. */
const props = defineProps<{ lignes: readonly LigneEnjeuServi[]; modifiable: boolean }>()
const emit = defineEmits<{ rattacher: []; retirer: [id: string] }>()
const { t } = useI18n()
const colonnes = computed(() => [
  { cle: 'code', libelle: t('enjeux.servis.colonne.id') },
  { cle: 'titre', libelle: t('enjeux.servis.colonne.titre') },
  { cle: 'niveauTexte', libelle: t('enjeux.servis.colonne.niveau') },
  { cle: 'lien', libelle: t('enjeux.servis.colonne.lien') },
])
const donnees = computed(() => props.lignes.map((l) => ({ ...l, code: codeEnjeu(l), niveauTexte: t(`enjeux.servis.niveau.${l.niveau}`) })))
</script>

<template>
  <ListeGeree
    :titre="t('enjeux.servis.titre')"
    :colonnes="colonnes"
    :lignes="donnees"
    cle-ligne="id"
    :ajout="modifiable ? { libelle: t('enjeux.servis.rattacher') } : undefined"
    :vide="{ titre: t('fiche.section.aucun') }"
    @ajouter="emit('rattacher')"
  >
    <template #cell-lien="{ ligne }">
      <span :class="['lien', ligne['lien']]">{{ t(`enjeux.servis.lien.${String(ligne['lien'])}`) }}</span>
    </template>
    <template
      v-if="modifiable"
      #gestes="{ ligne }"
    >
      <button
        v-if="ligne['lien'] === 'direct'"
        type="button"
        class="btn-lien"
        :aria-label="t('enjeux.servis.retirer', { code: String(ligne['code']) })"
        @click="emit('retirer', String(ligne['id']))"
      >
        {{ t('action.lien.retirer') }}
      </button>
      <span
        v-else
        class="calcule"
      >{{ t('enjeux.servis.lien.calcule') }}</span>
    </template>
  </ListeGeree>
</template>

<style scoped>
.lien { display: inline-block; padding: 0.05rem 0.6rem; border-radius: 999px; font-size: 0.8rem; font-weight: 700; background: var(--surface-douce); }
.lien.direct { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.calcule { color: var(--texte-secondaire); font-size: 0.85rem; }
.btn-lien { background: none; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); color: var(--couleur-accent); cursor: pointer; font: inherit; padding: 0.125rem 0.625rem; }
.btn-lien:hover { background: var(--surface-douce); }
</style>
