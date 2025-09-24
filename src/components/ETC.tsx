import React from "react";
import {Button, Typography} from '@mui/material';
import type { GameState, Card as CardType } from "../types";

type StartProps = {
  me: any;
  onStart: () => void;
  imhost: boolean;
  gameState: GameState;
};

export function StartButton({me, onStart, imhost, gameState}:StartProps){
  if (me !== null && imhost && !gameState.started) {
    return <Button variant="contained" onClick={onStart}>Start Game</Button>;
  }
  else {
    return <></>;
  }
}

type TurnProps = {
  me: any;
  gameState: GameState;
};

export function Turn({me, gameState}:TurnProps){
  if (!gameState) return;
  if (gameState.players.length == 0) return <></>;
  if (gameState.cards.filter((c)=>c.matched >= 0).length == gameState.cards.length){
    return <Typography > {"Finished"} </Typography>;
  }
  if (gameState.players[gameState.currentTurn].id === me.id){
    return <Typography > {"Your Turn"} </Typography>;
  }
  else{
    return <Typography > {"Wait"} </Typography>;
  }
}

type StandingsProps = {
  gameState: GameState;
  roomRef: any;
};
export function Standings({gameState, roomRef}:StandingsProps){
  const score=[...Array(gameState.players.length)].map((_p)=>0);
  gameState.cards.forEach((c)=> {if (c.matched >= 0){
    score[c.matched]++;
  }})
  return score.map((s,i)=><Typography key={"standing"+i}> {roomRef.current.members[i].metadata} {i+1}{":"}{s} </Typography>);
}

