# CLAUDE.md — Vybe

Ce fichier est lu au début de chaque session. Il décrit le projet, la stack et les règles à respecter.

## Le projet

Vybe est une application mobile iOS et Android pour découvrir, suivre et garder en mémoire des concerts en France, avec le rap mis en avant.

- Cahier des charges complet : `docs/cahier-des-charges.md` (le périmètre de chaque version est en section 12).
- Dernière version livrée : **V1.4 (notifications, app 1.5.0, tag `v1.4` le 01/12, Android ; iPhone en attente du compte Apple Developer)**, périmètre et bilan dans `docs/v1.4.md`. Avant : **V1.1 (données réelles Ticketmaster, app 1.4.0, tag `v1.1` le 22/11)**, `docs/v1.1.md` ; **V1.3.3 (remontée en haut au toucher de l’onglet)**. Versions livrées : V1.0 (MVP, `docs/mvp.md`), V1.0.1 (logo), V1.2 (filtres, près de moi, fiche salle, `docs/v1.2.md`), V1.3 (compte et favoris, `docs/v1.3.md`), V1.3.1 (refonte de l’interface, direction « Hybride », `docs/v1.3.1.md`), V1.3.2 (photos des villes, `docs/v1.3.2.md`), V1.3.3 (re-toucher un onglet remonte sa page en haut : `src/lib/useTabScrollToTop.ts`, la remontée native ne trouvant pas nos listes). Prochaine version : à décider (au numéro d’app 1.6.0 ; idées dans `docs/idees.md`).
- **Ordre modifié** : V1.0 → V1.2 → V1.3 (+ 1.3.1 à 1.3.3) → V1.1 → V1.4. L’app affiche le catalogue réel ; la démonstration est masquée.
- **Numéro de l’app ≠ nom de périmètre** : le numéro (`app.json`, `package.json`) ne redescend jamais (règle des stores). V1.1 = app **1.4.0**, V1.4 = app **1.5.0** ; le périmètre suivant prend le numéro supérieur, quel que soit son nom (tag Git = nom de périmètre, ex. `v1.1`).
- Idées et points à reprendre plus tard (non validés) : `docs/idees.md`.
- Direction artistique : `docs/design.md`. Valeurs de design : `src/theme/tokens.ts`.

## Le porteur du projet

- Il est en école d'ingénieur en développement logiciel. Explique en français et simplement ce que tu fais et pourquoi, surtout pour les commandes du terminal et les choix d’architecture.
- Il travaille sur macOS et teste sur son iPhone (Expo Go) et sur un émulateur Android (Android Studio). Depuis la V1.4, Android utilise un **development build** (`fr.vybe.app`, Expo Go ne reçoit plus les notifications push) : `npx expo start --dev-client`, puis `a` (ou l’adresse `http://10.0.2.2:8081` dans l’app).
- Quand il doit agir lui-même (créer un compte, copier une clé, lancer une commande sur son téléphone), donne des étapes numérotées et précises.

## Règles absolues

1. **Ne développe que le périmètre de la version en cours.** Fonctionnalités actuelles : `docs/v1.3.md`, `docs/v1.1.md` et `docs/v1.4.md` ; interface : `docs/design.md` (V1.3.1). Toute nouvelle version commence par son document de périmètre. Si une demande en sort, signale-le avant d’agir.
2. **L’application lit uniquement la base Supabase.** Elle n’appelle jamais d’API externe (Ticketmaster ou autre). Seul le backend (fonctions Supabase, tâches planifiées) appelle les sources externes, à partir de la V1.1.
3. **Aucun secret dans le code ni dans Git.** Les variables d’environnement vont dans `.env` (ignoré par Git), avec un `.env.example` à jour. L’application ne contient que l’URL Supabase et la clé publique (anon / publishable), jamais la clé `service_role`.
4. **Row Level Security activée sur toutes les tables.** Catalogue (genres, villes, salles, artistes, événements) : lecture publique seule, aucune écriture depuis l’application. Tables utilisateur (V1.3) : un utilisateur connecté ne lit et n’écrit **que ses propres lignes** (`user_id = auth.uid()`), jamais celles des autres.
5. **TypeScript strict partout.** Pas de `any`, pas de `@ts-ignore` sans commentaire qui explique pourquoi.
6. **Aucune couleur, taille de police ou espacement codé en dur** : tout passe par `src/theme/tokens.ts`.
7. **Données personnelles limitées au strict nécessaire** (V1.3) : e-mail du compte, artistes suivis, envies, villes et salles favorites, genres préférés — rien d’autre sans validation préalable, et toujours documenté dans la politique de confidentialité. Pas d’outil d’analyse ni de suivi des plantages. Toute donnée d’un utilisateur doit être exportable et supprimée avec son compte. **Géolocalisation (V1.2, validée)** : uniquement à la demande de l’utilisateur (« Me localiser »), jamais au démarrage ni en arrière-plan, position arrondie à ~1 km, jamais enregistrée (ni sur le téléphone, ni en base) ; seule la ville choisie peut être mémorisée sur le téléphone. Choix manuel d’une ville toujours possible.
8. Ne jamais supprimer de données, de migrations ou de fichiers du projet sans confirmation.

