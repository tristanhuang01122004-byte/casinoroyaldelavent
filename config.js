// Casino Royal de l'Avent — configuration
// Ce fichier est public : il ne nomme jamais les cadeaux.

export const CONFIG = {
  year: 2026,
  playerName: 'Tristan',
  memberNo: 'CR-2026-0001',
  dealerName: 'Croupichaton',   // signature de l'invitation
  casinoDate: null,             // ex. 'samedi 10 janvier' ; null = « à fixer ensemble »
  startBonus: 50,          // bonus de bienvenue du jour 1
  jackpotBonus: 50,        // bonus des jours jackpot
  tokensPerEuro: 10,       // 10 jetons = 1 €
  euroCap: 50,             // plafond du bon casino
  tableMaxShare: 0.5,      // mise max à la table = moitié du solde
  advance: { threshold: 10, amount: 20 }, // avance de la croupière, 1 fois par semaine
  // SHA-256 du code du mode croupière
  adminHash: '25f9b3ab7e7d3634a79eab88d59a0b4592d42384900dfc10ecc481af5b8dfd3d',
};

export const CASE_SIZES = {
  petite:  { label: 'Petit cadeau', price: 5 },
  moyenne: { label: 'Cadeau moyen', price: 15 },
  grosse:  { label: 'Gros cadeau',  price: 25 },
};

// kind: 'gift' (cadeau offert) | 'case' (case payante) | 'final' (encaissement)
// salary / table : identifiants de jeux (voir games.js). Un jeu absent de games.js
// s'affiche « en préparation ».
export const DAYS = {
  1:  { kind: 'gift', custom: 'welcome' },
  2:  { kind: 'case', size: 'petite',  table: 'd2' },
  3:  { kind: 'gift', custom: 'd3' },
  4:  { kind: 'gift', custom: 'd4' },
  5:  { kind: 'case', size: 'moyenne', table: 'd5' },
  6:  { kind: 'case', size: 'petite',  table: 'd6' },
  7:  { kind: 'gift', custom: 'd7', jackpot: true },
  8:  { kind: 'case', size: 'moyenne', table: 'd8' },
  9:  { kind: 'case', size: 'grosse',  table: 'd9' },
  10: { kind: 'gift', custom: 'd10' },
  11: { kind: 'case', size: 'petite',  table: 'd11' },
  12: { kind: 'case', size: 'moyenne', table: 'd12' },
  13: { kind: 'case', size: 'moyenne', table: 'd13' },
  14: { kind: 'gift', custom: 'd14', jackpot: true },
  15: { kind: 'case', size: 'petite',  table: 'd15' },
  16: { kind: 'case', size: 'moyenne', table: 'd16' },
  17: { kind: 'gift', salary: 'd17s', table: 'd17' },
  18: { kind: 'case', size: 'grosse',  table: 'd18' },
  19: { kind: 'gift', salary: 'd19s', table: 'd19' }, // jongles + tirs au but
  20: { kind: 'case', size: 'petite',  table: 'd20' },
  21: { kind: 'gift', salary: 'd21s', jackpot: true, table: 'd21' }, // thème « lucky »
  22: { kind: 'case', size: 'grosse',  table: 'd22' },
  23: { kind: 'gift', salary: 'd23s', table: 'd23' }, // les étoiles + les étoiles filantes
  24: { kind: 'case', size: 'moyenne', table: 'd24' },
  25: { kind: 'final' },             // l'encaissement
};
