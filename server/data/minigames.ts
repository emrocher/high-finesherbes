/**
 * ✏️ CONTENUS DES MINI-JEUX INDICA (aucun rapport avec la fumette).
 */

/** Mot interdit : faire deviner `word` sans dire les mots `forbidden`. */
export const TABOO_CARDS: { word: string; forbidden: [string, string, string] }[] = [
  { word: 'Plage', forbidden: ['Sable', 'Mer', 'Soleil'] },
  { word: 'Pizza', forbidden: ['Italie', 'Fromage', 'Four'] },
  { word: 'Vampire', forbidden: ['Sang', 'Dents', 'Nuit'] },
  { word: 'Téléphone', forbidden: ['Appeler', 'Écran', 'Portable'] },
  { word: 'Noël', forbidden: ['Sapin', 'Cadeau', 'Père'] },
  { word: 'Football', forbidden: ['Ballon', 'But', 'Mbappé'] },
  { word: 'Licorne', forbidden: ['Corne', 'Cheval', 'Arc-en-ciel'] },
  { word: 'Dentiste', forbidden: ['Dents', 'Carie', 'Fraise'] },
  { word: 'Avion', forbidden: ['Voler', 'Pilote', 'Aéroport'] },
  { word: 'Chocolat', forbidden: ['Cacao', 'Noir', 'Lait'] },
  { word: 'Mariage', forbidden: ['Robe', 'Bague', 'Oui'] },
  { word: 'Netflix', forbidden: ['Série', 'Film', 'Abonnement'] },
  { word: 'Pirate', forbidden: ['Bateau', 'Trésor', 'Jambe'] },
  { word: 'Croissant', forbidden: ['Beurre', 'Boulangerie', 'Matin'] },
  { word: 'Zombie', forbidden: ['Mort', 'Cerveau', 'Marcher'] },
  { word: 'Ski', forbidden: ['Neige', 'Montagne', 'Piste'] },
  { word: 'Volcan', forbidden: ['Lave', 'Éruption', 'Montagne'] },
  { word: 'Hamac', forbidden: ['Dormir', 'Arbre', 'Balancer'] },
  { word: 'Selfie', forbidden: ['Photo', 'Téléphone', 'Moi'] },
  { word: 'Fantôme', forbidden: ['Drap', 'Hanter', 'Mort'] },
  { word: 'Chat', forbidden: ['Miauler', 'Animal', 'Souris'] },
  { word: 'Pompier', forbidden: ['Feu', 'Camion', 'Éteindre'] },
  { word: 'Raclette', forbidden: ['Fromage', 'Patate', 'Appareil'] },
  { word: 'Lune', forbidden: ['Nuit', 'Ciel', 'Astronaute'] },
  { word: 'Trampoline', forbidden: ['Sauter', 'Rebondir', 'Jardin'] },
  { word: 'Sirène', forbidden: ['Poisson', 'Queue', 'Mer'] },
  { word: 'Tatouage', forbidden: ['Encre', 'Peau', 'Aiguille'] },
  { word: 'Café', forbidden: ['Boire', 'Matin', 'Tasse'] },
  { word: 'Dinosaure', forbidden: ['Préhistoire', 'Disparu', 'T-Rex'] },
  { word: 'Anniversaire', forbidden: ['Gâteau', 'Bougie', 'Âge'] },
  { word: 'Piscine', forbidden: ['Nager', 'Eau', 'Plonger'] },
  { word: 'Robot', forbidden: ['Machine', 'Métal', 'Intelligence'] },
  { word: 'Camping', forbidden: ['Tente', 'Vacances', 'Nature'] },
  { word: 'Magicien', forbidden: ['Tour', 'Lapin', 'Chapeau'] },
  { word: 'Escargot', forbidden: ['Coquille', 'Lent', 'Bave'] },
  { word: 'Guitare', forbidden: ['Cordes', 'Musique', 'Jouer'] },
  { word: 'Bowling', forbidden: ['Quilles', 'Boule', 'Strike'] },
  { word: 'Glace', forbidden: ['Froid', 'Cornet', 'Vanille'] },
  { word: 'Astronaute', forbidden: ['Espace', 'Fusée', 'Lune'] },
  { word: 'Kebab', forbidden: ['Sauce', 'Frites', 'Viande'] },
];

