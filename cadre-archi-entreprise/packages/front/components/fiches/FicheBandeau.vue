<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, onMounted } from 'vue'
import { estOrphelineBrute } from '~/utils/capacites'
import type { FicheVue } from '~/utils/fiches/types'
import PastilleChamp from './PastilleChamp.vue'
import PastilleOrigine from '~/components/socle/PastilleOrigine.vue'
import EnteteChiffrage from './EnteteChiffrage.vue'

/** Bandeau de fiche : type, ID, statut et pastilles décrites par la configuration du type. */
const props = defineProps<{ fiche: FicheVue; /** Pendant la modification de la fiche, les pastilles sont de simples pastilles : un changement relu serait écrasé à l'enregistrement. */ figee?: boolean }>()
const emit = defineEmits<{ change: []; ouvrir: [onglet: string] }>()
const { t } = useI18n()
const formater = useFormatChamp()
const { parametrage, charger: chargerParametrage } = useParametrage()
onMounted(() => { void chargerParametrage() })
/** Origine d'une initiative : sa pastille est colorée par le rang de l'origine dans le paramétrage. */
const origine = computed(() => (props.fiche.type === 'initiative' && typeof props.fiche.brut['origine'] === 'string' ? props.fiche.brut['origine'] : null))
/** Capacité hors zone sans parent : la pastille « Orpheline » la signale. */
const orpheline = computed(() => props.fiche.type === 'capacite' && estOrphelineBrute(props.fiche.brut))
</script>

<template>
  <div class="bandeau">
    <span class="type">{{ t(`fiche.type.${fiche.type}`) }}</span>
    <IdLink :id="fiche.id" />
    <MenuStatut
      :id="fiche.id"
      :type="fiche.type"
      :statut="fiche.statut"
      :atteignables="figee ? [] : fiche.statutsAtteignables"
      :empreinte="fiche.empreinte"
      @change="emit('change')"
    />
    <Pill
      v-if="orpheline"
      :libelle="t('capacites.orphelines.pastille')"
      couleur="attente"
      data-test="pastille-orpheline"
    />
    <PastilleOrigine
      v-if="origine"
      :code="origine"
      :origines="parametrage.origines"
      data-test="pastille-origine"
    />
    <PastilleChamp
      v-for="c in fiche.bandeau"
      :key="c.cle"
      :type="fiche.type"
      :objet="fiche.brut"
      :modifiable="figee ? [] : fiche.modifiable"
      :empreinte="fiche.empreinte"
      :cle="c.cle"
      :code="c.code"
      :libelle="c.format === 'note10' ? t('fiche.bandeau_champ', { champ: t(`fiche.champ.${c.cle}`), valeur: formater(c) }) : formater(c)"
      @change="emit('change')"
    />
    <EnteteChiffrage
      v-if="fiche.type === 'initiative'"
      :id="fiche.id"
      :version="fiche.empreinte"
      @ouvrir="emit('ouvrir', $event)"
    />
  </div>
</template>

<style scoped>
.bandeau { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.type { color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
