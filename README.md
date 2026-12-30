# Infiltrés

Un jeu de mots secrets et d'infiltrés, de 3 à 20 joueurs, sur un seul téléphone ou chacun le sien.

- **Infiltrés** : les Civils ont le même mot, l'Undercover un mot proche, Mr. White aucun.
- **L'Espion** : tout le monde connaît le lieu, sauf l'espion.
- **À distance** : les indices s'écrivent chacun son tour, et une discussion est ouverte à toute la partie.

Le site est à la racine (`index.html`, `net.js`, `config.js`). `config.js` contient la configuration web Firebase, qui est publique par nature : ce sont les règles de `sources/regles-firebase.json` qui protègent les parties.

Pour modifier le site : `cd sources && npm install && npm run build`.

Dans Tavlo (`?tavlo`), `sources/tavlo.js` reçoit le prénom, le chef et les réglages : la partie s'ouvre et se rejoint toute seule, sans code.
