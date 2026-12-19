<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PisteTrimestres, { type BandePiste } from '~/components/roadmap/PisteTrimestres.vue'
import BlocCampagne from '~/components/budget/roadmap/BlocCampagne.vue'
import InfoCalcul from '~/components/socle/InfoCalcul.vue'
import LegendeBarres from '~/components/socle/LegendeBarres.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useModeEdition } from '~/composables/useModeEdition'
import { teintePortefeuille } from '~/utils/roadmap'
import { trimestreCible, type BandeCampagneApi, type BlocCampagneApi, type RoadmapCampagneApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Roadmap de campagne, vue Simplifiée (F09, UX-E04-F18) : une bande par portefeuille de la campagne (ceux de la période ; tous dans l'annuelle), son en-tête de
 * pilotage (initiatives, enveloppe, engagé, projeté, atterrissage : chiffres du serveur), puis une rangée par initiative, son ID et son titre à gauche, dans
 * l'ordre du serveur. Barre unique du socle : pleine = planifiée ; contour = retenue ; pointillé = non retenue ou à placer (à son trimestre souhaité). Les trimestres de la campagne sont en évidence.
 * En édition, un bloc `deplacable` se glisse ou se décale aux flèches : commande `definirDemarrage`, revalidée par le serveur ; la vue et la page sont relues.
 */
const props = defineProps<{ exercice: string; campagne: string | null; libelle: (code: string) => string; version: number }>()
const emit = defineEmits<{ ouvrir: [id: string]; modifie: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const f = useFormatBudget()
const { edition } = useModeEdition()
const { erreur, executer } = useEnvoi()
const donnees = ref<RoadmapCampagneApi | undefined>(undefined)
const echec = ref(false)
let numero = 0
const charger = async (): Promise<void> => {
  const mien = ++numero
  try {
    const lue = await api.lireRoadmapCampagne({ exercice: props.exercice, campagne: props.campagne })
    if (mien !== numero) return
    donnees.value = lue
    echec.value = false
  } catch {
    if (mien !== numero) return
    echec.value = true
  }
}
watch(() => [props.exercice, props.campagne, props.version], () => void charger(), { immediate: true })

const bandes = computed(() => donnees.value?.bandes ?? [])
const codes = computed(() => bandes.value.flatMap((b) => (b.portefeuille === null ? [] : [b.portefeuille])))
const nom = (b: BandeCampagneApi): string => (b.portefeuille === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(b.portefeuille))
/** Une rangée d'en-tête, puis une rangée par bloc. */
const bandesPiste = computed<BandePiste[]>(() => bandes.value.map((b) => ({ cle: b.portefeuille ?? '_', lignes: 1 + b.blocs.length, aria: t('roadmap.bande.aria', { portefeuille: nom(b) }) })))
const bandeDe = (i: number): BandeCampagneApi => bandes.value[i] as BandeCampagneApi
/** Année du premier trimestre de l'horizon servi (pas de valeur par défaut : sans horizon, pas de piste). */
const annee = computed(() => {
  const q = donnees.value?.trimestres[0]
  return q === undefined ? null : Number(partiesTrimestre(q).annee)
})
const vide = computed(() => bandes.value.every((b) => b.blocs.length === 0))
const piste = ref<{ $el?: HTMLElement } | null>(null)
const largeurColonne = (): number => (piste.value?.$el?.querySelector('.zone')?.getBoundingClientRect().width ?? 0) / Math.max(1, donnees.value?.trimestres.length ?? 1)

const deplacer = async (b: BlocCampagneApi, ecart: number): Promise<void> => {
  const cible = trimestreCible(donnees.value?.trimestres ?? [], b.debut, ecart)
  if (cible === null) return
  const ok = await executer(() => api.definirDemarrage({ id: b.initiative, empreinte: b.empreinte, exercice: props.exercice, demarrage: cible }))
  if (ok) emit('modifie')
  await charger()
}

/** Décision porteur (13 déc.) : dépassement et reste à consommer s'affichent toujours en positif, nommés. */
const libelleAtterrissage = (atterrissage: number, ecart: number | null): string => {
  const base = f.formaterK(atterrissage)
  if (ecart === null) return base
  return t(ecart > 0 ? 'budget.roadmap.entete.atterrissage_depassement' : 'budget.roadmap.entete.atterrissage_reste', { atterrissage: base, montant: f.formaterK(Math.abs(ecart)) })
}
</script>

<template>
  <div
    class="simplifiee"
    data-testid="campagne-simplifiee"
  >
    <Chargement v-if="donnees === undefined && !echec" />
    <Erreur
      v-else-if="donnees === undefined || annee === null"
      :texte="t('budget.roadmap.erreur_lecture')"
      @reessayer="charger"
    />
    <template v-else>
      <MessageErreur :message="erreur" />
      <div class="defile">
        <PisteTrimestres
          ref="piste"
          :annee="annee"
          :trimestres="donnees.trimestres"
          :bandes="bandesPiste"
          :vide="vide"
          :en-evidence="donnees.campagne?.trimestres ?? []"
          par-rangee
        >
          <template #etiquette="{ index }">
            <strong
              class="ligne-etiquette nom-ptf"
              :class="`teinte-${String(teintePortefeuille(codes, bandeDe(index).portefeuille ?? ''))}`"
            >{{ nom(bandeDe(index)) }}</strong>
            <span
              v-for="b in bandeDe(index).blocs"
              :key="b.initiative"
              class="ligne-etiquette"
              :title="`${b.initiative} ${b.titre}`"
            ><b>{{ b.initiative }}</b> {{ b.titre }}</span>
          </template>
          <template #vide>
            {{ t('budget.roadmap.vide') }}
          </template>
          <template #bande="{ index, rangee }">
            <p
              class="entete"
              :style="{ gridRow: String(rangee) }"
              :data-entete="bandeDe(index).portefeuille ?? '_'"
            >
              <template v-if="bandeDe(index).entete">
                <span>{{ t('budget.roadmap.entete.initiatives', { n: bandeDe(index).entete?.initiatives ?? 0 }, bandeDe(index).entete?.initiatives ?? 0) }}</span>
                <span>{{ t('budget.roadmap.entete.enveloppe') }} <b>{{ bandeDe(index).entete?.enveloppe == null ? t('budget.roadmap.indefini') : f.formaterK(bandeDe(index).entete?.enveloppe ?? 0) }}</b></span>
                <span :title="t('budget.roadmap.entete.engage_aide')">{{ t('budget.roadmap.entete.engage') }} <b>{{ f.formaterK(bandeDe(index).entete?.engage ?? 0) }}</b></span>
                <span>{{ t('budget.roadmap.entete.projete') }} <b>{{ f.formaterK(bandeDe(index).entete?.projete ?? 0) }}</b></span>
                <span>{{ t('budget.roadmap.entete.atterrissage') }} <b :class="{ depasse: (bandeDe(index).entete?.ecart ?? 0) > 0 }">{{ libelleAtterrissage(bandeDe(index).entete?.atterrissage ?? 0, bandeDe(index).entete?.ecart ?? null) }}</b><InfoCalcul
                  :definition="t('definitions_budget.atterrissage')"
                  :etiquette="t('definitions_budget.etiquette', { terme: t('budget.roadmap.entete.atterrissage') })"
                /></span>
              </template>
            </p>
            <BlocCampagne
              v-for="(b, k) in bandeDe(index).blocs"
              :key="b.initiative"
              :bloc="b"
              :teinte="teintePortefeuille(codes, b.portefeuille ?? '')"
              :rangee="rangee + 1 + k"
              :edition="edition"
              :largeur-colonne="largeurColonne"
              :libelle="libelle"
              :fantome="!b.datee"
              compact
              @ouvrir="emit('ouvrir', b.initiative)"
              @deplace="(e) => deplacer(b, e)"
            />
          </template>
        </PisteTrimestres>
      </div>
      <LegendeBarres />
    </template>
  </div>
</template>

<style scoped>
.simplifiee { display: grid; gap: 0.75rem; min-width: 0; }
@media (max-width: 56.25rem) { .simplifiee { grid-template-columns: minmax(0, 1fr); } }
.defile { min-width: 0; overflow-x: auto; }
.ligne-etiquette { display: block; align-self: center; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.8125rem; }
.nom-ptf { --c: var(--portefeuille-0); font-size: 0.875rem; padding-left: 0.5rem; border-left: 4px solid var(--c); }
.nom-ptf.teinte-1 { --c: var(--portefeuille-1); }
.nom-ptf.teinte-2 { --c: var(--portefeuille-2); }
.nom-ptf.teinte-3 { --c: var(--portefeuille-3); }
.nom-ptf.teinte-4 { --c: var(--portefeuille-4); }
.nom-ptf.teinte-5 { --c: var(--portefeuille-5); }
.nom-ptf.teinte-6 { --c: var(--portefeuille-6); }
.entete {
  grid-column: 1 / -1; align-self: center; min-width: 0; display: flex; flex-wrap: wrap; gap: 0.1rem 1rem; align-items: baseline; margin: 0.15rem 0; padding: 0.3rem 0.5rem;
  font-size: 0.8rem; background: var(--surface-douce); border-radius: var(--rayon-petit); position: relative; z-index: 1;
}
.entete .depasse { color: var(--texte-ecart); }
</style>