/** Qui pourrait… : vote anonyme. */
export const QUI_POURRAIT: string[] = [
  'Qui pourrait se perdre dans son propre quartier ?',
  'Qui pourrait finir dans une émission de télé-réalité ?',
  'Qui pourrait survivre le plus longtemps sur une île déserte ?',
  'Qui pourrait oublier son propre anniversaire ?',
  'Qui pourrait devenir milliardaire avec une idée absurde ?',
  'Qui pourrait adopter 12 chats ?',
  'Qui pourrait rater son avion en étant déjà à l’aéroport ?',
  'Qui pourrait se faire passer pour un·e prof sans que personne ne remarque ?',
  'Qui pourrait pleurer devant un dessin animé ?',
  'Qui pourrait parler à une plante pendant une heure ?',
  'Qui pourrait finir chef·fe d’une secte de gentils hippies ?',
  'Qui pourrait manger une pizza entière en 5 minutes ?',
  'Qui pourrait se battre avec un pigeon et perdre ?',
  'Qui pourrait envoyer un message gênant au mauvais groupe ?',
  'Qui pourrait partir faire le tour du monde demain sans prévenir ?',
  'Qui pourrait s’endormir debout ?',
  'Qui pourrait devenir président·e un jour ?',
  'Qui pourrait croire à une théorie du complot ridicule ?',
  'Qui pourrait gagner un concours de danse sans le vouloir ?',
  'Qui pourrait se faire arnaquer par un vendeur de tapis ?',
  'Qui pourrait écrire un livre de développement personnel ?',
  'Qui pourrait oublier où il ou elle a garé sa voiture ?',
  'Qui pourrait survivre à une apocalypse zombie ?',
  'Qui pourrait être le premier à mourir dans un film d’horreur ?',
  'Qui pourrait rire à un enterrement ?',
  'Qui pourrait avoir un compte secret de memes ?',
  'Qui pourrait se lier d’amitié avec un extraterrestre ?',
  'Qui pourrait regarder une série entière en une nuit ?',
  'Qui pourrait se perdre dans un IKEA pendant 3 heures ?',
  'Qui pourrait apprendre le mandarin juste pour impressionner quelqu’un ?',
  'Qui pourrait faire un discours émouvant à un mariage ?',
  'Qui pourrait ouvrir un food truck improbable ?',
  'Qui pourrait parler 10 minutes d’un sujet qu’il ou elle ne connaît pas ?',
  'Qui pourrait commander 4 desserts au restaurant ?',
  'Qui pourrait devenir une star de TikTok ?',
];

/** Estimation : la réponse la plus proche gagne. */
export const ESTIMATIONS: { question: string; answer: number; unit?: string }[] = [
  { question: 'Combien d’os dans le corps humain adulte ?', answer: 206 },
  { question: 'Combien de touches sur un piano standard ?', answer: 88 },
  { question: 'En quelle année l’homme a-t-il marché sur la Lune pour la première fois ?', answer: 1969 },
  { question: 'Hauteur de la tour Eiffel (avec antennes), en mètres ?', answer: 330, unit: 'm' },
  { question: 'Combien de cartes dans un jeu de tarot ?', answer: 78 },
  { question: 'En quelle année est tombé le mur de Berlin ?', answer: 1989 },
  { question: 'Combien de minutes dans une journée ?', answer: 1440 },
  { question: 'Combien de cœurs a une pieuvre ?', answer: 3 },
  { question: 'Combien de pays dans l’Union européenne (2024) ?', answer: 27 },
  { question: 'Combien de chromosomes chez l’être humain ?', answer: 46 },
  { question: 'En quelle année est sorti le premier iPhone ?', answer: 2007 },
  { question: 'Combien de pays en Afrique ?', answer: 54 },
  { question: 'Circonférence de la Terre à l’équateur, en km ?', answer: 40075, unit: 'km' },
  { question: 'Hauteur du mont Blanc, en mètres (environ) ?', answer: 4806, unit: 'm' },
  { question: 'Combien de cases sur un échiquier ?', answer: 64 },
  { question: 'Combien de dents chez un adulte (dents de sagesse incluses) ?', answer: 32 },
  { question: 'En quelle année a eu lieu la prise de la Bastille ?', answer: 1789 },
  { question: 'Température d’ébullition de l’eau en degrés Fahrenheit ?', answer: 212, unit: '°F' },
  { question: 'Combien d’étoiles sur le drapeau européen ?', answer: 12 },
  { question: 'Combien de secondes dans une heure ?', answer: 3600 },
  { question: 'Distance d’un marathon, en mètres ?', answer: 42195, unit: 'm' },
  { question: 'En quelle année le Canada a-t-il légalisé le cannabis récréatif ?', answer: 2018 },
  { question: 'Combien de litres de sang dans le corps d’un adulte (environ) ?', answer: 5, unit: 'L' },
  { question: 'Combien de pattes a un homard ?', answer: 10 },
  { question: 'Combien de lettres dans l’alphabet grec ?', answer: 24 },
  { question: 'En quelle année a débuté la Première Guerre mondiale ?', answer: 1914 },
  { question: 'Combien de joueurs sur le terrain dans une équipe de rugby à XV ?', answer: 15 },
  { question: 'Combien de semaines dans une année ?', answer: 52 },
  { question: 'Distance Terre–Lune moyenne, en milliers de km ?', answer: 384, unit: '000 km' },
  { question: 'Combien de cordes sur un violon ?', answer: 4 },
];

