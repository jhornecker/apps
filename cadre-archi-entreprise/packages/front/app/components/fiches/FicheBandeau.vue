<script setup lang="ts">
import { useTitresObjets } from '~/composables/useTitresObjets'
import { titreLisible } from '~/utils/dates'
import { decouperIds } from '~/utils/ids'
import { useI18n } from 'vue-i18n'
import { computed, onMounted, ref, watch } from 'vue'
import { useApiNotation } from '~/api/notation'
import type { FicheVue } from '~/utils/fiches/types'
import PastilleChamp from './PastilleChamp.vue'
import PastilleOrigine from '~/components/socle/PastilleOrigine.vue'

/** Bandeau de fiche : type, ID, statut et pastilles décrites par la configuration du type. */
const props = defineProps<{ fiche: FicheVue; /** Initiative (UX-E20) : le titre s'affiche à côté de l'identifiant, sur la même ligne que le statut et les pastilles. */ avecTitre?: boolean; /** Pendant la modification de la fiche, les pastilles sont de simples pastilles : un changement relu serait écrasé à l'enregistrement. */ figee?: boolean }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const formater = useFormatChamp()
const { libelleStatut } = useI18nStatut()
const { parametrage, charger: chargerParametrage } = useParametrage()
onMounted(() => { void chargerParametrage() })
/** Origine d'une initiative : sa pastille est colorée par le rang de l'origine dans le paramétrage. */
const origine = computed(() => (props.fiche.type === 'initiative' && typeof props.fiche.brut['origine'] === 'string' ? props.fiche.brut['origine'] : null))
/** Capacité hors zone sans parent (statut fourni par le serveur) : la pastille « Orpheline » la signale. */
/** Application : le TIME décidé diffère de celui que donnent les notes (le serveur le dit) ; la pastille TIME porte alors « · écart ». */
const ecartTime = ref(false)
const lireEcart = async (): Promise<void> => {
  if (props.fiche.type !== 'application') return
  try {
    ecartTime.value = (await useApiNotation().lireSyntheseNotation({ id: props.fiche.id })).notation.time.ecart
  } catch {
    ecartTime.value = false
  }
}
onMounted(lireEcart)
watch(() => [props.fiche.id, props.fiche.empreinte], () => void lireEcart())
const libelleBandeau = (c: FicheVue['bandeau'][number]): string => {
  const base = c.format === 'note10' ? t('fiche.bandeau_champ', { champ: t(`fiche.champ.${c.cle}`), valeur: formater(c) }) : formater(c)
  return c.cle === 'time' && ecartTime.value ? `${base} ${t('adequation.symbole.point_median')} ${t('adequation.synthese.ecart_time')}` : base
}
/** Décision de porte proposée et pas encore rendue (UX-E21) : la pastille dit « À trancher », le menu de statut revient une fois la décision rendue. */
const aTrancher = computed(() => props.fiche.type === 'decision' && props.fiche.brut['typeDecision'] === 'porte' && (props.fiche.statut === 'brouillon' || props.fiche.statut === 'soumise') && props.figee !== true)
/** Application (écart 7) : les étiquettes de l'en-tête sont en lecture seule, elles se modifient dans les informations de la fiche ; chacune rappelle sa catégorie. */
/** Règle « on garde les codes mais avec leur libellé » : un code cité dans un titre généré (« Porte A · Opportunité · INI-001 ») est suivi du titre de l'objet cité. */
const titresCites = useTitresObjets()
const idsDuTitre = computed(() => decouperIds(props.fiche.titre).filter((m) => m.id && m.texte !== props.fiche.id).map((m) => m.texte))
watch(idsDuTitre, (ids) => { void titresCites.charger(ids) }, { immediate: true })
const titreAvecLibelles = computed(() => decouperIds(titreLisible(props.fiche.titre)).map((m) => (m.id && m.texte !== props.fiche.id && titresCites.titre(m.texte) !== m.texte ? `${m.texte} ${titresCites.titre(m.texte)}` : m.texte)).join(''))
const etiquettesLecture = computed(() => props.fiche.type === 'application')
const etiquette = (c: FicheVue['bandeau'][number]): string => `${t(`fiche.champ.${c.cle}`)} : ${libelleBandeau(c)}`
const orpheline = computed(() => props.fiche.type === 'capacite' && props.fiche.hierarchie?.orpheline === true)
</script>

<template>
  <div
    class="bandeau"
    :class="{ 'sur-une-ligne': fiche.type === 'decision' && fiche.brut['arbitrage'] != null }"
  >
    <span
      class="type"
    >{{ t(`fiche.type.${fiche.type}`) }}</span>
    <IdLink
      :id="fiche.id"
      seul
    />
    <h1
      v-if="avecTitre === true"
      class="titre"
      :title="fiche.titre"
    >
      {{ titreAvecLibelles }}
    </h1>
    <Pill
      v-if="aTrancher"
      couleur="attente"
      :libelle="t('revue.decision.a_trancher')"
    />
    <Pill
      v-else-if="etiquettesLecture"
      :type="fiche.type"
      :code="fiche.statut"
      :libelle="`${t('fiche.champ.cycle_vie')} : ${libelleStatut(fiche.type, fiche.statut)}`"
      data-test="etiquette-cycle-vie"
    />
    <MenuStatut
      v-else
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
    <template v-if="etiquettesLecture">
      <Pill
        v-for="c in fiche.bandeau"
        :key="c.cle"
        couleur="brouillon"
        :libelle="etiquette(c)"
        :data-test="`etiquette-${c.cle}`"
      />
    </template>
    <PastilleChamp
      v-for="c in etiquettesLecture ? [] : fiche.bandeau.filter((x) => !(fiche.type === 'initiative' || fiche.type === 'decision') || x.format !== 'note10')"
      :key="c.cle"
      :type="fiche.type"
      :objet="fiche.brut"
      :modifiable="figee ? [] : fiche.modifiable"
      :empreinte="fiche.empreinte"
      :cle="c.cle"
      :code="c.code"
      :libelle="libelleBandeau(c)"
      @change="emit('change')"
    />
  </div>
</template>

<style scoped>
.bandeau { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.titre { margin: 0; font-size: 1.35rem; }
.sur-une-ligne { flex-wrap: nowrap; }
.sur-une-ligne .titre { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.type { color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
