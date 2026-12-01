// Textes de la page Infos (à propos, mentions légales, confidentialité).
// V1.3 : politique de confidentialité couvrant les comptes ; V1.4 : notifications ;
// V1.5 : agenda, historique et concerts ajoutés par les membres. À faire relire par un juriste
// avant toute diffusion publique (cahier des charges, 10.8 ; points listés dans docs/rgpd.md).

export const publisher = {
  name: 'Quentin Bourreau',
  email: 'vybe.infos@gmail.com',
} as const;

export const host = {
  name: 'Supabase',
  url: 'https://supabase.com',
  region: 'Union européenne (Paris)',
} as const;

export const about = [
  'Vybe t’aide à découvrir les concerts en France, avec le rap mis en avant : les dates à venir, les artistes, les salles et la billetterie.',
  'Les concerts viennent de Ticketmaster (Discovery API) et sont mis à jour chaque nuit. Les dates, salles et statuts peuvent changer : vérifie toujours sur la billetterie officielle avant d’acheter. Vybe n’est pas affilié à Ticketmaster et ne vend aucun billet.',
  'Les photos des concerts et des artistes sont fournies par Ticketmaster ; celles des villes viennent de Wikimedia Commons (voir « Crédits photos »).',
] as const;

export const legalNotice = [
  `Éditeur et directeur de la publication : ${publisher.name}, à titre personnel.`,
  `Contact : ${publisher.email}`,
  `Hébergement des données : ${host.name}, région ${host.region}.`,
  'Envoi des e-mails de connexion : Brevo.',
  'Envoi des notifications : Expo (Expo Push) et Google (Firebase Cloud Messaging, pour Android).',
  'Données des concerts : Ticketmaster (Discovery API), sous ses conditions d’utilisation. Les noms, marques et images restent la propriété de leurs titulaires.',
] as const;

export type PolicySection = { title: string; paragraphs: readonly string[] };