/** Accent challenge : lire une phrase avec un accent imposé. */
export const ACCENTS: string[] = [
  'marseillais', 'québécois', 'belge', 'anglais', 'italien', 'russe', 'allemand', 'ch’ti',
  'parisien snob', 'robot', 'pirate', 'présentateur JT', 'espagnol', 'suisse (très lent)',
  'cow-boy texan', 'grand-mère',
];

export const ACCENT_PHRASES: string[] = [
  'Les chaussettes de l’archiduchesse sont-elles sèches ?',
  'J’ai perdu mes clés dans le frigo, encore une fois.',
  'Ce soir, je mange des pâtes, et personne ne m’en empêchera.',
  'Mesdames et messieurs, le kebab est servi.',
  'Ma grand-mère fait du skate mieux que moi.',
  'Je ne suis pas en retard, c’est vous qui êtes en avance.',
  'Le chat du voisin m’a regardé bizarrement ce matin.',
  'Je déclare cette soirée officiellement légendaire.',
  'Il faut absolument que j’arrose mon cactus.',
  'Excusez-moi, vous auriez vu passer un lama ?',
];

/** Esprit commun : tout le monde écrit un mot sur ce thème ; il faut matcher. */
export const ESPRIT_THEMES: string[] = [
  'Un fruit', 'Une couleur', 'Un animal de la ferme', 'Un pays', 'Un super-héros',
  'Un sport', 'Une marque de voiture', 'Un légume', 'Un instrument de musique',
  'Un métier', 'Une pièce de la maison', 'Une ville de France', 'Un dessert',
  'Une planète', 'Un réseau social', 'Un dessin animé', 'Une boisson', 'Un fromage',
  'Un animal marin', 'Un jour de la semaine', 'Une saison', 'Un mois de l’année',
  'Un snack de soirée', 'Une matière à l’école', 'Un vêtement', 'Un personnage de Disney',
  'Un moyen de transport', 'Un insecte', 'Une épice', 'Une capitale européenne',
];

/** Emojis pour le mini-jeu Mémoire. */
export const MEMORY_EMOJIS: string[] = [
  '🍕', '👽', '🌈', '🍄', '🐸', '🔥', '🌙', '💎', '🎸', '🍩', '🦄', '🛸', '🌵', '🍉', '🐙', '⭐',
];

/**
 * Émojis mimés : des émojis faciles à mimer (action, animal, émotion…).
 * Le joueur en mime 5 à la suite, les autres doivent les réécrire dans l'ordre.
 */
