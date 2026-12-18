<script setup lang="ts">
import { titreLisible } from '~/utils/dates'
import { useI18n } from 'vue-i18n'

import type { ElementFil } from '~/utils/menu'

/** Barre haute : fil d'Ariane et titre, recherche globale, thème, utilisateur et rôle. */
const props = defineProps<{ titre: string; fil?: readonly ElementFil[]; sousTitre?: string | undefined }>()
/** Le fil ne répète pas le titre de la page : on retire son dernier maillon s'il le redit. */
const filAffiche = computed(() => (props.fil ?? []).filter((e, i, tous) => !(i === tous.length - 1 && !e.to && e.libelle === props.titre)))
const { t } = useI18n()
const { etat, deconnecter, peutVoirEnTantQue } = useSession()
/** « Voir en tant que » : réservé à l'admin (le profil réel, jamais le profil vu). */
const voirOuvert = ref(false)
const ouvrirVoir = (): void => {
  fermer()
  voirOuvert.value = true
}
const { basculer: pleinEcran } = usePleinEcran()
const { ouvert: tiroirOuvert, basculer: basculerTiroir } = useTiroir()
const { ouvert: aideOuverte, basculer: basculerAide } = useAide()
const ouvert = ref(false)
/** Barre étroite (téléphone, ou panneau de l'assistant ouvert) : la recherche est une icône qui déroule le champ sur sa propre ligne. */
const rechercheOuverte = ref(false)
const barre = ref<HTMLElement | null>(null)
const ouvrirRecherche = async (): Promise<void> => {
  rechercheOuverte.value = !rechercheOuverte.value
  if (!rechercheOuverte.value) return
  await nextTick()
  barre.value?.querySelector<HTMLInputElement>('.recherche-barre input')?.focus()
}
const conteneur = ref<HTMLElement | null>(null)
const occupe = ref(false)
const fermer = (): void => {
  ouvert.value = false
}
const surClicExterieur = (e: MouseEvent): void => {
  if (ouvert.value && conteneur.value !== null && !conteneur.value.contains(e.target as Node)) fermer()
}
const surTouche = (e: KeyboardEvent): void => {
  if (e.key === 'Escape' && ouvert.value) {
    fermer()
    ;(conteneur.value?.querySelector('button.compte') as HTMLElement | null)?.focus()
  }
}
onMounted(() => {
  document.addEventListener('click', surClicExterieur)
  document.addEventListener('keydown', surTouche)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', surClicExterieur)
  document.removeEventListener('keydown', surTouche)
})
const echec = ref(false)
const seDeconnecter = async (): Promise<void> => {
  occupe.value = true
  echec.value = false
  try {
    await deconnecter()
  } catch {
    // La session n'a pas pu être terminée : on le dit, le bouton redevient actif.
    echec.value = true
    occupe.value = false
  }
}
const route = useRoute()
watch(() => route.path, fermer)
const initiales = computed(() =>
  (etat.value.nom ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m.charAt(0).toUpperCase())
    .join(''),
)
/** Rôle le plus élevé (l'ordre des groupes de l'IdP n'est pas garanti). */
const ROLES = ['architecte', 'decideur', 'porteur', 'lecteur', 'responsable_production'] as const
const roleLibelle = computed(() => {
  const r = ROLES.find((x) => etat.value.roles.includes(x))
  // Le rôle Entra « architecte » donne l'accès complet : il s'affiche Admin (carte des accès du 18 décembre 2026).
  return r ? t(`socle.role.${r === 'architecte' ? 'admin' : r}`) : ''
})
</script>

