# تجويد

Application d'écoute du Coran et d'entraînement au tajwid (Angular + Capacitor, iPhone et Android).

- **Écoute seule :** 114 sourates récitées par Maher al-Muaiqly, texte coloré et synchronisé, file, écoute hors ligne.
- **Mode Lecture :** texte sans lecteur, place retenue, marque-page, sourates lues ; écoute d'un verset et enregistrement à la demande.
- **Mode Tajwid :** en plus, exercices verset par verset et shadowing, enregistrements, 37 fiches de règles.
- **Réglages :** interface en arabe (par défaut), français ou anglais ; thème automatique, clair ou sombre.

## Lancer sur le PC

```powershell
npm start
```

Puis ouvrir http://localhost:4200. Node.js 24 est installé dans le projet : rien à changer sur le PC.

```powershell
npm test
```

## Compiler pour iPhone

1. Sur GitHub : onglet **Actions** > **Compiler l'app** > **Run workflow**.
2. Télécharger le résultat **iphone** et décompresser le fichier `Tajwid.ipa`.
3. L'installer avec Sideloadly.

`npx cap sync ios` échoue sur Windows (liens symboliques interdits) : c'est normal, GitHub le fait sur son Mac.

## À vérifier sur l'iPhone

| Test | Résultat attendu |
|---|---|
| Lancer une sourate courte, puis verrouiller l'écran | La sourate suivante démarre toute seule |
| Écran verrouillé | Pochette, nom, pause, barre et sourate suivante ou précédente fonctionnent |
| Fermer puis rouvrir l'app | Elle reprend au dernier verset écouté |
| Télécharger une sourate, puis mode avion | La sourate et son texte s'ouvrent ; une autre affiche un message |
| Shadowing avec écouteurs, puis comparer | La voix est calée sur le récitant |
| آية بآية | Écouter, enregistrer, réécouter, verset suivant |
| Ouvrir la page des règles, puis mode avion | Les exemples audio fonctionnent |
| Mode Lecture : écouter un verset, s'enregistrer, se réécouter | Le son reprend normalement après le micro |
| Mode Lecture : fermer puis rouvrir l'app | La place et le marque-page sont retrouvés |
| Écoute seule : minuterie de 5 minutes, puis verrouiller l'iPhone | Le son baisse puis s'arrête à l'heure, sans rouvrir l'app |
| Minuterie « fin de la sourate », iPhone verrouillé | La sourate suivante ne démarre pas |
| Après l'arrêt, relancer depuis l'écran verrouillé | La sourate reprend au même endroit, au volume normal |
| Changer de langue pendant la lecture | Le son continue et le titre de l'écran verrouillé change |
| Forcer le thème sombre, téléphone en clair | L'heure et la batterie restent lisibles |
| Appel ou débranchement des écouteurs | Le son se met en pause |
| Réinstaller l'app par-dessus | Téléchargements et enregistrements sont conservés |

## Organisation

- `src/app/core/audio/` : lecture et enregistrement, seuls fichiers liés aux modules audio
- `src/app/core/player/` : sourate en cours, file, exercices, extraits et comparaisons
- `src/app/core/quran/`, `tajweed/`, `data/` : texte, minutages, couleurs, règles, liste des sourates
- `src/app/core/storage/` : réglages, téléchargements et enregistrements
- `src/app/core/reading/` : mode Lecture (place, marque-page, sourates lues, enregistrement)
- `src/app/core/i18n/` : textes de l'interface et fiches de règles dans les trois langues
- `src/app/features/` : un dossier par écran
- `src/app/shared/` : pochettes, mini-lecteur, barre, texte, panneaux
- `assets/` : images d'origine de l'icône et de l'écran de démarrage

Sources : texte de Quran Foundation, audio et minutages de QUL (Tarteel). Rien n'est envoyé : les enregistrements restent sur le téléphone.