export const EMOJI_MIME: string[] = [
  '🐒', '🏊', '😭', '🤧', '🥶', '🥵', '🚗', '🎸', '🍕', '🐔', '🦖', '👻', '🧟', '🏋️', '🚴', '🤳',
  '😴', '🤮', '💃', '🐍', '🦅', '🐘', '🐸', '🐟', '🧙', '👮', '🤠', '🎯', '⚽', '🏀', '🎳', '🥊',
  '🎻', '📸', '☎️', '🪥', '🧹', '🍦', '🍌', '🌧️', '⛷️', '🏄', '🧗', '🤡', '👑', '💍', '🦷', '🦀',
  '🐙', '🧘', '🤯', '😱', '🥱', '😍', '🤫', '🐇', '🦆', '🐈', '🐕', '🐄', '🦒', '🦋', '🕷️', '🍿',
  '🍝', '🌶️', '🥥', '🎹', '🥁', '🎮', '🛹', '✈️', '🚀', '🚿', '🛌', '🧸', '🎈', '🎁', '💸', '🔨',
];

/** Imitation : personnages (réels ou fictifs) à imiter. */
export const CELEBRITES: string[] = [
  'Dark Vador', 'Gollum', 'Céline Dion', 'Jul', 'Shrek', 'Le Joker', 'Napoléon', 'Homer Simpson', 'Mister Bean',
  'Yoda', 'Jean-Claude Van Damme', 'Lady Gaga', 'Spider-Man', 'Une hôtesse de l’air', 'Un prof de sport',
  'Un vendeur de marché', 'Mylène Farmer', 'Elvis Presley', 'Jacquouille la Fripouille', 'Un GPS', 'Dracula',
  'Marilyn Monroe', 'Johnny Hallyday', 'Un présentateur météo', 'La reine d’Angleterre', 'Hulk', 'Michael Jackson',
  'Un influenceur fitness', 'Le Père Noël', 'Un mime triste', 'Bob l’éponge', 'Un pirate', 'Ton boss', 'Batman',
];

/** Télé-achat : objets absurdes à vendre. */
export const PITCH_OBJETS: string[] = [
  'Une chaussette solitaire', 'Un grille-pain sans fil… ni prise', 'De l’air en bouteille de Bretagne',
  'Un parapluie troué « aéré »', 'Une brosse à dents pour chat', 'Un GPS qui ne connaît que ta rue',
  'Un caillou de compagnie', 'Un coussin péteur de luxe', 'Des lunettes pour voir dans le passé',
  'Un briquet qui joue la Macarena', 'Une moustache adhésive pour bébé', 'Un frigo pour une seule tomate',
  'Un sac de chips à moitié vide (premium)', 'Une montre qui donne l’heure d’hier', 'Un tapis qui chuchote des compliments',
  'Un aspirateur à mauvaises ondes', 'Une plante qui t’ignore', 'Un kit pour plier les nuages',
];

/** Histoire à 3 mots. */
export const HISTOIRE_MOTS: string[] = [
  'licorne', 'kebab', 'grand-mère', 'fusée', 'chaussette', 'volcan', 'dentier', 'karting', 'pingouin', 'Ikea',
  'mariage', 'trottinette', 'zombie', 'raclette', 'moustache', 'Tinder', 'aspirateur', 'dragon', 'piscine',
  'policier', 'banane', 'château', 'astronaute', 'camping', 'perruque', 'escargot', 'boulangerie', 'fantôme',
];

/** Chorégraphies : thèmes. */
export const CHOREES: string[] = [
  'Le laveur de vitres', 'Le robot en panne', 'La danse du canapé', 'Le serveur pressé', 'La pieuvre amoureuse',
  'Le pingouin en boîte', 'Le pizzaiolo', 'Le cow-boy fatigué', 'La danse de la pluie', 'L’aérobic des années 80',
  'Le moonwalk du lendemain', 'La sirène échouée', 'Le dinosaure ballerine', 'La file d’attente à la poste',
];

/** Garde ton sérieux : contexte pour le joueur. */
export const SERIEUX_SITUATIONS: string[] = [
  'Tu es un garde royal britannique.', 'Tu annonces une très mauvaise nouvelle au journal de 20 h.',
  'Tu passes un entretien d’embauche à la banque.', 'Tu es une statue au musée du Louvre.',
  'Tu es le juge d’un procès très important.', 'Tu prends la photo officielle du passeport.',
];
