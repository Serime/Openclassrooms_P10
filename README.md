# Tchat Your Car Your Way : preuve de concept

Un client discute en direct avec un conseiller.

Ce projet vérifie que l'architecture proposée fonctionne sur sa partie la plus incertaine : le tchat.
Ce n'est pas un produit fini.

**Ce qu'il démontre**

- Un échange en direct entre deux personnes reliées à deux copies différentes de l'API.
- Aucun message perdu, doublé ou désordonné après une coupure.
- Le refus d'accès à la conversation d'un autre client.
- L'attribution d'une demande à un seul conseiller.
- Un tchat utilisable au clavier et conçu pour les lecteurs d'écran.

**Ce qu'il ne fait pas :** réservation, paiement, hébergement Azure, e-mails, traductions, habillage
graphique, horaires du service client, tenue en charge.

## Sommaire

1. [Démarrer](#1-démarrer)
2. [Essayer le tchat](#2-essayer-le-tchat)
3. [Comprendre le fonctionnement](#3-comprendre-le-fonctionnement)
4. [Se repérer dans le code](#4-se-repérer-dans-le-code)
5. [Modifier le code](#5-modifier-le-code)
6. [Lancer les tests](#6-lancer-les-tests)
7. [Protéger les secrets](#7-protéger-les-secrets)
8. [Résoudre un problème](#8-résoudre-un-problème)
9. [Connaître les limites](#9-connaître-les-limites)

## 1. Démarrer

**À installer avant :** [Git](https://git-scm.com) et [Docker Desktop](https://www.docker.com/products/docker-desktop/).
Docker Desktop doit être ouvert. Node.js n'est utile que pour modifier le code et lancer certains tests.

Toutes les commandes se lancent dans un terminal, depuis le dossier du projet.

Créez votre fichier de réglages :

```sh
cp .env.example .env
```

Démarrez l'ensemble. La première fois prend quelques minutes :

```sh
docker compose up -d --build
```

Ouvrez <http://localhost:8080>. La page de connexion s'affiche : c'est prêt.

Pour tout arrêter en gardant les messages :

```sh
docker compose stop
```

Pour tout effacer et repartir de zéro :

```sh
docker compose down -v
```

## 2. Essayer le tchat

Quatre comptes sont créés au démarrage. Leur mot de passe commun est la valeur de `DEMO_PASSWORD`
dans votre fichier `.env`.

| E-mail | Rôle |
|---|---|
| `lea@example.test` | Cliente |
| `tom@example.test` | Client |
| `nora@example.test` | Conseillère |
| `hugo@example.test` | Conseiller |

Un navigateur ne garde qu'une session par site. Pour jouer les deux rôles, ouvrez **une fenêtre normale
et une fenêtre de navigation privée**.

1. **Échanger.** Connectez Léa et Nora. Léa choisit un motif et démarre. Nora prend la demande en charge.
   Écrivez des deux côtés.
2. **Vérifier les deux copies.** En bas de page, « Relié à l'API » indique une copie différente pour
   chacune. Si c'est la même, rechargez l'une des deux pages.
3. **Couper la connexion.** Côté Léa, cliquez sur « Couper la connexion », puis écrivez un message : il
   reste en attente. Nora écrit aussi. Cliquez sur « Rétablir la connexion » : chacune retrouve tout, dans
   l'ordre et sans doublon.
4. **Arrêter une copie de l'API.** Lancez la commande ci-dessous. Les personnes reliées à cette copie
   passent sur l'autre en quelques secondes.

   ```sh
   docker compose stop api-1
   ```

   Remettez-la ensuite en route :

   ```sh
   docker compose start api-1
   ```

5. **Naviguer au clavier.** Tabulation pour avancer, flèches pour le motif, Entrée pour envoyer,
   Maj + Entrée pour aller à la ligne.

## 3. Comprendre le fonctionnement

```mermaid
flowchart LR
  navigateur[Navigateur] --> repartiteur[Répartiteur<br>Caddy]
  repartiteur -->|pages| site[Site<br>Next.js]
  repartiteur -->|/api| api1[API, copie 1<br>NestJS]
  repartiteur -->|/api| api2[API, copie 2<br>NestJS]
  api1 <--> base[(PostgreSQL<br>données et relais)]
  api2 <--> base
```

Le navigateur parle à l'API de deux façons :

- **en REST** pour ouvrir, prendre en charge ou clôturer une conversation ;
- **en WebSocket**, avec Socket.IO, pour les messages. La connexion reste ouverte, donc l'API peut écrire
  au navigateur sans attendre une demande.

### Le trajet d'un message

1. Le navigateur donne au message un **identifiant unique**, l'affiche « en attente » et l'envoie.
2. L'API vérifie la session, le contenu et le droit d'écrire dans cette conversation.
3. Elle verrouille la conversation, donne au message le **numéro suivant** et l'enregistre.
4. Elle prévient tous les navigateurs concernés. PostgreSQL relaie l'annonce à l'autre copie.
5. Elle confirme à l'expéditeur. Le message n'est plus « en attente ».

Après une coupure, le navigateur envoie le dernier numéro reçu : l'API répond avec les messages manqués.
Il renvoie aussi ses messages en attente, avec le **même identifiant** : l'API reconnaît ceux qu'elle a déjà.

### Où se trouve chaque garantie

| Garantie | Comment | Où |
|---|---|---|
| Pas de perte | Enregistrer avant d'annoncer, puis redemander les messages manqués | `sendMessage` dans `chat.service.ts`, `synchronize` dans `use-conversation.ts` |
| Pas de doublon | Identifiant unique, contrôlé aussi par la base | `message_once` dans `schema.ts` |
| Pas de désordre | Numéro donné sous verrou, contrôlé aussi par la base | `sendMessage`, `message_order` dans `schema.ts` |
| Pas d'accès indu | Même règle pour lire et écrire ; un refus répond « introuvable » | `conversation.rules.ts` |
| Un seul conseiller | La base ne modifie la demande que si elle est encore libre | `assignConversation` dans `chat.service.ts` |
| Lecture par un lecteur d'écran | Zone invisible annoncée sans déplacer le focus | `message-announcer.tsx` |

## 4. Se repérer dans le code

```text
packages/contracts/   Ce que le site et l'API s'échangent : types et règles de saisie (Zod)
apps/api/src/
  main.ts             Démarrage de l'API
  config.ts           Lecture et contrôle des réglages
  app-error.ts        Erreurs lisibles par l'utilisateur
  database/           Tables (schema.ts), création des tables, comptes de démonstration
  identity/           Connexion et sessions (Better Auth), mots de passe (Argon2id)
  chat/               Le tchat
    conversation.rules.ts   Les règles, sans base ni réseau
    chat.service.ts         Les actions : ouvrir, prendre en charge, envoyer, clôturer
    chat.controller.ts      L'entrée REST
    chat.gateway.ts         L'entrée WebSocket
    chat.notifier.ts        Les annonces envoyées aux navigateurs
    postgres-io.adapter.ts  Le relais entre les copies
apps/api/drizzle/     Les mêmes tables, en SQL (fichiers générés)
apps/web/src/
  app/                Les deux pages : connexion et tchat
  components/         Les éléments affichés
  lib/                La connexion temps réel et la liste des messages
tests/                Tests avec de vraies copies de l'API, puis dans un navigateur
deploy/Caddyfile      Réglages du répartiteur
compose.yaml          Tous les services lancés par Docker
```

**Par où commencer la lecture ?** `conversation.rules.ts`, puis `chat.service.ts`, puis `chat.gateway.ts`.

| Outil | Rôle |
|---|---|
| TypeScript | JavaScript avec des types : beaucoup d'erreurs apparaissent avant l'exécution |
| NestJS | Organise l'API en modules |
| Next.js, React | Construisent les pages |
| React Aria | Fournit des champs et boutons utilisables au clavier et au lecteur d'écran |
| Socket.IO | Gère la connexion en direct et la reconnexion |
| PostgreSQL, Drizzle | Base de données, et son accès en TypeScript |
| Better Auth | Gère la connexion et les sessions |
| Zod | Vérifie les données reçues |

## 5. Modifier le code

**À installer en plus :** [Node.js 26](https://nodejs.org) (la version 22.13 ou une plus récente convient).

```sh
npm ci
```

Après une modification, relancez la commande de démarrage, puis rechargez la page. Docker ne reconstruit
que ce qui a changé : comptez moins d'une minute.

```sh
docker compose up -d --build
```

### Exemple : ajouter un motif de conversation

1. Dans `packages/contracts/src/index.ts`, ajoutez `'INVOICE'` à la liste `TOPICS`.
2. Dans `apps/web/src/lib/labels.ts`, ajoutez `INVOICE: 'Une facture'` à `TOPIC_LABELS`. Si vous l'oubliez,
   `npm run typecheck` le signale.
3. Dans `apps/api/src/database/schema.ts`, ajoutez `'INVOICE'` à la règle `conversation_topic`.
4. Générez le fichier SQL correspondant, puis relisez-le dans `apps/api/drizzle` :

   ```sh
   npm run db:generate
   ```

5. Appliquez le changement :

   ```sh
   docker compose up -d --build
   ```

**Règle à retenir :** ne modifiez jamais un fichier SQL déjà appliqué. Changez `schema.ts` et générez un
nouveau fichier.

## 6. Lancer les tests

| Commande | Ce qui est vérifié | Il faut |
|---|---|---|
| `npm test` | Les règles et la liste des messages, seules | Node.js |
| `docker compose run --rm --build tests` | Les garanties, avec les deux copies de l'API et la base | Docker |
| `npm run test:e2e` | Le parcours complet au clavier et l'accessibilité | Node.js, Google Chrome, application démarrée |
| `npm run typecheck` | Les types | Node.js |
| `npm run lint` | Les règles d'écriture du code | Node.js |

Les tests ajoutent des conversations dans la base. Avant une démonstration, effacez-les :
`docker compose down -v`, puis `docker compose up -d`.

Sur GitHub, ces contrôles sont lancés à chaque envoi de code (`.github/workflows/ci.yml`).

## 7. Protéger les secrets

- `.env` contient vos mots de passe et votre clé. Git l'ignore : ne l'envoyez jamais.
- `.env.example` contient seulement des valeurs de démonstration. Ne les utilisez pas ailleurs.
- Les mots de passe des comptes ne sont jamais enregistrés : la base garde une empreinte Argon2id.
- Seul le répartiteur est accessible, et seulement depuis votre machine. La base et l'API restent à
  l'intérieur de Docker.

En production, les secrets seraient rangés dans un coffre-fort Azure.

## 8. Résoudre un problème

Regardez d'abord l'état des services, puis leurs messages :

```sh
docker compose ps -a
```

```sh
docker compose logs prepare api-1 api-2 web
```

Le service `prepare` affiche « Exited (0) » : c'est normal, il crée les tables puis s'arrête.

| Problème | Solution |
|---|---|
| « Copiez .env.example en .env » | Le fichier `.env` manque : voir la partie 1 |
| « port is already allocated » | Changez `APP_PORT` dans `.env`, par exemple `8090`, puis relancez. Ouvrez la nouvelle adresse |
| La connexion échoue avec `127.0.0.1` | Utilisez `localhost` : l'API n'accepte que cette adresse |
| « service "prepare" didn't complete successfully » après un changement de `POSTGRES_PASSWORD` | La base garde l'ancien mot de passe. `docker compose down -v` l'efface, avec les messages |
| « Trop de messages envoyés » | La limite est de 10 messages en 10 secondes. Patientez, puis cliquez sur « Renvoyer » |
| « http2: server: error reading preface » pendant la construction | Avertissement de Docker sous Windows, sans effet ici |
| Les deux fenêtres montrent la même personne | Utilisez une fenêtre de navigation privée pour le second rôle |

## 9. Connaître les limites

| Ici | Dans l'application complète |
|---|---|
| Caddy répartit le trafic sur votre machine | Azure Front Door et Azure Container Apps |
| Connexion sans HTTPS, en local | HTTPS obligatoire |
| Comptes créés au démarrage | Inscription, e-mail de vérification, mot de passe oublié |
| Essais de connexion simplement limités en nombre | Ralentissement par compte et alerte au titulaire |
| Conversation sans lien avec une réservation | Réservation choisie par le client et visible par le conseiller |
| Textes en français dans le code | Textes rangés par langue |
| Tous les messages d'une conversation sont chargés d'un coup | Chargement par pages |
| Outils de démonstration visibles | Retirés |

Les contrôles automatiques ne trouvent qu'une partie des défauts d'accessibilité. Un essai avec de vrais
lecteurs d'écran (NVDA, VoiceOver) et des personnes concernées reste nécessaire avant une mise en service.
