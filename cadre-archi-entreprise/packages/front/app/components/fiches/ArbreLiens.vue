<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useApiAdherences } from '~/api/adherences'
import { useApiEnjeux } from '~/api/enjeux'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import IdLink from '~/components/socle/IdLink.vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { construireCorps, type ActionConfig } from '~/utils/actions'
import { CLE_DEPENDANCES, PARTICULARITES, attributDe, brouillonRapide, niveauBranche, niveauLigne, type NiveauEtat, type ParticulariteBranche } from '~/utils/environnement'
import type { DependancesInitiativeApi } from '~/utils/dependances'
import type { FicheVue, LigneLienVue, SectionVue } from '~/utils/fiches/types'
import { actionAjoutLien, avecCible, champCible, corpsRetraitLien } from '~/utils/liens'
import type { Reference } from '~/utils/references'
import PastilleEtat from './PastilleEtat.vue'
import SectionLiens from './SectionLiens.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import FenetreEnjeuxServis from './FenetreEnjeuxServis.vue'
import TableauEnjeuxServis from './TableauEnjeuxServis.vue'
import { corpsLienEnjeu, type LigneEnjeuServi } from '~/utils/enjeux-servis'

/**
 * Les listes de liens d'une fiche en arbre : l'objet se démultiplie en branches (une par section), qui déroulent leurs éléments
 * vers la droite, une seule à la fois. Le « + » d'une branche gérable passe en mode ajout : un clic sur un candidat crée le lien
 * (un clic sur un choix quand le lien en a un), puis l'arbre se réaffiche à jour. Le serveur reste l'autorité (rôle, cohérence).
 * Composant commun à toutes les fiches ; seules les particularités de `utils/environnement.ts` varient par section.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: []; ouvrir: [onglet: string] }>()
const { t, te } = useI18n()
const api = useApiObjets()
const apiEnjeux = useApiEnjeux()
const apiAdherences = useApiAdherences()

type Feuille = { id: string; titre: string; statut: string | null; niveau: NiveauEtat; attribut: string | null; type: TypeObjet | undefined; /** Branche « Enjeux servis » : lien direct (retirable) ou via un gap (calculé). */ servi?: LigneEnjeuServi }
type Branche = {
  cle: string; libelle: string; feuilles: readonly Feuille[]; niveau: NiveauEtat; section: SectionVue | undefined
  particularite: ParticulariteBranche; gerable: boolean; action: ActionConfig | undefined
}

const CROIX = '×'
const PLUS = '+'
const vue = ref<'arbre' | 'tableau'>('arbre')
const ouverte = ref<string | undefined>(undefined)
const ajout = ref(false)
const { erreur, dire, envoi: occupe, executer } = useEnvoi({ generique: 'environnement.erreur' })
const filtre = ref('')
const candidats = ref<readonly Reference[]>([])
const recherche = ref(false)
const creation = ref('')
const formulaire = ref<ActionConfig | undefined>(undefined)
const dependances = ref<DependancesInitiativeApi | undefined>(undefined)
/** Enjeux servis (`GET enjeux-servis`) : indéfini si la lecture échoue, la branche n'apparaît alors pas. */
const enjeuxServis = ref<readonly LigneEnjeuServi[] | undefined>(undefined)
const fenetreEnjeux = ref(false)
const CLE_ENJEUX_SERVIS = 'enjeux_servis'
const chargerEnjeuxServis = async (): Promise<void> => {
  try {
    enjeuxServis.value = (await apiEnjeux.lireEnjeuxServis({ initiative: props.fiche.id })).lignes
  } catch {
    enjeuxServis.value = undefined
  }
}
const { aRole } = useSession()
/** Masque d'affichage : architecte ou porteur, et le serveur annonce que les liens de l'initiative sont gérables maintenant (il reste l'autorité). */
const peutRattacher = computed(() => (aRole('architecte') || aRole('porteur')) && props.fiche.sections.some((s) => s.gerable !== undefined && s.gerable.inverse !== true))
const retirerEnjeuServi = async (enjeu: string): Promise<void> => {
  await executer(async () => {
    await api.gererLien(corpsLienEnjeu(props.fiche.id, enjeu, 'retirer'))
    await chargerEnjeuxServis()
  })
}
const enjeuxRattaches = async (): Promise<void> => {
  fenetreEnjeux.value = false
  await chargerEnjeuxServis()
}
const estInitiative = computed(() => props.fiche.type === 'initiative')

