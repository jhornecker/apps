<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { corpsRevue, type LigneResteAFaireApi } from '~/utils/cloture-campagne'
import { lienFiche } from '~/utils/ids'
import { trierAvecFixes, type Sens } from '~/utils/tableau'

/**
 * Reste à faire des initiatives engagées, en fin de campagne (UX-E04-F19, RV29) : coût total, passé (et sa part), features livrées, reste au budget, reste à faire,
 * durée restante (options du serveur), par trimestre, coût total revu. Chaque changement est une revue (`reviserResteAFaire`), puis la page relit l'aperçu.
 * L'ID ouvre la fiche dans un nouvel onglet. Saisie en k€ ; les montants partent en euros ; une saisie refusée (ici ou par le serveur) revient à la valeur du
 * serveur. Le tableau se trie (RG-VCL-08). Tout chiffre vient du serveur.
 */
const props = defineProps<{ lignes: readonly LigneResteAFaireApi[]; exercice: string; campagne: string; court: string; desactive: boolean }>()
const emit = defineEmits<{ modifie: [] }>()
const { t, n } = useI18n()
const api = useApiBudget()
const f = useFormatBudget()
const envoi = useEnvoi()
const base = useId()
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'initiative', libelle: t('budget.cloture.reste.initiative'), entete: true, tri: true },
  ...['cout_total', 'passe', 'features', 'reste_au_budget', 'reste_a_faire', 'duree_restante', 'par_trimestre', 'cout_revu'].map((c) => ({ cle: c, libelle: t(`budget.cloture.reste.${c}`), aligne: 'droite' as const, tri: true })),
])
const tri = ref<{ cle: string; sens: Sens } | null>(null)
/** Incrémenté après chaque saisie : les champs se recréent à la valeur du serveur (une saisie refusée ne reste pas affichée). */
const remise = ref(0)
const parCle = computed(() => new Map(props.lignes.map((l) => [l.initiative, l])))
const lignesTableau = computed(() => trierAvecFixes(props.lignes.map((l) => {
  const a = l.apercu
  return {
    cle: l.initiative, initiative: l.initiative, cout_total: a?.coutTotal ?? null, passe: a?.passe ?? null, features: a?.featuresLivreesPct ?? null, reste_au_budget: a?.resteAuBudget ?? null,
    reste_a_faire: a?.resteAFaire ?? null, duree_restante: a?.dureeRestante ?? null, par_trimestre: a?.parTrimestre ?? null, cout_revu: a?.coutTotalRevu ?? null,
  }
}), tri.value, () => false))
const de = (x: Readonly<Record<string, unknown>>): LigneResteAFaireApi => parCle.value.get(String(x['cle'])) as LigneResteAFaireApi
const libelleDuree = (duree: number, ecart: number): string => t('budget.reste.duree_option', {
  duree: t('budget.reste.duree', { n: duree }), ecart: ecart === 0 ? t('budget.reste.plan') : t(ecart > 0 ? 'budget.reste.ecart_plus' : 'budget.reste.ecart_moins', { n: Math.abs(ecart) }),
})
const reviser = async (l: LigneResteAFaireApi, changement: Parameters<typeof corpsRevue>[3]): Promise<void> => {
  const corps = corpsRevue(l, props.exercice, props.campagne, changement)
  if (corps === null) {
    remise.value++
    return
  }
  const ok = await envoi.executer(() => api.reviserResteAFaire(corps))
  remise.value++
  if (ok) emit('modifie')
}
const nombre = (e: Event): number | null => {
  const v = (e.target as HTMLInputElement).value
  return v === '' || Number.isNaN(Number(v)) ? null : Number(v)
}
const actif = (l: LigneResteAFaireApi): boolean => l.modifiable && l.apercu !== null && !props.desactive
</script>

