import React from "react";
import type { GameState } from "../types";
import Cards from "./Cards";

type BoardProps = {
  me: any;
  gameState: GameState;
  onFlip: (c: CardType) => void;
};

export default  function Board({ me, gameState, onFlip }: BoardProps){
  if (gameState.started){
    return <svg width={"800"} height={"400"}>
      <Cards cards={gameState.cards} onFlip={onFlip}/>
    </svg>;
  }
  else if (me !== null){
    return <svg width={"800"} height={"400"}>
      <text x={200} y={200} fontSize={"100px"} stroke={"black"}> お待ち下さい</text>
    </svg>;
  }
}