onMounted(async () => {
  if (!estInitiative.value) return
  void chargerEnjeuxServis()
  try {
    dependances.value = await apiAdherences.lireDependancesInitiative({ id: props.fiche.id })
  } catch {
    dependances.value = undefined
  }
})

const libelleDe = (cle: string): string => (te(`environnement.branche.${cle}`) ? t(`environnement.branche.${cle}`) : te(`fiche.section.${cle}`) ? t(`fiche.section.${cle}`) : cle)
const feuilleDeLigne = (l: LigneLienVue, attribut: string | undefined): Feuille => ({ id: l.id, titre: l.titre ?? '', statut: l.statut, type: l.type, niveau: niveauLigne(l), attribut: attributDe(l, attribut) })

const branches = computed<readonly Branche[]>(() => {
  // Le lien direct `sert` d'une initiative a sa branche dédiée « Enjeux servis » (directs et via un gap) : la section générique du serveur ferait doublon.
  const liees = props.fiche.sections.filter((s) => !(estInitiative.value && s.cle === 'sortant_sert')).map((s): Branche => {
    const particularite = PARTICULARITES[s.cle] ?? {}
    const feuilles = s.lignes.map((l) => feuilleDeLigne(l, particularite.attribut))
    const gerable = s.gerable !== undefined && !s.gerable.inverse && particularite.sansAjout !== true
    return { cle: s.cle, libelle: libelleDe(s.cle), feuilles, niveau: niveauBranche(feuilles.map((f) => f.niveau)), section: s, particularite, gerable, action: gerable && s.gerable ? actionAjoutLien(s.gerable.lien, s.gerable.cibles) : undefined }
  })
  if (!estInitiative.value) return liees
  const deps: Feuille[] = (dependances.value?.noeuds ?? []).flatMap((n) => n.dependDe).map((d) => ({
    id: d.cible, titre: d.cibleTitre ?? '', statut: d.etat, type: undefined, attribut: null, niveau: d.alerte === null ? 'ok' : d.alerte.niveau === 'rouge' ? 'risk' : 'warn',
  }))
  const servis: Branche[] = enjeuxServis.value === undefined ? [] : [{
    cle: CLE_ENJEUX_SERVIS, libelle: t('environnement.branche.enjeux_servis'), niveau: enjeuxServis.value.length === 0 ? 'neutre' : 'ok', section: undefined, particularite: {}, gerable: false, action: undefined,
    feuilles: enjeuxServis.value.map((l): Feuille => ({ id: l.id, titre: l.titre, statut: null, niveau: 'ok', attribut: null, type: undefined, servi: l })),
  }]
  return [...liees.slice(0, 1), ...servis, ...liees.slice(1), { cle: CLE_DEPENDANCES, libelle: libelleDe(CLE_DEPENDANCES), feuilles: deps, niveau: niveauBranche(deps.map((f) => f.niveau)), section: undefined, particularite: { dedie: 'lots' }, gerable: false, action: undefined }]
})
const courante = computed(() => branches.value.find((x) => x.cle === ouverte.value))
const sections = computed(() => props.fiche.sections)
const total = computed(() => branches.value.reduce((n, x) => n + x.feuilles.length, 0))
const niveauGlobal = computed(() => niveauBranche(branches.value.map((x) => x.niveau)))