<template>
  <header
    ref="barre"
    class="barre"
    :class="{ 'recherche-ouverte': rechercheOuverte }"
  >
    <button
      type="button"
      class="burger"
      aria-controls="menu-lateral"
      :aria-expanded="tiroirOuvert"
      :aria-label="t('navigation.ouvrir_menu')"
      @click="basculerTiroir"
    >
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
    <div class="titres">
      <nav
        v-if="filAffiche.length > 0"
        :aria-label="t('socle.fil')"
        class="fil"
      >
        <template
          v-for="e in filAffiche"
          :key="e.libelle"
        >
          <NuxtLink
            v-if="e.to"
            :to="e.to"
          >{{ e.libelle }}</NuxtLink>
          <span v-else>{{ e.libelle }}</span>
          <span aria-hidden="true"> / </span>
        </template>
      </nav>
      <h1 class="titre">
        {{ titreLisible(titre) }}
      </h1>
      <span
        v-if="sousTitre"
        class="sous-titre"
      >{{ sousTitre }}</span>
    </div>
    <!-- Pas de recherche globale pour une personne sans rôle : elle ne lit que les idées (LLD ideation § 3.1) -->
    <RechercheGlobale
      v-if="!etat.sansRole"
      class="recherche-barre"
    />
    <button
      v-if="!etat.sansRole"
      type="button"
      class="loupe"
      :aria-expanded="rechercheOuverte"
      :aria-label="t('recherche.etiquette')"
      @click="ouvrirRecherche"
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle
          cx="11"
          cy="11"
          r="7"
        />
        <path d="m20 20-3.5-3.5" />
      </svg>
    </button>
    <button
      type="button"
      class="plein-ecran"
      :title="t('socle.plein_ecran.entrer')"
      :aria-label="t('socle.plein_ecran.entrer')"
      @click="pleinEcran"
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
      </svg>
    </button>
    <div
      ref="conteneur"
      class="utilisateur"
    >
      <button
        type="button"
        class="bouton-aide"
        aria-controls="aide-page"
        :aria-expanded="aideOuverte"
        :title="t('aide.bouton_titre')"
        @click="basculerAide"
      >
        <span
          class="point"
          aria-hidden="true"
        >?</span>
        <span class="libelle-aide">{{ t('aide.bouton') }}</span>
      </button>
      <template v-if="etat.connecte">
        <button
          type="button"
          class="compte"
          aria-controls="menu-compte"
          :aria-expanded="ouvert"
          :aria-label="t('socle.session.compte', { nom: [etat.nom ?? t('socle.session.inconnu'), roleLibelle].filter((x) => x).join(' ') })"
          @click="ouvert = !ouvert"
        >
          <span class="qui">
            <span class="nom">{{ etat.nom ?? t('socle.session.inconnu') }}</span>
            <span
              v-if="roleLibelle"
              class="role"
            >{{ roleLibelle }}</span>
          </span>
          <span
            class="avatar"
            aria-hidden="true"
          >{{ initiales }}</span>
        </button>
        <div
          v-if="ouvert"
          id="menu-compte"
          class="menu-compte"
          role="group"
          :aria-label="t('socle.session.menu')"
        >
          <p class="menu-nom">
            {{ etat.nom ?? t('socle.session.inconnu') }}
          </p>
          <p
            v-if="roleLibelle"
            class="menu-role"
          >
            {{ roleLibelle }}
          </p>
          <button
            v-if="peutVoirEnTantQue"
            type="button"
            class="deconnexion voir-en-tant-que"
            @click="ouvrirVoir"
          >
            {{ t('profils.voir.action') }}
          </button>
          <BasculeTheme class="theme-compte" />
          <button
            type="button"
            class="deconnexion"
            :disabled="occupe"
            @click="seDeconnecter"
          >
            {{ t('socle.session.deconnecter') }}
          </button>
          <p
            v-if="echec"
            class="menu-echec"
            role="alert"
          >
            {{ t('socle.session.echec') }}
          </p>
        </div>
      </template>
      <a
        v-else-if="etat.chargee"
        class="connexion"
        href="/auth/connexion"
      >{{ t('socle.session.connecter') }}</a>
    </div>
    <DialogueVoirEnTantQue
      v-if="voirOuvert"
      @ferme="voirOuvert = false"
    />
  </header>
</template>

