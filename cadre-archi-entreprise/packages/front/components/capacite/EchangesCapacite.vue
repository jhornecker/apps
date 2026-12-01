<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import type { AnalyseImportApi, ApplicationImportApi, ExportCapaciteApi } from '~/utils/capacite'

/**
 * Export et import xlsx de la campagne budgétaire (L5-E01-F05). L'export est une lecture. L'import se fait en deux temps : l'**aperçu des
 * écarts** (rien n'est écrit, aucune formule évaluée) puis l'application des seuls écarts retenus. Le serveur valide chaque ligne et revalide
 * à l'application ; ce composant présente et émet les gestes.
 */
const props = defineProps<{
  portefeuille: string
  libellePortefeuille: string
  peutImporter: boolean
  occupe: boolean
  apercu: AnalyseImportApi | null
  resultat: ApplicationImportApi | null
  exporte: Pick<ExportCapaciteApi, 'nom' | 'taille'> | null
  refus: readonly string[]
}>()
const emit = defineEmits<{ exporter: []; deposer: [fichier: File]; refuser: [noms: string[]]; appliquer: [ids: readonly string[]]; abandonner: [] }>()
const { t, n } = useI18n()

const retenus = ref<string[]>([])
watch(() => props.apercu, (a) => {
  retenus.value = a === null ? [] : a.ecarts.map((e) => e.id)
}, { immediate: true })
const valeur = (v: string | number | null): string => {
  if (v === null) return t('capacite.echanges.vide')
  if (typeof v === 'number') return n(v)
  return v
}
const basculer = (id: string): void => {
  retenus.value = retenus.value.includes(id) ? retenus.value.filter((x) => x !== id) : [...retenus.value, id]
}
const ligneDeposee = (f: File[]): void => {
  const premier = f[0]
  if (premier !== undefined) emit('deposer', premier)
}
const motif = (e: AnalyseImportApi['erreurs'][number]): string => {
  const base = t(`capacite.echanges.motif.${e.code}`)
  const champ = e.champ === null ? '' : t('capacite.echanges.motif_champ', { champ: e.champ })
  return t('capacite.echanges.erreur_ligne', { feuille: e.feuille, ligne: e.ligne, motif: `${base}${champ}` })
}
const nombre = computed(() => retenus.value.length)
</script>

