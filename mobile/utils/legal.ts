// The terms of use and the privacy policy shown in the settings. They say
// what the app and its server really do: keep them in step with the code
// (server/app.js, server/effects.js) and have them read by a lawyer before a
// release.

export type LegalSection = {title: string; paragraphs: string[]};
export type LegalDocument = {
  title: string;
  updated: string;
  sections: LegalSection[];
};

// the address people write to about these texts (empty: still to be given)
export const CONTACT_EMAIL = '';
const contact =
  CONTACT_EMAIL !== ''
    ? `Pour toute question, écris à ${CONTACT_EMAIL}.`
    : 'Adresse de contact : à compléter par l’éditeur de l’application.';

export const TERMS: LegalDocument = {
  title: 'Conditions d’utilisation',
  updated: '25 décembre 2026',
  sections: [
    {
      title: 'L’application',
      paragraphs: [
        'Masterclass te permet de naviguer sur des sites, d’enregistrer sur ton téléphone des médias que tu as le droit de conserver, de les ranger dans une bibliothèque, de les lire et de leur appliquer des effets audio.',
        'En utilisant l’application, tu acceptes ces conditions. Si tu ne les acceptes pas, n’utilise pas l’application.',
      ],
    },
    {
      title: 'Ton usage et ta responsabilité',
      paragraphs: [
        'L’application est destinée à un usage personnel et privé.',
        'Tu es seul responsable des contenus que tu enregistres, transformes ou partages. Tu t’engages à n’enregistrer que des contenus dont tu détiens les droits, ou que leurs auteurs et les sites qui les publient permettent d’enregistrer, et à respecter les conditions d’utilisation de ces sites ainsi que le droit d’auteur.',
        'Tu t’engages à ne pas diffuser publiquement ni vendre les contenus obtenus ou transformés avec l’application sans l’autorisation de leurs ayants droit.',
      ],
    },
    {
      title: 'Les sites que tu consultes',
      paragraphs: [
        'Le navigateur de l’application affiche des sites qui n’appartiennent pas à l’éditeur. Leurs contenus et leurs conditions d’utilisation relèvent de ces sites.',
        'Les sites peuvent enregistrer des cookies sur ton téléphone, par exemple pour garder ta session ouverte. Tu peux tous les effacer dans Réglages, avec « Se déconnecter de tous les sites ».',
      ],
    },
    {
      title: 'Le serveur de l’application',
      paragraphs: [
        'Les téléchargements et les effets audio sont réalisés par le serveur de l’application. Les fichiers qu’il prépare ou reçoit sont supprimés dès que l’application les a récupérés, et au plus tard une heure après.',
        'Le service est fourni sans garantie de disponibilité. Des limites peuvent s’appliquer, par exemple la durée d’un son traité, la taille d’un fichier envoyé ou le nombre d’envois par heure.',
      ],
    },
    {
      title: 'Garantie et responsabilité',
      paragraphs: [
        'L’application est fournie telle quelle. L’éditeur ne garantit pas qu’elle fonctionne sans interruption ni erreur, et ne peut être tenu responsable de l’usage que tu en fais, ni de la perte de fichiers stockés sur ton téléphone.',
      ],
    },
    {
      title: 'Données personnelles',
      paragraphs: [
        'La politique de confidentialité, dans Réglages, explique quelles données passent par le serveur et ce qu’elles deviennent.',
      ],
    },
    {
      title: 'Modifications et contact',
      paragraphs: [
        'Ces conditions peuvent évoluer. La date de leur dernière mise à jour figure en haut de cette page.',
        contact,
      ],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: 'Politique de confidentialité',
  updated: '25 décembre 2026',
  sections: [
    {
      title: 'En bref',
      paragraphs: [
        'Pas de compte, pas de publicité, pas de mesure d’audience. Ta bibliothèque reste sur ton téléphone. Le serveur ne reçoit que ce qu’il faut pour un téléchargement ou un effet, et ne garde pas les fichiers.',
      ],
    },
    {
      title: 'Ce qui reste sur ton téléphone',
      paragraphs: [
        'Tes fichiers, tes dossiers, l’historique de tes téléchargements, tes onglets et les cookies des sites que tu consultes sont enregistrés uniquement sur ton téléphone. L’éditeur n’y a pas accès.',
        'Ils sont effacés quand tu les supprimes dans l’application, ou quand tu désinstalles l’application.',
      ],
    },
    {
      title: 'Ce qui passe par le serveur',
      paragraphs: [
        'Quand tu télécharges un média : l’adresse de la page, pour que le serveur prépare le fichier.',
        'Quand tu crées un effet : le son du fichier choisi et les réglages de l’effet.',
        'À chaque échange : l’adresse IP de ton téléphone, comme pour toute connexion à internet. Le serveur s’en sert pour limiter le nombre d’envois par heure et ne la garde qu’en mémoire, une heure au plus.',
      ],
    },
    {
      title: 'Combien de temps',
      paragraphs: [
        'Les fichiers préparés ou reçus par le serveur sont supprimés dès que l’application les a récupérés, et au plus tard une heure après.',
        'Le journal technique du serveur note l’adresse des pages téléchargées et les réglages des effets, pour corriger les erreurs. Durée de conservation de ce journal : à préciser par l’éditeur.',
      ],
    },
    {
      title: 'Partage',
      paragraphs: [
        'Ces données ne sont ni vendues, ni louées, ni partagées avec des tiers, en dehors de l’hébergeur du serveur qui les traite pour le compte de l’éditeur.',
      ],
    },
    {
      title: 'Autorisations',
      paragraphs: [
        'Photos et vidéos : seulement quand tu importes un fichier de ta galerie ou que tu y enregistres un fichier.',
        'Notifications (Android) : pour suivre les téléchargements et les effets qui continuent en arrière-plan.',
      ],
    },
    {
      title: 'Tes droits',
      paragraphs: [
        'Tu peux demander l’accès à tes données ou leur suppression. Comme le serveur ne garde ni fichier ni compte, il n’y a en général rien à supprimer au-delà d’une heure.',
        contact,
      ],
    },
  ],
};