## Stack

- Expo (SDK stable récent) + React Native, en TypeScript.
- Navigation : Expo Router (navigation par fichiers).
- Données : client `@supabase/supabase-js` ; requêtes et états de chargement/erreur avec TanStack Query.
- Polices : Anton et Inter via `@expo-google-fonts`.
- Interface (V1.3.1) : animations avec `react-native-reanimated` (valeurs partagées lues et écrites avec `.get()` / `.set()`, compatible React Compiler), retours haptiques avec `expo-haptics` (via `src/lib/haptics.ts`), verre dépoli avec `expo-blur` (via `src/components/Glass.tsx`).
- Backend : Supabase (PostgreSQL), projet hébergé en Union européenne. Schéma géré par migrations avec la CLI Supabase.
- Avant d’ajouter une nouvelle dépendance, explique pourquoi et demande validation.

## Structure des dossiers

```
src/app/              Écrans et navigation (Expo Router) — uniquement des routes
src/components/       Composants réutilisables (billet, pastilles, verre, boutons, états vides…)
src/features/         Logique par domaine (events, artists, venues, search, discover, filters, nearby, infos ;
                      V1.3 : auth, follows, preferences, account ; V1.4 : notifications ;
                      V1.5 : agenda — ex-wishlist : envie / j’y vais, `useAgendaMarks`)
src/lib/              Client Supabase, utilitaires (dates, formatage)
src/theme/            tokens.ts et helpers de style
src/types/            Types partagés, dont les types générés depuis Supabase
supabase/functions/   Fonctions serveur (Deno), V1.1 : sync-ticketmaster (import Ticketmaster)
supabase/migrations/  Migrations SQL
supabase/seed.sql     Données factices du MVP
supabase/seed-assets/ Fichiers des données de démo (V1.3.2 : photos des villes, à envoyer dans Storage)
docs/                 Cahier des charges, périmètre MVP, design
```

Navigation (V1.5, cinq onglets cibles du cahier des charges) : Découvrir, Artistes, Agenda, Historique, Profil, qui partagent la pile `src/app/(discover,artists,agenda,history,profile)/` (fiches concert, artiste, salle, écran « Concerts » avec filtres, recherche, Infos, connexion `sign-in` en modale). La **recherche n’est plus un onglet** : page `search` ouverte par le bouton `SearchLauncher` en haut de Découvrir (ou « Chercher une salle »), clavier ouvert d’emblée. Agenda = écran `agenda` (envies, puis « J’y vais »), Historique = écran `history`. Les filtres de départ de « Concerts » passent par l’adresse (`/concerts?city=…&genres=…&date=…&radius=…` ou `lat`/`lng`). Le layout racine fixe `unstable_settings.anchor = '(discover)'` et la pile partagée fixe l’écran d’accueil de chaque groupe (`ROOT_SCREENS` : index, my-artists, agenda, history, profile) : sans ces réglages, Expo Router ouvre le mauvais onglet ou le mauvais écran. Ajouter un onglet = ajouter le groupe au nom du dossier, à `ROOT_SCREENS` et un `NativeTabs.Trigger` (5 onglets au plus). Après un renommage de dossier de routes, relancer `npx expo start` une fois pour régénérer `.expo/types/router.d.ts` (routes typées), sinon `tsc` ne vérifie plus les adresses.

Le gabarit Expo (SDK 58) place les routes dans `src/app/`. Imports via l’alias `@/` (= `src/`), ex. `import { colors } from '@/theme/tokens'`. Fichiers de configuration (`app.json`, `package.json`, `tsconfig.json`) et `assets/` à la racine.

