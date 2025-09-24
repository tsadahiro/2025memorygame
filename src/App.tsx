import {nowInSec, uuidV4, SkyWayStreamFactory, SkyWayContext, SkyWayRoom, SkyWayAuthToken, LocalDataStream } from '@skyway-sdk/room';
import { useCallback,  useRef, useState } from 'react'
import {Box, Stack, Button, Typography, TextField} from '@mui/material';
import Cards from './components/Cards.tsx';
import Board from './components/Board.tsx';
import  type {Player, GameState} from './types';
import {Turn, StartButton, Standings} from './components/ETC';

const token = new SkyWayAuthToken({
  jti: uuidV4(),
  iat: nowInSec(),
  exp: nowInSec() + 60 * 60 * 24,
  version: 3,
  scope: {
    appId: "c9b7bc82-5d20-433a-9c68-50845f184aae",
    rooms: [
      {
        name: "*",
        methods: ["create", "close", "updateMetadata"],
        member: {
          name: "*",
          methods: ["publish", "subscribe", "updateMetadata"],
        },
      },
    ],
  },
}).encode("ctnY2UtA3GH7K5/4LS3BMg6VdHGfK0YJfcO2IJIiZQ8=");

function App() {

  const [dataStream, setDataStream] = useState<LocalDataStream>();
  const [ me, setMe ] = useState<any>(null);
  const [ gameState, setGameState ] = useState<GameState>({players:[], currentTurn:0, cards: [], started: false})
  const [ imhost, setImhost ] = useState(false);
  const [ nickname, setNickname] = useState("");
  const [ roomName, setRoomName] = useState("");
  const roomRef = useRef<any>(null);
  
  const onJoinClick = useCallback(async (nickname, roomName) => {
    if ( token == null) return;

    const context = await SkyWayContext.Create(token);

    // ルームを取得、または新規作成
    const room = await SkyWayRoom.FindOrCreate(context, {
      type: 'p2p',
      name: roomName,
    });
    roomRef.current = room;

    const me = await room.join({metadata:nickname});
    setMe(me);

    
    if (room.members.length === 1){
      // I am the host
      setImhost(true);
      const cards = [...Array(52).keys()].map(i => ({id:i, flipped:false, matched: -1}));
      cards.sort((_a, _b) => 0.5 - Math.random()); // card shuffle
      setGameState({players:gameState.players.splice(0),
		    currentTurn:gameState.currentTurn,
		    cards:cards,
		    started:gameState.started
      });
    }
    
    const data = await SkyWayStreamFactory.createDataStream();
    await me.publish(data);
    await setDataStream(data);

    room.publications.forEach(async (p) => {
      // 自分のは subscribe しない
      if (p.publisher.id === me.id) return;
      if (p.contentType !== "data") return;
      // すでに subscribe 済みならスキップ
      const already = me.subscriptions.some(sub => sub.publication.id === p.id);
      if (!already) {
	      const sub = await me.subscribe(p);
	// @ts-ignore
	sub.stream.onData.add((d:any)=>{
	  const mesg = JSON.parse(d);
	  console.log(mesg.newstate);
	  if (mesg.newstate !== null) {
	    setGameState(mesg.newstate);
	  }
	});
      }
    });

    room.onMemberJoined.add((_e) => {
      if (imhost){
	const newstate = {players:gameState.players.splice(0),
			  currentTurn:gameState.currentTurn,
			  cards:gameState.cards,
			  started:gameState.started
	};
	setGameState(newstate);
	data.write(JSON.stringify(newstate));
	console.log(JSON.stringify(gameState));
      }
    });
    // その後に参加してきた人の情報を取得
    room.onStreamPublished.add(async (e) => {
      if (e.publication.publisher.id !== me.id && e.publication.contentType === "data") {
	console.log(e.publication.publisher.id, me.id);
	const sub = await me.subscribe(e.publication);
	// @ts-ignore
	sub.stream.onData?.add((d:any)=>{
	  const mesg = JSON.parse(d);
	  console.log(mesg.newstate);
	  if (mesg.newstate !== null) {
	    setGameState(mesg.newstate);
	  }
	});
      }
    });
  }, [token]);

  function flip(card:Card){
    if (gameState.players[gameState.currentTurn].id !== me.id){ //自分の番だけflip出来る。
      return;
    }
    if (card.matched >= 0){ // マッチしたカードはflip出来ない
      return;
    }
    const cards = gameState.cards.map((c)=>{
      if (c.id == card.id){ // カードをflipする。
	return {id:c.id, flipped:true, matched:c.matched};
      }
      else{
	return c;
      }
    })
    const tmpState = {cards:cards, // flip後の状態
		      players:gameState.players,
		      currentTurn:gameState.currentTurn,
		      started:gameState.started
    };
    setGameState(tmpState);
    dataStream?.write(JSON.stringify({newstate:tmpState}));
    
    const flippedCards = cards.filter((c)=>c.flipped);
    let turnAdd = 0; //次の手番 0: 自分 1: 次の人

    function newCards(){
      if (flippedCards.length == 2 && (flippedCards[0].id % 13 != flippedCards[1].id % 13)){
	turnAdd = 1; // 手番を次の人に
	return cards.map((c) => ({id: c.id, flipped:false, matched:c.matched}))
      }
      else if (flippedCards.length == 2 && (flippedCards[0].id % 13 == flippedCards[1].id % 13)){
	return cards.map((c) => {
	  if (c.id == flippedCards[0].id || c.id == flippedCards[1].id){
	    return {id: c.id, flipped:false, matched:gameState.currentTurn};
	  }
	  else{
	    return {id: c.id, flipped:false, matched:c.matched};
	  }
	})
      }
      else {
	return cards;
      }
    }
    const newcards = newCards()
    const newState = {cards:newcards,
		      players:gameState.players,
		      currentTurn:(gameState.currentTurn + turnAdd) % gameState.players.length,
		      started: gameState.started
    };

    if (flippedCards.length ==2){
      setTimeout(() => {
	setGameState(newState);
	dataStream?.write(JSON.stringify({newstate:newState}));
      }, 2000); // 2000ms = 2秒
    }
  }
  
  

  function start(){
    const players = roomRef.current.members.map((m:any) => ({
      id: m.id,
      name: m.name ?? "unknown",
    }));
    const status = {cards:gameState.cards,
		    players,
		    currentTurn:gameState.currentTurn,
		    started:true}
    setGameState(status);
    dataStream?.write(JSON.stringify({newstate:status}));
  }


  
  return(
    <>
      <Stack>
	{roomName}
	<Stack direction="row" spacing={1}>
	  {me === null? (<>
	    <Button variant="contained" onClick={()=>onJoinClick(nickname, roomName)}>join</Button>
	    <TextField   id="roomname" value={roomName} label="room name" variant="outlined"
			 onChange={(e)=>{console.log(e.target.value);setRoomName(e.target.value)}}/>
	    <TextField   id="nickname" value={nickname} label="nickname" variant="outlined"
			 onChange={(e)=>setNickname(e.target.value)}/>
	  </>): <></>
	  }
	  <StartButton me={me} onStart={start} imhost={imhost} gameState={gameState}/>
	</Stack>
	<Turn me={me} gameState={gameState}/>
	<Box  sx={{display: "flex", justifyContent: "center", alignItems: "center", width: "100%" }} >
	  <Board me={me} gameState={gameState} onFlip={flip}/> 
	</Box>
	<Stack>
	  <Standings gameState={gameState} roomRef={roomRef}/>
	</Stack>
      </Stack>
    </>
  )
}

export default App
