<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import { cheminListe, COULEUR_STATUT_IDEE, directionPersonne, nomPersonne, type EnjeuIdee, type LigneIdee, type SortieListeIdees, type StatutIdee } from '~/utils/ideation'

/**
 * « Toutes les idées » : trois statuts (à l'étude, incorporées, écartées) avec leurs compteurs, un filtre par enjeu, un tableau des idées.
 * Le serveur filtre, compte et dit si l'on peut voter ; ce composant affiche et appelle les commandes.
 */
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date, nombre, relatif } = useFormat()
const api = useApiIdees()
const router = useRouter()
const { envoi, erreur, executer, dire } = useEnvoi()
const statut = ref<StatutIdee>('a_l_etude')
const enjeu = ref('')
const enjeux = ref<EnjeuIdee[]>([])
const liste = ref<SortieListeIdees | null>(null)
const echec = ref(false)

const charger = async (): Promise<void> => {
  try {
    liste.value = await api.lireListeIdees({ requete: cheminListe({ statut: statut.value, tri: 'votes', enjeu: enjeu.value, recherche: '' }) })
    echec.value = false
  } catch (e) {
    echec.value = true
    dire(e)
  }
}
onMounted(async () => {
  try {
    enjeux.value = await api.lireEnjeuxIdees()
  } catch {
    enjeux.value = []
  }
  await charger()
})
watch([statut, enjeu], charger)

/** L'onglet « Archivées » n'existe que si le serveur l'annonce (architecte, ou demandeur d'une idée archivée). */
const onglets = computed(() => ([...['a_l_etude', 'incorporee', 'ecartee'] as const, ...(liste.value?.ongletArchivees === true || statut.value === 'archivee' ? ['archivee' as const] : [])]).map((cle) => ({ cle, libelle: `${t(`ideation.statuts.${cle}`)} ${liste.value?.compteurs[cle] ?? ''}`.trim() })))
const colonnes = computed(() => {
  const base = [
    { cle: 'votes', libelle: t('ideation.colonnes.votes'), tri: true, aligne: 'droite' as const },
    { cle: 'titre', libelle: t('ideation.colonnes.idee'), tri: true },
    { cle: 'demandeur', libelle: t('ideation.colonnes.demandeur'), tri: true },
    { cle: 'enjeux', libelle: t('ideation.colonnes.enjeux'), tri: false, texte: (l: Record<string, unknown>) => (l['enjeux'] as EnjeuIdee[]).map((e) => e.titre).join(' ') },
  ]
  if (statut.value === 'archivee') return [...base, { cle: 'archive', libelle: t('ideation.colonnes.archivee'), tri: false, texte: (l: Record<string, unknown>) => (l as unknown as LigneIdee).archive?.motif ?? '' }, { cle: 'archiveLe', libelle: t('ideation.colonnes.archivee_le'), tri: false }, { cle: 'deposeeLe', libelle: t('ideation.colonnes.depot'), tri: true }]
  if (statut.value === 'incorporee') return [...base, { cle: 'initiative', libelle: t('ideation.colonnes.initiative'), tri: true }, { cle: 'deposeeLe', libelle: t('ideation.colonnes.depot'), tri: true }]
  if (statut.value === 'ecartee') return [...base, { cle: 'motif', libelle: t('ideation.colonnes.motif'), tri: false, texte: (l: Record<string, unknown>) => motif(l as LigneIdee) }, { cle: 'reponse', libelle: t('ideation.colonnes.reponse'), tri: false, texte: (l: Record<string, unknown>) => (l as unknown as LigneIdee).ecart?.explication ?? '' }]
  return [
    ...base,
    { cle: 'gains', libelle: t('ideation.colonnes.gains'), tri: false, texte: (l: Record<string, unknown>) => (l as unknown as LigneIdee).gains?.texte ?? '' },
    { cle: 'commentaires', libelle: t('ideation.colonnes.commentaires'), tri: true, aligne: 'droite' as const },
    { cle: 'deposeeLe', libelle: t('ideation.colonnes.depot'), tri: true },
  ]
})
const motif = (l: LigneIdee): string => (l.ecart === null ? '' : t(`ideation.ecarter.motifs.${l.ecart.motif}`))
const ouvrir = (l: Record<string, unknown>): void => {
  void router.push(`/idees/${String(l['id'])}`)
}
const soutenir = async (l: LigneIdee): Promise<void> => {
  if (await executer(() => api.soutenirIdee({ id: l.id }))) {
    await charger()
    emit('change')
  }
}
</script>