## Base de données

Conçue dès le MVP pour les versions suivantes. Elle doit prévoir :

- tables séparées pour les artistes, salles, villes et événements ;
- sur chaque événement, artiste et salle : un champ `source` (ex. `demo`, `ticketmaster`, `user`) et un champ `external_id` (identifiant chez la source, unique par source) ;
- un type d’événement (`concert`, `festival`) même si seuls les concerts sont affichés avant la V2.3 ;
- une table de liaison événement–artistes avec un rôle (`headliner`, `support`, `guest`, `co_headliner`) ;
- un statut d’événement (`announced`, `on_sale`, `sold_out`, `postponed`, `cancelled`, `past`) ;
- la possibilité d’événements créés par un utilisateur, non reliés à une source (V1.5) ;
- un champ de lien billetterie et des champs de prix facultatifs ;
- une table unique `user_events` (statut `wishlist`, `going`, `attended`), créée en V1.3 (seul `wishlist` est utilisé avant la V1.5).

Fonctions SQL appelées par l’app avec `supabase.rpc(...)`, toutes en `security invoker` (la RLS s’applique) :

- recherche : `search_artists`, `search_cities`, `search_venues`, `search_events`, insensibles à la casse et aux accents (`unaccent`) ; multi-mots depuis la V1.1 (`search_words` : chaque mot doit se trouver quelque part — « orelsan nantes » ; mots d’une lettre et mots vides ignorés). Aucune limite côté base : l’app pagine (`range` + total `count`) — artistes, salles et villes : 5 puis « Voir plus » (+10) ; concerts : 10 puis +20. Classement des artistes, salles et villes : les choix du compte d’abord (artistes suivis ; salles favorites puis salles de ses villes ; ses villes, lus par `my_followed_artist_ids`, `my_favorite_venue_ids`, `my_favorite_city_ids`, `security definer` limités à l’appelant, vides sans compte), puis le plus de concerts à venir, puis le nom ; la clé TanStack Query passe donc par `['me', userId, …]` avec un compte. Ordre des sections : Artistes, Salles, Villes, puis Concerts ;
- filtres (V1.2) : `filter_events` (période, ville, genres, rayon autour d’une ville ou d’une position), distance calculée par `distance_km` (haversine) à partir des coordonnées des salles. Ne jamais enregistrer la position reçue ;
- compte (V1.3) : `set_main_city` (ville principale atomique, `security invoker`) et `delete_my_account()` (`security definer` verrouillé : supprime uniquement le compte connecté, cascade sur toutes ses données).

Tables utilisateur (V1.3) : `user_events`, `user_artist_follows`, `user_venue_follows`, `user_favorite_cities` (au plus une `is_main`), `user_genre_preferences` ; `user_id default auth.uid()`, `on delete cascade`. E-mails de connexion envoyés par Brevo (SMTP configuré dans Supabase, voir README).

