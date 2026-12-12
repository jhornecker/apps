# UX-E15-F09 · Publication des images versionnées par la CI

**Epic** : UX-E15 · **Périmètre** : `.github/workflows` (PR séparée) · **LLD** : § 2.5 · **État** : écrit, jamais lancé (12 déc.)

## Story

En tant qu'opérateur, je veux tirer une version donnée de Cadre pour chaque client, sans construire les images sur la VM.

## Règles

- Images `ghcr.io/jhornecker/cadre-{api,front,mcp,rendu}:<version>`, privées, construites une fois par version.
- Un client peut rester sur une version pendant qu'un autre monte.
- Installer une VM **sans cloner le code** : un paquet d'installation (spawner et hub compilés en un fichier chacun, chart Helm, scripts, exemples) publié à côté des images.
- Un seul jeton GitHub en lecture (`read:packages`) suffit sur la VM : pour les images et pour le paquet.

## Réalisation

- `.github/workflows/cadre-publication.yml`, sur un tag `cadre-v<version>` ou à la main : tests du spawner et du hub, 4 images (amd64, arm64 en option ; SBOM et provenance), puis le paquet : image « fichiers seulement » `ghcr.io/jhornecker/cadre-installation:<version>`, archive jointe à la release `cadre-v<version>` (prérelease), chart en OCI `oci://ghcr.io/jhornecker/charts/cadre`.
- `infrastructure/paquet/fabriquer.sh <version>` fabrique le paquet (esbuild) ; il se lance aussi à la main. `paquet/README-VM.md` devient le README du paquet.
- Les scripts (`deployer.sh`, `hub.sh`, `spawner.sh`) reconnaissent le paquet (fichier `VERSION`) : rien à construire, hub empaqueté, version des images par défaut = celle du paquet.

## Vérifié / pas vérifié

- Vérifié : paquet fabriqué et lancé depuis un dossier vide (spawner `aide` et `etat`, hub en mode dev qui répond 200) ; workflow validé par actionlint.
- Pas vérifié : le workflow n'a jamais tourné (aucun tag poussé) ; `docker create`/`docker cp` du paquet et `docker login` sur une VM ; arm64.
