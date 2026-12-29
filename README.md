# Studio Ultimate — Fanal Ultimate Launcher

Launcher Windows gratuit pour organiser Fanal et Veloren. Version du launcher : 10.0.0.
Site officiel : https://studio-ultimate-launcher.congenialsouffle33.chatgpt.site/

## Démarrage

1. Installer Node.js LTS sur Windows x64.
2. Exécuter `start.bat`. Electron est installé au premier lancement.
3. Bibliothèque : importer un Fanal.exe Windows 64 bits compatible ou installer Veloren via son canal officiel.

La distribution publique contient uniquement le launcher et ses fichiers de construction ; les sources et binaires modifiés de Fanal d'origine ne sont pas inclus tant que la permission de redistribution n'est pas confirmée. Projet d'origine : https://github.com/nait-mp4/fanal. Les jeux et leurs actifs restent soumis à leurs propres droits. La compilation du jeu depuis le launcher est disponible uniquement si le kit source autorisé est fourni.

## Créer les fichiers .exe

Double-cliquer sur `creer-exe-windows.bat`. Les fichiers Setup et Portable sont générés dans `release`.
Le logiciel n'est pas signé. Il ne contient pas les binaires des jeux. Les données de chaque joueur restent locales.

Les fichiers du launcher sont consultables dans `src/` et `desktop/`. Aucune clé secrète, donnée de joueur ou sauvegarde n'est incluse.

## Build de l'interface

```
npm ci
npm run build
```

Dépôt : https://github.com/mikacreup-web/fanal-ultimate-launcher