Notifications (V1.4, `docs/v1.4.md`) : `user_push_tokens` (jeton Expo par téléphone ; l’app l’enregistre **uniquement** via `register_push_token(token, platform)`, `security definer` limité au jeton reçu, qui le reprend à l’ancien compte du téléphone ; lecture et suppression de ses jetons), `user_notification_settings` (un booléen par type : `followed_artist`, `favorite_city`, `favorite_venue`, `wishlist_change`, `reminder` (V1.5) ; sans ligne = tout activé), `notification_log` (journal écrit par le serveur seul, lecture de ses lignes pour l’export ; unicité `(user_id, kind, event_id, detail)` = aucun doublon possible ; `detail` vide pour un nouveau concert, `status:…` ou `date:…` pour un changement ; purgé après 30 jours). Tout est inclus dans l’export (jeton masqué) et supprimé avec le compte. App (`src/features/notifications/`) : **ne jamais importer `expo-notifications` directement** (sa partie native manque dans Expo Go : l’import seul fait planter l’app sur iPhone au démarrage) ; passer par `loadNotifications()` de `push.ts` (chargement à la demande, seulement dans le development build), et `import type` pour ses types ; rien n’est enregistré sans le choix « Activer » dans l’app (gardé sur le téléphone, par compte) **et** l’autorisation du système ; proposition une seule fois par compte après un premier suivi, envie, ville ou salle (`suggestNotifications()` dans les actions) ; jamais au démarrage ; jeton retiré à la déconnexion ; toucher une notification ouvre `data.url` via `notificationLinks.ts` (liste blanche d’adresses, ouverte dans l’onglet correspondant, une seule fois). Serveur (étape 5) : l’import garde chaque vrai changement dans `event_changes` (serveur seul, purgé à 30 jours) puis appelle `queue_notifications(depuis)` (concerts créés par cet import : artiste suivi > salle favorite > ville favorite, un concert annoncé une seule fois par personne ; changements des envies : `status:on_sale`, `status:postponed`, `status:cancelled`, `date:…` ; seulement les comptes avec un téléphone et le type activé, `wants_notification`) ; compte dans `sync_runs.notifications_queued`. Fonction `send-notifications` (Deno, `supabase/functions/send-notifications/`, textes purs dans `messages.ts` testés avec `node --test …/messages.test.mts`) : tâche `pg_cron` « send-notifications-daily » à 8 h et 9 h UTC (`trigger_send_notifications`, secrets Vault comme l’import), n’envoie qu’à **10 h à Paris** ; relit d’abord les suivis Expo (`push_tickets`, téléphone désinstallé → jeton supprimé), inscrit les rappels du jour (V1.5 : `queue_reminders()`, type `reminder`, `detail` = `j7`, `j1` ou `confirm` — « Tu y étais ? » le lendemain —, seulement les « J’y vais », heure de Paris), puis `notification_batch` (écarte en `skipped` ce qui est devenu inutile, purge à 30 jours) → **un message par personne et par type** (regroupé au-delà d’un concert, avec l’adresse de la page à ouvrir dans `data.url`) → Expo Push → journal `sent` / `failed`. Toutes ces fonctions : `service_role` uniquement. Config : `google-services.json` (Firebase, racine, ignoré par Git), clé FCM V1 envoyée à Expo (`eas credentials`, jamais dans le projet), projet Expo `@quentinbou/vybe`.

Agenda et historique (V1.5, `docs/v1.5.md`) : un concert a **un seul statut** par compte ; fiche d’un concert à venir : **un seul bouton** sous la Billetterie, `AgendaStatusButton` (« Ajouter à mon agenda » / « ♥ Envie ▾ » / « ✓ J’y vais ▾ »), qui ouvre le panneau « Mon agenda » (Envie, J’y vais, Retirer) et confirme chaque choix ; plus de cœur sur la photo ; fiche d’un concert passé : `AttendedButton` (« J’y étais ») ; dans les listes, le cœur ♥ = « dans mon agenda » (envie **ou** j’y vais), pastille des billets via `mark` (`useAgendaMarks`) ; `features/agenda` ne modifie jamais un `attended`. Statuts de `user_events` vérifiés par la base (`going` = concert à venir, `attended` = concert passé ; erreurs `VYBE:going_past`, `VYBE:attended_future`). Un concert passé absent s’ajoute **uniquement** par `add_past_concert(date, artiste, ville, salle)` (`security definer` : date passée après 1950, noms nettoyés, comparaison par `name_key` sans casse, accents ni ponctuation, réutilise l’artiste, la ville, la salle et le concert existants — même artiste, même jour, même ville —, sinon les crée avec `source = 'user'` / `cities.is_user_created`, **au plus 30 nouveaux concerts par jour et par compte**, puis l’ajoute à l’historique ; erreurs `VYBE:date`, `VYBE:limit`, `VYBE:artist`, `VYBE:city`, `VYBE:venue`). L’auteur d’une saisie est dans `user_contributions` (lisible par lui seul, aucune écriture depuis l’app) : `events.created_by` reste vide, personne ne voit qui a saisi un concert. Corriger / supprimer : `update_my_concert`, `delete_my_concert` (`can_edit_my_concert` : seulement si personne d’autre ne l’a, sinon `VYBE:shared`). Les saisies n’apparaissent que dans le parcours de l’historique (`search_history_artists`, `search_history_cities`, `search_history_venues`, `search_past_concerts`) ; la recherche et les listes du catalogue les excluent (`source <> 'user'`, `not is_user_created`). Ménage : `purge_unused_user_content()` (saisies que plus personne n’a), appelé par `delete_my_account` et chaque nuit (tâche « purge-unused-user-content-nightly », 03:30 UTC) : un concert saisi dans l’historique d’un autre compte survit à la suppression du compte de son auteur.