const fermerAjout = (): void => { ajout.value = false; filtre.value = ''; creation.value = ''; erreur.value = ''; candidats.value = []; formulaire.value = undefined }
const basculer = (cle: string): void => {
  fermerAjout()
  ouverte.value = ouverte.value === cle ? undefined : cle
}

const chercher = async (): Promise<void> => {
  const b = courante.value
  const g = b?.section?.gerable
  if (b === undefined || g === undefined) return
  recherche.value = true
  try {
    const statuts = b.action === undefined ? undefined : champCible(b.action)?.statuts
    const r = await api.listerReferences({ texte: filtre.value.trim(), types: g.cibles, limite: 8, statuts })
    const pris = new Set(b.feuilles.map((f) => f.id))
    candidats.value = r.filter((x) => !pris.has(x.id))
  } catch {
    candidats.value = []
  } finally {
    recherche.value = false
  }
}
const ouvrirAjout = (cle: string): void => {
  if (ouverte.value !== cle) ouverte.value = cle
  ajout.value = true
  formulaire.value = undefined
  erreur.value = ''
  void chercher()
}
let minuteur: ReturnType<typeof setTimeout> | undefined
watch(filtre, () => {
  if (minuteur !== undefined) clearTimeout(minuteur)
  minuteur = setTimeout(() => void chercher(), 200)
})

const termine = (): void => {
  emit('change')
  fermerAjout()
}
/** Pose le lien : par le choix cliqué si la branche en a un ; sinon par l'action de la section (formulaire des attributs s'il en reste à saisir). */
const lier = async (b: Branche, cible: string, choix?: string): Promise<void> => {
  const lien = b.section?.gerable?.lien
  if (occupe.value || lien === undefined) return
  erreur.value = ''
  if (choix !== undefined && b.particularite.attribut !== undefined) {
    occupe.value = true
    try {
      await api.gererLien({ id: props.fiche.id, action: 'ajouter', lien: { type: lien, cible, [b.particularite.attribut]: choix } })
      termine()
    } catch (e) {
      dire(e)
    } finally {
      occupe.value = false
    }
    return
  }
  if (b.action === undefined) return
  const reduite = avecCible(b.action, cible)
  if (reduite.champs.length > 0) {
    formulaire.value = reduite
    return
  }
  await executer(async () => {
    await api.executerCommande(reduite.commande, construireCorps(reduite, {}, props.fiche.id).corps)
    termine()
  })
}
const retirer = async (b: Branche, cible: string): Promise<void> => {
  const lien = b.section?.gerable?.lien
  if (occupe.value || lien === undefined) return
  await executer(async () => {
    await api.gererLien(corpsRetraitLien(props.fiche.id, lien, cible))
    emit('change')
  })
}
/** Création rapide : le libellé seul, le reste prend des valeurs neutres à compléter plus tard, puis le lien est posé avec le premier choix. */
const creer = async (b: Branche): Promise<void> => {
  const titre = creation.value.trim()
  const type = b.particularite.creation
  const lien = b.section?.gerable?.lien
  if (occupe.value || titre === '' || type === undefined || lien === undefined) return
  await executer(async () => {
    const brouillon = brouillonRapide(type, titre, t('environnement.creer.texte_a_completer'))
    const cree = await (type === 'gap' ? api.creerGap(brouillon) : api.creerApplication(brouillon))
    const premier = b.particularite.choix?.[0]
    const attribut = b.particularite.attribut
    if (attribut !== undefined && premier !== undefined) {
      await api.gererLien({ id: props.fiche.id, action: 'ajouter', lien: { type: lien, cible: cree.id, [attribut]: premier } })
    }
    termine()
  })
}
const actionDediee = (d: 'adr' | 'lots'): void => emit('ouvrir', d === 'lots' ? 'lots' : 'decisions')
</script>

