# Vybe — Idées et points à reprendre plus tard

Notes à étudier au cadrage d'une prochaine version (V1.5 ou suivante). Rien ici n'est validé ni dans
un périmètre : chaque point sera discuté, puis repris (ou non) dans le document de la version concernée.

## Notifications : délai entre l'annonce d'un concert et la notification (noté le 29/11/2026)

**Constat (V1.4)** : les notifications partent **une fois par jour, à 10 h**, à partir de l'import de
**4 h**. Un concert ajouté chez Ticketmaster en pleine journée n'est vu qu'à l'import de la nuit
suivante, puis notifié à 10 h : jusqu'à **~20 h de retard**. Pour une ouverture de billetterie très
demandée, c'est souvent trop tard (places déjà vendues).

**Pistes à challenger** (rien n'est décidé) :

- **Imports plus fréquents** : un import complet coûte ~45 appels sur un quota de 5 000 par jour ;
  toutes les 2 à 3 heures resterait sous les 500 appels par jour. À vérifier : conditions de
  Ticketmaster sur les appels non liés à une action d'utilisateur (cahier des charges, 12.5), durée
  d'un import (~40 s, limite 150 s).
- **Import « léger » en journée** : seulement les concerts récemment ajoutés ou mis en vente (filtres
  de la Discovery API à étudier, ex. tri par date d'ajout, date d'ouverture de la billetterie), plutôt
  que tout le catalogue.
- **Envoi immédiat pour l'urgent** : « Billetterie ouverte » et « Concert annulé » envoyés juste après
  l'import qui les détecte, le reste gardé pour le récapitulatif du matin.
- **Rappel avant l'ouverture de la billetterie** : `events.on_sale_at` est souvent connu à l'avance ;
  prévenir la veille ou une heure avant l'ouverture serait plus utile que « Billetterie ouverte »
  après coup (cahier des charges, 3.4 : « rappel avant mise en vente »).
- **Deux récapitulatifs par jour** (matin et fin d'après-midi), toujours regroupés, en gardant
  « au plus une notification par type et par envoi ».

**À garder en tête** : ne pas surcharger (cahier des charges, 13 : surcharge de notifications),
l'anti-doublon actuel (unicité du journal) doit continuer de s'appliquer, et le nombre d'appels ne
doit jamais dépendre du nombre d'utilisateurs.
