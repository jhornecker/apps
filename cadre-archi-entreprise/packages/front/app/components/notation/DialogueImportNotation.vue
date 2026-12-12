<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Colonne } from '~/components/socle/Tableau.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { base64 } from '~/utils/base64'
import type { ApercuImportNotationApi, LigneImportNotationApi, ResultatImportNotationApi } from '~/utils/notation'

/**
 * Import d'un classeur de notation rempli (UX-E10-F14) : dépôt (`ZoneDepot`), aperçu du serveur (rien n'est écrit), choix des lignes,
 * puis « Appliquer » (provenance `importe`). Le serveur relit, revalide et réécrit sous verrou ; ce dialogue n'affiche que son aperçu.
 */
const emit = defineEmits<{ ferme: []; applique: [] }>()
const { t, te, n } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const fichier = ref<{ nom: string; contenuBase64: string } | null>(null)
const apercu = ref<ApercuImportNotationApi | null>(null)
const retenus = ref<string[]>([])
const refus = ref<string[]>([])
const fait = ref('')
const deposer = async (f: File[]): Promise<void> => {
  const premier = f[0]
  if (premier === undefined) return
  refus.value = []
  fait.value = ''
  const choisi = { nom: premier.name, contenuBase64: base64(new Uint8Array(await premier.arrayBuffer())) }
  const recu = ref<ApercuImportNotationApi | null>(null)
  if (!(await executer(async () => { recu.value = await api.ecrire<ApercuImportNotationApi>('commandes/previsualiserImportNotation', 'POST', choisi) }))) return
  fichier.value = choisi
  apercu.value = recu.value
  retenus.value = (recu.value?.lignes ?? []).filter((l) => l.erreurs.length === 0).map((l) => l.application)
}
const appliquer = async (): Promise<void> => {
  if (fichier.value === null) return
  const corps = { ...fichier.value, retenus: retenus.value }
  const recu = ref<ResultatImportNotationApi | null>(null)
  if (!(await executer(async () => { recu.value = await api.ecrire<ResultatImportNotationApi>('commandes/appliquerImportNotation', 'POST', corps) }))) return
  const r = recu.value
  const applique = t('assistant.import.applique', r?.appliquees ?? 0)
  fait.value = r === null || r.echecs.length === 0 ? applique : t('assistant.symbole.suite', { debut: applique, suite: t('assistant.import.echecs', { liste: r.echecs.map((e) => e.application).join(t('assistant.symbole.virgule')) }, r.echecs.length) })
  apercu.value = null
  fichier.value = null
  emit('applique')
}
const basculer = (id: string): void => {
  retenus.value = retenus.value.includes(id) ? retenus.value.filter((x) => x !== id) : [...retenus.value, id]
}
const colonnes = computed<Colonne[]>(() => (['retenir', 'ligne', 'application', 'changements', 'notes'] as const)
  .map((cle) => ({ cle, libelle: t(`assistant.import.col.${cle}`), tri: false, entete: cle === 'application' })))
const l = (x: Record<string, unknown>) => x as unknown as LigneImportNotationApi
const texte = (champ: string, v: string | number | null): string => {
  if (v === null) return t('assistant.import.vide')
  if (typeof v === 'number') return n(v)
  const cle = champ === 'criticite' ? `code.criticite.${v}` : `notation.niveau.${champ}.${v}`
  return te(cle) ? t(cle) : v
}
const changements = (x: LigneImportNotationApi): string[] => [
  ...x.changements.map((c) => t('assistant.import.changement', { champ: t(`assistant.import.champ.${c.champ}`), avant: texte(c.champ, c.avant), apres: texte(c.champ, c.apres) })),
  ...x.erreurs.map((e) => t('assistant.import.erreur_colonne', { colonne: t(`assistant.import.champ.${e.colonne}`), motif: t(`assistant.import.erreur.${e.code}`) })),
]
const notes = (x: LigneImportNotationApi): string[] => (['sante', 'adequation'] as const)
  .filter((a) => x[a].avant !== x[a].apres)
  .map((a) => t('assistant.import.note', { axe: t(`notation.axe.${a}`), avant: x[a].avant ?? t('notation.tiret'), apres: x[a].apres ?? t('notation.tiret') }))