<template>
  <section
    class="environnement"
    :aria-label="t('environnement.titre_objet')"
  >
    <header class="entete">
      <h2>{{ estInitiative ? t('environnement.titre') : t('environnement.titre_objet') }}</h2>
      <span class="espace" />
      <button
        v-if="ajout"
        type="button"
        class="bouton"
        @click="fermerAjout"
      >
        {{ CROIX }} {{ t('environnement.fermer_ajout') }}
      </button>
      <div
        class="bascule"
        role="group"
        :aria-label="t('environnement.vue.etiquette')"
      >
        <button
          type="button"
          :aria-pressed="vue === 'arbre'"
          @click="vue = 'arbre'"
        >
          {{ t('environnement.vue.arbre') }}
        </button>
        <button
          type="button"
          :aria-pressed="vue === 'tableau'"
          @click="vue = 'tableau'"
        >
          {{ t('environnement.vue.tableau') }}
        </button>
      </div>
    </header>
    <MessageErreur
      :message="erreur"
    />

    <div
      v-if="vue === 'arbre'"
      class="arbre"
    >
      <div class="racine">
        <PastilleEtat :niveau="niveauGlobal" />
        <div>
          <IdLink :id="fiche.id" />
          <p class="titre">
            {{ fiche.titre }}
          </p>
          <p class="compte">
            {{ total }}
          </p>
        </div>
      </div>
      <ul class="branches">
        <li
          v-for="x in branches"
          :key="x.cle"
          class="groupe"
          :class="{ ouvert: ouverte === x.cle }"
        >
          <div
            class="branche"
            :class="{ vide: x.feuilles.length === 0 }"
          >
            <button
              type="button"
              class="tete"
              :aria-expanded="ouverte === x.cle"
              :aria-label="t(ouverte === x.cle ? 'environnement.replier' : 'environnement.deplier', { branche: x.libelle })"
              @click="basculer(x.cle)"
            >
              <PastilleEtat :niveau="x.niveau" />
              <span class="libelle">{{ x.libelle }}</span>
              <span class="nombre">{{ x.feuilles.length }}</span>
              <span
                class="chevron"
                aria-hidden="true"
              >{{ ouverte === x.cle ? '‹' : '›' }}</span>
            </button>
            <button
              v-if="x.gerable"
              type="button"
              class="plus"
              :aria-label="t('environnement.ajouter', { branche: x.libelle })"
              @click="ouvrirAjout(x.cle)"
            >
              {{ PLUS }}
            </button>
            <button
              v-else-if="x.cle === CLE_ENJEUX_SERVIS && peutRattacher"
              type="button"
              class="plus"
              :aria-label="t('enjeux.servis.rattacher')"
              @click="fenetreEnjeux = true"
            >
              {{ PLUS }}
            </button>
            <button
              v-else-if="x.particularite.dedie !== undefined"
              type="button"
              class="pilule"
              @click="actionDediee(x.particularite.dedie)"
            >
              {{ t(`environnement.dedie.${x.particularite.dedie}`) }}
            </button>
          </div>

          <div
            v-if="ouverte === x.cle && !ajout"
            class="feuilles"
          >
            <p
              v-if="x.feuilles.length === 0"
              class="aucun"
            >
              {{ t('environnement.vide') }}
            </p>
            <div
              v-for="f in x.feuilles"
              :key="f.id"
              class="feuille"
            >
              <PastilleEtat
                :niveau="f.niveau"
                petite
              />
              <span
                v-if="f.servi"
                :class="['lien', f.servi.lien]"
              >{{ t(`enjeux.servis.lien.${f.servi.lien}`) }}</span>
              <span
                v-if="f.servi"
                class="code"
              >{{ f.servi.code }}</span>
              <IdLink
                v-else
                :id="f.id"
              />
              <span class="nom">{{ f.titre }}</span>
              <span
                v-if="f.servi"
                class="etat"
              >{{ f.servi.lien === 'direct' ? t(`enjeux.servis.niveau.${f.servi.niveau}`) : t('enjeux.servis.lien.calcule') }}</span>
              <span
                v-if="f.attribut"
                class="etat"
              >{{ te(`environnement.choix.${f.attribut}`) ? t(`environnement.choix.${f.attribut}`) : f.attribut }}</span>
              <button
                v-if="x.gerable || (f.servi?.lien === 'direct' && peutRattacher)"
                type="button"
                class="retirer"
                :aria-label="f.servi ? t('enjeux.servis.retirer', { code: f.servi.code }) : t('environnement.retirer', { id: f.id })"
                :disabled="occupe"
                @click="f.servi ? retirerEnjeuServi(f.id) : retirer(x, f.id)"
              >
                {{ CROIX }}
              </button>
            </div>
          </div>

          <div
            v-else-if="ouverte === x.cle && ajout"
            class="feuilles ajout"
          >
            <input
              v-model="filtre"
              type="search"
              class="filtre"
              :aria-label="t('environnement.filtre', { branche: x.libelle })"
              :placeholder="t('environnement.filtre', { branche: x.libelle })"
            >
            <FormulaireCommande
              v-if="formulaire"
              :action="formulaire"
              :id-objet="fiche.id"
              @fait="termine"
              @ferme="formulaire = undefined"
            />
            <template v-else>
              <p
                v-if="recherche"
                class="aucun"
              >
                {{ t('environnement.chargement') }}
              </p>
              <p
                v-else-if="candidats.length === 0"
                class="aucun"
              >
                {{ t('environnement.aucun_candidat') }}
              </p>
              <div
                v-for="c in candidats"
                :key="c.id"
                class="feuille"
              >
                <IdLink :id="c.id" />
                <span class="nom">{{ c.titre }}</span>
                <span class="choix">
                  <template v-if="x.particularite.choix">
                    <button
                      v-for="o in x.particularite.choix"
                      :key="o"
                      type="button"
                      class="bouton"
                      :disabled="occupe"
                      :aria-label="t('environnement.ajouter_choix', { id: c.id, choix: t(`environnement.choix.${o}`) })"
                      @click="lier(x, c.id, o)"
                    >
                      {{ t(`environnement.choix.${o}`) }}
                    </button>
                  </template>
                  <button
                    v-else
                    type="button"
                    class="bouton"
                    :disabled="occupe"
                    :aria-label="t('environnement.ajouter_simple', { id: c.id })"
                    @click="lier(x, c.id)"
                  >
                    {{ t('environnement.ajouter_a') }}
                  </button>
                </span>
              </div>
              <form
                v-if="x.particularite.creation"
                class="creation"
                @submit.prevent="creer(x)"
              >
                <span aria-hidden="true">{{ PLUS }}</span>
                <input
                  v-model="creation"
                  type="text"
                  maxlength="200"
                  :aria-label="t(`environnement.creer.libelle_${x.particularite.creation}`)"
                  :placeholder="`${t(`environnement.creer.${x.particularite.creation}`)}… (${t('environnement.creer.a_completer')})`"
                >
                <button
                  type="submit"
                  class="bouton"
                  :disabled="occupe || creation.trim() === ''"
                >
                  {{ t(`environnement.creer.${x.particularite.creation}`) }}
                </button>
              </form>
            </template>
          </div>
        </li>
      </ul>
    </div>

    <div
      v-else
      class="tableaux"
    >
      <template
        v-for="(s, i) in sections"
        :key="s.cle"
      >
        <SectionLiens
          :section="s"
          :id-objet="fiche.id"
          @change="emit('change')"
        />
        <TableauEnjeuxServis
          v-if="i === 0 && enjeuxServis !== undefined"
          :lignes="enjeuxServis"
          :modifiable="peutRattacher"
          @rattacher="fenetreEnjeux = true"
          @retirer="retirerEnjeuServi"
        />
      </template>
    </div>
    <FenetreEnjeuxServis
      v-if="fenetreEnjeux && enjeuxServis !== undefined"
      :initiative="fiche.id"
      :titre="fiche.titre"
      :lignes="enjeuxServis"
      @fait="enjeuxRattaches"
      @ferme="fenetreEnjeux = false"
    />
  </section>
