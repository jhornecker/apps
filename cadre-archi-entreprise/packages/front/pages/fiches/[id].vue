<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheApi, FicheVue } from '~/utils/fiches/types'
import { estId, lienFiche, typeDeId } from '~/utils/ids'
import { rubriqueDeType } from '~/utils/menu'

/** Fiche générique : le contenu vient de la configuration d'affichage du type, jamais d'un écran codé à la main. */
const { t } = useI18n()
const route = useRoute()
const api = useApi()
const id = computed(() => String(route.params['id']))
const etat = ref<'chargement' | 'introuvable' | 'refuse' | 'erreur' | 'pret'>('chargement')
const fiche = ref<FicheVue | undefined>(undefined)
const onglet = ref('synthese')
/** Mode modification : la synthèse passe en saisie, seuls les champs modifiables pour cet utilisateur sont éditables. */
const edition = ref(false)
const formater = useFormatChamp()

const charger = async (): Promise<void> => {
  const demande = id.value
  if (!estId(demande)) {
    etat.value = 'introuvable'
    return
  }
  try {
    const lue = construireFiche(await api.lire<FicheApi>(`objets/${encodeURIComponent(demande)}`))
    // Réponse périmée (navigation vers un autre objet entre-temps) : on l'ignore, la fiche affichée doit être celle de l'URL.
    if (demande !== id.value) return
    fiche.value = lue
    etat.value = 'pret'
    const r = rubriqueDeType(fiche.value.type)
    definirEcran({
      titre: `${fiche.value.id} · ${fiche.value.titre}`,
      fil: [
        ...(r ? [{ libelle: t(`navigation.${r.cle}`), to: r.route }] : []),
        // Capacité : zone > quartier > îlot, chacun menant à sa fiche.
        ...(fiche.value.hierarchie?.ancetres ?? []).map((a) => ({ libelle: a.titre, to: lienFiche(a.id) })),
        { libelle: fiche.value.id },
      ],
    })
  } catch (e) {
    if (demande !== id.value) return
    definirEcran({ titre: demande, fil: [{ libelle: demande }] })
    const statut = (e as { statusCode?: number; status?: number }).statusCode ?? (e as { status?: number }).status
    etat.value = statut === 404 ? 'introuvable' : statut === 403 ? 'refuse' : 'erreur'
  }
}
onMounted(charger)
watch(id, () => {
  etat.value = 'chargement'
  onglet.value = 'synthese'
  edition.value = false
  void charger()
})