<template>
  <div class="echanges">
    <Carte :titre="t('capacite.echanges.titre')">
      <p class="aide">
        {{ t('capacite.echanges.aide') }}
      </p>
      <h3>{{ t('capacite.echanges.exporter_titre') }}</h3>
      <button
        type="button"
        class="primaire"
        :disabled="occupe || portefeuille === ''"
        @click="emit('exporter')"
      >
        {{ t('capacite.echanges.exporter', { portefeuille: libellePortefeuille }) }}
      </button>
      <p
        v-if="exporte"
        class="note"
        role="status"
      >
        {{ t('capacite.echanges.exporte', { nom: exporte.nom, taille: n(exporte.taille) }) }}
      </p>
      <h3>{{ t('capacite.echanges.importer_titre') }}</h3>
      <template v-if="peutImporter">
        <p class="aide">
          {{ t('capacite.echanges.importer_aide') }}
        </p>
        <ZoneDepot
          :acceptees="['xlsx']"
          :occupe="occupe"
          @fichiers="ligneDeposee"
          @refus="emit('refuser', $event)"
        />
        <p
          v-if="refus.length > 0"
          class="erreur"
          role="alert"
        >
          {{ t('capacite.echanges.refus_fichier', { noms: refus.join(', ') }) }}
        </p>
      </template>
    </Carte>

    <Carte
      v-if="apercu"
      :titre="t('capacite.echanges.ecarts', { total: apercu.ecarts.length })"
    >
      <p class="note">
        {{ t('capacite.echanges.feuilles', { tailles: apercu.feuilles['tailles'] ?? 0, squads: apercu.feuilles['squads'] ?? 0, placements: apercu.feuilles['placements'] ?? 0 }) }}
        <span v-if="apercu.ignorees.length > 0"> {{ t('capacite.echanges.ignorees', { liste: apercu.ignorees.join(', ') }) }}</span>
      </p>
      <EtatVide
        v-if="apercu.ecarts.length === 0"
        :texte="t('capacite.echanges.aucun_ecart')"
      />
      <div
        v-else
        class="defilement"
      >
        <div class="gestes">
          <button
            type="button"
            class="lien"
            @click="retenus = apercu.ecarts.map((e) => e.id)"
          >
            {{ t('capacite.echanges.tout_retenir') }}
          </button>
          <button
            type="button"
            class="lien"
            @click="retenus = []"
          >
            {{ t('capacite.echanges.rien_retenir') }}
          </button>
        </div>
        <table class="tableau">
          <thead>
            <tr>
              <th scope="col">
                {{ t('capacite.echanges.colonne_retenir') }}
              </th>
              <th scope="col">
                {{ t('capacite.echanges.colonne_objet') }}
              </th>
              <th scope="col">
                {{ t('capacite.echanges.colonne_champ') }}
              </th>
              <th scope="col">
                {{ t('capacite.echanges.colonne_avant') }}
              </th>
              <th scope="col">
                {{ t('capacite.echanges.colonne_apres') }}
              </th>
              <th scope="col">
                {{ t('capacite.echanges.colonne_ligne') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="e in apercu.ecarts"
              :key="e.id"
            >
              <td>
                <input
                  type="checkbox"
                  :checked="retenus.includes(e.id)"
                  :aria-label="t('capacite.echanges.retenir', { objet: e.cle, champ: e.champ })"
                  @change="basculer(e.id)"
                >
              </td>
              <th scope="row">
                {{ e.cle }}
              </th>
              <td>{{ e.champ }}</td>
              <td>{{ valeur(e.avant) }}</td>
              <td>{{ valeur(e.apres) }}</td>
              <td>{{ e.ligne }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <template v-if="apercu.erreurs.length > 0">
        <h3>{{ t('capacite.echanges.erreurs', { total: apercu.erreurs.length }) }}</h3>
        <ul class="erreurs">
          <li
            v-for="e in apercu.erreurs"
            :key="`${e.feuille}-${e.ligne}-${e.code}`"
          >
            {{ motif(e) }}
          </li>
        </ul>
      </template>
      <div class="gestes pied">
        <button
          type="button"
          class="primaire"
          :disabled="occupe || nombre === 0 || !peutImporter"
          @click="emit('appliquer', retenus)"
        >
          {{ t('capacite.echanges.appliquer', { nombre }) }}
        </button>
        <button
          type="button"
          :disabled="occupe"
          @click="emit('abandonner')"
        >
          {{ t('capacite.echanges.annuler') }}
        </button>
      </div>
    </Carte>
    <p
      v-if="resultat"
      class="note ok"
      role="status"
    >
      {{ t('capacite.echanges.applique', { appliques: resultat.appliques, ecartes: resultat.ecartes, objets: resultat.objets.join(', ') }) }}
    </p>
  </div>
</template>

<style scoped>
.echanges { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
h3 { margin: 1rem 0 0.5rem; font-size: 0.95rem; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; }
.ok { color: var(--statut-conforme); }
.erreur { color: var(--statut-ecart); }
.defilement { overflow-x: auto; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th, .tableau td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--bordure); }
.tableau thead th { font-size: 0.8125rem; color: var(--texte-secondaire); }
.erreurs { margin: 0; padding-left: 1.2rem; color: var(--statut-ecart); display: grid; gap: 0.25rem; }
.gestes { display: flex; gap: 0.75rem; margin-bottom: 0.5rem; }
.pied { margin-top: 1rem; }
.primaire { background: var(--couleur-accent); color: var(--couleur-sur-accent); border: none; padding: 0.5rem 1rem; border-radius: var(--rayon); cursor: pointer; font: inherit; font-weight: 600; }
.primaire:disabled { opacity: 0.6; cursor: default; }
.lien { background: none; border: none; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; font: inherit; }
</style>