</template>

<style scoped>
.environnement { display: grid; gap: 0.75rem; padding: 1rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
@media (max-width: 56.25rem) { .environnement { grid-template-columns: minmax(0, 1fr); } }
.entete { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
h2 { margin: 0; font-size: 1.05rem; }
.espace { flex: 1; }
.bascule { display: inline-flex; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; }
.bascule button { font: inherit; padding: 0.3rem 0.8rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.bascule button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.erreur { margin: 0; }
.arbre { display: grid; grid-template-columns: minmax(12rem, 16rem) 1fr; gap: 1.5rem; align-items: start; }
.racine { display: flex; gap: 0.75rem; align-items: flex-start; padding: 0.75rem; border: 2px solid var(--couleur-accent); border-radius: var(--rayon); }
.racine .titre { margin: 0.25rem 0 0; font-weight: 600; }
.racine .compte { margin: 0.25rem 0 0; color: var(--texte-secondaire); }
.branches { list-style: none; margin: 0; padding: 0 0 0 1rem; border-left: 2px solid var(--bordure); display: grid; gap: 0.5rem; min-width: 0; }
@media (max-width: 56.25rem) { .branches { grid-template-columns: minmax(0, 1fr); } }
.groupe { display: grid; gap: 0.4rem; min-width: 0; }
@media (max-width: 56.25rem) { .groupe { grid-template-columns: minmax(0, 1fr); } }
.branche { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; min-width: 0; }
.branche.vide .tete { opacity: 0.6; }
.tete { display: flex; align-items: center; gap: 0.6rem; width: 18rem; max-width: 100%; padding: 0.4rem 0.6rem; font: inherit; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; white-space: nowrap; text-align: left; }
.ouvert > .branche .tete { border-color: var(--couleur-accent); }
.libelle { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
.nombre { color: var(--texte-secondaire); }
.chevron { color: var(--texte-secondaire); }
.plus { width: 2rem; height: 2rem; border-radius: 50%; border: 1px dashed var(--couleur-accent); background: var(--surface); color: var(--couleur-accent); font: inherit; font-size: 1.2rem; cursor: pointer; }
.pilule { font: inherit; padding: 0.25rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: 999px; background: var(--surface); color: var(--couleur-accent); cursor: pointer; white-space: nowrap; }
.feuilles { display: grid; gap: 0.35rem; margin-left: 2rem; padding-left: 1rem; border-left: 2px solid var(--bordure); min-width: 0; }
@media (max-width: 56.25rem) { .feuilles { grid-template-columns: minmax(0, 1fr); } }
.feuille { display: flex; align-items: center; gap: 0.6rem; padding: 0.3rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); min-width: 0; }
.nom { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.etat { color: var(--texte-secondaire); font-size: 0.85rem; }
.lien { display: inline-block; padding: 0.05rem 0.6rem; border-radius: 999px; font-size: 0.75rem; font-weight: 700; background: var(--surface-douce); white-space: nowrap; }
.lien.direct { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.code { font-family: ui-monospace, Consolas, monospace; font-size: 0.85rem; padding: 0.05rem 0.4rem; border-radius: 6px; background: var(--surface-douce); }
.choix { display: inline-flex; gap: 0.35rem; flex-wrap: wrap; }
.retirer { border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; font-size: 1.1rem; }
.aucun { margin: 0; color: var(--texte-secondaire); }
.filtre, .creation input { font: inherit; padding: 0.35rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); min-width: 0; }
.creation { display: flex; align-items: center; gap: 0.6rem; padding: 0.3rem 0.6rem; border: 1px dashed var(--couleur-accent); border-radius: var(--rayon-petit); }
.creation input { flex: 1; }
.tableaux { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .tableaux { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 52rem) { .arbre { grid-template-columns: minmax(0, 1fr); } .tete { width: 100%; } }
</style>
