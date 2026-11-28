// Proposition d'activer les notifications « au bon moment » (V1.4) : jamais au démarrage, mais
// juste après un geste qui rend les notifications utiles (suivre un artiste, ajouter une envie,
// une ville ou une salle favorite). Les actions appellent suggestNotifications() ; le
// NotificationsProvider décide s'il faut vraiment proposer (une seule fois par compte).

type Listener = () => void;

const listeners = new Set<Listener>();

export function suggestNotifications(): void {
  listeners.forEach((listener) => listener());
}

export function onNotificationSuggestion(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
