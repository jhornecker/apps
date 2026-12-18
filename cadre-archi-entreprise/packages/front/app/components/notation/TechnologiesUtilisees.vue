<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import AjoutTechnologie from '~/components/notation/AjoutTechnologie.vue'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import type { AdequationTechniqueApi } from '~/api/adequation.types'
import type { Geste, OngletNotationApi, TechnologieUtilisee } from '~/utils/notation'

/**
 * Technologies utilisées par l'application (lien `utilise`, maquette 06) et le critère « fin de support » qui s'en déduit, calculé par le serveur.
 * Chaque puce mène à la fiche de la technologie. Ajouter et retirer écrivent tout de suite (`gererLien`), hors du brouillon : la fiche se relit ensuite.
 */
const props = defineProps<{ application: string; technologies: readonly TechnologieUtilisee[]; ajoutables: OngletNotationApi['ajoutables']; apercu: AdequationTechniqueApi['apercu']; finDeSupport: AdequationTechniqueApi['finDeSupport']; geste: Geste }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiObjets()
const { envoi, erreur, executer } = useEnvoi()
const ajout = ref(false)

const finTexte = (tec: TechnologieUtilisee): string => {
  const v = tec.versions.find((x) => x.atteinte || x.fin !== null)
  if (v === undefined) return t('notation.fin.non_positionnee')
  if (v.fin === null) return t('notation.fin.atteinte')
  return t('notation.fin.fin_le', { mois: date(v.fin, 'mois') })
}
const nom = (tec: TechnologieUtilisee): string => [tec.titre, ...tec.versions.map((v) => v.cycle)].join(t('notation.symbole.espace'))
const alerte = (tec: TechnologieUtilisee): boolean => tec.niveau === 'hors_support' || tec.niveau === 'moins_de_2_ans'

/** Fin retenue, nommée par le serveur (« Node.js 22 ») : le front ne découpe aucune référence. */
const fin = computed(() => {
  const f = props.finDeSupport
  if (f === null) return null
  const ref = f.objet ?? t('notation.revue.signal.objet_application')
  const note = props.apercu.proposition.comptes.find((c) => c.critere === 'fin_support')?.valeur ?? null
  const niveau = t(`notation.niveau.fin_support.${f.niveau}`)
  return f.le === null ? t('notation.fin.calcul_sans_date', { niveau, ref }) : t('notation.fin.calcul', { niveau, ref, le: date(f.le, 'mois'), note: note ?? '' })
})

const retirer = async (tec: TechnologieUtilisee): Promise<void> => {
  if (await executer(() => api.gererLien({ id: props.application, action: 'retirer', lien: { type: 'utilise', cible: tec.technologie } }))) emit('change')
}
</script>

<template>
  <div class="technos">
    <ul
      class="puces"
      :aria-label="t('notation.technologies.etiquette')"
    >
      <li
        v-for="tec in technologies"
        :key="tec.technologie"
        class="techno"
        :class="{ alerte: alerte(tec) }"
      >
        <IdLink
          :id="tec.technologie"
          :titre="nom(tec)"
          en-ligne
        />
        <small>{{ finTexte(tec) }}</small>
        <button
          v-if="geste.permis"
          type="button"
          :aria-label="t('notation.technologies.retirer', { nom: nom(tec) })"
          :disabled="envoi"
          @click="retirer(tec)"
        >
          {{ t('notation.technologies.croix') }}
        </button>
      </li>
      <li v-if="technologies.length === 0">
        <span class="vide">{{ t('notation.technologies.aucune') }}</span>
      </li>
      <li v-if="geste.permis">
        <button
          type="button"
          class="ajout"
          @click="ajout = true"
        >
          {{ t('notation.technologies.ajouter') }}
        </button>
      </li>
    </ul>
    <MessageErreur :message="erreur" />
    <div class="calcul">
      <PastilleEtatChamp etat="calcule" />
      <span>{{ fin ?? t('notation.fin.aucune') }}</span>
    </div>
    <AjoutTechnologie
      v-if="ajout"
      :application="application"
      :deja="technologies.map((x) => x.technologie)"
      :ajoutables="ajoutables"
      @ferme="ajout = false"
      @ajoute="ajout = false; emit('change')"
    />
  </div>
</template>

<style scoped>
.technos { display: grid; gap: 0.45rem; }
@media (max-width: 56.25rem) { .technos { grid-template-columns: minmax(0, 1fr); } }
.puces { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; margin: 0; padding: 0; list-style: none; }
.techno { display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.18rem 0.3rem 0.18rem 0.65rem; font-size: 0.82rem; border: 1px solid var(--bordure-forte); border-radius: 99px; background: var(--surface); }
.techno small { color: var(--texte-secondaire); }
.techno.alerte { border-color: color-mix(in srgb, var(--statut-ecart) 40%, var(--surface)); background: color-mix(in srgb, var(--statut-ecart) 6%, var(--surface)); }
.techno.alerte small { color: var(--texte-ecart); font-weight: 600; }
.techno button { padding: 0 0.2rem; font-size: 0.9rem; color: var(--texte-secondaire); background: none; border: 0; cursor: pointer; }
.ajout { font: inherit; padding: 0.2rem 0.75rem; font-size: 0.82rem; color: var(--texte-secondaire); background: var(--surface); border: 1px dashed var(--bordure-forte); border-radius: 99px; cursor: pointer; }
.vide { color: var(--texte-secondaire); font-size: 0.82rem; }
.calcul { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.35rem 0.6rem; font-size: 0.82rem; background: var(--fond); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
</style>
