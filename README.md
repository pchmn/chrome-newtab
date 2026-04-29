# My New Tab — Extension Helium / Chrome

Une page de nouvel onglet personnalisée, sans limite de raccourcis.

## Installation

1. **Décompresse** ce dossier quelque part de stable sur ton Mac (par ex. `~/Documents/helium-newtab`). Ne le déplace pas après installation, sinon l'extension casse.

2. **Ouvre Helium** et va sur `chrome://extensions` (ou `helium://extensions`).

3. **Active le "Mode développeur"** (toggle en haut à droite).

4. Clique sur **"Charger l'extension non empaquetée"** (Load unpacked).

5. **Sélectionne le dossier** `helium-newtab` (celui qui contient `manifest.json`).

6. Ouvre un nouvel onglet → ta page apparaît 🎉

## Personnalisation

### Modifier les raccourcis

Deux options :

- **Via l'interface** : clique sur "Modifier" en haut à droite de la grille, puis utilise les boutons ✎ et × sur chaque raccourci. Clique sur "+" pour en ajouter un. Tes modifications sont sauvegardées automatiquement dans le navigateur.

- **Via le code** : édite la liste `DEFAULT_SHORTCUTS` en haut de `newtab.js`. ⚠️ Si tu as déjà fait des modifs via l'interface, elles sont stockées en `localStorage` et écrasent les valeurs par défaut. Pour repartir de zéro, ouvre la console (F12) et tape :
  ```js
  localStorage.removeItem('helium_newtab_shortcuts_v1'); location.reload();
  ```

### Changer ton prénom

Double-clique sur "Paul." dans le titre.

### Changer les couleurs / le style

Tout est dans `newtab.css`, en haut dans `:root`. Les variables CSS contrôlent le thème complet.

## Mettre à jour l'extension

Après modification d'un fichier, va sur `chrome://extensions` et clique sur l'icône 🔄 de l'extension. Puis recharge ton onglet.

## Structure

```
helium-newtab/
├── manifest.json   # Déclaration de l'extension
├── newtab.html     # Structure de la page
├── newtab.css      # Styles
├── newtab.js       # Logique (raccourcis, recherche, modal)
└── README.md       # Ce fichier
```
