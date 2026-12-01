# Vybe — RGPD : registre des traitements et procédures

Version : V1.5 (agenda, historique et concerts ajoutés ; notifications depuis la V1.4 ; compte et favoris depuis la V1.3). Référence : cahier des charges, section 10.
Document de travail pour un projet personnel : **il ne remplace pas un avis juridique** et doit être relu (voir « À valider » en fin de document) avant toute diffusion publique.

## Responsable du traitement

Quentin Bourreau, à titre personnel — contact : `vybe.infos@gmail.com`.

## Registre des traitements

| Traitement | Données | Finalité | Base légale | Conservation | Destinataires / sous-traitants |
|---|---|---|---|---|---|
| Compte utilisateur | Adresse e-mail, date de création, session | Créer le compte, se connecter (code à usage unique) | Exécution du service demandé | Tant que le compte existe ; effacement immédiat à la suppression | Supabase (hébergement, UE – Paris), Brevo (envoi du code) |
| Suivi d’artistes | Artistes suivis | Onglet « Mes artistes », leurs prochains concerts | Exécution du service demandé | Idem compte | Supabase |
| Agenda et historique (V1.5) | Concerts enregistrés avec un statut : envie, j’y vais, j’y étais | Onglets Agenda et Historique, rappels, « Tu y étais ? » | Exécution du service demandé | Idem compte | Supabase |
| Concerts ajoutés par un membre (V1.5) | Lien entre le compte et ce qu’il a saisi (concert, artiste, salle, ville) dans `user_contributions` | Permettre à l’auteur de corriger ou supprimer sa saisie ; limite de 30 ajouts par jour (abus) | Exécution du service demandé ; intérêt légitime (prévention des abus) | Idem compte ; le lien est effacé avec le compte. Le **contenu** saisi (artiste, date, lieu, sans donnée personnelle) reste s’il est dans l’historique d’autres membres, sinon il est supprimé | Supabase ; le contenu est visible des autres membres **sans aucune information sur l’auteur** |
| Préférences | Villes favorites (ville principale, rayon), salles favorites, genres préférés | Personnalisation (« Près de chez toi ») | Exécution du service demandé | Idem compte | Supabase |
| Localisation ponctuelle | Position approximative (~1 km), non enregistrée | Concerts proches, à la demande | Demande explicite de l’utilisateur (« Me localiser ») | Non conservée (mémoire de l’app le temps de la session) | Transmise à Supabase dans la requête de filtrage, non enregistrée |
| Notifications (V1.4) | Jeton de notification du téléphone (Expo) et plateforme ; réglages par type ; journal des notifications (type, concert, texte, date d’envoi, état) | Prévenir des nouveaux concerts des artistes suivis, des villes et salles favorites, et des changements des envies ; éviter tout doublon | **Consentement** : « Activer » dans l’app (choix gardé sur le téléphone) **et** autorisation du système ; retrait à tout moment (Profil › Notifications, réglages du téléphone) | Jeton : jusqu’à la déconnexion, la désactivation, la désinstallation (jeton refusé par Expo → supprimé) ou la suppression du compte ; journal : 30 jours ; réglages : idem compte | Supabase ; **Expo** (650 Industries, États-Unis : envoi) ; **Google** (Firebase Cloud Messaging : livraison Android) ; Apple (APNs, iPhone, plus tard) — reçoivent le jeton et le texte (artiste, ville, salle, date), jamais l’e-mail ni l’identifiant du compte |
| Journaux techniques | Adresse IP, requêtes | Fonctionnement et sécurité du service | Intérêt légitime | Durée fixée par les hébergeurs (à préciser) | Supabase, Brevo |

Données gardées **sur le téléphone** (non transmises) : session de connexion, ville choisie pour « Près de chez toi », indicateur « onboarding déjà proposé », choix pour les notifications (par compte) et dernier jeton enregistré (pour le retirer à la déconnexion).

Aucun outil d’analyse, de publicité ou de suivi des plantages. Aucune revente de données.

**Ticketmaster (V1.1)** : source du catalogue de concerts, **pas un destinataire de données personnelles**. Les notifications (V1.4) partent de l’import existant : **aucun appel supplémentaire** à Ticketmaster, quel que soit le nombre d’utilisateurs. Le serveur (fonction `sync-ticketmaster`) récupère le catalogue chaque nuit sans aucune donnée d’utilisateur ; l’application n’appelle jamais Ticketmaster. Le bouton « Billetterie officielle » ouvre le site du vendeur, sous ses propres règles (mentionné dans la politique de confidentialité).