<style scoped>
.barre {
  container: barre / inline-size;
  display: flex;
  align-items: center;
  gap: 1.25rem;
  min-height: var(--barre-hauteur);
  padding: 0.6rem 2rem;
  background: var(--surface);
  border-bottom: 1px solid var(--bordure);
}
.titres { display: flex; align-items: baseline; gap: 0.5rem; flex: 1 1 20rem; min-width: 0; }
.burger { display: none; flex: none; width: 2.4rem; height: 2.4rem; place-items: center; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; }
.utilisateur { flex: none; white-space: nowrap; }
.fil { color: var(--texte-secondaire); white-space: nowrap; min-width: 0; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; }
.fil a { color: inherit; text-decoration: none; }
.titre { margin: 0; font-size: 1.25rem; flex: 0 0 auto; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sous-titre { flex: 1 1 0; min-width: 0; overflow: hidden; color: var(--texte-secondaire); font-size: 0.85rem; text-overflow: ellipsis; white-space: nowrap; }
.utilisateur { position: relative; display: flex; align-items: center; gap: 0.6rem; }
.compte { display: flex; align-items: center; gap: 0.6rem; background: none; border: 0; padding: 0.25rem; border-radius: 0.5rem; cursor: pointer; color: inherit; font: inherit; }
.compte:focus-visible, .connexion:focus-visible, .deconnexion:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.menu-compte {
  position: absolute; top: calc(100% + 0.4rem); right: 0; z-index: 20; min-width: 14rem; display: grid; gap: 0.35rem;
  padding: 0.9rem 1rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: 0.5rem;
}
.menu-nom { margin: 0; font-weight: 600; }
.menu-echec { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.menu-role { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.deconnexion, .connexion {
  margin-top: 0.4rem; padding: 0.45rem 0.9rem; border-radius: 0.375rem; border: 1px solid var(--bordure); background: var(--surface);
  color: inherit; font: inherit; cursor: pointer; text-align: center; text-decoration: none;
}
.connexion { margin-top: 0; background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: transparent; }
.qui { display: grid; text-align: right; line-height: 1.2; }
@media (max-width: 56.25rem) { .qui { grid-template-columns: minmax(0, 1fr); } }
.role { font-size: 0.8125rem; color: var(--texte-secondaire); }
.avatar {
  display: inline-grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  background: var(--couleur-accent);
  color: var(--couleur-sur-accent);
  font-weight: 600;
  font-size: 0.875rem;
}
.plein-ecran { flex: none; width: 2.4rem; height: 2.4rem; font: inherit; font-size: 1.1rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; }
.plein-ecran:hover { background: var(--surface-douce); }
/* Entre 901 et 1200 px : le nom et le rôle du compte cèdent la place à l'avatar, pour que la barre tienne à côté du menu (240 px). */
@media (max-width: 75rem) {
  .qui { display: none; }
}
/* Largeur étroite (téléphone, pliable fermé ou ouvert) : le menu est un tiroir ouvert par le burger ; la recherche passe sur sa propre ligne. */
@media (max-width: 56.25rem) {
  .burger { display: inline-grid; }
  .barre { flex-wrap: wrap; gap: 0.5rem 0.75rem; padding: 0.6rem 1rem; }
  .titres { flex: 1 1 0; }
  .recherche-barre { order: 5; flex: 1 1 100%; width: 100%; }
}
/* Téléphone : la barre passe à la ligne et le nom du compte (porté par le nom accessible du bouton) cède la place à l'avatar. */
@media (max-width: 40rem) {
  .barre { flex-wrap: wrap; gap: 0.5rem 0.75rem; padding: 0.6rem 1rem; }
  .fil { display: none; }
}
/* Barre étroite (la largeur de la barre, pas celle de la fenêtre : le panneau de l'assistant la rétrécit) : le titre prend la place, la recherche devient une icône. */
.loupe { display: none; flex: none; width: 2.4rem; height: 2.4rem; place-items: center; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; }
.loupe[aria-expanded='true'] { color: var(--couleur-accent); border-color: var(--couleur-accent); }
@container barre (max-width: 62rem) {
  .loupe { display: inline-grid; }
  .recherche-barre { display: none; }
  .recherche-ouverte .recherche-barre { display: block; order: 5; flex: 1 1 100%; width: 100%; }
  .barre { flex-wrap: wrap; }
  .titres { flex: 1 1 0; }
}
.bouton-aide { flex: none; display: inline-flex; align-items: center; gap: 0.4rem; height: 2.4rem; padding: 0 0.75rem 0 0.5rem; font: inherit; font-size: 0.9rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; }
.bouton-aide:hover, .bouton-aide[aria-expanded='true'] { background: var(--surface-douce); border-color: var(--couleur-accent); }
.bouton-aide .point { display: inline-grid; place-items: center; width: 1.4rem; height: 1.4rem; font-weight: 700; color: var(--couleur-sur-accent); background: var(--couleur-accent); border-radius: 50%; }
/* Barre étroite : le « ? » seul, le libellé reste lu par le nom accessible (title) et le texte masqué. */
@container barre (max-width: 40rem) {
  .bouton-aide { padding: 0 0.5rem; }
  .libelle-aide { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
.theme-compte { margin: 0.4rem 0; }
</style>