const onglets = computed(() => [
  { cle: 'synthese', libelle: t('fiche.onglet.synthese') },
  ...(fiche.value?.type === 'initiative' ? [{ cle: 'qualification', libelle: t('fiche.onglet.qualification') }, { cle: 'schemas', libelle: t('fiche.onglet.schemas') }, { cle: 'decisions', libelle: t('fiche.onglet.decisions') }] : []),
  ...(fiche.value?.type === 'revue' ? [{ cle: 'seance', libelle: t('fiche.onglet.seance') }] : []),
  ...(fiche.value?.type === 'adr' ? [{ cle: 'decisions', libelle: t('fiche.onglet.decisions'), compteur: (Array.isArray(fiche.value.brut['taches']) ? (fiche.value.brut['taches'] as { statut: string }[]).filter((x) => x.statut === 'todo').length : 0) }] : []),
  { cle: 'commentaires', libelle: t('fiche.onglet.commentaires'), compteur: fiche.value?.commentaires.length ?? 0 },
  { cle: 'documents', libelle: t('fiche.onglet.documents'), compteur: fiche.value?.piecesJointes.length ?? 0 },
  { cle: 'historique', libelle: t('fiche.onglet.historique') },
])
const type = computed(() => typeDeId(id.value))
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <EtatVide
    v-else-if="etat === 'introuvable'"
    :titre="t('fiche.introuvable_titre')"
    :texte="t('fiche.introuvable_texte', { id })"
  />
  <EtatVide
    v-else-if="etat === 'refuse'"
    :titre="t('fiche.introuvable_titre')"
    :texte="t('fiche.non_autorise')"
  />
  <Erreur
    v-else-if="etat === 'erreur' || !fiche"
    @reessayer="charger"
  />
  <div
    v-else
    class="fiche"
    :data-type="type"
  >
    <FicheBandeau
      :fiche="fiche"
      :figee="edition"
      @change="charger"
    />
    <ActionsFiche
      :objet="fiche.brut"
      :modifiable="fiche.modifiable"
      :en-edition="edition"
      @change="charger"
      @modifier="edition = true; onglet = 'synthese'"
    />
    <Onglets
      v-model="onglet"
      :onglets="onglets"
      :etiquette="t('fiche.onglets')"
    >
      <div
        v-if="onglet === 'synthese'"
        class="synthese"
      >
        <FormulaireEdition
          v-if="edition"
          :fiche="fiche"
          @annule="edition = false"
          @enregistre="edition = false; charger()"
        />
        <Carte
          v-if="!edition && fiche.attributs.length > 0"
          :titre="t('fiche.synthese.attributs')"
        >
          <dl class="attributs">
            <template
              v-for="a in fiche.attributs"
              :key="a.cle"
            >
              <dt>{{ t(`fiche.champ.${a.cle}`) }}</dt>
              <dd>
                <TexteAvecIds
                  v-if="a.format === 'texte'"
                  :texte="formater(a)"
                />
                <template v-else>
                  {{ formater(a) }}
                </template>
              </dd>
            </template>
          </dl>
        </Carte>
        <Carte
          v-if="!edition && fiche.corps"
          :titre="t('fiche.synthese.corps')"
        >
          <Markdown :source="fiche.corps" />
        </Carte>
        <CarteContexteC1
          v-if="!edition && fiche.type === 'initiative'"
          :id="fiche.id"
          @ouvrir="onglet = 'schemas'"
        />
        <Carte
          v-if="!edition && fiche.hierarchie && fiche.hierarchie.enfants.length > 0"
          :titre="t('fiche.hierarchie.enfants')"
        >
          <ul
            class="enfants"
            data-test="enfants"
          >
            <li
              v-for="e in fiche.hierarchie.enfants"
              :key="e.id"
            >
              <IdLink
                :id="e.id"
                :titre="e.titre"
              />
              <span class="enfant-niveau">{{ t(`code.niveau_capacite.${e.niveau}`) }}</span>
            </li>
          </ul>
        </Carte>
        <SectionLiens
          v-for="s in fiche.sections"
          :key="s.cle"
          :section="s"
          :id-objet="fiche.id"
          @change="charger"
        />
        <BlocJurisprudence
          v-if="!edition && (fiche.type === 'regle' || fiche.type === 'adr')"
          :id="fiche.id"
        />
        <CitePar
          :groupes="fiche.citePar"
          @change="charger"
        />
      </div>
      <BlocJurisprudence
        v-else-if="onglet === 'decisions' && fiche.type === 'initiative'"
        :id="fiche.id"
      />
      <OngletDecisions
        v-else-if="onglet === 'decisions'"
        :fiche="fiche"
        @change="charger"
      />
      <OngletSeance
        v-else-if="onglet === 'seance'"
        :fiche="fiche"
        @change="charger"
      />
      <OngletSchemas
        v-else-if="onglet === 'schemas'"
        :id="fiche.id"
        @change="charger"
      />
      <OngletQualification
        v-else-if="onglet === 'qualification'"
        :id="fiche.id"
        :qualification="(fiche.brut['qualification'] ?? {}) as never"
        :completude="Number(fiche.brut['completude'] ?? 0)"
        @change="charger"
      />
      <OngletCommentaires
        v-else-if="onglet === 'commentaires'"
        :id="fiche.id"
        :commentaires="fiche.commentaires"
        @change="charger"
      />
      <OngletDocuments
        v-else-if="onglet === 'documents'"
        :id="fiche.id"
        :pieces="fiche.piecesJointes"
        @change="charger"
      />
      <OngletHistorique
        v-else
        :id="fiche.id"
      />
    </Onglets>
  </div>
</template>

<style scoped>
.enfants { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
.enfant-niveau { margin-left: 0.5rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
.fiche { display: grid; gap: 1.25rem; }
.synthese { display: grid; gap: 1.25rem; }
.attributs { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr; gap: 0.5rem 1.5rem; margin: 0; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; overflow-wrap: anywhere; }
</style>
