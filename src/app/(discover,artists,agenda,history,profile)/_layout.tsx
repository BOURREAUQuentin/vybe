import { Stack, type ErrorBoundaryProps } from 'expo-router';

import { CrashScreen } from '@/components/CrashScreen';
import { colors, fonts, fontSizes } from '@/theme/tokens';

// Si un écran d'un onglet plante : écran de secours, la barre d'onglets reste utilisable.
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <CrashScreen onRetry={() => void retry()} />;
}

// Écran d'accueil de chaque onglet (groupe). Sans ce réglage, Expo Router ouvrirait
// l'écran « index » (Découvrir) dans tous les onglets. Les clés sont les noms des groupes
// sans parenthèses : « (agenda) » → agenda, etc. (V1.5 : cinq onglets cibles du cahier des charges).
const ROOT_SCREENS = {
  discover: 'index',
  artists: 'my-artists',
  agenda: 'agenda',
  history: 'history',
  profile: 'profile',
} as const;

export const unstable_settings = {
  anchor: ROOT_SCREENS.discover,
  artists: { anchor: ROOT_SCREENS.artists },
  agenda: { anchor: ROOT_SCREENS.agenda },
  history: { anchor: ROOT_SCREENS.history },
  profile: { anchor: ROOT_SCREENS.profile },
};

type SharedStackLayoutProps = {
  // Groupe courant fourni par Expo Router : « (discover) », « (search) », « (artists) »…
  segment: string;
};

function rootScreenFor(segment: string): string {
  const group = segment.replace(/[()]/g, '');
  return group in ROOT_SCREENS ? ROOT_SCREENS[group as keyof typeof ROOT_SCREENS] : 'index';
}

// Pile de navigation partagée par les 5 onglets (Découvrir, Artistes, Agenda, Historique, Profil) : les écrans poussés (fiches, « Concerts »,
// Infos, connexion) s'ouvrent dans l'onglet en cours, avec la barre d'onglets visible.
export default function SharedStackLayout({ segment }: SharedStackLayoutProps) {
  // Le premier écran déclaré est l'écran d'accueil de l'onglet.
  const rootScreen = rootScreenFor(segment);

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.semibold, fontSize: fontSizes.md },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
      }}>
      <Stack.Screen name={rootScreen} options={{ headerShown: false }} />
      <Stack.Screen name="infos" options={{ title: 'Infos' }} />
      {/* V1.1 : crédits des photos de villes (ouvert depuis Infos). */}
      <Stack.Screen name="credits" options={{ title: 'Crédits photos' }} />
      {/* Fiches à photo (V1.3.1) : barre masquée, remplacée par des boutons en verre (DetailTopBar). */}
      <Stack.Screen name="concert/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="artist/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="venue/[id]" options={{ headerShown: false }} />
      {/* Concerts : titre dans la barre, filtres fixes juste en dessous (V1.3.1). */}
      <Stack.Screen name="concerts" options={{ title: 'Concerts' }} />
      {/* Préférences du Profil (V1.3). */}
      <Stack.Screen name="favorite-cities" options={{ title: 'Mes villes' }} />
      <Stack.Screen name="favorite-venues" options={{ title: 'Mes salles' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      {/* Recherche (V1.5 : plus un onglet) : ouverte depuis le bouton de Découvrir ou « Chercher une
          salle », par-dessus l'onglet en cours, avec retour et titre. */}
      <Stack.Screen name="search" options={{ title: 'Recherche' }} />
      {/* Connexion (V1.3) : fenêtre modale par-dessus l'onglet en cours. */}
      <Stack.Screen name="sign-in" options={{ title: '', presentation: 'modal' }} />
      {/* Onboarding « Suis quelques artistes » (V1.3) : modale aussi. */}
      <Stack.Screen name="onboarding" options={{ title: '', presentation: 'modal' }} />
      {/* Ajout (ou correction) d'un concert passé (V1.5) : modale, titre posé par l'écran. */}
      <Stack.Screen name="add-concert" options={{ title: 'Ajouter un concert', presentation: 'modal' }} />
    </Stack>
  );
}