## Exercice des droits

| Droit | Comment |
|---|---|
| Accès, portabilité | Profil › Mes données › « Exporter mes données » (texte JSON via le menu de partage) : compte, artistes suivis, agenda et historique (statuts), concerts ajoutés, favoris, notifications |
| Rectification | Dans l’application (Profil, fiches artiste, concert, salle) |
| Effacement | Profil › Mes données › « Supprimer mon compte » (fonction `delete_my_account()`, suppression en cascade de toutes les lignes du compte, puis des concerts ajoutés que personne d’autre n’a) ; un concert ajouté se supprime aussi depuis sa fiche tant que personne d’autre ne l’a |
| Retrait du consentement (notifications) | Profil › Notifications › « Désactiver sur ce téléphone » (jeton supprimé) ou réglages du téléphone ; choix par type |
| Opposition, limitation, autre demande | E-mail à `vybe.infos@gmail.com` |
| Réclamation | CNIL (cnil.fr) |

## Procédure : demande reçue par e-mail

1. Accuser réception et vérifier que la demande vient bien du titulaire du compte (réponse depuis l’adresse e-mail du compte).
2. Traiter la demande dans un délai d’**un mois** (prolongeable de deux mois si complexe, en informant la personne).
3. Pour un effacement : supprimer le compte depuis le tableau de bord Supabase (Authentication › Users) ; la cascade efface ses données.
4. Garder une trace minimale : date de la demande, type, date de la réponse (sans recopier les données concernées).

## Procédure : violation de données (fuite, accès non autorisé)

1. Contenir : révoquer les clés concernées (Supabase, Brevo), corriger la faille.
2. Évaluer : quelles données, combien de personnes, quels risques.
3. Notifier la **CNIL sous 72 heures** si la violation présente un risque pour les personnes ; informer les personnes concernées si le risque est élevé.
4. Documenter l’incident (même s’il n’est pas notifié).

## Mesures de sécurité en place

- Notifications : jetons, réglages et journal protégés par RLS (chacun ses lignes ; journal en lecture seule pour l’app) ; enregistrement d’un jeton uniquement par `register_push_token` ; tables et fonctions d’envoi réservées au serveur ; clé Firebase (FCM V1) gardée chez Expo, jamais dans le projet ni dans Git (tests : `supabase/tests/user-data-rls.sql`, `supabase/tests/notifications-queue.sql`).
- Concerts ajoutés (V1.5) : écriture du catalogue uniquement par `add_past_concert` / `update_my_concert` / `delete_my_concert` (contrôles en base) ; auteur invisible des autres (RLS sur `user_contributions`) ; tests : `supabase/tests/history.sql`.
- Row Level Security sur toutes les tables : chaque utilisateur ne lit et n’écrit que ses propres lignes ; le catalogue est en lecture seule (test automatique : `supabase/tests/user-data-rls.sql`).
- Connexion sans mot de passe (code à usage unique) ; aucune clé secrète dans l’application ni dans Git (clé SMTP Brevo uniquement dans Supabase).
- Échanges chiffrés (HTTPS).

## À valider avant toute diffusion publique

- Relecture de la politique de confidentialité et de ce registre par un juriste ou un DPO.
- Supabase (siège aux États-Unis, données stockées dans l’UE) : vérifier le cadre contractuel (contrat de sous-traitance / DPA, encadrement des éventuels transferts hors UE).
- Brevo : signer / vérifier le contrat de sous-traitance (DPA).
- Durées de conservation des journaux techniques chez Supabase et Brevo.
- Expo (V1.4) : vérifier son contrat de sous-traitance (DPA) et l’encadrement du transfert vers les États-Unis (clauses contractuelles types ou Data Privacy Framework) ; durée de conservation des notifications chez Expo.
- Google / Firebase Cloud Messaging (V1.4) : vérifier que les « Firebase Data Processing and Security Terms » (https://firebase.google.com/terms/data-processing-terms) s’appliquent au projet et, s’il faut les accepter explicitement, où le faire (emplacement non trouvé dans la console le 28/11) ; vérifier l’encadrement du transfert ; Google Analytics désactivé sur le projet.
- Apple (APNs) : à ajouter quand l’iPhone recevra les notifications.
- Expéditeur des e-mails : passer d’une adresse Gmail à un nom de domaine propre (et une adresse postale d’éditeur adaptée, voir Brevo).
- Mentions légales complètes et CGU.