const resume = computed(() => (apercu.value === null ? '' : t('assistant.import.resume', {
  lignes: t('assistant.import.lignes', apercu.value.aAppliquer),
  inchangees: t('assistant.import.inchangees', apercu.value.inchangees),
  erreurs: t('assistant.import.erreurs', apercu.value.erreurs),
})))
</script>

<template>
  <Dialogue
    :titre="t('assistant.import.titre')"
    largeur="large"
    @ferme="emit('ferme')"
  >
    <p class="aide">
      {{ t('assistant.import.aide') }}
    </p>
    <ZoneDepot
      :acceptees="['xlsx']"
      :occupe="envoi"
      @fichiers="deposer"
      @refus="refus = $event"
    />
    <MessageErreur :message="refus.length > 0 ? t('assistant.import.refus_fichier', { noms: refus.join(t('assistant.symbole.virgule')) }) : ''" />
    <MessageErreur :message="erreur" />
    <p
      v-if="fait"
      role="status"
      class="fait"
    >
      {{ fait }}
    </p>
    <template v-if="apercu">
      <p
        class="resume"
        role="status"
      >
        <b>{{ fichier?.nom }}</b>{{ t('assistant.symbole.point') }}{{ resume }}
      </p>
      <EtatVide
        v-if="apercu.lignes.length === 0"
        :titre="t('assistant.import.aucun_changement')"
      />
      <div
        v-else
        class="defile"
      >
        <Tableau
          :colonnes="colonnes"
          :lignes="apercu.lignes"
          cle-ligne="ligne"
          :tri-externe="null"
          dense
          :classe-ligne="(x) => (l(x).erreurs.length > 0 ? 'en-erreur' : '')"
        >
          <template #cell-retenir="{ ligne: x }">
            <input
              type="checkbox"
              :checked="retenus.includes(l(x).application)"
              :disabled="l(x).erreurs.length > 0"
              :aria-label="t('assistant.import.retenir_ligne', { ligne: l(x).ligne, app: l(x).application })"
              @change="basculer(l(x).application)"
            >
          </template>
          <template #cell-application="{ ligne: x }">
            <IdLink
              :id="l(x).application"
              :titre="l(x).titre ?? undefined"
              en-ligne
            />
          </template>
          <template #cell-changements="{ ligne: x }">
            <ul class="liste">
              <li
                v-for="c in changements(l(x))"
                :key="c"
              >
                {{ c }}
              </li>
            </ul>
          </template>
          <template #cell-notes="{ ligne: x }">
            <ul class="liste">
              <li
                v-for="c in notes(l(x))"
                :key="c"
              >
                {{ c }}
              </li>
            </ul>
          </template>
        </Tableau>
      </div>
    </template>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('assistant.import.annuler') }}
      </button>
      <button
        v-if="apercu && apercu.lignes.length > 0"
        type="button"
        class="bouton principal"
        :disabled="envoi || retenus.length === 0"
        @click="appliquer"
      >
        {{ t('assistant.import.appliquer', retenus.length) }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.aide, .resume, .fait { margin: 0 0 0.75rem; font-size: 0.86rem; }
.aide { color: var(--texte-secondaire); }
.defile { max-width: 100%; overflow-x: auto; }
.liste { margin: 0; padding: 0; list-style: none; font-size: 0.82rem; }
:deep(tr.en-erreur > :first-child) { box-shadow: inset 3px 0 0 var(--statut-ecart); }
:deep(tr.en-erreur) { color: color-mix(in srgb, var(--statut-ecart) 55%, var(--texte)); }
</style>