Import Ticketmaster (V1.1) : `import_ticketmaster_events(lot jsonb, vu_le)` écrit un lot de concerts déjà mis en forme (villes, salles, artistes, événements, line-up) en une transaction, par identifiant stable `(source, external_id)` ; un concert masqué à la main le reste, une donnée absente ne remplace jamais une donnée connue, les tables utilisateur ne sont jamais touchées. Réservée au rôle `service_role` (jamais appelable depuis l’app), comme `resolve_genre`. Tables serveur sans aucun accès depuis l’app : `sync_runs` (journal de synchronisation) et `genre_mappings` (genre de la source → genre Vybe, un sous-genre l’emporte, aucune règle = aucun genre). `events.last_seen_at` = dernière synchronisation où le concert existait encore chez la source. L’import compte aussi les **vrais changements** (statut ou date d’un concert déjà connu) : `sync_runs.events_changed` et jusqu’à 20 exemples dans `sync_runs.changes` (base des notifications V1.4). Fin d’import (`finish_ticketmaster_sync`, serveur uniquement) : concerts dont la date est passée → `past` ; concert à venir absent de **3 imports complets** d’affilée (`missed_syncs`) → `withdrawn_at` (jamais calculé après un import avec erreur, ni au-delà de la période importée) ; purge des concerts passés ou retirés depuis plus de 30 jours, et des artistes et salles orphelins, **sauf ce qu’un utilisateur garde** (envie, artiste ou salle suivi). Un concert retiré est invisible au public mais reste lisible par qui l’a dans ses envies (RLS via `is_in_my_wishlist(event_id)`, `security definer` limité à l’appelant) : les listes du catalogue de l’app doivent donc filtrer `withdrawn_at is null` (V1.1, étape 6).

Catalogue réel (V1.1, étape 6a) : la démonstration est masquée (`is_hidden` sur événements, artistes et salles ; réactivable en mettant `is_hidden = false` sur `source = 'demo'`). Découvrir et les suggestions de la Recherche utilisent des requêtes ciblées (`features/discover/api.ts` : `discover_featured`, `discover_this_week`, `city_event_counts`, `genre_event_counts`, `top_artists`) et ne chargent jamais tout le catalogue ; « À venir » = aperçu de 30 concerts. `filter_events` n’a plus de limite : « Concerts » pagine par 50 (`range` + total `count`, bouton « Voir plus »), « Près de chez toi » ne lit que 5 concerts + le total. Toute nouvelle liste du catalogue : `type = 'concert'`, `withdrawn_at is null`, et une limite ou une pagination.

Planification (V1.1) : tâche `pg_cron` « sync-ticketmaster-nightly », chaque nuit à 03:00 UTC, qui appelle `trigger_ticketmaster_sync(6)` (pg_net → fonction `sync-ticketmaster`). Adresse du projet et secret partagé lus dans le coffre Vault (`project_url`, `sync_secret`), jamais dans le code. Import complet : ~5 400 concerts, ~45 appels, ~40 s (limite d’une fonction : 150 s).

Images (V1.3.2) : photos des villes dans le bucket Storage **public** `city-images` (lecture seule depuis l’app), chemin dans `cities.image_path`, URL construite par `src/lib/cityImages.ts`. L’app ne charge jamais d’image depuis un site externe : toute nouvelle image du catalogue passe par Storage, avec son crédit (`image_credit`) affiché dans Infos si la licence l’exige. V1.1 : photos des villes du catalogue réel trouvées par `scripts/fetch-city-images.mjs` (photo principale Wikidata, licence libre vérifiée sur Wikimedia Commons), rangées dans le sous-dossier `city-images/` du bucket (`image_path = 'city-images/<fichier>.jpg'`, limite 1 Mo par fichier), crédits listés dans l’écran « Crédits photos » (Infos). Ville sans photo : tuile en dégradé d’une teinte propre à la ville (`src/theme/cityGradient.ts`, jamais dans les verts du lime), plus de repli sur la photo d’un concert.

Conventions : noms en anglais et en `snake_case`, clés primaires `uuid`, colonnes `created_at` et `updated_at`, dates en `timestamptz`. Les données factices du MVP sont fictives mais réalistes et calquées sur les champs documentés de la Discovery API de Ticketmaster.

## Conventions de code

