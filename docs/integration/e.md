# Demandes d'intégration — lot e

1. **Route de la fiche vérifiée (b1)** : le refus « chiffres officiels » renvoie vers `/catalog/explore` ; si une route plus précise existe, la fournir.
2. **Voix (assistant vocal, 5.1)** : aucun paquet audio/synthèse autorisé. Demande : un adaptateur `SpeechAdapter` (dictée + lecture) dans un fichier partagé
   à définir, que `app/ai/index.tsx` pourra consommer.
3. **Scan par photo (5.6)** : demande d'un adaptateur caméra/sélecteur d'image + OCR (serveur) ; contrat à ajouter dans `docs/api/e.md` après choix.
4. **Jeton d'API** : `HttpAiTransport` accepte un jeton ; le lot a1 (authentification) doit exposer sa lecture (aujourd'hui non transmis).
5. **Page d'accueil / tableau de bord** : afficher `loadInsights` (features/ai/analytics.ts) si le lot g souhaite un widget.
6. **Effacement RGPD** : `e_ai_cache` ne contient aucune donnée personnelle (requêtes expurgées) et n'est pas listée dans `userTables`.
7. **Publication** : le contenu IA approuvé est inséré dans `questions`/`flashcards`/`lessons` avec `reviewed = 0` ; le lot c1 devrait afficher « Non relu » pour ces id `ai_*`.
