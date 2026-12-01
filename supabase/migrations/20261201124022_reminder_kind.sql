-- Vybe — V1.5, étape 7 : nouveau type de notification « reminder » (rappels J-7, J-1 et « Tu y
-- étais ? » le lendemain). Migration séparée : PostgreSQL n'autorise pas l'usage d'une nouvelle
-- valeur d'un type énuméré dans la transaction qui la crée (elle est utilisée par la migration
-- suivante, « reminders »).

alter type public.notification_kind add value if not exists 'reminder';