<template>
  <Carte
    :titre="t('budget.cloture.reste.titre')"
    data-testid="cloture-reste"
  >
    <p class="aide">
      {{ t('budget.cloture.reste.aide', { periode: court }) }}
    </p>
    <MessageErreur :message="envoi.erreur.value" />
    <div class="defile">
      <Tableau
        :colonnes="colonnes"
        :lignes="lignesTableau"
        cle-ligne="cle"
        :tri-externe="tri"
        dense
        @trier="(x) => { tri = x }"
      >
        <template #cell-initiative="{ ligne }">
          <a
            :href="lienFiche(de(ligne).initiative)"
            target="_blank"
            rel="noopener"
            class="id"
          >{{ de(ligne).initiative }}<span class="masque"> {{ t('budget.arbitrer.nouvel_onglet') }}</span></a> {{ de(ligne).titre }}
        </template>
        <template #cell-cout_total="{ ligne }">
          {{ de(ligne).apercu ? f.formaterK(de(ligne).apercu?.coutTotal ?? 0) : t('budget.roadmap.indefini') }}
        </template>
        <template #cell-passe="{ ligne }">
          <template v-if="de(ligne).apercu">
            {{ f.formaterK(de(ligne).apercu?.passe ?? 0) }}
            <small v-if="de(ligne).partPasse !== null"> {{ n(de(ligne).partPasse ?? 0, 'pourcentage') }}</small>
          </template>
        </template>
        <template #cell-features="{ ligne }">
          <input
            v-if="de(ligne).apercu"
            :id="`${base}-f-${de(ligne).initiative}`"
            :key="`f-${remise}`"
            type="number"
            min="0"
            max="100"
            step="5"
            class="champ etroit"
            :value="de(ligne).apercu?.featuresLivreesPct ?? ''"
            :disabled="!actif(de(ligne))"
            :aria-label="t('budget.cloture.reste.aria_features', { id: de(ligne).initiative })"
            :data-features="de(ligne).initiative"
            @change="(e) => reviser(de(ligne), { featuresLivreesPct: nombre(e) })"
          >
        </template>
        <template #cell-reste_au_budget="{ ligne }">
          {{ de(ligne).apercu ? f.formaterK(de(ligne).apercu?.resteAuBudget ?? 0) : '' }}
        </template>
        <template #cell-reste_a_faire="{ ligne }">
          <input
            v-if="de(ligne).apercu"
            :key="`r-${remise}`"
            type="number"
            min="0"
            step="1000"
            class="champ"
            :value="Math.round(de(ligne).apercu?.resteAFaire ?? 0)"
            :disabled="!actif(de(ligne))"
            :aria-label="t('budget.cloture.reste.aria_reste', { id: de(ligne).initiative })"
            :data-reste="de(ligne).initiative"
            @change="(e) => { const v = nombre(e); if (v !== null && v >= 0) void reviser(de(ligne), { resteAFaire: Math.round(v) }); else remise++ }"
          >
        </template>
        <template #cell-duree_restante="{ ligne }">
          <select
            v-if="de(ligne).apercu"
            :key="`d-${remise}`"
            class="champ"
            :value="de(ligne).apercu?.dureeRestante"
            :disabled="!actif(de(ligne))"
            :aria-label="t('budget.cloture.reste.aria_duree', { id: de(ligne).initiative })"
            :data-duree="de(ligne).initiative"
            @change="(e) => reviser(de(ligne), { dureeRestante: Number((e.target as HTMLSelectElement).value) })"
          >
            <option
              v-for="o in de(ligne).apercu?.durees ?? []"
              :key="o.duree"
              :value="o.duree"
            >
              {{ libelleDuree(o.duree, o.ecart) }}
            </option>
          </select>
        </template>
        <template #cell-par_trimestre="{ ligne }">
          {{ de(ligne).apercu ? f.formaterK(de(ligne).apercu?.parTrimestre ?? 0) : '' }}
        </template>
        <template #cell-cout_revu="{ ligne }">
          <template v-if="de(ligne).apercu">
            <span v-if="de(ligne).apercu?.inchange">{{ t('budget.cloture.reste.egal') }}</span>
            <span
              v-else
              :class="{ hausse: de(ligne).apercu?.hausse }"
            >{{ t('budget.reste.revu', { avant: f.formaterK(de(ligne).apercu?.coutTotal ?? 0), apres: f.formaterK(de(ligne).apercu?.coutTotalRevu ?? 0), ecart: f.ecartK(de(ligne).apercu?.ecart ?? 0) }) }}</span>
          </template>
          <span
            v-else
            class="aide"
          >{{ t('budget.cloture.reste.sans_apercu') }}</span>
        </template>
      </Tableau>
    </div>
    <p class="aide note">
      {{ t('budget.cloture.reste.note', { periode: court }) }}
    </p>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.5rem; font-size: 0.8125rem; color: var(--texte-secondaire); }
.note { margin: 0.6rem 0 0; }
.defile { min-width: 0; overflow-x: auto; }
.champ { font: inherit; width: 6rem; padding: 0.2rem 0.35rem; text-align: right; border: 1px solid var(--bordure-forte); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.champ.etroit { width: 4.5rem; }
select.champ { width: auto; text-align: left; }
small { color: var(--texte-secondaire); }
.hausse { color: var(--texte-attente); font-weight: 600; }
.masque { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
