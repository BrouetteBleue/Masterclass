# Direction artistique « Nocturne »

Une médiathèque personnelle se regarde surtout le soir, avec des vidéos plein écran.
Nocturne est donc **sombre par défaut** : l'interface s'efface derrière les miniatures,
et une seule couleur vive, la **Braise**, signale ce qu'on peut faire.

Les valeurs vivent dans [`theme/index.ts`](theme/index.ts) et [`theme/icons.ts`](theme/icons.ts).
Aucun composant n'écrit une couleur, une taille de texte ou un rayon en dur.

## Principes

1. **Le média est le héros.** Les miniatures prennent la place ; les dossiers sont des tuiles compactes, le chrome reste neutre.
2. **Une seule couleur d'action.** La Braise sert au bouton principal, à l'onglet actif, au média en cours, à une option activée. Rien d'autre.
3. **La profondeur par la lumière.** Pas d'ombres sur fond sombre : plus un élément est proche, plus sa surface est claire.
4. **Lisible au pouce.** Toute zone tactile fait au moins 44 pt ; les actions arrivent du bas (feuilles d'actions).

## Couleurs

| Token | Valeur | Usage |
|---|---|---|
| `background` « Encre » | `#0D0E12` | fond des écrans |
| `surface` | `#16171D` | cartes, barres |
| `surfaceRaised` | `#1E2028` | menus, dialogues, feuilles |
| `surfaceHighlight` | `#272A34` | champs, ligne pressée |
| `border` | `#2C2F3A` | séparateurs fins |
| `textPrimary` | `#F5F5F7` | titres, texte |
| `textSecondary` | `#A3A6B3` | descriptions, icônes neutres |
| `textTertiary` | `#7D8190` | métadonnées (4,5:1 sur `surface`) |
| `accent` « Braise » | `#FF6A3D` | action principale, vidéo |
| `onAccent` | `#0D0E12` | texte sur la Braise (6,7:1 ; le blanc ne fait que 2,8:1) |
| `audio` « Lilas » | `#A592FF` | fichiers audio |
| `pdf` | `#FF8A80` | fichiers PDF |
| `document` | `#6BB2FF` | documents texte (Word, LibreOffice, RTF) |
| `sheet` | `#4CD99A` | tableurs |
| `slides` | `#FFC25C` | présentations |
| `danger` | `#FF5A67` | suppression uniquement |
| `success` | `#3DD68C` | confirmations |

Chaque couleur vive a une version `…Soft` (14 % d'opacité) pour les fonds teintés :
miniature absente, média en cours, bouton de suppression.

## Typographie

Police système (Roboto sur Android, San Francisco sur iOS). La hiérarchie vient de la taille et de la graisse.

| Variante | Taille / interligne | Graisse | Usage |
|---|---|---|---|
| `display` | 30 / 36 | 800 | titre d'un écran d'accueil |
| `title` | 22 / 28 | 700 | en-têtes, titres de dialogue |
| `headline` | 17 / 22 | 600 | titre du média en cours |
| `body` / `bodyStrong` | 15 / 21 | 400 / 600 | texte, boutons |
| `label` | 13 / 18 | 600 | noms de fichiers dans les grilles |
| `caption` | 12 / 16 | 500 | métadonnées, durées |
| `overline` | 11 / 14, majuscules | 700 | titres de section (« DOSSIERS ») |

Toujours passer par `<AppText variant color>`, jamais par `<Text>`.

## Espacement et formes

- Grille de 4 pt : `xxs 2 · xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32 · xxxl 48`.
- Marge des écrans : `lg` (16). Espace entre colonnes : `md` (12).
- Rayons : `sm 6` badges · `md 12` cartes, miniatures, champs · `lg 16` menus · `xl 24` dialogues et feuilles · `pill` boutons et recherche.
- Grilles sur deux colonnes (`useGridItemWidth`), miniatures en 16:9.

## Iconographie

Material Icons pleines, grille 24 × 24, une couleur. Tailles : 20 (dans un texte ou un champ), 24 (par défaut), 28 à 36 (lecteur).
Une icône seule a toujours un `label` lu par les lecteurs d'écran. Nouvelle icône : l'ajouter dans `theme/icons.ts`.

## Mouvement

- Carte pressée : échelle `0.97`. Bouton icône pressé : opacité 0,6. Désactivé : opacité 0,35 à 0,4.
- Dialogues et feuilles apparaissent en fondu ; les écrans plein format glissent du bas.

## Composants (`components/ui/`)

| Composant | Rôle |
|---|---|
| `AppText` | tout texte |
| `Icon`, `IconButton` | icônes ; bouton icône `plain`, `filled`, `overlay` (sur vidéo) ou `accent` |
| `Button` | `primary` (un seul par écran), `secondary`, `ghost`, `danger` |
| `TextField` | champ, bord Braise au focus ; forme `pill` pour la recherche |
| `Dialog` | question ou saisie courte, dans le haut de l'écran pour laisser la place au clavier |
| `ActionSheet`, `MenuGroup`, `MenuItem` | listes d'actions |
| `Artwork` | miniature, ou icône teintée selon le type (dossier, audio, vidéo, texte, PDF, document, tableur, présentation) |
| `EmptyState` | écran vide : ce qui manque et comment le remplir |

## Ton

Tutoiement, phrases courtes, verbes d'action sur les boutons (« Télécharger », « Créer », pas « OK »).
Un écran vide dit quoi faire. Une suppression dit ce qui sera perdu.
