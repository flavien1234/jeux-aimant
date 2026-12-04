/* Trajectoires — 30 niveaux en 6 chapitres.
   Monde : 1200 × 800, y vers le bas. Angles en radians (D = 1°).
   Chaque niveau contient une solution de référence (utilisée pour les indices
   et vérifiée automatiquement par tools/check.js). */
(function (root) {
  'use strict';
  const T = root.T || (root.T = {});
  const D = Math.PI / 180;
  const w = (x1, y1, x2, y2, r) => ({ a: [x1, y1], b: [x2, y2], r: r == null ? 8 : r });
  const box = (x, y, ww, h) => ({ x, y, w: ww, h });
  // tube de départ (deux parois verticales)
  const tube = (x, y) => [w(x - 26, y - 50, x - 26, y + 40, 5), w(x + 26, y - 50, x + 26, y + 40, 5)];
  // coupe : fond + deux bords
  const cup = (x, y, ww, h) => [w(x, y - h, x, y), w(x, y, x + ww, y), w(x + ww, y, x + ww, y - h)];

  T.CHAPTERS = [
    { name: 'Premiers pas', desc: 'Rampes et plateformes', color: '#3b82f6' },
    { name: 'Ressorts', desc: 'Rebondir pour franchir', color: '#16a34a' },
    { name: 'Souffle', desc: 'Les ventilateurs poussent', color: '#0891b2' },
    { name: 'Magnétisme', desc: 'Les aimants attirent le métal', color: '#dc2626' },
    { name: 'Portails', desc: 'Entrer ici, sortir là-bas', color: '#7c3aed' },
    { name: 'Grand final', desc: 'Tout combiner', color: '#f59e0b' },
  ];

  const L = [];

  // =================== Chapitre 1 : Premiers pas ===================
  L.push({
    name: 'Première pente',
    tip: 'Fais glisser la rampe depuis le bas de l’écran pour guider la bille jusqu’au drapeau, puis touche « Tester ».',
    ball: { x: 110, y: 170, vx: 160 },
    walls: [w(40, 192, 250, 192), w(640, 600, 1180, 600), w(1185, 420, 1185, 600)],
    goal: { x: 1020, y: 500, w: 150, h: 92 },
    stars: [{ x: 550, y: 299 }],
    inventory: { ramp: 1 }, par: [1, 1],
    proof: [{ type: 'ramp', x: 395, y: 285, angle: 10 * D }],
    solution: [{ type: 'ramp', x: 380, y: 330, angle: 25 * D }],
  });
  L.push({
    name: 'Zigzag',
    tip: 'Deux rampes : la première envoie la bille vers la droite, la seconde la ramène.',
    ball: { x: 150, y: 70 },
    walls: [...tube(150, 70), w(720, 120, 720, 760), w(40, 740, 420, 740), w(30, 600, 30, 740)],
    blocks: [box(20, 300, 220, 36)],
    goal: { x: 50, y: 640, w: 140, h: 92 },
    stars: [{ x: 391, y: 351 }],
    inventory: { ramp: 2 }, par: [2, 2],
    proof: [{ type: 'ramp', x: 240, y: 265, angle: 35 * D }, { type: 'ramp', x: 560, y: 520, angle: -25 * D }],
    solution: [
      { type: 'ramp', x: 245, y: 195, angle: 25 * D },
      { type: 'ramp', x: 560, y: 520, angle: -25 * D },
    ],
  });
  L.push({
    name: 'Halte !',
    tip: 'La plateforme est adhérente : elle amortit et freine la bille. Utilise-la comme butoir.',
    ball: { x: 70, y: 200, vx: 650 },
    walls: [w(40, 222, 320, 222), ...cup(540, 690, 140, 110)],
    goal: { x: 552, y: 600, w: 116, h: 80 },
    stars: [{ x: 583, y: 501 }],
    inventory: { platform: 1 }, par: [1, 1],
    proof: [{ type: 'platform', x: 630, y: 445, angle: 85 * D }],
    solution: [{ type: 'platform', x: 700, y: 520, angle: 90 * D }],
  });
  L.push({
    name: 'Le pont',
    tip: 'Une rampe peut servir de pont. Et une plateforme ? Essaie.',
    ball: { x: 60, y: 436, vx: 300 },
    blocks: [box(0, 450, 400, 360), box(600, 500, 600, 310)],
    goal: { x: 1040, y: 400, w: 140, h: 98 },
    stars: [{ x: 680, y: 452 }],
    inventory: { ramp: 1, platform: 1 }, par: [1, 2],
    proof: [{ type: 'ramp', x: 555, y: 490, angle: 5 * D }],
    solution: [{ type: 'ramp', x: 500, y: 480, angle: 13 * D }],
  });
  L.push({
    name: 'Atterrissage',
    tip: 'Combine rampes et plateforme : guide la bille, puis arrête-la au bon endroit.',
    ball: { x: 1110, y: 90, vx: -200 },
    walls: [w(1180, 112, 1000, 112), w(30, 380, 30, 760), ...cup(60, 760, 150, 70)],
    blocks: [box(380, 400, 160, 400)],
    goal: { x: 72, y: 690, w: 126, h: 66 },
    noBuild: [box(0, 560, 380, 240)],
    stars: [{ x: 169, y: 432 }, { x: 64, y: 552 }],
    inventory: { ramp: 2, platform: 1 }, par: [2, 3],
    proof: [{ type: 'ramp', x: 890, y: 185, angle: -35 * D }, { type: 'ramp', x: 735, y: 235, angle: -5 * D }],
    solution: [
      { type: 'ramp', x: 885, y: 195, angle: -35 * D },
      { type: 'ramp', x: 755, y: 250, angle: 10 * D },
    ],
  });

  // =================== Chapitre 2 : Ressorts ===================
  L.push({
    name: 'Boing !',
    tip: 'Le ressort renvoie la bille dans la direction de son plateau. Fais-le pivoter avec la poignée bleue.',
    ball: { x: 200, y: 70 },
    walls: [...tube(200, 70), w(40, 740, 400, 740), w(480, 740, 1180, 740), w(1185, 560, 1185, 740)],
    blocks: [box(420, 450, 60, 350)],
    goal: { x: 1000, y: 640, w: 150, h: 92 },
    stars: [{ x: 779, y: 447 }],
    inventory: { spring: 1 }, par: [1, 1],
    proof: [{ type: 'spring', x: 225, y: 660, angle: 15 * D }],
    solution: [{ type: 'spring', x: 200, y: 700, angle: 25 * D }],
  });
  L.push({
    name: 'Le fossé',
    tip: 'La bille tombe dans le fossé : un ressort bien orienté la renvoie de l’autre côté.',
    ball: { x: 60, y: 278, vx: 250 },
    blocks: [box(0, 300, 300, 500), box(760, 250, 440, 550)],
    goal: { x: 1040, y: 150, w: 140, h: 98 },
    noBuild: [box(0, 0, 420, 330), box(740, 0, 460, 800)],
    stars: [{ x: 711, y: 79 }],
    inventory: { spring: 1 }, par: [1, 1],
    proof: [{ type: 'spring', x: 335, y: 385, angle: 15 * D }],
    solution: [{ type: 'spring', x: 350, y: 355, angle: 45 * D }],
  });
  L.push({
    name: 'Ping-pong',
    tip: 'Un seul rebond ne suffit pas : enchaîne deux ressorts.',
    ball: { x: 100, y: 70 },
    walls: [...tube(100, 70), w(40, 780, 1160, 780), w(820, 200, 1060, 200), w(1060, 120, 1060, 200)],
    blocks: [box(440, 470, 200, 40)],
    goal: { x: 850, y: 100, w: 190, h: 92 },
    noBuild: [box(660, 0, 540, 800), box(0, 0, 430, 620), box(430, 0, 230, 420)],
    stars: [{ x: 682, y: 73 }],
    inventory: { spring: 2 }, par: [2, 2],
    proof: [{ type: 'spring', x: 460, y: 420, angle: 0 * D }, { type: 'spring', x: 70, y: 660, angle: 10 * D }],
    solution: [{ type: 'spring', x: 520, y: 430, angle: 15 * D },
  { type: 'spring', x: 70, y: 660, angle: 10 * D }],
  });
  L.push({
    name: 'Rampe de lancement',
    tip: 'Une rampe peut amener la bille au bon endroit sur le ressort.',
    ball: { x: 100, y: 160, vx: 200 },
    walls: [w(40, 182, 260, 182)],
    blocks: [box(620, 420, 120, 380)],
    goal: { x: 625, y: 322, w: 110, h: 92 },
    noBuild: [box(560, 0, 640, 800), box(0, 0, 560, 460)],
    stars: [{ x: 537, y: 281 }],
    inventory: { ramp: 1, spring: 1 }, par: [1, 2],
    proof: [{ type: 'spring', x: 415, y: 620, angle: 5 * D }],
    solution: [{ type: 'spring', x: 410, y: 595, angle: 20 * D }],
  });
  L.push({
    name: 'Trampolines',
    tip: 'Enchaîne les rebonds… et pense à freiner pour l’arrivée.',
    ball: { x: 80, y: 738, vx: 300 },
    walls: [w(40, 760, 480, 760), ...cup(960, 330, 160, 90)],
    blocks: [box(600, 400, 100, 400)],
    goal: { x: 972, y: 250, w: 136, h: 76 },
    stars: [{ x: 754, y: 220 }, { x: 886, y: 173 }],
    inventory: { spring: 2, platform: 1 }, par: [2, 3],
    proof: [{ type: 'spring', x: 425, y: 760, angle: 0 * D }, { type: 'spring', x: 565, y: 460, angle: 30 * D }],
    solution: [{ type: 'spring', x: 425, y: 760, angle: 0 * D },
  { type: 'spring', x: 610, y: 400, angle: 10 * D }],
  });

  // =================== Chapitre 3 : Souffle ===================
  L.push({
    name: 'Coup de vent',
    tip: 'Le ventilateur pousse la bille dans la direction de son souffle, sur toute la zone bleutée.',
    ball: { x: 150, y: 70 },
    walls: [...tube(150, 70), w(40, 760, 300, 760)],
    blocks: [box(520, 560, 240, 240)],
    goal: { x: 560, y: 465, w: 160, h: 92 },
    noBuild: [box(0, 0, 420, 260), box(500, 0, 700, 800)],
    stars: [{ x: 468, y: 286 }],
    inventory: { fan: 1 }, par: [1, 1],
    proof: [{ type: 'fan', x: 175, y: 315, angle: -45 * D }],
    solution: [{ type: 'fan', x: 165, y: 285, angle: -50 * D }],
  });
  L.push({
    name: 'Ascenseur',
    tip: 'Un ventilateur tourné vers le haut fait flotter la bille.',
    ball: { x: 80, y: 738, vx: 260 },
    walls: [w(40, 760, 480, 760), w(480, 780, 640, 780), w(640, 590, 640, 780)],
    blocks: [box(640, 590, 560, 210)],
    goal: { x: 1000, y: 490, w: 150, h: 98 },
    noBuild: [box(660, 0, 540, 800)],
    stars: [{ x: 600, y: 500 }],
    inventory: { fan: 1 }, par: [1, 1],
    proof: [{ type: 'fan', x: 545, y: 755, angle: -75 * D }],
    solution: [{ type: 'fan', x: 530, y: 755, angle: -65 * D }],
  });
  L.push({
    name: 'Vent contraire',
    tip: 'Trop rapide ! Un souffle bien placé peut freiner ou dévier la bille.',
    ball: { x: 70, y: 200, vx: 700 },
    walls: [w(40, 222, 320, 222), ...cup(560, 700, 140, 110)],
    goal: { x: 572, y: 610, w: 116, h: 80 },
    stars: [{ x: 686, y: 537 }],
    inventory: { fan: 1 }, par: [1, 1],
    proof: [{ type: 'fan', x: 435, y: 200, angle: 100 * D }],
    solution: [{ type: 'fan', x: 360, y: 190, angle: 100 * D }],
  });
  L.push({
    name: 'Double souffle',
    tip: 'Un ventilateur pour monter, un autre pour avancer.',
    ball: { x: 190, y: 70 },
    walls: [...tube(190, 70), w(60, 520, 60, 780), w(60, 780, 330, 780), w(330, 780, 330, 520)],
    blocks: [box(560, 540, 640, 260)],
    goal: { x: 900, y: 440, w: 150, h: 98 },
    noBuild: [box(340, 300, 860, 500), box(0, 0, 340, 420)],
    stars: [{ x: 441, y: 405 }],
    inventory: { fan: 2 }, par: [2, 2],
    proof: [{ type: 'fan', x: 205, y: 475, angle: -30 * D }, { type: 'fan', x: 310, y: 535, angle: -65 * D }],
    solution: [{ type: 'fan', x: 190, y: 475, angle: -15 * D },
  { type: 'fan', x: 310, y: 535, angle: -65 * D }],
  });
  L.push({
    name: 'Rebond venteux',
    tip: 'Le ressort donne de l’élan, le ventilateur corrige la trajectoire.',
    ball: { x: 150, y: 70 },
    walls: [...tube(150, 70), w(40, 770, 400, 770), w(400, 360, 400, 800), w(30, 300, 30, 770)],
    blocks: [box(700, 330, 500, 470)],
    goal: { x: 1020, y: 230, w: 150, h: 98 },
    noBuild: [box(410, 0, 790, 800), box(40, 0, 370, 520)],
    stars: [{ x: 367, y: 425 }],
    inventory: { spring: 1, fan: 1 }, par: [2, 2],
    proof: [{ type: 'spring', x: 180, y: 560, angle: 30 * D }, { type: 'fan', x: 375, y: 535, angle: -75 * D }],
    solution: [{ type: 'spring', x: 160, y: 540, angle: 20 * D },
  { type: 'fan', x: 375, y: 535, angle: -75 * D }],
  });

  // =================== Chapitre 4 : Magnétisme ===================
  L.push({
    name: 'Attraction',
    tip: 'L’aimant attire la bille métallique quand elle passe dans son rayon (cercle rouge).',
    ball: { x: 100, y: 200, vx: 150 },
    walls: [w(40, 222, 300, 222), w(560, 600, 800, 600), w(805, 430, 805, 600)],
    goal: { x: 600, y: 500, w: 190, h: 92 },
    noBuild: [box(0, 0, 520, 800)],
    stars: [{ x: 600, y: 414 }],
    inventory: { magnet: 1 }, par: [1, 1],
    proof: [{ type: 'magnet', x: 525, y: 255, angle: -80 * D }],
    solution: [{ type: 'magnet', x: 520, y: 330, angle: -60 * D }],
  });
  L.push({
    name: 'Demi-tour',
    tip: 'Un aimant peut faire revenir la bille sur ses pas.',
    ball: { x: 80, y: 378, vx: 250 },
    walls: [w(40, 400, 560, 400), w(330, 760, 600, 760), w(320, 600, 320, 760)],
    goal: { x: 350, y: 650, w: 230, h: 102 },
    noBuild: [box(0, 0, 1200, 420)],
    stars: [{ x: 630, y: 725 }],
    inventory: { magnet: 1 }, par: [1, 1],
    proof: [{ type: 'magnet', x: 465, y: 550, angle: -160 * D }],
    solution: [{ type: 'magnet', x: 470, y: 600, angle: 0 }],
  });
  L.push({
    name: 'Bille en bois',
    tip: 'Attention : cette bille est en bois. Les aimants n’ont aucun effet sur elle !',
    ball: { x: 100, y: 160, vx: 160, metal: false },
    walls: [w(40, 182, 250, 182), w(640, 640, 1180, 640), w(1185, 470, 1185, 640)],
    blocks: [box(420, 500, 120, 300)],
    goal: { x: 1020, y: 540, w: 150, h: 92 },
    stars: [{ x: 526, y: 357 }],
    inventory: { magnet: 2, ramp: 1 }, par: [1, 1],
    proof: [{ type: 'ramp', x: 390, y: 300, angle: 30 * D }],
    solution: [{ type: 'ramp', x: 385, y: 395, angle: 35 * D }],
  });
  L.push({
    name: 'Fronde',
    tip: 'Le ressort fixe fait rebondir la bille. Un aimant peut la capturer en plein vol.',
    ball: { x: 150, y: 70 },
    walls: [...tube(150, 70), w(40, 760, 300, 760)],
    fixed: [{ type: 'spring', x: 150, y: 735, angle: 0 }],
    blocks: [box(560, 400, 140, 400)],
    goal: { x: 565, y: 305, w: 130, h: 92 },
    noBuild: [box(540, 0, 660, 800)],
    stars: [{ x: 480, y: 360 }],
    inventory: { magnet: 2 }, par: [1, 2],
    solution: [{ type: 'magnet', x: 425, y: 315, angle: -30 * D }],
  });
  L.push({
    name: 'Aimant et souffle',
    tip: 'Le souffle emporte la bille, l’aimant la récupère.',
    ball: { x: 1100, y: 150, vx: -200 },
    walls: [w(1180, 172, 960, 172), w(40, 760, 440, 760), w(30, 560, 30, 760)],
    blocks: [box(450, 300, 300, 500)],
    goal: { x: 60, y: 660, w: 150, h: 92 },
    noBuild: [box(0, 0, 450, 500)],
    stars: [{ x: 263, y: 613 }],
    inventory: { magnet: 1, fan: 1, ramp: 1 }, par: [2, 3],
    proof: [{ type: 'fan', x: 1025, y: 225, angle: -165 * D }, { type: 'magnet', x: 455, y: 370, angle: -150 * D }],
    solution: [{ type: 'fan', x: 1075, y: 185, angle: -150 * D },
  { type: 'magnet', x: 455, y: 370, angle: -150 * D }],
  });

  // =================== Chapitre 5 : Portails ===================
  L.push({
    name: 'Téléportation',
    tip: 'Pose les deux portails : la bille entre par l’un et ressort par l’autre, du côté de la flèche, à la même vitesse.',
    ball: { x: 150, y: 70 },
    walls: [...tube(150, 70), w(40, 760, 560, 760), w(600, -40, 600, 800, 10), w(620, 760, 1180, 760), w(1185, 560, 1185, 760)],
    goal: { x: 1000, y: 660, w: 150, h: 92 },
    stars: [{ x: 865, y: 588 }],
    inventory: { portal: 1 }, par: [1, 1],
    proof: [{ type: 'portal', x: 630, y: 500, angle: -100 * D, pair: 'a', side: 'A' }, { type: 'portal', x: 170, y: 705, angle: -25 * D, pair: 'a', side: 'B' }],
    solution: [{ type: 'portal', x: 630, y: 500, angle: -100 * D, pair: 'a', side: 'A' },
  { type: 'portal', x: 160, y: 690, angle: -45 * D, pair: 'a', side: 'B' }],
  });
  L.push({
    name: 'Grand saut',
    tip: 'La vitesse gagnée en tombant est conservée : oriente la sortie pour la transformer en élan.',
    ball: { x: 150, y: 70 },
    walls: [...tube(150, 70), w(40, 780, 300, 780), w(300, 250, 300, 800), w(30, 250, 30, 780), w(1190, 380, 1190, 600)],
    blocks: [box(900, 600, 300, 200)],
    goal: { x: 1040, y: 500, w: 140, h: 96 },
    noBuild: [box(880, 0, 320, 800), box(0, 0, 300, 420)],
    stars: [{ x: 897, y: 586 }],
    inventory: { portal: 1 }, par: [1, 1],
    solution: [{ type: 'portal', x: 175, y: 420, angle: 0 * D, pair: 'a', side: 'A' },
  { type: 'portal', x: 880, y: 555, angle: 90 * D, pair: 'a', side: 'B' }],
  });
  L.push({
    name: 'Portail fixe',
    tip: 'Ce portail violet est fixé au décor. Trouve comment y faire entrer la bille.',
    ball: { x: 80, y: 738, vx: 300 },
    walls: [w(40, 760, 250, 760), w(250, 790, 420, 790), w(420, 560, 420, 790), w(30, 600, 30, 760)],
    fixed: [
      { type: 'portal', x: 330, y: 420, angle: 180 * D, pair: 'f', side: 'A', pairIndex: 1 },
      { type: 'portal', x: 980, y: 260, angle: 90 * D, pair: 'f', side: 'B', pairIndex: 1 },
    ],
    blocks: [box(440, 0, 60, 560), box(1060, 340, 140, 460)],
    goal: { x: 1070, y: 240, w: 120, h: 96 },
    noBuild: [box(440, 0, 760, 800)],
    stars: [{ x: 370, y: 444 }],
    inventory: { spring: 1, ramp: 1 }, par: [1, 2],
    proof: [{ type: 'spring', x: 260, y: 780, angle: 5 * D }],
    solution: [{ type: 'spring', x: 165, y: 765, angle: 5 * D }],
  });
  L.push({
    name: 'Relais',
    tip: 'Tes portails peuvent mener la bille jusqu’à ceux du décor.',
    ball: { x: 150, y: 70 },
    walls: [...tube(150, 70), w(40, 780, 380, 780), w(390, -40, 390, 800, 10), w(800, -40, 800, 800, 10),
      w(400, 780, 790, 780), w(810, 780, 1180, 780)],
    fixed: [
      { type: 'portal', x: 600, y: 740, angle: 0, pair: 'f', side: 'A', pairIndex: 1 },
      { type: 'portal', x: 1000, y: 300, angle: 180 * D, pair: 'f', side: 'B', pairIndex: 1 },
    ],
    goal: { x: 920, y: 680, w: 160, h: 92 },
    noBuild: [box(800, 0, 400, 800)],
    stars: [{ x: 682, y: 284 }],
    inventory: { portal: 1 }, par: [1, 1],
    proof: [{ type: 'portal', x: 140, y: 100, angle: -5 * D, pair: 'a', side: 'A' }, { type: 'portal', x: 695, y: 240, angle: -155 * D, pair: 'a', side: 'B' }],
    solution: [{ type: 'portal', x: 140, y: 100, angle: -5 * D, pair: 'a', side: 'A' },
  { type: 'portal', x: 595, y: 305, angle: 175 * D, pair: 'a', side: 'B' }],
  });
  L.push({
    name: 'Portail et souffle',
    tip: 'Le portail donne la vitesse, le ventilateur la direction.',
    ball: { x: 150, y: 70 },
    walls: [...tube(150, 70), w(40, 780, 390, 780), w(400, -40, 400, 800, 10), w(30, 250, 30, 780)],
    blocks: [box(850, 300, 350, 500), box(410, 0, 790, 120)],
    goal: { x: 1040, y: 200, w: 140, h: 96 },
    noBuild: [box(400, 0, 800, 560), box(830, 0, 370, 800)],
    stars: [{ x: 880, y: 283 }],
    inventory: { portal: 1, fan: 1 }, par: [2, 2],
    proof: [{ type: 'portal', x: 150, y: 770, angle: 5 * D, pair: 'a', side: 'A' }, { type: 'portal', x: 570, y: 570, angle: 15 * D, pair: 'a', side: 'B' }, { type: 'fan', x: 330, y: 395, angle: 25 * D }],
    solution: [{ type: 'portal', x: 125, y: 775, angle: -10 * D, pair: 'a', side: 'A' },
  { type: 'portal', x: 570, y: 570, angle: 15 * D, pair: 'a', side: 'B' },
  { type: 'fan', x: 360, y: 395, angle: 30 * D }],
  });

  // =================== Chapitre 6 : Grand final ===================
  L.push({
    name: 'La machine',
    tip: 'Plusieurs chemins sont possibles. Moins tu utilises d’objets, plus tu gagnes d’étoiles.',
    ball: { x: 80, y: 160, vx: 200 },
    walls: [w(40, 182, 260, 182), w(40, 770, 700, 770), w(700, 420, 700, 800), w(700, 760, 1180, 760), w(1185, 580, 1185, 760)],
    goal: { x: 1000, y: 660, w: 160, h: 92 },
    noBuild: [box(280, 0, 420, 460), box(700, 0, 500, 800)],
    stars: [{ x: 736, y: 59 }, { x: 226, y: 32 }],
    inventory: { ramp: 2, spring: 1, fan: 1 }, par: [2, 3],
    proof: [{ type: 'spring', x: 110, y: 195, angle: 30 * D }, { type: 'fan', x: 190, y: 770, angle: 60 * D }],
    solution: [{ type: 'spring', x: 100, y: 200, angle: 60 * D },
  { type: 'fan', x: 190, y: 770, angle: 60 * D }],
  });
  L.push({
    name: 'Attraction lointaine',
    tip: 'Un portail peut amener la bille près d’un aimant…',
    ball: { x: 1100, y: 70 },
    walls: [...tube(1100, 70), w(860, 780, 1180, 780), w(840, -40, 840, 800, 10), w(40, 400, 300, 400), w(30, 250, 30, 400)],
    blocks: [box(400, 500, 440, 300)],
    goal: { x: 60, y: 300, w: 150, h: 96 },
    noBuild: [box(0, 0, 380, 800)],
    stars: [{ x: 284, y: 354 }],
    inventory: { portal: 1, magnet: 1, ramp: 1 }, par: [2, 3],
    proof: [{ type: 'portal', x: 1100, y: 235, angle: 85 * D, pair: 'a', side: 'A' }, { type: 'portal', x: 460, y: 230, angle: -15 * D, pair: 'a', side: 'B' }, { type: 'magnet', x: 1080, y: 210, angle: 135 * D }],
    solution: [{ type: 'portal', x: 1080, y: 210, angle: 90 * D, pair: 'a', side: 'A' },
  { type: 'portal', x: 460, y: 230, angle: -15 * D, pair: 'a', side: 'B' },
  { type: 'magnet', x: 1060, y: 195, angle: 125 * D }],
  });
  L.push({
    name: 'La tour',
    tip: 'Monte jusqu’au sommet : rebondir, souffler, attirer.',
    ball: { x: 120, y: 70 },
    walls: [...tube(120, 70), w(40, 760, 1180, 760), w(30, 600, 30, 760)],
    blocks: [box(800, 220, 160, 540)],
    goal: { x: 815, y: 125, w: 130, h: 92 },
    noBuild: [box(780, 0, 420, 800), box(0, 0, 780, 300)],
    stars: [{ x: 757, y: 620 }],
    inventory: { spring: 2, fan: 1, magnet: 1 }, par: [2, 3],
    proof: [{ type: 'spring', x: 150, y: 735, angle: 30 * D }, { type: 'spring', x: 475, y: 450, angle: 5 * D }],
    solution: [{ type: 'spring', x: 145, y: 725, angle: 40 * D },
  { type: 'spring', x: 500, y: 470, angle: 15 * D }],
  });
  L.push({
    name: 'Labyrinthe',
    tip: 'Rampes, plateforme, portail, ventilateur… à toi de composer.',
    ball: { x: 90, y: 90, vx: 300 },
    walls: [w(40, 112, 500, 112), w(250, 330, 1100, 330), w(1110, 200, 1110, 330), w(40, 560, 950, 560), w(30, 420, 30, 560),
      w(700, 780, 1180, 780), w(1190, 600, 1190, 780)],
    goal: { x: 1000, y: 680, w: 150, h: 92 },
    noBuild: [box(600, 580, 600, 220)],
    stars: [{ x: 565, y: 208 }, { x: 438, y: 273 }],
    inventory: { ramp: 2, platform: 1, portal: 1, fan: 1 }, par: [2, 3],
    proof: [{ type: 'ramp', x: 525, y: 255, angle: -25 * D }, { type: 'ramp', x: 85, y: 540, angle: 55 * D }],
    solution: [{ type: 'ramp', x: 465, y: 175, angle: -25 * D },
  { type: 'ramp', x: 85, y: 540, angle: 55 * D }],
  });
  L.push({
    name: 'Grand final',
    tip: 'Tous les objets sont disponibles. Trouve ta propre machine !',
    ball: { x: 90, y: 90, vx: 230 },
    walls: [w(40, 112, 240, 112), w(30, 40, 30, 112), w(600, 0, 600, 520, 10), w(40, 780, 1180, 780)],
    blocks: [box(900, 380, 300, 30), box(1000, 410, 200, 390)],
    goal: { x: 1040, y: 280, w: 140, h: 96 },
    noBuild: [box(600, 0, 600, 360), box(700, 650, 500, 150), box(0, 0, 600, 260)],
    stars: [{ x: 986, y: 57 }, { x: 1079, y: 163 }],
    inventory: { ramp: 2, platform: 1, spring: 1, fan: 1, magnet: 1, portal: 1 }, par: [2, 4],
    solution: [{ type: 'portal', x: 395, y: 695, angle: 5 * D, pair: 'a', side: 'A' },
  { type: 'portal', x: 645, y: 615, angle: 20 * D, pair: 'a', side: 'B' },
  { type: 'magnet', x: 835, y: 395, angle: 55 * D }],
  });

  // Identifiants et chapitres
  const PER = 5;
  L.forEach((l, i) => {
    l.chapter = Math.floor(i / PER);
    l.id = (l.chapter + 1) + '-' + (i % PER + 1);
    l.fixed = l.fixed || [];
    l.walls = l.walls || [];
    l.blocks = l.blocks || [];
    l.stars = l.stars || [];
    l.noBuild = l.noBuild || [];
  });
  T.LEVELS = L;
  if (typeof module !== 'undefined') module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
