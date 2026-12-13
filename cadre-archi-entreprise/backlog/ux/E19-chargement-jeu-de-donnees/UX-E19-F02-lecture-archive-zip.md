# UX-E19-F02 · Lecture sûre d'un zip

**Epic** : UX-E19 · **Périmètre** : paquet `adaptateurs/archives` · **LLD** : § 7.1 · **Dépend de** : F01

## Story
En tant qu'architecte, je veux que le zip déposé soit lu sans risque, pour qu'un fichier piégé ne compromette pas le serveur.

## Critères d'acceptation
- [ ] Refus : zip-slip, liens symboliques, entrées chiffrées, en-têtes discordants.
- [ ] Plafonds : 48 Mio, 256 Mio décompressés, 50 000 entrées ; bombe de décompression bloquée avant et pendant la lecture.
- [ ] Sans API `node:` (utilisable par la maquette).