- Code, noms de variables et de fichiers en anglais. Commentaires et textes de l’interface en français.
- Composants fonctionnels, exports nommés, un composant par fichier. Composants en `PascalCase.tsx`, autres fichiers en `camelCase.ts`.
- Dates affichées au format français, fuseau `Europe/Paris` (ex. « sam. 21 mars · 20h00 »). Toujours passer par `src/lib/dates.ts` ; ne pas utiliser `Intl.DateTimeFormat#formatToParts` ni `toLocaleString` dans l’app : sur iPhone (Hermes), le rendu est incorrect (morceaux manquants, « 30h » au lieu de « 20h30 »).
- Écrans d’onglet : ne rien fixer en bas de l’écran (la barre d’onglets iOS flotte au-dessus du contenu et le masque). Placer les actions dans le contenu défilant ou au centre ; un pied fixe n’est acceptable que dans une modale (ex. onboarding). Tout contenu défilant d’un écran d’onglet ajoute en bas `paddingBottom: useTabBarSpace()` (`src/lib/useTabBarSpace.ts`), sinon ses derniers éléments restent cachés sous la barre.
- Panneaux qui montent du bas : utiliser `src/components/FilterSheet.tsx` (basé sur le `Modal` de React Native). Ne pas utiliser le `BottomSheet` de `@expo/ui` : dans Expo Go, son contenu React Native s’affichait mal et ne réagissait pas au toucher.
- Données du compte (V1.3) : clés TanStack Query toujours préfixées par `['me', userId, …]` (effacées à la déconnexion, jamais mélangées entre deux comptes) ; requêtes désactivées sans compte (`enabled: userId !== null`). Ne jamais envoyer `user_id` depuis l’app : la base le remplit (`default auth.uid()`). Actions (suivre, envie…) : mise à jour immédiate de l’écran puis retour à l’état précédent en cas d’échec.
- Chaque écran gère ses états : chargement, vide, erreur, et données manquantes (photo, prix, description absents).
- Accessibilité : libellés sur les boutons-icônes, zones tactiles d’au moins 44 × 44 points.
- Interface (V1.3.1) : une liste de concerts = des billets `Ticket` (mise en forme via `describeEvent` de `src/features/events/eventView.ts`) ; statuts via `statusLooks` des tokens (jamais de couleur de statut codée dans un écran) ; tout élément posé sur une photo utilise `Glass` / `GlassPill` / `GlassIconButton` ou une pastille à fond opaque. Toute animation respecte « Réduire les animations » (`useReducedMotion`) ; pas d'animation en boucle. Une animation d'entrée (`entering`) ne se met jamais sur une vue qui a déjà un `transform` : l'envelopper dans une vue parente.

## Design

Respecter `docs/design.md`. En résumé : thème sombre, accent lime **utilisé avec parcimonie** (une seule action principale mise en avant par écran), Anton réservé aux grands titres, Inter pour tout le reste.

## Méthode de travail

- Pour toute fonctionnalité de plus de quelques fichiers : proposer d’abord un plan court, attendre la validation, puis avancer par petites étapes.
- Après chaque étape : lancer `npx tsc --noEmit` et `npx expo lint`, corriger les erreurs, puis résumer ce qui a changé et comment le tester sur le téléphone.
- Proposer un commit Git après chaque étape qui fonctionne, avec un message clair en français (ex. « Ajoute la fiche concert »).
- Ne jamais commiter `.env` ni de clé.

## Commandes utiles

