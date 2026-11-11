/**
 * ✏️ CARTES SATIVA — façons de fumer.
 * intensity : 1 = doux, 2 = moyen, 3 = costaud.
 *   - profil Chill  → ne pioche que 1 et 2
 *   - profil Vétéran → ne pioche que 2 et 3
 * taffes : nombre de taffes comptées dans les stats.
 * art : illustration de la carte (voir client/src/components/cards/SativaArt.tsx,
 *       une illustration peut servir à plusieurs cartes).
 */
export interface SativaCard {
  title: string;
  text: string;
  intensity: 1 | 2 | 3;
  taffes: number;
  art: string;
}

export const SATIVA_CARDS: SativaCard[] = [
  // ── Bang ──
  { title: 'Le Bang', text: 'Une taffe au bang (ou ce qui s’en rapproche le plus sur la table).', intensity: 3, taffes: 1, art: 'bang' },
  { title: 'Bang + apnée', text: 'Une taffe au bang et tu gardes 5 secondes dans les poumons avant de recracher. La table compte.', intensity: 3, taffes: 1, art: 'bang' },
  { title: 'Le Bang cul sec', text: 'Tu vides le bang en une seule aspiration. Pas de pause, pas de pitié.', intensity: 3, taffes: 1, art: 'bang' },
  { title: 'La Douille', text: 'Charge une douille au bang et fume-la en entier.', intensity: 3, taffes: 1, art: 'bang' },
  { title: 'Bang en duo', text: 'Choisis quelqu’un : vous prenez chacun une taffe au bang, l’un après l’autre.', intensity: 3, taffes: 1, art: 'duo' },
  { title: 'Le Bang tranquille', text: 'Une petite taffe au bang, à ton rythme. Tu recraches doucement.', intensity: 2, taffes: 1, art: 'bang' },
  // ── Turbo ──
  { title: 'Turbo', text: 'Une taffe en mode turbo : main en tunnel, aspiration express.', intensity: 3, taffes: 1, art: 'turbo' },
  { title: 'Turbo + apnée', text: 'Une taffe en turbo et tu gardes 5 secondes dans les poumons.', intensity: 3, taffes: 1, art: 'turbo' },
  { title: 'Double turbo', text: 'Deux taffes en turbo d’affilée. Respire un coup entre les deux.', intensity: 3, taffes: 2, art: 'turbo' },
  { title: 'Le Turbo léger', text: 'Une petite taffe en turbo, main en tunnel, sans forcer.', intensity: 2, taffes: 1, art: 'turbo' },
  // ── Taffes longues ──
  { title: 'Taffe de 5 secondes', text: 'Tu tires 5 secondes sans t’arrêter pendant que la table compte à voix haute.', intensity: 2, taffes: 1, art: 'apnee' },
  { title: 'Taffe de 8 secondes', text: 'Tu tires 8 secondes d’affilée. La table compte, personne ne triche.', intensity: 3, taffes: 1, art: 'apnee' },
  { title: 'Le Compte à rebours', text: 'La table compte de 10 à 0. Tu tires pendant tout le compte à rebours.', intensity: 3, taffes: 1, art: 'fusee' },
  { title: 'La Longue', text: 'Une taffe lente et longue, le plus longtemps possible. Les autres chronomètrent.', intensity: 2, taffes: 1, art: 'ralenti' },
  // ── Garder dans les poumons ──
  { title: 'Apnée 5 secondes', text: 'Une taffe et tu gardes 5 secondes dans les poumons. Tout le monde compte à voix haute.', intensity: 2, taffes: 1, art: 'apnee' },
  { title: 'Apnée 10 secondes', text: 'Une taffe et tu gardes 10 secondes dans les poumons. La table compte.', intensity: 3, taffes: 1, art: 'apnee' },
  { title: 'Le Grand Sage', text: 'Une grosse taffe et tu gardes 8 secondes. Les autres te massent les épaules.', intensity: 3, taffes: 1, art: 'massage' },
  { title: 'Les jours de la semaine', text: 'Une taffe et tu gardes dans les poumons pendant que la table récite les 7 jours de la semaine.', intensity: 2, taffes: 1, art: 'zen' },
  { title: 'L’Ascenseur', text: 'Trois petites inspirations à la suite sans recracher entre, puis tu gardes 3 secondes.', intensity: 3, taffes: 1, art: 'triple' },
  { title: 'Le Poumon d’acier', text: 'Une taffe à fond et tu gardes jusqu’à ce que le joint ait fait le tour d’un voisin et revienne.', intensity: 3, taffes: 1, art: 'massage' },
  // ── Combos ──
  { title: 'La Double', text: 'Deux taffes d’affilée, sans parler entre les deux.', intensity: 3, taffes: 2, art: 'double' },
  { title: 'Triple Combo', text: 'Trois mini-taffes rapides. Respire bien entre chaque série.', intensity: 3, taffes: 3, art: 'triple' },
  { title: 'La Rafale', text: 'Trois taffes courtes à la suite, puis tu gardes la dernière 5 secondes.', intensity: 3, taffes: 3, art: 'triple' },
  { title: 'Deux tranquilles', text: 'Deux taffes posées, en prenant ton temps entre les deux.', intensity: 2, taffes: 2, art: 'double' },
  { title: 'La Dernière', text: 'Tu finis ce qu’il reste du joint (ou tu prends 3 taffes s’il est neuf).', intensity: 3, taffes: 3, art: 'nuage' },
  { title: 'Hot box express', text: 'Une taffe en gardant la fumée dans tes mains en coupe, puis tu la réaspires.', intensity: 3, taffes: 1, art: 'hotbox' },
  { title: 'Le Gros Nuage', text: 'Une taffe XXL. Tu recraches le plus gros nuage possible. La table juge la taille.', intensity: 3, taffes: 1, art: 'nuage' },
  { title: 'Le Ghost', text: 'Une taffe, tu laisses sortir une boule de fumée de ta bouche… et tu la réaspires d’un coup.', intensity: 2, taffes: 1, art: 'magicien' },
  { title: 'À la française', text: 'Une taffe, tu laisses la fumée sortir de ta bouche et tu la réaspires par le nez.', intensity: 2, taffes: 1, art: 'dragon' },
  { title: 'Ronds de fumée', text: 'Une taffe et tu tentes un rond de fumée. Applaudissements si réussi.', intensity: 1, taffes: 1, art: 'ronds' },
  // ── À plusieurs ──
  { title: 'Le Sousou', text: 'Un sousou : tu souffles ta fumée dans la bouche du voisin consentant (ou tu passes la main).', intensity: 3, taffes: 1, art: 'sousou' },
  { title: 'La Cascade', text: 'Une taffe, puis la personne à ta gauche, puis la suivante… jusqu’à revenir à toi.', intensity: 3, taffes: 1, art: 'cascade' },
  { title: 'La Tournée générale', text: 'Tu offres une taffe à chaque joueur, puis tu en prends une pour toi.', intensity: 3, taffes: 1, art: 'tournee' },
  { title: 'Taffe miroir', text: 'Tu prends une taffe en même temps que la personne en face de toi. Apnée 5 s ensemble, synchro parfaite.', intensity: 2, taffes: 1, art: 'miroir' },
  { title: 'Le Duo', text: 'Choisis un·e partenaire : vous prenez chacun une taffe en vous tenant la main.', intensity: 2, taffes: 1, art: 'duo' },
  { title: 'Sans les mains', text: 'Mains dans le dos : la personne de ton choix te tient le joint pendant ta taffe.', intensity: 2, taffes: 1, art: 'sansmains' },
  // ── Façons de fumer ──
  { title: 'La Pipe du Capitaine', text: 'Une taffe à la pipe (ou au joint tenu comme une pipe), l’air d’un vieux loup de mer.', intensity: 2, taffes: 1, art: 'capitaine' },
  { title: 'L’Aveugle', text: 'Les yeux bandés (ou fermés), quelqu’un te tend de quoi tirer une taffe.', intensity: 2, taffes: 1, art: 'aveugle' },
  { title: 'Debout sur une jambe', text: 'Une taffe en équilibre sur une jambe, et tu gardes 3 secondes. Si tu tombes, tu recommences.', intensity: 2, taffes: 1, art: 'flamant' },
  { title: 'La Tortue', text: 'Une taffe allongé·e sur le dos (ou presque). Prends ton temps.', intensity: 2, taffes: 1, art: 'tortue' },
  { title: 'Main gauche only', text: 'Une taffe en tenant tout de la main non dominante.', intensity: 1, taffes: 1, art: 'gauche' },
  { title: 'Slow motion', text: 'Une taffe au ralenti total, comme dans un film d’action.', intensity: 1, taffes: 1, art: 'ralenti' },
  { title: 'Les yeux fermés', text: 'Une taffe les yeux fermés, et tu les gardes fermés 10 secondes en savourant.', intensity: 1, taffes: 1, art: 'zen' },
  { title: 'Le Mafieux', text: 'Une taffe en tenant le joint comme un énorme cigare de parrain.', intensity: 1, taffes: 1, art: 'parrain' },
  { title: 'Le Cowboy', text: 'Une taffe à la cowboy, plissé des yeux, chapeau imaginaire.', intensity: 1, taffes: 1, art: 'cowboy' },
  { title: 'Le Ninja', text: 'Une taffe en silence absolu. Le premier qui entend un bruit te fait recommencer.', intensity: 2, taffes: 1, art: 'ninja' },
  { title: 'Le Magicien', text: 'Une taffe… et tu fais « disparaître » la fumée (tu la recraches discrètement). Abracadabra.', intensity: 2, taffes: 1, art: 'magicien' },
  { title: 'La Statue', text: 'Une taffe, puis tu restes figé·e comme une statue jusqu’au prochain lancer de dé.', intensity: 2, taffes: 1, art: 'statue' },
  // ── Petites douceurs ──
  { title: 'Le Toast', text: 'Une taffe en portant un toast à la personne à ta droite.', intensity: 1, taffes: 1, art: 'toast' },
  { title: 'Le Vœu', text: 'Une taffe en faisant un vœu à voix haute. Le plus absurde possible.', intensity: 1, taffes: 1, art: 'voeu' },
  { title: 'Taffe du Sage', text: 'Une taffe puis tu énonces une vérité profonde sur la vie.', intensity: 1, taffes: 1, art: 'sage' },
  { title: 'Le Gratitude', text: 'Une taffe et tu dis un truc pour lequel tu es reconnaissant·e aujourd’hui.', intensity: 1, taffes: 1, art: 'coeur' },
  { title: 'Le Roi', text: 'Une taffe et tu édictes une règle qui dure jusqu’à ton prochain tour.', intensity: 2, taffes: 1, art: 'roi' },
  { title: 'La Fringale', text: 'Une taffe, puis tu avales un snack d’une seule bouchée. La table choisit le snack.', intensity: 2, taffes: 1, art: 'fringale' },
  { title: 'Le Paparazzi', text: 'Une taffe de star : tout le monde te mitraille en photo, tu prends la pose.', intensity: 1, taffes: 1, art: 'paparazzi' },
];
