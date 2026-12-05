const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { Pool } = require("pg");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
app.use(express.static("public"));
app.get("/health", (_, res) => res.json({ ok: true }));

const rooms = new Map();
const MAX_PLAYERS = 5;
const ARENA = { w: 1800, h: 1200 };
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const code = () => crypto.randomBytes(3).toString("hex").toUpperCase();
const publicRoom = r => ({
  code:r.code, players:[...r.players.values()].map(p=>({id:p.id,name:p.name,x:p.x,y:p.y,hp:p.hp,maxHp:p.maxHp})),
  enemies:r.enemies.map(e=>({id:e.id,x:e.x,y:e.y,hp:e.hp,maxHp:e.maxHp,kind:e.kind})),
  level:r.level, difficulty:r.difficulty
});
function spawnEnemies(r) {
  const count = 4 + r.players.size * 2;
  r.enemies = Array.from({length:count},(_,i)=>({
    id:crypto.randomUUID(), x:250+(i%5)*280, y:180+Math.floor(i/5)*300,
    hp: Math.round(55 * (1+(r.players.size-1)*.28)), maxHp:Math.round(55*(1+(r.players.size-1)*.28)),
    kind: i===count-1 && r.level>=2 ? "elite" : "slime"
  }));
}
function emitRoom(r) { io.to(r.code).emit("state", publicRoom(r)); }
async function savePlayer(p) {
  await pool.query(`INSERT INTO players(id,name,xp,coins) VALUES($1,$2,$3,$4)
    ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,xp=EXCLUDED.xp,coins=EXCLUDED.coins`,
    [p.id,p.name,p.xp||0,p.coins||0]).catch(e=>console.error("DB save:",e.message));
}
io.on("connection", socket => {
  socket.on("createRoom", async ({name}, cb=()=>{}) => {
    const roomCode=code();
    const player={id:socket.id,name:String(name||"모험가").slice(0,12),x:ARENA.w/2,y:ARENA.h/2,hp:100,maxHp:100,xp:0,coins:0};
    const room={code:roomCode,players:new Map([[socket.id,player]]),enemies:[],level:1,difficulty:1};
    rooms.set(roomCode,room); socket.join(roomCode); socket.data.room=roomCode;
    spawnEnemies(room); cb({ok:true,code:roomCode,playerId:socket.id}); emitRoom(room);
  });
  socket.on("joinRoom", ({code:raw,name}, cb=()=>{}) => {
    const c=String(raw||"").toUpperCase(), r=rooms.get(c);
    if(!r) return cb({ok:false,error:"방을 찾을 수 없습니다."});
    if(r.players.size>=MAX_PLAYERS) return cb({ok:false,error:"방이 가득 찼습니다. (최대 5명)"});
    const p={id:socket.id,name:String(name||"모험가").slice(0,12),x:ARENA.w/2+(Math.random()-.5)*120,y:ARENA.h/2+(Math.random()-.5)*120,hp:100,maxHp:100,xp:0,coins:0};
    r.players.set(socket.id,p); r.difficulty=r.players.size; spawnEnemies(r);
    socket.join(c); socket.data.room=c; cb({ok:true,code:c,playerId:socket.id}); emitRoom(r);
  });
  socket.on("move", ({x,y}) => {
    const r=rooms.get(socket.data.room), p=r?.players.get(socket.id); if(!p)return;
    p.x=clamp(Number(x)||p.x,20,ARENA.w-20); p.y=clamp(Number(y)||p.y,20,ARENA.h-20);
    emitRoom(r);
  });
  socket.on("attack", ({targetId}) => {
    const r=rooms.get(socket.data.room), p=r?.players.get(socket.id); if(!r||!p)return;
    const e=r.enemies.find(e=>e.id===targetId); if(!e)return;
    if(Math.hypot(p.x-e.x,p.y-e.y)>145)return;
    e.hp=Math.max(0,e.hp-25);
    if(e.hp===0){
      r.enemies=r.enemies.filter(x=>x.id!==e.id);
      for(const pl of r.players.values()){pl.coins=(pl.coins||0)+5;pl.xp=(pl.xp||0)+10;}
      if(!r.enemies.length){r.level++;spawnEnemies(r);}
    }
    emitRoom(r);
  });
  socket.on("claimMythic", async ({itemId}, cb=()=>{}) => {
    const r=rooms.get(socket.data.room), p=r?.players.get(socket.id);
    if(!r||!p)return cb({ok:false,error:"게임 방에 없습니다."});
    try {
      const result=await pool.query(
        "INSERT INTO mythic_ownership(item_id, player_id) VALUES($1,$2) ON CONFLICT(item_id) DO NOTHING RETURNING item_id",
        [String(itemId),p.id]);
      cb(result.rowCount?{ok:true}:{ok:false,error:"이미 다른 플레이어가 소유한 신화 장비입니다."});
    } catch(e){ cb({ok:false,error:"데이터베이스 연결을 확인해 주세요."}); }
  });
  socket.on("disconnect",()=>{
    const c=socket.data.room,r=rooms.get(c); if(!r)return;
    r.players.delete(socket.id);
    if(!r.players.size)rooms.delete(c); else {r.difficulty=r.players.size;spawnEnemies(r);emitRoom(r);}
  });
});
const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log(`Game server listening on ${PORT}`));
