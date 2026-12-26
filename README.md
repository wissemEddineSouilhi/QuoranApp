# TelephoneApp

Mini-app de test pour la future application de Tajwid (Angular + Capacitor, iPhone et Android).
Elle sert à vérifier l'installation, le son et le micro **avant** de développer les vrais écrans.

## Lancer sur le PC

```powershell
npm start
```

Puis ouvrir http://localhost:4200. Node.js 24 est installé dans le projet : rien à changer sur le PC.

Pour l'ouvrir dans Safari sur l'iPhone (même Wi-Fi) : `npm run start:phone`, puis `http://ADRESSE-IP-DU-PC:4200`.
Le micro ne marche pas de cette façon : le navigateur l'interdit hors HTTPS.

## Compiler pour iPhone

1. Sur GitHub : onglet **Actions** > **Compiler l'app** > **Run workflow**.
2. Télécharger le résultat **iphone** et décompresser le fichier `Tajwid.ipa`.
3. L'installer avec Sideloadly.

`npx cap sync ios` échoue sur Windows (liens symboliques interdits) : c'est normal, GitHub le fait sur son Mac.

## À vérifier sur l'iPhone

| Test | Résultat attendu |
|---|---|
| Ouvrir l'app | Le texte s'affiche, lettres bien liées, couleurs en clair et en sombre |
| الملك > استماع, puis verrouiller l'écran | Le son continue |
| Écran verrouillé | Pause, reprise et barre de progression fonctionnent |
| Glisser la barre dans l'app | Le son suit, y compris après une pause |
| سجّل مع التلاوة, avec écouteurs | On entend le récitant pendant l'enregistrement |
| استمع إلى تسجيلك | La voix est claire |
| الصوتان معًا | La voix est calée sur le récitant |
| Même test sans écouteurs, puis en Bluetooth | Noter la différence |
| Appel ou débranchement des écouteurs pendant la lecture | Noter ce qui se passe |

En cas de problème, ouvrir « سجل الاختبار » en bas de la page et faire une capture d'écran.

## Organisation

- `src/app/core/audio/` : lecture et enregistrement, seuls fichiers liés aux modules audio
- `src/app/core/quran/` : texte, minutages et adresse audio
- `src/app/core/tajweed/` : lecture du balisage et couleurs
- `src/app/app.*` : page de test, provisoire