<template>
  <div class="liste-idees">
    <div class="barre">
      <InterrupteurChoix
        v-model="statut"
        :options="onglets"
        :etiquette="t('ideation.statuts.etiquette')"
      />
      <label class="filtre">{{ t('ideation.filtres.enjeu') }}
        <select v-model="enjeu">
          <option value="">{{ t('ideation.filtres.tous_enjeux') }}</option>
          <option
            v-for="e in enjeux"
            :key="e.id"
            :value="e.id"
          >{{ e.titre }}</option>
        </select>
      </label>
    </div>
    <Erreur
      v-if="echec"
      :texte="erreur || t('ideation.liste.erreur')"
      @reessayer="charger"
    />
    <Chargement v-else-if="liste === null" />
    <template v-else>
      <MessageErreur :message="erreur" />
      <EtatVide
        v-if="liste.lignes.length === 0"
        :titre="t('ideation.liste.vide_titre')"
        :texte="t('ideation.liste.vide_texte')"
      />
      <Tableau
        v-else
        :colonnes="colonnes"
        :lignes="liste.lignes"
        cle-ligne="id"
        filtrable
        ouvrable
        lisible
        :tri-initial="{ cle: statut === 'incorporee' || statut === 'ecartee' ? 'deposeeLe' : 'votes', sens: 'desc' }"
        @ouvrir="ouvrir"
      >
        <template #cell-votes="{ ligne }">
          <button
            v-if="(ligne as unknown as LigneIdee).statut === 'a_l_etude'"
            type="button"
            class="vote"
            :class="{ actif: (ligne as unknown as LigneIdee).aVote }"
            :aria-pressed="(ligne as unknown as LigneIdee).aVote"
            :aria-label="t('ideation.vote.aria_ligne', { titre: (ligne as unknown as LigneIdee).titre, n: (ligne as unknown as LigneIdee).votes })"
            :disabled="envoi"
            @click="soutenir(ligne as unknown as LigneIdee)"
          >
            {{ t('ideation.vote.valeur', { n: (ligne as unknown as LigneIdee).votes }, (ligne as unknown as LigneIdee).votes) }}
          </button>
          <span v-else>{{ t('ideation.vote.valeur', { n: (ligne as unknown as LigneIdee).votes }, (ligne as unknown as LigneIdee).votes) }}</span>
        </template>
        <template #cell-titre="{ ligne }">
          <NuxtLink
            :to="`/idees/${(ligne as unknown as LigneIdee).id}`"
            class="titre-idee"
          >
            {{ (ligne as unknown as LigneIdee).titre }}
          </NuxtLink>
        </template>
        <template #cell-demandeur="{ ligne }">
          <Auteur
            :nom="nomPersonne(liste?.personnes ?? {}, (ligne as unknown as LigneIdee).demandeur)"
            :detail="directionPersonne(liste?.personnes ?? {}, (ligne as unknown as LigneIdee).demandeur)"
            empile
          />
        </template>
        <template #cell-enjeux="{ ligne }">
          <span class="enjeux">
            <Pill
              v-for="e in (ligne as unknown as LigneIdee).enjeux"
              :key="e.id"
              :libelle="e.titre"
              couleur="accent"
            />
          </span>
        </template>
        <template #cell-gains="{ ligne }">
          <span v-if="(ligne as unknown as LigneIdee).gains">
            {{ (ligne as unknown as LigneIdee).gains?.texte }}
            <span
              v-if="(ligne as unknown as LigneIdee).gains?.montantAnnuel !== null"
              class="montant"
            >{{ t('ideation.liste.gain_par_an', { montant: nombre((ligne as unknown as LigneIdee).gains?.montantAnnuel) }) }}</span>
          </span>
        </template>
        <template #cell-initiative="{ ligne }">
          <IdLink
            v-if="(ligne as unknown as LigneIdee).initiative"
            :id="(ligne as unknown as LigneIdee).initiative ?? ''"
          />
        </template>
        <template #cell-motif="{ ligne }">
          <Pill
            :libelle="motif(ligne as unknown as LigneIdee)"
            :couleur="COULEUR_STATUT_IDEE.ecartee"
          />
        </template>
        <template #cell-reponse="{ ligne }">
          {{ (ligne as unknown as LigneIdee).ecart?.explication }}
        </template>
        <template #cell-deposeeLe="{ ligne }">
          <span :title="date((ligne as unknown as LigneIdee).deposeeLe)">{{ relatif((ligne as unknown as LigneIdee).deposeeLe) }}</span>
          <span
            v-if="(ligne as unknown as LigneIdee).expiration"
            class="expire"
          >{{ t('ideation.expire_le', { date: date((ligne as unknown as LigneIdee).expiration) }) }}</span>
        </template>
        <template #cell-archive="{ ligne }">
          <Pill
            v-if="(ligne as unknown as LigneIdee).archive"
            :libelle="t(`ideation.archive.motifs.${(ligne as unknown as LigneIdee).archive?.motif}`)"
            :couleur="COULEUR_STATUT_IDEE.archivee"
          />
        </template>
        <template #cell-archiveLe="{ ligne }">
          <span :title="date((ligne as unknown as LigneIdee).archive?.le)">{{ relatif((ligne as unknown as LigneIdee).archive?.le) }}</span>
        </template>
      </Tableau>
      <p
        v-if="liste.tronquee"
        class="note"
      >
        {{ t('ideation.liste.tronquee') }}
      </p>
    </template>
  </div>
</template>

<style scoped>
/* « Déposée par » : l'avatar et le nom restent sur une seule ligne (nom tronqué si besoin), la direction dessous (E15). */
:deep(.auteur .nom) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
:deep(.auteur .texte) { min-width: 9rem; }
@media (max-width: 56.25rem) { .liste-idees { grid-template-columns: minmax(0, 1fr); } }
.liste-idees { display: grid; gap: 1rem; }
.barre { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; }
.filtre { display: flex; min-width: 0; max-width: 100%; align-items: center; gap: 0.5rem; font-size: 0.88rem; font-weight: 600; }
.filtre select, .filtre input { min-width: 0; max-width: 100%; }
select { font: inherit; font-weight: 400; padding: 0.35rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.vote { font: inherit; font-weight: 700; min-width: 3.2rem; padding: 0.25rem 0.5rem; cursor: pointer; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.vote.actif { color: var(--couleur-sur-accent); background: var(--couleur-accent); border-color: var(--couleur-accent); }
.titre-idee { font-weight: 600; color: var(--texte); text-decoration: none; }
.titre-idee:hover { color: var(--couleur-accent); }
.enjeux { display: flex; flex-wrap: wrap; gap: 0.25rem; }
.expire { display: block; color: var(--texte-secondaire); font-size: 0.8rem; font-weight: 600; }
.montant { display: block; color: var(--texte-secondaire); font-size: 0.8rem; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
</style>