export const privacyPolicy: readonly PolicySection[] = [
  {
    title: 'En bref',
    paragraphs: [
      'Vybe se consulte sans compte. Le compte est facultatif : il sert uniquement à suivre des artistes, enregistrer tes envies et garder tes favoris. Pas de publicité, pas de revente de données, pas d’outil de mesure d’audience ni de suivi des plantages.',
    ],
  },
  {
    title: 'Responsable',
    paragraphs: [`${publisher.name}, à titre personnel. Contact : ${publisher.email}.`],
  },
  {
    title: 'Données traitées',
    paragraphs: [
      'Si tu crées un compte : ton adresse e-mail, et les choix que tu fais dans l’application (artistes suivis, ton agenda — concerts qui te font envie et concerts où tu vas —, ton historique — concerts où tu es allé —, villes et salles favorites, genres préférés).',
      'Concerts que tu ajoutes à ton historique : si un concert n’est pas dans Vybe, tu peux le saisir (artiste, date, ville, salle). Il devient alors visible des autres membres, qui peuvent l’ajouter à leur propre historique, mais sans ton nom ni aucune information sur toi : seule l’application sait que tu l’as ajouté, pour te permettre de le corriger ou de le supprimer tant que personne d’autre ne l’a.',
      'Notifications (facultatives) : si tu les actives, l’identifiant de notification de ton téléphone (un « jeton », qui permet de lui envoyer un message) et le type de téléphone (Android ou iPhone), tes réglages (les types de notifications que tu veux recevoir) et la liste des notifications qui t’ont été envoyées (pour ne jamais t’envoyer deux fois la même).',
      'Localisation (facultative, avec ou sans compte) : demandée seulement si tu touches « Me localiser ». Ta position est approximative (arrondie à environ 1 km), utilisée uniquement pour cette recherche et jamais enregistrée, ni sur ton téléphone ni sur nos serveurs. Elle n’est jamais suivie en arrière-plan.',
      'Données techniques : comme pour toute connexion à internet, nos hébergeurs traitent des informations techniques (par exemple ton adresse IP) le temps nécessaire au fonctionnement et à la sécurité du service.',
    ],
  },
  {
    title: 'Pourquoi',
    paragraphs: [
      'Faire fonctionner ton compte et les fonctions que tu utilises (suivi d’artistes, agenda, historique, concerts ajoutés, favoris, « Près de chez toi ») : c’est nécessaire au service que tu demandes.',
      'Assurer la sécurité du service (connexion, prévention des abus) : intérêt légitime.',
      'Te montrer les concerts proches : uniquement à ta demande, quand tu touches « Me localiser ».',
      'T’envoyer des notifications (nouveaux concerts de tes artistes, de tes villes et de tes salles, changements dans ton agenda, rappels avant tes concerts et « Tu y étais ? » le lendemain) : uniquement avec ton accord, donné en touchant « Activer » dans l’application puis en l’autorisant sur ton téléphone. Tu peux le retirer à tout moment (Profil › Notifications, ou les réglages du téléphone).',
    ],
  },
  {
    title: 'Qui y a accès',
    paragraphs: [
      'Personne d’autre que toi et l’éditeur. Seule exception : un concert que tu ajoutes est visible des autres membres, sans aucune information sur toi. Deux prestataires techniques interviennent pour faire fonctionner Vybe :',
      'Supabase : hébergement de la base de données et des comptes. Ses données sont stockées dans l’Union européenne (région Paris) ; la société a son siège aux États-Unis.',
      'Brevo (société française) : envoi des e-mails contenant ton code de connexion. Il reçoit ton adresse e-mail pour cela.',
      'Si tu actives les notifications : Expo (société américaine, service d’envoi des notifications) et Google (Firebase Cloud Messaging, qui les livre sur Android) — Apple jouera ce rôle sur iPhone. Ils reçoivent le jeton de ton téléphone et le texte de la notification (nom d’artiste, ville, salle, date), jamais ton adresse e-mail ni ton compte. Ces données peuvent être traitées hors de l’Union européenne, dans le cadre des garanties prévues par le RGPD (clauses contractuelles types de la Commission européenne).',
      'Les concerts viennent de Ticketmaster, mais l’application ne lui transmet aucune donnée : c’est notre serveur qui récupère le catalogue, sans rien savoir de toi.',
      'Le bouton « Billetterie officielle » ouvre le site du vendeur de billets (le plus souvent Ticketmaster), qui applique ses propres règles de confidentialité.',
    ],
  },
  {
    title: 'Combien de temps',
    paragraphs: [
      'Tes données de compte sont conservées tant que ton compte existe. Quand tu le supprimes, elles sont effacées immédiatement et définitivement.',
      'Concerts que tu as ajoutés : à la suppression de ton compte, ils sont effacés, sauf ceux que d’autres membres ont dans leur historique. Ceux-là restent, sans aucun lien avec toi (le lien avec ton compte est effacé).',
      'Le code de connexion reçu par e-mail n’est valable que peu de temps (1 heure au plus).',
      'Notifications : le jeton de ton téléphone est supprimé dès que tu te déconnectes, ou que tu désactives les notifications sur ce téléphone, et peu après la désinstallation de l’application. La liste des notifications envoyées est effacée au bout de 30 jours.',
    ],
  },
  {
    title: 'Sur ton téléphone',
    paragraphs: [
      'L’application garde sur ton téléphone : ta session de connexion (effacée à la déconnexion), la ville choisie pour « Près de chez toi » (effaçable depuis « Modifier ») un indicateur pour ne pas te reproposer « Suis quelques artistes », et ton choix pour les notifications (activées ou non) avec le jeton du téléphone. Tout disparaît si tu désinstalles l’application.',
    ],
  },
  {
    title: 'Tes droits',
    paragraphs: [
      'Accès et portabilité : Profil › Mes données › « Exporter mes données ».',
      'Rectification : modifie tes choix directement dans l’application (Profil, fiches artiste, concert et salle). Un concert que tu as ajouté se corrige ou se supprime depuis sa fiche, tant que personne d’autre ne l’a dans son historique.',
      'Effacement : Profil › Mes données › « Supprimer mon compte ».',
      'Retrait de ton accord aux notifications : Profil › Notifications › « Désactiver sur ce téléphone », ou les réglages du téléphone. Tu peux aussi choisir les types de notifications reçus.',
      `Opposition, limitation ou toute autre question : écris à ${publisher.email}. Réponse sous un mois.`,
      'Tu peux aussi adresser une réclamation à la CNIL (cnil.fr).',
    ],
  },
];