- `npx expo start` : lance le serveur de développement (scanner le QR code avec l’appareil photo de l’iPhone).
- `npx tsc --noEmit` : vérifie les types.
- `npx expo lint` : vérifie le style du code.
- `npx supabase migration new <nom>` : crée un fichier de migration vide dans `supabase/migrations/`.
- `npx supabase db push --remote` : applique les migrations sur le projet Supabase hébergé (CLI v3 : sans `--remote`, elle vise une base locale Docker). Ajouter `--dry-run` pour simuler.
- `npx supabase db query --remote --file supabase/seed.sql --yes` : (ré)applique les données de démo (insère ou met à jour, rafraîchit les dates, ne supprime rien). Attention : `db push --include-seed` n’exécute le seed qu’une seule fois, puis ne fait que mémoriser son empreinte.
- `npx supabase gen types --lang typescript --remote --schema public > src/types/database.ts` : régénère les types après chaque migration.
- `npx supabase db query --remote --file supabase/tests/user-data-rls.sql --yes` : teste la sécurité des tables utilisateur (RLS, suppression du compte) avec deux utilisateurs fictifs, dans une transaction **toujours annulée** (rien n’est enregistré). Le bilan s’affiche dans le message d’erreur final (✓ / ✗). À relancer après chaque migration touchant ces tables.
- `npx supabase db query --remote --file supabase/tests/ticketmaster-import.sql --yes` : teste l’import Ticketmaster (création, mise à jour sans doublon, statut, line-up, envies préservées, accès interdit depuis l’app) dans une transaction **toujours annulée**. Astuce : pour tester une migration **avant** de l’appliquer, concaténer `begin;`, la migration et le test (sans son `begin;`) dans un fichier temporaire et le lancer de la même façon.
- `npx supabase db query --remote --file supabase/tests/history.sql --yes` : teste l’agenda et l’historique (statuts, saisie d’un concert passé, réutilisation sans doublon, auteur invisible, correction, limite de 30, recherches, suppression du compte) dans une transaction **toujours annulée**.
- `npx supabase db query --remote --file supabase/tests/notifications-queue.sql --yes` : teste « qui prévenir » (priorités, type désactivé, sans téléphone, anti-doublon, lot d’envoi, accès interdit depuis l’app) dans une transaction **toujours annulée**.
- `npx supabase db query --remote --yes "select public.trigger_send_notifications(true)"` : envoie tout de suite les notifications en attente (sans attendre 10 h) ; réponse dans `net._http_response`. Déploiement : `npx supabase functions deploy send-notifications --remote --use-api`.
- Suivi des notifications : `npx supabase db query --remote --yes "select started_at, forced, send_hour, receipts_checked, tokens_removed, messages, sent, failed, skipped, errors from public.notification_runs order by started_at desc limit 6"` (un passage à 8 h et 9 h UTC ; `send_hour` = passage d’envoi) ; préparées par l’import : `sync_runs.notifications_queued`.
- `npx supabase functions deploy sync-ticketmaster --remote --use-api` : déploie la fonction d’import (Deno, compilée chez Supabase). Le code de la fonction est exclu du `tsc` de l’app : `transform.ts` et `ticketmaster.ts` sont purs (sans Deno) et testés avec `node --test supabase/functions/sync-ticketmaster/transform.test.mts`.
- `npx supabase secrets set NOM=valeur --remote` : secrets de la fonction (`TICKETMASTER_API_KEY`, `SYNC_SECRET`) ; **à lancer dans l’app Terminal de macOS**, jamais dans Claude Code (la valeur apparaîtrait dans la conversation).
- `npx supabase db query --remote --yes "select public.trigger_ticketmaster_sync(6)"` : lance un import complet à la main (même chemin que la tâche de nuit, sans manipuler le secret).
- Suivi des imports : `npx supabase db query --remote --yes "select started_at, status, api_calls, events_created, events_updated, events_changed, events_removed, events_purged, errors from public.sync_runs order by started_at desc limit 7"` (`events_updated` = concerts revus ; `events_changed` = statut ou date vraiment modifiés, exemples dans `changes`) (et `cron.job_run_details` pour l’exécution de la tâche planifiée).
- `npx supabase storage cp -r supabase/seed-assets/city-images ss:///city-images --remote` : envoie les photos des villes dans le bucket Storage (après la migration `city_images`, avant le seed).
- `npx expo run:android` : (re)fabrique et installe le development build sur l’émulateur (après l’ajout d’un module natif ou un changement de `app.json` : `npx expo prebuild --clean -p android` avant). Lancer avec `JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"` et `ANDROID_HOME=~/Library/Android/sdk`. Le dossier `android/` est généré et ignoré par Git.
- `npm run icons` : régénère icônes et écran de démarrage depuis `assets/brand/*.svg` (ne pas retoucher les PNG à la main).
- `supabase login` et `supabase link` demandent un vrai terminal : les lancer dans l’app Terminal de macOS, pas avec `!` dans Claude Code.

## Définition de « terminé »

Une version est terminée quand : toutes ses fonctionnalités sont testées sur iPhone et sur Android ; les états vides, chargements et erreurs sont gérés ; aucun plantage n’est constaté ; le code est sur GitHub avec un tag de version ; ce fichier et la documentation sont à jour ; le critère « Terminé quand » de la version (dans son document `docs/v…md`) est atteint.
