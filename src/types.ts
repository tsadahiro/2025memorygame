export type Player = { id: string; score: number };
export type Card = { id: number; flipped: boolean; matched: number };
export type GameState = {
  players: Player[];
  currentTurn: number;
  cards: Card[];
  started: boolean;
};
