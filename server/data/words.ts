/**
 * ✏️ MOTS — utilisés par Mime, Pendu et Dessin.
 * Ajoute/retire des mots librement dans chaque catégorie.
 * Pour le Pendu, seuls les mots sans espace de 4 à 12 lettres sont utilisés.
 */
export const WORDS: Record<string, string[]> = {
  Animaux: [
    'girafe', 'pingouin', 'kangourou', 'escargot', 'paresseux', 'poulpe', 'flamant rose', 'hérisson',
    'crocodile', 'licorne', 'dauphin', 'chameau', 'papillon', 'tortue', 'perroquet', 'lama',
    'castor', 'méduse', 'koala', 'hibou', 'raton laveur', 'requin', 'grenouille', 'panda',
    'scorpion', 'autruche', 'écureuil', 'chauve-souris', 'baleine', 'mouton',
  ],
  Objets: [
    'parapluie', 'brosse à dents', 'trampoline', 'télescope', 'aspirateur', 'boussole', 'hamac',
    'grille-pain', 'skateboard', 'boule disco', 'casserole', 'cerf-volant', 'tondeuse', 'microphone',
    'lampe à lave', 'fourchette', 'ventilateur', 'trottinette', 'bougie', 'accordéon',
    'sablier', 'tirelire', 'harmonica', 'loupe', 'cactus', 'tente', 'canapé', 'baignoire',
  ],
  Nourriture: [
    'pizza', 'croissant', 'raclette', 'sushi', 'kebab', 'fondue', 'crêpe', 'pastèque',
    'popcorn', 'guacamole', 'barbe à papa', 'tacos', 'cookie', 'nutella', 'baguette', 'brocoli',
    'ananas', 'hamburger', 'spaghetti', 'macaron', 'camembert', 'churros', 'gaufre', 'tiramisu',
    'chips', 'mojito', 'avocat', 'raviolis',
  ],
  Métiers: [
    'astronaute', 'pompier', 'chirurgien', 'magicien', 'plombier', 'pirate', 'chef cuisinier',
    'photographe', 'jardinier', 'boulanger', 'cosmonaute', 'dentiste', 'détective', 'clown',
    'coiffeur', 'pilote', 'archéologue', 'DJ', 'facteur', 'vétérinaire', 'cascadeur', 'sculpteur',
    'bûcheron', 'apiculteur',
  ],
  Actions: [
    'faire du surf', 'jongler', 'éternuer', 'se brosser les dents', 'faire du yoga', 'tricoter',
    'changer une couche', 'faire un selfie', 'monter à cheval', 'faire la vaisselle', 'pêcher',
    'faire du ski', 'repasser', 'se maquiller', 'faire un barbecue', 'danser la salsa',
    'ronfler', 'escalader', 'patiner', 'faire un gâteau', 'traire une vache', 'boxer',
    'nager le papillon', 'faire du vélo',
  ],
  Lieux: [
    'plage', 'cinéma', 'aéroport', 'hôpital', 'bibliothèque', 'désert', 'volcan', 'igloo',
    'supermarché', 'cimetière', 'château', 'piscine', 'jungle', 'boulangerie', 'stade',
    'laverie', 'phare', 'grotte', 'camping', 'discothèque', 'pyramide', 'fête foraine',
  ],
  Fantastique: [
    'vampire', 'zombie', 'sorcière', 'dragon', 'fantôme', 'extraterrestre', 'sirène', 'robot',
    'loup-garou', 'super-héros', 'momie', 'yéti', 'lutin', 'fée', 'ninja', 'chevalier',
    'cyclope', 'centaure', 'génie', 'troll',
  ],
  Sports: [
    'bowling', 'sumo', 'curling', 'escrime', 'basket', 'golf', 'tennis', 'parachute',
    'saut à la perche', 'aviron', 'karaté', 'rugby', 'plongée', 'tir à l’arc', 'pétanque',
    'water-polo', 'haltérophilie', 'trampoline', 'ping-pong', 'kitesurf',
  ],
  Divers: [
    'arc-en-ciel', 'tremblement de terre', 'embouteillage', 'feu d’artifice', 'mariage',
    'anniversaire', 'éclipse', 'arnaque', 'gueule de bois', 'tatouage', 'bonhomme de neige',
    'trou noir', 'coup de soleil', 'fou rire', 'insomnie', 'déménagement', 'téléportation',
    'hypnose', 'jet lag', 'déjà-vu', 'karma', 'sieste', 'chatouilles', 'carnaval',
  ],
};

/** Liste aplatie avec catégorie. */
export const ALL_WORDS: { word: string; category: string }[] = Object.entries(WORDS).flatMap(
  ([category, words]) => words.map((word) => ({ word, category })),
);
