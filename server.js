const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { Pool } = require("pg");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : undefined });
pool.on("error", err => console.error("PostgreSQL:", err.message));
app.use(express.json({ limit: "20kb" }));
app.use(express.static("public"));

const rooms = new Map();
const MAX_PLAYERS = 5;
const ARENA = { w: 1800, h: 1200 };
const BOSS_ARENA = Object.freeze({ x: 900, y: 300 });
const FOREST_TREES = [[250,220,34],[500,350,38],[1500,260,40],[1400,900,38],[300,950,42],[700,160,34],[1100,220,38],[1650,600,42],[650,1030,38],[1150,980,40],[1600,1050,36],[200,600,38],[1450,480,34],[430,730,36]].map(([x,y,r]) => ({x,y,r}));
const RUINS_PILLARS = [[220,220,27],[560,220,27],[1240,220,27],[1580,220,27],[220,980,27],[560,980,27],[1240,980,27],[1580,980,27],[350,600,27],[1450,600,27]].map(([x,y,r]) => ({x,y,r}));
const RUINS_WALLS = [[680,390,390,34],[680,780,390,34],[350,430,34,170],[1415,430,34,170],[850,170,34,120],[920,910,34,120]].map(([x,y,w,h]) => ({x,y,w,h}));
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
function mapObstacles(map) {
  // 숲의 낮은 덤불/지면 장식은 충돌 장애물로 취급하지 않는다.
  if (map !== "ruins") return [];
  return [
    ...RUINS_PILLARS.map(o => ({type:"circle",x:o.x,y:o.y,r:o.r})),
    ...RUINS_WALLS.map(o => ({type:"rect",x:o.x,y:o.y,w:o.w,h:o.h}))
  ];
}
function blockedAt(map, x, y, radius = 18) {
  for (const obstacle of mapObstacles(map)) {
    if (obstacle.type === "circle") {
      if (Math.hypot(x - obstacle.x, y - obstacle.y) < radius + obstacle.r) return true;
    } else {
      const nearestX = clamp(x, obstacle.x, obstacle.x + obstacle.w);
      const nearestY = clamp(y, obstacle.y, obstacle.y + obstacle.h);
      if (Math.hypot(x - nearestX, y - nearestY) < radius) return true;
    }
  }
  return false;
}
function moveWithCollision(map, entity, x, y, radius = 18) {
  const nextX = clamp(Number(x) || entity.x, radius, ARENA.w - radius);
  const nextY = clamp(Number(y) || entity.y, radius, ARENA.h - radius);
  if (!blockedAt(map, nextX, entity.y, radius)) entity.x = nextX;
  if (!blockedAt(map, entity.x, nextY, radius)) entity.y = nextY;
  return entity;
}
// 몬스터 전용 장애물 회피: 직진이 막히면 양쪽 대각선과 접선 방향을 탐색해 장애물 가장자리를 따라 이동한다.
function moveEnemyAroundObstacles(map, enemy, target, speed, radius = 14) {
  const dx = target.x - enemy.x, dy = target.y - enemy.y;
  const distance = Math.hypot(dx, dy) || 1;
  const base = Math.atan2(dy, dx);
  const tryMove = angle => {
    const nx = clamp(enemy.x + Math.cos(angle) * speed, radius, ARENA.w - radius);
    const ny = clamp(enemy.y + Math.sin(angle) * speed, radius, ARENA.h - radius);
    if (blockedAt(map, nx, ny, radius)) return null;
    return {x:nx,y:ny};
  };
  const direct = tryMove(base);
  if (direct) {
    enemy.x = direct.x; enemy.y = direct.y;
    enemy.navStuck = 0;
    return;
  }
  const side = enemy.navSide || (String(enemy.id).charCodeAt(0) % 2 ? 1 : -1);
  const offsets = [35,-35,55,-55,75,-75,95,-95,115,-115,135,-135,155,-155,180];
  let best = null, bestScore = Infinity;
  for (const degrees of offsets) {
    const candidate = tryMove(base + degrees * Math.PI / 180);
    if (!candidate) continue;
    const remaining = Math.hypot(target.x - candidate.x, target.y - candidate.y);
    const turnCost = Math.abs(degrees) * 0.10;
    const sideCost = Math.sign(degrees) === side ? -2.5 : 2.5;
    const score = remaining + turnCost + sideCost;
    if (score < bestScore) { bestScore = score; best = candidate; }
  }
  if (best) {
    enemy.x = best.x; enemy.y = best.y;
    enemy.navSide = side;
    enemy.navStuck = 0;
    return;
  }
  enemy.navStuck = (enemy.navStuck || 0) + 1;
  enemy.navSide = -side;
  // 드물게 모서리에 완전히 끼면 반대쪽 접선 방향으로 한 번 더 빠져나온다.
  const tangent = base + enemy.navSide * Math.PI / 2;
  const escape = tryMove(tangent) || tryMove(tangent + enemy.navSide * .55);
  if (escape) { enemy.x = escape.x; enemy.y = escape.y; }
}
function randomOpenPoint(map) {
  for (let i = 0; i < 80; i++) {
    const x = 45 + Math.random() * (ARENA.w - 90), y = 45 + Math.random() * (ARENA.h - 90);
    if (!blockedAt(map, x, y, 22)) return {x,y};
  }
  return {x:900,y:600};
}
const code = () => crypto.randomBytes(3).toString("hex").toUpperCase();
const tokenHash = token => crypto.createHash("sha256").update(token).digest("hex");
const passwordHash = (password, salt) => crypto.scryptSync(password, salt, 64).toString("hex");
const WEAPONS = {
  sword: { name: "닳은 검", transcendedName: "시작의 검", range: 105, damage: 2, cooldown: 650, area: 0 },
  staff: { name: "낡은 마법 지팡이", transcendedName: "시작의 마법 지팡이", range: 260, damage: 1, cooldown: 950, area: 45 },
  bow: { name: "해진 활", transcendedName: "시작의 활", range: 500, damage: 1, cooldown: 800, area: 0 }
};
const STARTER_WEAPONS = ["sword", "staff", "bow"];
const MYTHIC_WEAPONS = {
  mythic_bow: {
    name: "신의 은총", baseWeapon: "bow", skillName: "관통 광선",
    skillCooldown: 45000, skillDescription: "전방으로 발사해 일직선의 몬스터를 관통하는 빛의 광선"
  },
  mythic_sword: {
    name: "신의 심판", baseWeapon: "sword", skillName: "성스러운 기둥",
    skillCooldown: 35000, skillDescription: "가까운 적의 위치에 빛의 기둥을 내려 넓은 범위 공격"
  },
  mythic_staff: {
    name: "신의 가호", baseWeapon: "staff", skillName: "창조의 힘",
    skillCooldown: 90000, skillDescription: "쓰러진 아군 1명을 부활시키고, 대상이 없으면 생존자 전원을 완전 회복"
  }
};
const MAX_RESOURCE_BALANCE = 2147483647;
function emptyWeaponProgress() {
  return Object.fromEntries(STARTER_WEAPONS.map(key => [key, {level:0,damageLevel:0,speedLevel:0,specialLevel:0,materials:0,transcended:false}]));
}
function normalizeWeaponProgress(raw) {
  const result = emptyWeaponProgress();
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  for (const key of STARTER_WEAPONS) {
    const v = source[key] && typeof source[key] === "object" ? source[key] : {};
    result[key] = {
      level:clamp(Math.floor(Number(v.level)||0),0,30),
      damageLevel:clamp(Math.floor(Number(v.damageLevel)||0),0,30),
      speedLevel:clamp(Math.floor(Number(v.speedLevel)||0),0,30),
      specialLevel:clamp(Math.floor(Number(v.specialLevel)||0),0,30),
      materials:Math.max(0,Math.floor(Number(v.materials)||0)),
      transcended:Boolean(v.transcended)
    };
  }
  return result;
}
function getPlayerWeaponStats(player) {
  const base = WEAPONS[player.weapon] || WEAPONS.staff;
  const p = normalizeWeaponProgress(player.weaponProgress)[player.weapon] || emptyWeaponProgress().staff;
  const mythic = MYTHIC_WEAPONS[player.mythicWeapon] || null;
  const baseDamage = base.damage + p.damageLevel * .08;
  return {
    range:base.range,
    damage:Math.round(baseDamage*(mythic?10:1)*100)/100,
    cooldown:Math.max(420,Math.round(base.cooldown*Math.pow(.994,p.speedLevel))),
    area:player.weapon==="staff"?(mythic?.baseWeapon==="staff"?110:base.area)+p.specialLevel*1.5:base.area,
    projectileSpeed:player.weapon==="bow"?1+p.specialLevel*.015:1,
    level:p.level, transcended:p.transcended, mythic:!!mythic
  };
}
let dbReady = false;
const onlineAccounts = new Map();

async function initDatabase() {
  if (!process.env.DATABASE_URL) {
    console.warn("DATABASE_URL is not configured. Account and persistent save features are disabled.");
    return;
  }
  // Retire the social and item-trading systems and permanently remove their stored records.
  await pool.query("DROP TABLE IF EXISTS item_trades, friend_requests, account_friends CASCADE");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS game_accounts (
      id BIGSERIAL PRIMARY KEY,
      username VARCHAR(16) NOT NULL UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS game_sessions (
      token_hash TEXT PRIMARY KEY,
      account_id BIGINT NOT NULL REFERENCES game_accounts(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    );
    CREATE TABLE IF NOT EXISTS account_progress (
      account_id BIGINT PRIMARY KEY REFERENCES game_accounts(id) ON DELETE CASCADE,
      player_name VARCHAR(16) NOT NULL,
      x REAL NOT NULL DEFAULT 900,
      y REAL NOT NULL DEFAULT 600,
      hp INTEGER NOT NULL DEFAULT 100,
      coins INTEGER NOT NULL DEFAULT 0,
      xp INTEGER NOT NULL DEFAULT 0,
      equipped_weapon TEXT NOT NULL DEFAULT 'staff',
      owned_weapons JSONB NOT NULL DEFAULT '["sword","staff","bow"]'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE account_progress ADD COLUMN IF NOT EXISTS equipped_armor TEXT;
    ALTER TABLE account_progress ADD COLUMN IF NOT EXISTS equipped_runes JSONB NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE account_progress ADD COLUMN IF NOT EXISTS weapon_effects JSONB NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE account_progress ADD COLUMN IF NOT EXISTS gems INTEGER NOT NULL DEFAULT 0 CHECK (gems >= 0);
    ALTER TABLE account_progress ADD COLUMN IF NOT EXISTS beta_unlimited BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE account_progress ADD COLUMN IF NOT EXISTS monster_codex JSONB NOT NULL DEFAULT '[]'::jsonb;
    CREATE TABLE IF NOT EXISTS redeem_codes (
      code TEXT PRIMARY KEY,
      reward_coins INTEGER NOT NULL DEFAULT 0 CHECK (reward_coins >= 0),
      reward_gems INTEGER NOT NULL DEFAULT 0 CHECK (reward_gems >= 0),
      reward_weapon TEXT CHECK (reward_weapon IN ('sword','staff','bow')),
      reward_materials INTEGER NOT NULL DEFAULT 0 CHECK (reward_materials >= 0),
      max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses > 0),
      used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
      expires_at TIMESTAMPTZ
    );
    ALTER TABLE redeem_codes ADD COLUMN IF NOT EXISTS reward_gems INTEGER NOT NULL DEFAULT 0 CHECK (reward_gems >= 0);
    INSERT INTO redeem_codes(code,reward_coins,reward_gems,reward_materials,max_uses,used_count) VALUES ('ADMIN.BETATEST',0,0,0,100000,0) ON CONFLICT(code) DO NOTHING;
    INSERT INTO redeem_codes(code,reward_coins,reward_gems,max_uses,used_count) VALUES ('COUPONTESTBETA1',0,1000,100000,0) ON CONFLICT(code) DO NOTHING;
    CREATE TABLE IF NOT EXISTS account_redeemed_codes (
      account_id BIGINT NOT NULL REFERENCES game_accounts(id) ON DELETE CASCADE,
      code TEXT NOT NULL REFERENCES redeem_codes(code) ON DELETE CASCADE,
      redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(account_id, code)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS account_redeemed_codes_account_code_uidx ON account_redeemed_codes(account_id, code);
    CREATE TABLE IF NOT EXISTS account_inventory (
      id BIGSERIAL PRIMARY KEY,
      account_id BIGINT NOT NULL REFERENCES game_accounts(id) ON DELETE CASCADE,
      item_type TEXT NOT NULL CHECK (item_type IN ('weapon','armor','rune')),
      item_key TEXT NOT NULL,
      rarity TEXT NOT NULL DEFAULT 'common' CHECK (rarity IN ('common','uncommon','rare','epic','legendary','mythic')),
      item_data JSONB NOT NULL DEFAULT '{}'::jsonb,
      source_run_id TEXT,
      obtained_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS account_inventory_owner_idx ON account_inventory(account_id, obtained_at DESC);
    CREATE TABLE IF NOT EXISTS run_settlements (
      account_id BIGINT NOT NULL REFERENCES game_accounts(id) ON DELETE CASCADE,
      run_id TEXT NOT NULL,
      coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
      xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
      loot JSONB NOT NULL DEFAULT '[]'::jsonb,
      settled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(account_id, run_id)
    );
    CREATE TABLE IF NOT EXISTS mythic_ownership (
      item_type TEXT PRIMARY KEY CHECK (item_type IN ('mythic_sword','mythic_staff','mythic_bow')),
      account_id BIGINT NOT NULL REFERENCES game_accounts(id) ON DELETE CASCADE,
      claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    -- Ensure every existing account owns all three starter weapons.
    INSERT INTO account_inventory(account_id,item_type,item_key,rarity)
    SELECT ap.account_id, 'weapon', starter.weapon_key, 'common'
    FROM account_progress ap
    CROSS JOIN (VALUES ('sword'),('staff'),('bow')) AS starter(weapon_key)
    WHERE NOT EXISTS (
      SELECT 1 FROM account_inventory ai
      WHERE ai.account_id=ap.account_id AND ai.item_type='weapon' AND ai.item_key=starter.weapon_key
    );
    INSERT INTO account_inventory(account_id,item_type,item_key,rarity)
    SELECT ap.account_id,'weapon',w,'common'
    FROM account_progress ap
    CROSS JOIN LATERAL jsonb_array_elements_text(ap.owned_weapons) AS w
    WHERE NOT EXISTS (
      SELECT 1 FROM account_inventory ai
      WHERE ai.account_id=ap.account_id AND ai.item_type='weapon' AND ai.item_key=w
    );
    INSERT INTO account_inventory(account_id,item_type,item_key,rarity)
    SELECT ap.account_id, starter.item_type, starter.item_key, starter.rarity
    FROM account_progress ap
    CROSS JOIN (VALUES
      ('armor','starter-armor','common')
    ) AS starter(item_type,item_key,rarity)
    WHERE NOT EXISTS (
      SELECT 1 FROM account_inventory ai
      WHERE ai.account_id=ap.account_id AND ai.item_type=starter.item_type AND ai.item_key=starter.item_key
    );

    -- Retire all old runes and remove them from equipped slots without touching the new slime rune.
    DELETE FROM account_inventory
    WHERE item_type='rune' AND item_key <> 'slime-rune';
    UPDATE account_progress ap
    SET equipped_runes = COALESCE((
      SELECT jsonb_agg(to_jsonb(legacy.rune))
      FROM jsonb_array_elements_text(COALESCE(ap.equipped_runes,'[]'::jsonb)) AS legacy(rune)
      WHERE legacy.rune='slime-rune'
    ), '[]'::jsonb)
    WHERE EXISTS (
      SELECT 1
      FROM jsonb_array_elements_text(COALESCE(ap.equipped_runes,'[]'::jsonb)) AS legacy(rune)
      WHERE legacy.rune IS DISTINCT FROM 'slime-rune'
    );

    CREATE INDEX IF NOT EXISTS game_sessions_expiry_idx ON game_sessions(expires_at);
  `);
  // Repair starter weapon inventory for every account after all tables exist.
  await pool.query(`
    INSERT INTO account_inventory(account_id,item_type,item_key,rarity)
    SELECT ap.account_id, 'weapon', starter.weapon_key, 'common'
    FROM account_progress ap
    CROSS JOIN (VALUES ('sword'), ('staff'), ('bow')) AS starter(weapon_key)
    WHERE NOT EXISTS (
      SELECT 1 FROM account_inventory ai
      WHERE ai.account_id=ap.account_id
        AND ai.item_type='weapon'
        AND ai.item_key=starter.weapon_key
    )
  `);
  const guestCleanup = await pool.query("DELETE FROM game_accounts WHERE username LIKE 'guest\\_%' ESCAPE '\\' RETURNING id");
  if (guestCleanup.rowCount > 0) {
    console.log("Removed " + guestCleanup.rowCount + " legacy guest accounts and their dependent records");
  }
  dbReady = true;
  console.log("Game account database ready");
}

function requireDatabase(req, res, next) {
  if (!dbReady) return res.status(503).json({ ok: false, error: "저장 서버가 아직 연결되지 않았어요. 잠시 후 다시 시도해 주세요." });
  next();
}

async function accountFromToken(token) {
  if (!token || typeof token !== "string" || token.length > 200) return null;
  const result = await pool.query(
    "SELECT a.id, a.username FROM game_sessions s JOIN game_accounts a ON a.id=s.account_id WHERE s.token_hash=$1 AND s.expires_at>NOW()",
    [tokenHash(token)]
  );
  return result.rows[0] || null;
}

app.get("/health", (_, res) => res.json({ ok: true, database: dbReady }));
app.post("/api/register", requireDatabase, async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  const confirmPassword = String(req.body.confirmPassword || "");
  if (password !== confirmPassword) return res.status(400).json({ ok: false, error: "비밀번호 확인이 일치하지 않아요." });
  if (!/^[A-Za-z0-9_가-힣]{3,16}$/.test(username))
    return res.status(400).json({ ok: false, error: "아이디는 한글·영문·숫자·밑줄로 3~16자여야 해요." });
  if (password.length < 8 || password.length > 72)
    return res.status(400).json({ ok: false, error: "비밀번호는 8~72자로 만들어 주세요." });
  try {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = passwordHash(password, salt);
    const created = await pool.query(
      "INSERT INTO game_accounts(username,password_salt,password_hash) VALUES($1,$2,$3) RETURNING id,username",
      [username, salt, hash]
    );
    const account = created.rows[0];
    await pool.query(
      "INSERT INTO account_progress(account_id,player_name,owned_weapons) VALUES($1,$2,$3::jsonb)",
      [account.id, account.username, JSON.stringify(STARTER_WEAPONS)]
    );
    await pool.query(
      "INSERT INTO account_inventory(account_id,item_type,item_key,rarity) VALUES ($1,'weapon','sword','common'),($1,'weapon','staff','common'),($1,'weapon','bow','common'),($1,'armor','starter-armor','common')",
      [account.id]
    );
    const token = crypto.randomBytes(32).toString("hex");
    await pool.query(
      "INSERT INTO game_sessions(token_hash,account_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 days')",
      [tokenHash(token), account.id]
    );
    res.json({ ok: true, token, username: account.username, starterWeapons: STARTER_WEAPONS });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ ok: false, error: "이미 사용 중인 아이디예요." });
    console.error("Register error:", err.message);
    res.status(500).json({ ok: false, error: "계정을 만들지 못했어요. 잠시 후 다시 시도해 주세요." });
  }
});
app.post("/api/login", requireDatabase, async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");
  try {
    const found = await pool.query("SELECT id,username,password_salt,password_hash FROM game_accounts WHERE username=$1", [username]);
    const account = found.rows[0];
    if (!account) return res.status(401).json({ ok: false, error: "아이디 또는 비밀번호가 맞지 않아요." });
    const actual = Buffer.from(passwordHash(password, account.password_salt), "hex");
    const expected = Buffer.from(account.password_hash, "hex");
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected))
      return res.status(401).json({ ok: false, error: "아이디 또는 비밀번호가 맞지 않아요." });
    const token = crypto.randomBytes(32).toString("hex");
    await pool.query("INSERT INTO game_sessions(token_hash,account_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '30 days')", [tokenHash(token), account.id]);
    res.json({ ok: true, token, username: account.username });
  } catch (err) {
    console.error("Login error:", err.message);
    res.status(500).json({ ok: false, error: "로그인에 실패했어요. 잠시 후 다시 시도해 주세요." });
  }
});

async function requireAccount(req, res, next) {
  try {
    const header = String(req.headers.authorization || "");
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const account = await accountFromToken(token);
    if (!account) return res.status(401).json({ ok: false, error: "로그인이 필요해요." });
    req.account = account;
    next();
  } catch (err) {
    console.error("Account auth error:", err.message);
    res.status(500).json({ ok: false, error: "계정 정보를 확인하지 못했어요." });
  }
}

app.get("/api/me", requireDatabase, requireAccount, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT player_name, xp, coins, gems, equipped_weapon, equipped_armor, equipped_runes, weapon_effects, beta_unlimited, monster_codex FROM account_progress WHERE account_id=$1",
      [req.account.id]
    );
    const progress = result.rows[0] || null;
    if (progress) {
      const storedRunes = Array.isArray(progress.equipped_runes) ? progress.equipped_runes : [];
      const normalizedRunes = [...new Set(storedRunes.filter(rune => rune === "slime-rune"))].slice(0, 2);
      if (JSON.stringify(storedRunes) !== JSON.stringify(normalizedRunes)) {
        await pool.query(
          "UPDATE account_progress SET equipped_runes=$1::jsonb, updated_at=NOW() WHERE account_id=$2",
          [JSON.stringify(normalizedRunes), req.account.id]
        );
      }
      progress.equipped_runes = normalizedRunes;
    }
    res.json({ ok: true, username: req.account.username, progress });
  } catch (err) {
    console.error("Profile load error:", err.message);
    res.status(500).json({ ok: false, error: "캐릭터 정보를 불러오지 못했어요." });
  }
});

app.post("/api/shop/buy", requireDatabase, requireAccount, async (req,res) => {
  const weapon=String(req.body.weapon||"");
  if(!STARTER_WEAPONS.includes(weapon)) return res.status(400).json({ok:false,error:"재료 종류가 올바르지 않아요."});
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    const found=await client.query("SELECT coins,weapon_effects,beta_unlimited FROM account_progress WHERE account_id=$1 FOR UPDATE",[req.account.id]);
    const row=found.rows[0];
    if(!row) throw new Error("캐릭터 정보를 찾지 못했어요.");
    const betaUnlimited=Boolean(row.beta_unlimited);
    if(!betaUnlimited&&Number(row.coins)<200){await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"골드가 부족해요."});}
    const progress=normalizeWeaponProgress(row.weapon_effects);
    progress[weapon].materials=betaUnlimited?MAX_RESOURCE_BALANCE:progress[weapon].materials+3;
    const coins=betaUnlimited?MAX_RESOURCE_BALANCE:Number(row.coins)-200;
    await client.query("UPDATE account_progress SET coins=$1,weapon_effects=$2::jsonb,updated_at=NOW() WHERE account_id=$3",[coins,JSON.stringify(progress),req.account.id]);
    await client.query("COMMIT");
    res.json({ok:true,coins,weaponProgress:progress,weapon,materials:3,betaUnlimited});
  }catch(err){await client.query("ROLLBACK");console.error("Shop purchase error:",err.message);res.status(500).json({ok:false,error:"구매를 완료하지 못했어요."});}
  finally{client.release();}
});

app.post("/api/weapon/upgrade", requireDatabase, requireAccount, async (req,res) => {
  const requestedWeapon=String(req.body.weapon||"");
  const mythic=MYTHIC_WEAPONS[requestedWeapon]||null;
  const weapon=mythic?mythic.baseWeapon:requestedWeapon;
  const stat=String(req.body.stat||"");
  const choices={sword:["damage","speed"],staff:["damage","speed","area"],bow:["damage","speed","projectile"]};
  if(!STARTER_WEAPONS.includes(weapon)) return res.status(400).json({ok:false,error:"무기 정보가 올바르지 않아요."});
  if(!choices[weapon]?.includes(stat)) return res.status(400).json({ok:false,error:"선택할 수 없는 강화 능력이에요."});
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    if(mythic){
      const owned=await client.query("SELECT 1 FROM account_inventory WHERE account_id=$1 AND item_type='weapon' AND item_key=$2 LIMIT 1",[req.account.id,requestedWeapon]);
      if(!owned.rowCount){await client.query("ROLLBACK");return res.status(403).json({ok:false,error:"소유한 신화 무기만 강화할 수 있어요."});}
    }
    const found=await client.query("SELECT coins,weapon_effects,beta_unlimited FROM account_progress WHERE account_id=$1 FOR UPDATE",[req.account.id]);
    const row=found.rows[0];
    if(!row) throw new Error("캐릭터 정보를 찾지 못했어요.");
    const betaUnlimited=Boolean(row.beta_unlimited);
    const progress=normalizeWeaponProgress(row.weapon_effects);
    const entry=progress[weapon];
    if(entry.transcended){await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"초월한 무기는 더 이상 강화할 수 없어요."});}
    if(entry.level>=30){await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"최대 강화 레벨이에요."});}
    const goldCost=60+entry.level*15,materialCost=1+Math.floor(entry.level/5);
    if(!betaUnlimited&&Number(row.coins)<goldCost){
      await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"골드가 부족해요.",goldCost,materialCost});
    }
    if(!betaUnlimited&&entry.materials<materialCost){
      await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"강화 재료가 부족해요.",goldCost,materialCost});
    }
    let coins=Number(row.coins)||0;
    if(betaUnlimited){
      coins=MAX_RESOURCE_BALANCE;
      for(const key of STARTER_WEAPONS) progress[key].materials=MAX_RESOURCE_BALANCE;
    }else{
      coins-=goldCost;entry.materials-=materialCost;
    }
    entry.level++;
    if(stat==="damage") entry.damageLevel++;
    else if(stat==="speed") entry.speedLevel++;
    else entry.specialLevel++;
    await client.query("UPDATE account_progress SET coins=$1,weapon_effects=$2::jsonb,updated_at=NOW() WHERE account_id=$3",[coins,JSON.stringify(progress),req.account.id]);
    await client.query("COMMIT");
    res.json({ok:true,weapon:requestedWeapon,baseWeapon:weapon,stat,coins,weaponProgress:progress,betaUnlimited,goldCost,materialCost,stats:getPlayerWeaponStats({weapon,mythicWeapon:mythic?requestedWeapon:null,weaponProgress:progress})});
  }catch(err){
    await client.query("ROLLBACK");
    console.error("Weapon upgrade API error:",err.message);
    res.status(500).json({ok:false,error:"무기 강화를 완료하지 못했어요."});
  }finally{client.release();}
});

app.post("/api/weapon/reset", requireDatabase, requireAccount, async (req,res) => {
  const requestedWeapon=String(req.body.weapon||"");
  const mythic=MYTHIC_WEAPONS[requestedWeapon]||null;
  const weapon=mythic?mythic.baseWeapon:requestedWeapon;
  if(!STARTER_WEAPONS.includes(weapon)) return res.status(400).json({ok:false,error:"무기 정보가 올바르지 않아요."});
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    if(mythic){
      const owned=await client.query("SELECT 1 FROM account_inventory WHERE account_id=$1 AND item_type='weapon' AND item_key=$2 LIMIT 1",[req.account.id,requestedWeapon]);
      if(!owned.rowCount){await client.query("ROLLBACK");return res.status(403).json({ok:false,error:"소유한 신화 무기만 초기화할 수 있어요."});}
    }
    const found=await client.query("SELECT weapon_effects,beta_unlimited FROM account_progress WHERE account_id=$1 FOR UPDATE",[req.account.id]);
    const row=found.rows[0];
    if(!row) throw new Error("캐릭터 정보를 찾지 못했어요.");
    const betaUnlimited=Boolean(row.beta_unlimited),progress=normalizeWeaponProgress(row.weapon_effects),entry=progress[weapon];
    const levelBefore=entry.level,wasTranscended=entry.transcended;
    if(levelBefore<=0&&!wasTranscended){await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"초기화할 강화 기록이 없어요."});}
    let spent=0;for(let level=0;level<levelBefore;level++)spent+=1+Math.floor(level/5);
    if(wasTranscended)spent+=30;
    const refundedMaterials=betaUnlimited?0:spent;
    if(!betaUnlimited)entry.materials=Math.min(MAX_RESOURCE_BALANCE,entry.materials+refundedMaterials);
    entry.level=0;entry.damageLevel=0;entry.speedLevel=0;entry.specialLevel=0;entry.transcended=false;
    await client.query("UPDATE account_progress SET weapon_effects=$1::jsonb,updated_at=NOW() WHERE account_id=$2",[JSON.stringify(progress),req.account.id]);
    await client.query("COMMIT");
    res.json({ok:true,weapon:requestedWeapon,baseWeapon:weapon,weaponProgress:progress,refundedMaterials,betaUnlimited});
  }catch(err){
    await client.query("ROLLBACK");console.error("Weapon reset API error:",err.message);
    res.status(500).json({ok:false,error:"강화 초기화를 완료하지 못했어요."});
  }finally{client.release();}
});


app.post("/api/weapon/transcend", requireDatabase, requireAccount, async (req,res) => {
  const requestedWeapon=String(req.body.weapon||"");
  const mythic=MYTHIC_WEAPONS[requestedWeapon]||null;
  const weapon=mythic?mythic.baseWeapon:requestedWeapon;
  if(!STARTER_WEAPONS.includes(weapon)) return res.status(400).json({ok:false,error:"무기 정보가 올바르지 않아요."});
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    if(mythic){
      const owned=await client.query("SELECT 1 FROM account_inventory WHERE account_id=$1 AND item_type='weapon' AND item_key=$2 LIMIT 1",[req.account.id,requestedWeapon]);
      if(!owned.rowCount){await client.query("ROLLBACK");return res.status(403).json({ok:false,error:"소유한 신화 무기만 초월할 수 있어요."});}
    }
    const found=await client.query("SELECT weapon_effects,beta_unlimited FROM account_progress WHERE account_id=$1 FOR UPDATE",[req.account.id]);
    const row=found.rows[0];
    if(!row) throw new Error("캐릭터 정보를 찾지 못했어요.");
    const betaUnlimited=Boolean(row.beta_unlimited);
    const progress=normalizeWeaponProgress(row.weapon_effects),entry=progress[weapon],cost=30;
    if(entry.transcended){await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"이미 초월한 무기예요."});}
    if(entry.level<30){await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"강화 레벨 30에서 초월할 수 있어요."});}
    if(!betaUnlimited&&entry.materials<cost){await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"초월 재료가 부족해요.",materialCost:cost});}
    if(betaUnlimited){for(const key of STARTER_WEAPONS)progress[key].materials=MAX_RESOURCE_BALANCE;}
    else entry.materials-=cost;
    entry.transcended=true;
    await client.query("UPDATE account_progress SET weapon_effects=$1::jsonb,updated_at=NOW() WHERE account_id=$2",[JSON.stringify(progress),req.account.id]);
    await client.query("COMMIT");
    res.json({ok:true,weapon:requestedWeapon,baseWeapon:weapon,weaponProgress:progress,betaUnlimited});
  }catch(err){
    await client.query("ROLLBACK");
    console.error("Weapon transcend API error:",err.message);
    res.status(500).json({ok:false,error:"무기 초월을 완료하지 못했어요."});
  }finally{client.release();}
});

app.post("/api/redeem", requireDatabase, requireAccount, async (req,res)=>{
  const code=String(req.body.code||"").trim().toUpperCase();
  if(!/^[A-Z0-9.-]{4,24}$/.test(code)) return res.status(400).json({ok:false,error:"코드를 확인해 주세요."});
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    const found=await client.query("SELECT * FROM redeem_codes WHERE code=$1 FOR UPDATE",[code]);
    const reward=found.rows[0];
    if(!reward||reward.used_count>=reward.max_uses||(reward.expires_at&&new Date(reward.expires_at)<new Date())){
      await client.query("ROLLBACK");return res.status(404).json({ok:false,error:"사용할 수 없는 코드예요."});
    }
    const claimed=await client.query("INSERT INTO account_redeemed_codes(account_id,code) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING code",[req.account.id,code]);
    if(!claimed.rowCount){await client.query("ROLLBACK");return res.status(409).json({ok:false,error:"이미 사용한 코드예요."});}
    const current=await client.query("SELECT weapon_effects,owned_weapons,beta_unlimited FROM account_progress WHERE account_id=$1 FOR UPDATE",[req.account.id]);
    const accountProgress=current.rows[0];
    if(!accountProgress) throw new Error("캐릭터 정보를 찾지 못했어요.");
    const progress=normalizeWeaponProgress(accountProgress.weapon_effects);
    const adminBetaCode=code==="ADMIN.BETATEST";
    if(adminBetaCode){
      for(const key of STARTER_WEAPONS) progress[key].materials=MAX_RESOURCE_BALANCE;
      await client.query(
        "UPDATE account_progress SET coins=$1,gems=$1,weapon_effects=$2::jsonb,owned_weapons=$3::jsonb,beta_unlimited=TRUE,updated_at=NOW() WHERE account_id=$4",
        [MAX_RESOURCE_BALANCE,JSON.stringify(progress),JSON.stringify(STARTER_WEAPONS),req.account.id]
      );
      const allItems=[
        {type:"weapon",key:"sword",rarity:"common"},
        {type:"weapon",key:"staff",rarity:"common"},
        {type:"weapon",key:"bow",rarity:"common"},
        {type:"armor",key:"starter-armor",rarity:"common"},
        {type:"rune",key:"slime-rune",rarity:"rare"}
      ];
      for(const item of allItems){
        await client.query(
          "INSERT INTO account_inventory(account_id,item_type,item_key,rarity) SELECT $1,$2,$3,$4 WHERE NOT EXISTS (SELECT 1 FROM account_inventory WHERE account_id=$1 AND item_type=$2 AND item_key=$3)",
          [req.account.id,item.type,item.key,item.rarity]
        );
      }
    }else{
      if(reward.reward_weapon&&reward.reward_materials>0) progress[reward.reward_weapon].materials+=Number(reward.reward_materials);
      if(accountProgress.beta_unlimited){
        for(const key of STARTER_WEAPONS) progress[key].materials=MAX_RESOURCE_BALANCE;
      }
      await client.query(
        "UPDATE account_progress SET coins=CASE WHEN beta_unlimited THEN $1 ELSE coins+$2 END,gems=CASE WHEN beta_unlimited THEN $1 ELSE gems+$3 END,weapon_effects=$4::jsonb,updated_at=NOW() WHERE account_id=$5",
        [MAX_RESOURCE_BALANCE,Number(reward.reward_coins)||0,Number(reward.reward_gems)||0,JSON.stringify(progress),req.account.id]
      );
    }
    await client.query("UPDATE redeem_codes SET used_count=used_count+1 WHERE code=$1",[code]);
    await client.query("COMMIT");
    const balance=await pool.query("SELECT coins,gems,beta_unlimited FROM account_progress WHERE account_id=$1",[req.account.id]);
    const betaUnlimited=Boolean(balance.rows[0]?.beta_unlimited);
    res.json({
      ok:true,coins:Number(balance.rows[0]?.coins)||0,gems:Number(balance.rows[0]?.gems)||0,
      materials:Number(reward.reward_materials)||0,gemBalance:Number(balance.rows[0]?.gems)||0,
      betaUnlimited,
      message:adminBetaCode
        ?"무제한 테스트 권한 활성화! 모든 아이템과 골드·보석·강화 재료를 무제한으로 받았어요."
        :"쿠폰 보상을 받았어요."
    });
  }catch(err){await client.query("ROLLBACK");console.error("Code redemption error:",err.message);res.status(500).json({ok:false,error:"코드를 처리하지 못했어요."});}
  finally{client.release();}
});

app.post("/api/gacha/draw", requireDatabase, requireAccount, async (_req,res) => {
  return res.status(400).json({ok:false,error:"기존 무작위 뽑기는 종료됐어요. 신화 무기는 원하는 종류를 선택해 구매해 주세요."});
});
app.post("/api/gacha/mythic", requireDatabase, requireAccount, async (req,res) => {
  const itemKey=String(req.body.itemKey||"");
  const mythics={
    mythic_bow:{name:"신의 은총",description:"리볼버 외형 · 기존 활 공격 방식"},
    mythic_sword:{name:"신의 심판",description:"검 · 성스러운 기둥"},
    mythic_staff:{name:"신의 가호",description:"지팡이 · 생명의 빛"}
  };
  const item=mythics[itemKey];
  if(!item) return res.status(400).json({ok:false,error:"신화 무기를 선택해 주세요."});
  const cost=1000,client=await pool.connect();
  try{
    await client.query("BEGIN");
    const found=await client.query("SELECT gems,beta_unlimited FROM account_progress WHERE account_id=$1 FOR UPDATE",[req.account.id]);
    const row=found.rows[0];
    if(!row){await client.query("ROLLBACK");return res.status(404).json({ok:false,error:"캐릭터 정보를 찾지 못했어요."});}
    const owned=await client.query("SELECT id FROM account_inventory WHERE account_id=$1 AND item_type='weapon' AND item_key=$2 LIMIT 1",[req.account.id,itemKey]);
    if(owned.rowCount){await client.query("ROLLBACK");return res.status(409).json({ok:false,error:"이미 보유한 신화 무기예요."});}
    const betaUnlimited=Boolean(row.beta_unlimited);
    if(!betaUnlimited&&Number(row.gems)<cost){await client.query("ROLLBACK");return res.status(400).json({ok:false,error:"보석이 부족해요."});}
    const gems=betaUnlimited?MAX_RESOURCE_BALANCE:Number(row.gems)-cost;
    await client.query("UPDATE account_progress SET gems=$1,updated_at=NOW() WHERE account_id=$2",[gems,req.account.id]);
    const inserted=await client.query(
      "INSERT INTO account_inventory(account_id,item_type,item_key,rarity,item_data) VALUES($1,'weapon',$2,'mythic',$3::jsonb) RETURNING id",
      [req.account.id,itemKey,JSON.stringify({name:item.name,description:item.description,source:"mythic_choice"})]
    );
    await client.query("COMMIT");
    res.json({ok:true,cost,gems,item:{id:String(inserted.rows[0].id),key:itemKey,name:item.name,description:item.description,rarity:"mythic"},betaUnlimited});
  }catch(err){await client.query("ROLLBACK");console.error("Mythic purchase error:",err.message);res.status(500).json({ok:false,error:"신화 무기를 지급하지 못했어요."});}
  finally{client.release();}
});
app.post("/api/admin/coupons", requireDatabase, async (req,res) => {
  const configured=String(process.env.COUPON_ADMIN_KEY||""),supplied=String(req.headers["x-admin-key"]||"");
  if(!configured||supplied.length!==configured.length||!crypto.timingSafeEqual(Buffer.from(supplied),Buffer.from(configured)))
    return res.status(403).json({ok:false,error:"관리자 인증 실패. Render의 COUPON_ADMIN_KEY 설정을 확인해 주세요."});
  const code=String(req.body.code||"").trim().toUpperCase(),gems=Number(req.body.rewardGems||0),coins=Number(req.body.rewardCoins||0);
  const weapon=String(req.body.rewardWeapon||""),materials=Number(req.body.rewardMaterials||0),maxUses=Number(req.body.maxUses||1);
  if(!/^[A-Z0-9.-]{4,24}$/.test(code)||![gems,coins,materials,maxUses].every(Number.isSafeInteger)||gems<0||coins<0||materials<0||maxUses<1||maxUses>100000||(weapon&&!STARTER_WEAPONS.includes(weapon))||(!weapon&&materials>0))
    return res.status(400).json({ok:false,error:"쿠폰 정보가 올바르지 않아요."});
  try{
    await pool.query("INSERT INTO redeem_codes(code,reward_coins,reward_gems,reward_weapon,reward_materials,max_uses,used_count) VALUES($1,$2,$3,$4,$5,$6,0) ON CONFLICT(code) DO UPDATE SET reward_coins=EXCLUDED.reward_coins,reward_gems=EXCLUDED.reward_gems,reward_weapon=EXCLUDED.reward_weapon,reward_materials=EXCLUDED.reward_materials,max_uses=EXCLUDED.max_uses,used_count=0,expires_at=NULL",[code,coins,gems,weapon||null,materials,maxUses]);
    res.json({ok:true,code,rewardGems:gems,rewardCoins:coins,rewardWeapon:weapon||null,rewardMaterials:materials,maxUses});
  }catch(err){console.error("Coupon admin error:",err.message);res.status(500).json({ok:false,error:"쿠폰 등록 실패"});}
});

app.get("/api/inventory", requireDatabase, requireAccount, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, item_type, item_key, rarity, item_data, source_run_id, obtained_at FROM account_inventory WHERE account_id=$1 AND (item_type <> 'rune' OR item_key='slime-rune') ORDER BY obtained_at DESC, id DESC",
      [req.account.id]
    );
    res.json({ ok: true, items: result.rows });
  } catch (err) {
    console.error("Inventory load error:", err.message);
    res.status(500).json({ ok: false, error: "인벤토리를 불러오지 못했어요." });
  }
});

app.post("/api/equip", requireDatabase, requireAccount, async (req, res) => {
  const slot = String(req.body.slot || "");
  const itemId = Number(req.body.itemId);
  const validSlots = new Set(["weapon", "armor", "rune1", "rune2"]);
  if (!validSlots.has(slot) || !Number.isSafeInteger(itemId) || itemId <= 0)
    return res.status(400).json({ ok: false, error: "장착 정보가 올바르지 않아요." });
  try {
    const found = await pool.query(
      "SELECT item_type, item_key FROM account_inventory WHERE id=$1 AND account_id=$2",
      [itemId, req.account.id]
    );
    const item = found.rows[0];
    if (!item) return res.status(404).json({ ok: false, error: "보유하지 않은 아이템이에요." });
    const expectedType = slot === "weapon" ? "weapon" : slot === "armor" ? "armor" : "rune";
    if (item.item_type !== expectedType)
      return res.status(400).json({ ok: false, error: "해당 슬롯에 장착할 수 없는 아이템이에요." });
    if (expectedType === "rune" && item.item_key !== "slime-rune")
      return res.status(400).json({ ok: false, error: "현재 사용할 수 있는 룬이 아니에요." });
    if (slot === "weapon" && !WEAPONS[item.item_key] && !(MYTHIC_WEAPONS[item.item_key] && item.item_key.startsWith("mythic_")))
      return res.status(400).json({ ok: false, error: "아직 사용할 수 없는 무기예요." });

    let equippedRunes = null;
    if (slot === "weapon") {
      await pool.query("UPDATE account_progress SET equipped_weapon=$1, updated_at=NOW() WHERE account_id=$2", [item.item_key, req.account.id]);
    } else if (slot === "armor") {
      await pool.query("UPDATE account_progress SET equipped_armor=$1, updated_at=NOW() WHERE account_id=$2", [item.item_key, req.account.id]);
    } else {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const current = await client.query(
          "SELECT equipped_runes FROM account_progress WHERE account_id=$1 FOR UPDATE",
          [req.account.id]
        );
        if (!current.rows[0]) {
          await client.query("ROLLBACK");
          return res.status(404).json({ ok: false, error: "캐릭터 정보를 찾을 수 없어요." });
        }
        const stored = Array.isArray(current.rows[0].equipped_runes) ? current.rows[0].equipped_runes : [];
        const normalized = [stored[0] || null, stored[1] || null];
        const index = slot === "rune1" ? 0 : 1;
        const otherIndex = index === 0 ? 1 : 0;

        // A rune can occupy only one slot. Re-equipping it moves it instead of cloning it.
        if (normalized[otherIndex] === item.item_key) normalized[otherIndex] = null;
        normalized[index] = item.item_key;
        equippedRunes = normalized;
        await client.query(
          "UPDATE account_progress SET equipped_runes=$1::jsonb, updated_at=NOW() WHERE account_id=$2",
          [JSON.stringify(normalized), req.account.id]
        );
        await client.query("COMMIT");
      } catch (err) {
        try { await client.query("ROLLBACK"); } catch (_) {}
        throw err;
      } finally {
        client.release();
      }
    }
    res.json({ ok: true, slot, item, ...(equippedRunes ? { equippedRunes } : {}) });
  } catch (err) {
    console.error("Equip error:", err.message);
    res.status(500).json({ ok: false, error: "아이템을 장착하지 못했어요." });
  }
});


app.post("/api/account/reset-data", requireDatabase, requireAccount, async (req, res) => {
  const password = String(req.body.password || "");
  if (password.length < 8 || password.length > 72) return res.status(400).json({ ok: false, error: "현재 비밀번호를 입력해 주세요." });
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const found = await client.query("SELECT password_salt, password_hash FROM game_accounts WHERE id=$1 FOR UPDATE", [req.account.id]);
    const account = found.rows[0];
    if (!account) { await client.query("ROLLBACK"); transactionStarted = false; return res.status(404).json({ ok: false, error: "계정을 찾을 수 없어요." }); }
    const actual = Buffer.from(passwordHash(password, account.password_salt), "hex");
    const expected = Buffer.from(account.password_hash, "hex");
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
      await client.query("ROLLBACK"); transactionStarted = false;
      return res.status(401).json({ ok: false, error: "비밀번호가 맞지 않아요. 계정 데이터는 삭제되지 않았어요." });
    }
    // Keep game_accounts and game_sessions; reset only the account-owned game data.
    await client.query("DELETE FROM account_redeemed_codes WHERE account_id=$1", [req.account.id]);
    await client.query("DELETE FROM run_settlements WHERE account_id=$1", [req.account.id]);
    await client.query("DELETE FROM mythic_ownership WHERE account_id=$1", [req.account.id]);
    await client.query("DELETE FROM account_inventory WHERE account_id=$1", [req.account.id]);
    await client.query(`INSERT INTO account_progress (account_id,player_name,x,y,hp,coins,xp,equipped_weapon,owned_weapons,equipped_armor,equipped_runes,weapon_effects,gems,beta_unlimited,monster_codex,updated_at) VALUES ($1,$2,900,600,100,0,0,'staff',$3::jsonb,NULL,'[]'::jsonb,'{}'::jsonb,0,FALSE,'[]'::jsonb,NOW()) ON CONFLICT (account_id) DO UPDATE SET player_name=EXCLUDED.player_name,x=EXCLUDED.x,y=EXCLUDED.y,hp=EXCLUDED.hp,coins=EXCLUDED.coins,xp=EXCLUDED.xp,equipped_weapon=EXCLUDED.equipped_weapon,owned_weapons=EXCLUDED.owned_weapons,equipped_armor=EXCLUDED.equipped_armor,equipped_runes=EXCLUDED.equipped_runes,weapon_effects=EXCLUDED.weapon_effects,gems=EXCLUDED.gems,beta_unlimited=EXCLUDED.beta_unlimited,monster_codex=EXCLUDED.monster_codex,updated_at=NOW()`, [req.account.id, req.account.username, JSON.stringify(STARTER_WEAPONS)]);
    await client.query(`INSERT INTO account_inventory(account_id,item_type,item_key,rarity) VALUES ($1,'weapon','sword','common'),($1,'weapon','staff','common'),($1,'weapon','bow','common'),($1,'armor','starter-armor','common')`, [req.account.id]);
    await client.query("COMMIT"); transactionStarted = false;
    res.json({ ok: true, username: req.account.username, message: "게임 데이터가 초기화됐어요. 계정과 로그인 상태는 유지됩니다." });
  } catch (err) {
    if (transactionStarted) await client.query("ROLLBACK").catch(() => {});
    console.error("Account data reset error:", err.message);
    res.status(500).json({ ok: false, error: "계정 데이터를 초기화하지 못했어요. 저장된 데이터는 변경되지 않았어요." });
  } finally { client.release(); }
});

app.post("/api/logout", requireDatabase, async (req, res) => {
  const token = String(req.body.token || "");
  if (token) await pool.query("DELETE FROM game_sessions WHERE token_hash=$1", [tokenHash(token)]);
  res.json({ ok: true });
});

io.use(async (socket, next) => {
  try {
    if (!dbReady) return next(new Error("DATABASE_UNAVAILABLE"));
    const account = await accountFromToken(socket.handshake.auth?.token);
    if (!account) return next(new Error("AUTH_REQUIRED"));
    socket.data.account = account;
    next();
  } catch (err) { next(new Error("AUTH_FAILED")); }
});

const isSlimePuddleSlow = (r, enemy, now = Date.now()) =>
  (r.slimePuddles || []).some(puddle =>
    puddle.expiresAt > now && Math.hypot(enemy.x - puddle.x, enemy.y - puddle.y) <= puddle.radius
  );

const publicRoom = r => ({
  code: r.code, hostId: r.hostId, started: r.started,
  mode: r.mode || "coop", map: r.map || "forest",
  mapVotes: Object.fromEntries(["forest","ruins"].map(id => [id, [...(r.mapVotes || new Map()).values()].filter(v => v === id).length])),
  players: [...r.players.values()].map(p => ({
    id: p.id, name: p.name, x: p.x, y: p.y, hp: p.hp,
    maxHp: p.maxHp, defeated: p.hp <= 0, coins: p.coins || 0, gems: p.gems || 0, betaUnlimited: !!p.betaUnlimited, weapon: p.weapon,
    mythicWeapon: p.mythicWeapon || null, mythicSkillReadyAt: Number(p.mythicSkillReadyAt) || 0,
    weaponProgress: normalizeWeaponProgress(p.weaponProgress), weaponStats: getPlayerWeaponStats(p),
    ownedWeapons: [...(Array.isArray(p.ownedWeapons) ? p.ownedWeapons : []), ...(p.mythicWeapon ? [p.mythicWeapon] : [])],
    armor: p.armor || null, runes: Array.isArray(p.runes) ? p.runes : [],
    defeatedAt: Number(p.defeatedAt) || 0,
    monsterCodex: Array.isArray(p.monsterCodex) ? p.monsterCodex : [],
  })),
  elapsedSeconds: r.startedAt ? Math.min(60, Math.floor((Date.now() - r.startedAt) / 1000)) : 0,
  bossSpawned: !!r.bossSpawned, bossDefeated: !!r.bossDefeated,
  bossIntro: !!r.bossIntroUntil && Date.now() < r.bossIntroUntil,
  runElapsedSeconds: r.runStartedAt ? Math.max(0, Math.floor((Date.now() - r.runStartedAt) / 1000)) : 0,
  slimePuddles: (r.slimePuddles || []).filter(puddle => puddle.expiresAt > Date.now())
    .map(puddle => ({ id: puddle.id, x: puddle.x, y: puddle.y, radius: puddle.radius, expiresAt: puddle.expiresAt })),
  enemies: r.enemies.map(e => ({ id: e.id, type: e.type || "slime", x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, attacking: e.attackingUntil > Date.now(), slowed: isSlimePuddleSlow(r, e) }))
});

async function loadPlayer(socket) {
  const account = socket.data.account;
  const result = await pool.query("SELECT * FROM account_progress WHERE account_id=$1", [account.id]);
  let row = result.rows[0];
  if (!row) {
    const inserted = await pool.query(
      "INSERT INTO account_progress(account_id,player_name) VALUES($1,$2) RETURNING *",
      [account.id, account.username]
    );
    row = inserted.rows[0];
  }
  const owned = Array.isArray(row.owned_weapons) ? row.owned_weapons : STARTER_WEAPONS;
  const betaUnlimited = Boolean(row.beta_unlimited);
  const weaponProgress = normalizeWeaponProgress(row.weapon_effects);
  if (betaUnlimited) {
    for (const key of STARTER_WEAPONS) weaponProgress[key].materials = MAX_RESOURCE_BALANCE;
  }
  const storedWeapon = String(row.equipped_weapon || "staff");
  let mythicWeapon = null;
  if (MYTHIC_WEAPONS[storedWeapon]) {
    const ownedMythic = await pool.query(
      "SELECT 1 FROM account_inventory WHERE account_id=$1 AND item_type='weapon' AND item_key=$2 LIMIT 1",
      [account.id, storedWeapon]
    );
    if (ownedMythic.rowCount) mythicWeapon = storedWeapon;
  }
  const weapon = mythicWeapon
    ? MYTHIC_WEAPONS[mythicWeapon].baseWeapon
    : (WEAPONS[storedWeapon] && owned.includes(storedWeapon) ? storedWeapon : "staff");
  return {
    id: socket.id, accountId: account.id, name: row.player_name || account.username,
    x: clamp(Number(row.x) || 900, 20, ARENA.w - 20),
    y: clamp(Number(row.y) || 600, 20, ARENA.h - 20),
    // Every new run begins at full base health; never restore the previous run's HP.
    hp: 10, maxHp: 10, xp: Number(row.xp) || 0,
    coins: betaUnlimited ? MAX_RESOURCE_BALANCE : Number(row.coins) || 0,
    gems: betaUnlimited ? MAX_RESOURCE_BALANCE : Number(row.gems) || 0,
    betaUnlimited,
    ownedWeapons: owned.filter(w => STARTER_WEAPONS.includes(w)),
    weapon, mythicWeapon, mythicSkillReadyAt: 0, nextLifeLightAt: Date.now() + 10000,
    armor: row.equipped_armor || null,
    runes: Array.isArray(row.equipped_runes) ? [...new Set(row.equipped_runes.filter(rune => rune === "slime-rune"))].slice(0, 2) : [],
    weaponProgress,
    monsterCodex: Array.isArray(row.monster_codex) ? row.monster_codex.filter(key => ["slime","king-slime"].includes(key)) : [],
    slimeRuneHitCount: 0,
    lastAttack: 0
  };
}

async function savePlayer(p) {
  if (!dbReady || !p?.accountId) return;
  const weaponProgress = normalizeWeaponProgress(p.weaponProgress);
  if (p.betaUnlimited) {
    p.coins = MAX_RESOURCE_BALANCE;
    p.gems = MAX_RESOURCE_BALANCE;
    for (const key of STARTER_WEAPONS) weaponProgress[key].materials = MAX_RESOURCE_BALANCE;
    p.weaponProgress = weaponProgress;
  }
  await pool.query(`
    INSERT INTO account_progress(account_id,player_name,x,y,hp,coins,xp,equipped_weapon,owned_weapons,weapon_effects,gems,beta_unlimited,monster_codex,updated_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12,$13::jsonb,NOW())
    ON CONFLICT(account_id) DO UPDATE SET player_name=EXCLUDED.player_name,x=EXCLUDED.x,y=EXCLUDED.y,
      hp=EXCLUDED.hp,coins=EXCLUDED.coins,xp=EXCLUDED.xp,equipped_weapon=EXCLUDED.equipped_weapon,
      owned_weapons=EXCLUDED.owned_weapons,weapon_effects=EXCLUDED.weapon_effects,gems=EXCLUDED.gems,
      beta_unlimited=EXCLUDED.beta_unlimited,monster_codex=EXCLUDED.monster_codex,updated_at=NOW()
  `, [p.accountId,p.name,p.x,p.y,p.hp,p.coins||0,p.xp||0,p.mythicWeapon||p.weapon,JSON.stringify(p.ownedWeapons||STARTER_WEAPONS),JSON.stringify(weaponProgress),p.gems||0,Boolean(p.betaUnlimited),JSON.stringify(p.monsterCodex||[])])
    .catch(err => console.error("Save error:", err.message));
}

const VALID_MONSTER_CODEX_KEYS = new Set(["slime","king-slime"]);
function registerPlayerMonsterDiscovery(player, key) {
  if (!player || !VALID_MONSTER_CODEX_KEYS.has(key)) return;
  const known = Array.isArray(player.monsterCodex) ? player.monsterCodex : [];
  if (known.includes(key)) return;
  player.monsterCodex = [...known, key];
  if (player.accountId) {
    pool.query("UPDATE account_progress SET monster_codex=$1::jsonb,updated_at=NOW() WHERE account_id=$2",
      [JSON.stringify(player.monsterCodex), player.accountId])
      .catch(err => console.error("Codex save error:", err.message));
  }
  if (player.id) io.to(player.id).emit("monsterDiscovered", { key, monsterCodex: player.monsterCodex });
}
function registerRoomMonsterDiscovery(room, key) {
  for (const player of room.players.values()) registerPlayerMonsterDiscovery(player, key);
}

function emitRoom(r) { io.to(r.code).emit("state", publicRoom(r)); }
function spawnEnemy(r) {
  if (!r.started || r.enemies.length >= 60) return;
  const livingPlayers = [...r.players.values()].filter(player => player.hp > 0);
  let point = randomOpenPoint(r.map);

  // Keep newly spawned monsters within the active camera area instead of
  // scattering them across the entire arena where mobile players may never see them.
  if (livingPlayers.length) {
    const target = livingPlayers[Math.floor(Math.random() * livingPlayers.length)];
    for (let attempt = 0; attempt < 32; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 320 + Math.random() * 100;
      const x = clamp(target.x + Math.cos(angle) * distance, 45, ARENA.w - 45);
      const y = clamp(target.y + Math.sin(angle) * distance, 45, ARENA.h - 45);
      if (!blockedAt(r.map, x, y, 22)) {
        point = { x, y };
        break;
      }
    }
  }

  const {x,y} = point;
  const hp = 2;
  r.enemies.push({ id: crypto.randomUUID(), type: "slime", x, y, hp, maxHp: hp, attackingUntil: 0, lastHitBy: {}, navSide: Math.random() < .5 ? -1 : 1, navStuck: 0 });
  registerRoomMonsterDiscovery(r, "slime");
}
function startSpawning(r) {
  // Keep simulation responsive at 20 Hz, but send complete room snapshots at 10 Hz.
  // This avoids rebuilding and transmitting the full player/enemy state on every
  // movement packet and every AI tick.
  if (r.stateTimer) clearInterval(r.stateTimer);
  r.stateTimer = setInterval(() => {
    if (!rooms.has(r.code) || !r.started || !r.players.size) return;
    emitRoom(r);
  }, 100);

  // A larger opening group makes the forest feel populated immediately.
  for (let i = 0; i < 6; i++) spawnEnemy(r);
  r.spawnTimer = setInterval(() => {
    if (!rooms.has(r.code) || !r.started || r.bossSpawned || (r.transitionUntil && Date.now() < r.transitionUntil)) return;
    const elapsed = Math.floor((Date.now() - r.startedAt) / 1000);
    if (elapsed < 30 && elapsed % 2 === 1) return;
    spawnEnemy(r); emitRoom(r);
  }, 850);
  // Enemies actively chase the closest living player.
  r.enemyTimer = setInterval(() => {
    if (!rooms.has(r.code) || !r.started || !r.players.size) return;
    const now = Date.now();
    r.slimePuddles = (r.slimePuddles || []).filter(puddle => puddle.expiresAt > now);
    if (!r.bossSpawned && now - r.startedAt >= 60000) {
      r.bossSpawned = true;
      r.bossIntroUntil = Date.now() + 3000;
      r.enemies.push({ id: "king-slime-" + crypto.randomUUID(), type: "boss", x: BOSS_ARENA.x, y: BOSS_ARENA.y, hp: 50, maxHp: 50, attackingUntil: 0, lastHitBy: {}, navSide: 1, navStuck: 0 });
      registerRoomMonsterDiscovery(r, "king-slime");
      if (r.spawnTimer) { clearInterval(r.spawnTimer); r.spawnTimer = null; }
      io.to(r.code).emit("bossSpawned", { x: BOSS_ARENA.x, y: BOSS_ARENA.y });
      emitRoom(r);
    }
    if (r.bossIntroUntil && now < r.bossIntroUntil) return;

    // 생명의 빛: the equipped divine staff gently restores 1 HP to
    // the wielder and nearby living allies every 10 seconds.
    for (const healer of r.players.values()) {
      const staffProgress = normalizeWeaponProgress(healer.weaponProgress).staff;
      if (healer.hp <= 0 || healer.mythicWeapon !== "mythic_staff" || staffProgress.level < 30 || !staffProgress.transcended) continue;
      if (now < (Number(healer.nextLifeLightAt) || 0)) continue;
      healer.nextLifeLightAt = now + 10000;
      const recipients = [...r.players.values()].filter(ally =>
        ally.hp > 0 && ally.hp < (ally.maxHp || 10) &&
        Math.hypot(ally.x - healer.x, ally.y - healer.y) <= 180
      );
      for (const ally of recipients) {
        ally.hp = Math.min(ally.maxHp || 10, ally.hp + 1);
        savePlayer(ally);
      }
      if (recipients.length) {
        io.to(r.code).emit("mythicSkillEffect", {
          kind:"heal",
          targets:recipients.map(ally => ({x:ally.x,y:ally.y})),
          duration:900
        });
      }
    }

    for (const enemy of r.enemies) {
      let target = null, nearest = Infinity;
      for (const player of r.players.values()) {
        if (player.hp <= 0) continue;
        const distance = Math.hypot(player.x - enemy.x, player.y - enemy.y);
        if (distance < nearest) { nearest = distance; target = player; }
      }
      if (!target) continue;
      const dx = target.x - enemy.x, dy = target.y - enemy.y;
      const distance = Math.hypot(dx, dy) || 1;
      const isBoss = enemy.type === "boss";
      const speed = (isBoss ? 2.5 : 3.4) * (isSlimePuddleSlow(r, enemy, now) ? 0.55 : 1);
      if (distance > (isBoss ? 54 : 28)) {
        moveEnemyAroundObstacles(r.map, enemy, target, speed, isBoss ? 34 : 14);
      } else {
        const lastHit = enemy.lastHitBy?.[target.id] || 0;
        const hitCooldown = isBoss ? 900 : 1350;
        if (Date.now() - lastHit >= hitCooldown && target.hp > 0) {
          enemy.lastHitBy[target.id] = Date.now();
          enemy.attackingUntil = Date.now() + 260;
          const armorDefense = target.armor ? 1 : 0;
          const monsterDamage = isBoss ? 8 : 2;
          const previousHp = target.hp;
          target.hp = Math.max(0, target.hp - Math.max(0, monsterDamage - armorDefense));
          if (previousHp > 0 && target.hp <= 0) {
            target.defeatedAt = Date.now();
            io.to(target.id).emit("playerDefeated", {
              defeatedAt: target.defeatedAt,
              hp: 0, maxHp: target.maxHp || 10,
              map: r.map || "forest",
              coins: target.coins || 0,
              weapon: target.weapon || null,
              ownedWeapons: target.ownedWeapons || [],
              elapsedSeconds: r.runStartedAt ? Math.max(0, Math.floor((Date.now() - r.runStartedAt) / 1000)) : 0
            });
          }
        }
      }
    }
  }, 50);
}
function applyMythicSkillDamage(room, attacker, targets, damage) {
  const uniqueTargets = [...new Set(targets)];
  for (const enemy of uniqueTargets) {
    // A single mythic skill can heavily damage a boss, but leaves the final
    // finishing blow to normal combat so the existing boss-reward flow remains authoritative.
    const applied = enemy.type === "boss" ? Math.min(damage, Math.max(0, enemy.hp - 1)) : damage;
    if (applied <= 0) continue;
    enemy.hp = Math.max(0, enemy.hp - applied);
    io.to(room.code).emit("damageNumber", {targetId:enemy.id,x:enemy.x,y:enemy.y,damage:applied});
  }
  const defeated = room.enemies.filter(enemy => enemy.hp <= 0 && enemy.type !== "boss");
  if (!defeated.length) return;
  const defeatedIds = new Set(defeated.map(enemy => enemy.id));
  room.enemies = room.enemies.filter(enemy => !defeatedIds.has(enemy.id));
  for (const player of room.players.values()) {
    player.coins = (player.coins || 0) + defeated.length * 5;
    player.xp = (player.xp || 0) + defeated.length * 10;
    savePlayer(player);
  }
}
async function removePlayer(socket, shouldDisconnect = false) {
  const c = socket.data.room, r = rooms.get(c);
  if (!r) return;
  const p = r.players.get(socket.id);
  if (p) await savePlayer(p);
  r.players.delete(socket.id);
  r.mapVotes?.delete(socket.id);
  socket.leave(c);
  socket.data.room = null;
  if (!r.players.size) {
    if (r.spawnTimer) clearInterval(r.spawnTimer);
    if (r.enemyTimer) clearInterval(r.enemyTimer);
    if (r.stateTimer) clearInterval(r.stateTimer);
    rooms.delete(c);
  } else {
    if (r.hostId === socket.id) r.hostId = r.players.keys().next().value;
    emitRoom(r);
  }
  if (shouldDisconnect) socket.disconnect(true);
}

io.on("connection", socket => {
  onlineAccounts.set(String(socket.data.account.id), socket.id);
  socket.on("createRoom", async ({ mode = "coop", map = "forest" } = {}, cb = () => {}) => {
    try {
      const player = await loadPlayer(socket);
      player.hp = 10; player.maxHp = 10;
      const selectedMap = "forest";
      if (blockedAt(selectedMap, player.x, player.y, 18)) {
        const point = randomOpenPoint(selectedMap);
        player.x = point.x; player.y = point.y;
      }
      const roomCode = code();
      const room = { code: roomCode, hostId: socket.id, players: new Map([[socket.id, player]]), enemies: [], slimePuddles: [], started: false, startedAt: null, bossSpawned: false, bossDefeated: false, bossCount: 0, bossIntroUntil: 0, cycleResetting: false, mode: mode === "solo" ? "solo" : "coop", map: selectedMap, mapVotes: new Map(), spawnTimer: null, enemyTimer: null, stateTimer: null };
      rooms.set(roomCode, room); socket.join(roomCode); socket.data.room = roomCode;
      cb({ ok: true, code: roomCode, playerId: socket.id, isHost: true, mode: room.mode, player });
      emitRoom(room);
    } catch (err) { console.error(err); cb({ ok: false, error: "캐릭터 정보를 불러오지 못했어요." }); }
  });
  socket.on("joinRoom", async ({ code: raw }, cb = () => {}) => {
    const c = String(raw || "").toUpperCase(), r = rooms.get(c);
    if (!r) return cb({ ok: false, error: "방을 찾을 수 없습니다." });
    if (r.mode === "solo") return cb({ ok: false, error: "싱글 플레이 방에는 참가할 수 없습니다." });
    if (r.started) return cb({ ok: false, error: "이미 게임이 시작된 방입니다." });
    if (r.players.size >= MAX_PLAYERS) return cb({ ok: false, error: "방이 가득 찼습니다. (최대 5명)" });
    try {
      const p = await loadPlayer(socket);
      p.hp = 10; p.maxHp = 10;
      if ([...r.players.values()].some(existing => existing.accountId === p.accountId))
        return cb({ ok: false, error: "이미 이 방에 접속한 계정이에요." });
      p.x = ARENA.w / 2;
      p.y = ARENA.h / 2;
      r.players.set(socket.id, p); socket.join(c); socket.data.room = c;
      for (const enemy of r.enemies) registerPlayerMonsterDiscovery(p, enemy.type === "boss" ? "king-slime" : "slime");
      cb({ ok: true, code: c, playerId: socket.id, isHost: false, mode: r.mode, player: p }); emitRoom(r);
    } catch (err) { console.error(err); cb({ ok: false, error: "캐릭터 정보를 불러오지 못했어요." }); }
  });
  socket.on("voteMap", ({ map } = {}, cb = () => {}) => {
    const r = rooms.get(socket.data.room);
    if (!r || r.started) return cb({ ok: false, error: "맵 투표를 할 수 없어요." });
    if (!["forest","ruins"].includes(map)) return cb({ ok: false, error: "맵을 선택해 주세요." });
    if (r.mode === "solo" && r.hostId !== socket.id) return cb({ ok: false, error: "싱글 플레이 맵은 방장만 선택할 수 있어요." });
    r.mapVotes.set(socket.id, map);
    const counts = ["forest","ruins","park"].map(id => [id, [...r.mapVotes.values()].filter(v => v === id).length]);
    const high = Math.max(...counts.map(x => x[1]));
    const leaders = counts.filter(x => x[1] === high && high > 0).map(x => x[0]);
    r.map = leaders.length === 1 ? leaders[0] : (leaders.includes(r.map) ? r.map : leaders[0]);
    emitRoom(r); cb({ ok: true });
  });
  socket.on("startRoom", (cb = () => {}) => {
    const r = rooms.get(socket.data.room);
    if (!r) return cb({ ok: false, error: "방을 찾을 수 없습니다." });
    if (r.hostId !== socket.id) return cb({ ok: false, error: "방장만 시작할 수 있습니다." });
    if (r.started) return cb({ ok: false, error: "이미 시작된 게임입니다." });
    // 매 판 시작 시 모든 참가자의 HP를 기본 체력 10으로 회복합니다.
    for (const player of r.players.values()) {
      player.maxHp = 10;
      player.hp = 10;
      player.defeatedAt = 0;
      player.lastAttack = 0;
      player.x = ARENA.w / 2;
      player.y = ARENA.h / 2;
      savePlayer(player);
    }
    // 맵은 방장이 홈 화면에서 방 생성 시 선택한 값으로 고정합니다.
    r.started = true; r.startedAt = Date.now(); r.runStartedAt = Date.now(); r.transitionUntil = Date.now() + 900; startSpawning(r); emitRoom(r); cb({ ok: true, map: r.map });
  });
  socket.on("moveInput", ({ x, y } = {}, acknowledge = () => {}) => {
    const r = rooms.get(socket.data.room), p = r?.players.get(socket.id);
    if (!r || !r.started || !p) {
      acknowledge({ ok: false, reason: "not_in_started_room" });
      return;
    }
    const inputX = Number(x) || 0, inputY = Number(y) || 0;
    const length = Math.hypot(inputX, inputY);
    const input = length > 1 ? { x: inputX / length, y: inputY / length } : { x: inputX, y: inputY };
    const now = Date.now();
    const elapsed = p.lastMoveInputAt
      ? clamp((now - p.lastMoveInputAt) / 1000, 0.015, 0.08)
      : 0.05;
    p.lastMoveInputAt = now;
    const allowed = p.hp > 0 &&
      !(r.transitionUntil && now < r.transitionUntil) &&
      !(r.bossIntroUntil && now < r.bossIntroUntil);
    let moved = false;
    if (allowed && (input.x || input.y)) {
      const oldX = p.x, oldY = p.y;
      moveWithCollision(r.map, p, p.x + input.x * 165 * elapsed, p.y + input.y * 165 * elapsed, 18);
      moved = Math.hypot(p.x - oldX, p.y - oldY) > 0.001;
    }
    p.moveInput = input;
    if (!input.x && !input.y) p.lastMoveInputAt = 0;
    // The periodic room snapshot publishes this movement shortly afterward.
    acknowledge({ ok: true, moved, x: p.x, y: p.y, inputX: input.x, inputY: input.y });
  });
  socket.on("move", ({ x, y }) => {
    const r = rooms.get(socket.data.room), p = r?.players.get(socket.id);
    if (!r || !r.started || !p || (r.transitionUntil && Date.now() < r.transitionUntil) || (r.bossIntroUntil && Date.now() < r.bossIntroUntil)) return;
    moveWithCollision(r.map, p, x, y, 18);
    emitRoom(r);
  });
  socket.on("mythicSkill", (acknowledge = () => {}) => {
    const r = rooms.get(socket.data.room), p = r?.players.get(socket.id);
    const reject = error => acknowledge({ ok: false, error });
    const now = Date.now();
    if (!r || !r.started || !p) return reject("게임 중에만 스킬을 사용할 수 있어요.");
    if (p.hp <= 0) return reject("쓰러진 상태에서는 스킬을 사용할 수 없어요.");
    const mythic = MYTHIC_WEAPONS[p.mythicWeapon];
    if (!mythic) return reject("신화 무기를 장착해야 사용할 수 있어요.");
    const equippedWeaponProgress = normalizeWeaponProgress(p.weaponProgress)[mythic.baseWeapon];
    if (!equippedWeaponProgress || equippedWeaponProgress.level < 30 || !equippedWeaponProgress.transcended) {
      return reject("해당 무기를 강화 30레벨까지 올린 뒤 초월해야 신화 스킬을 사용할 수 있어요.");
    }
    if (Number(p.mythicSkillReadyAt) > now) {
      return reject("스킬 재사용 대기 중이에요. " + Math.ceil((p.mythicSkillReadyAt-now)/1000) + "초 후 다시 사용해 주세요.");
    }

    let message = "";
    if (p.mythicWeapon === "mythic_staff") {
      const downed = [...r.players.values()]
        .filter(player => player.id !== p.id && player.hp <= 0)
        .sort((a,b) => Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
      if (downed.length) {
        const ally = downed[0];
        ally.hp = Math.max(1, Math.floor((ally.maxHp || 10) * .5));
        ally.defeatedAt = 0;
        ally.lastAttack = 0;
        savePlayer(ally);
        io.to(r.code).emit("playerRevived", {
          playerId: ally.id, reviverId: p.id, x: ally.x, y: ally.y,
          hp: ally.hp, maxHp: ally.maxHp || 10, reviverName: p.name
        });
        message = ally.name + " 부활! (HP " + ally.hp + ")";
        io.to(r.code).emit("mythicSkillEffect", { kind:"revive", x:ally.x, y:ally.y, targets:[{x:ally.x,y:ally.y}], duration:900, mythicWeapon:"mythic_staff" });
      } else {
        const targets = [];
        for (const ally of r.players.values()) {
          if (ally.hp <= 0) continue;
          ally.hp = ally.maxHp || 10;
          targets.push({x:ally.x,y:ally.y});
          savePlayer(ally);
        }
        message = "창조의 힘! 생존자 전원의 체력을 회복했어요.";
        io.to(r.code).emit("mythicSkillEffect", { kind:"heal", targets, duration:900, mythicWeapon:"mythic_staff" });
      }
    } else {
      const nearest = r.enemies
        .map(enemy => ({enemy, distance:Math.hypot(enemy.x-p.x,enemy.y-p.y)}))
        .filter(entry => entry.distance <= (p.mythicWeapon === "mythic_bow" ? 700 : 420))
        .sort((a,b)=>a.distance-b.distance)[0]?.enemy;
      if (!nearest) return reject("사거리 안에 공격할 몬스터가 없어요.");

      if (p.mythicWeapon === "mythic_bow") {
        const angle = Math.atan2(nearest.y-p.y,nearest.x-p.x);
        const length = 700, endX = p.x + Math.cos(angle)*length, endY = p.y + Math.sin(angle)*length;
        const hits = r.enemies.filter(enemy => {
          const dx=enemy.x-p.x,dy=enemy.y-p.y;
          const along=dx*Math.cos(angle)+dy*Math.sin(angle);
          const across=Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle));
          return along>=0 && along<=length && across<=30;
        });
        if (!hits.length) return reject("광선 경로에 몬스터가 없어요.");
        applyMythicSkillDamage(r, p, hits, 35);
        io.to(r.code).emit("mythicSkillEffect", {kind:"beam",x:p.x,y:p.y,tx:endX,ty:endY,duration:650});
        message = "관통 광선 발사! " + hits.length + "마리 공격";
      } else {
        const radius = 118;
        const hits = r.enemies.filter(enemy => Math.hypot(enemy.x-nearest.x,enemy.y-nearest.y)<=radius);
        applyMythicSkillDamage(r, p, hits, 40);
        io.to(r.code).emit("mythicSkillEffect", {kind:"pillar",x:nearest.x,y:nearest.y,radius,duration:850});
        message = "성스러운 기둥이 내려쳤어요! " + hits.length + "마리 공격";
      }
    }

    p.mythicSkillReadyAt = now + mythic.skillCooldown;
    savePlayer(p);
    emitRoom(r);
    acknowledge({ok:true,message,cooldownMs:mythic.skillCooldown,readyAt:p.mythicSkillReadyAt});
  });
  socket.on("attack", async ({ targetId } = {}, acknowledge = () => {}) => {
    const r = rooms.get(socket.data.room), p = r?.players.get(socket.id);
    const reject = reason => acknowledge({ ok: false, reason });
    const now = Date.now();
    if (!r || !r.started || !p || (r.transitionUntil && now < r.transitionUntil) || (r.bossIntroUntil && now < r.bossIntroUntil)) {
      reject("not_ready");
      return;
    }
    const weapon = getPlayerWeaponStats(p);
    if (!weapon || now - p.lastAttack < weapon.cooldown) {
      reject("cooldown");
      return;
    }

    // Target selection is server-authoritative: stale client snapshots can no
    // longer cause a valid wand strike to be discarded before it reaches combat.
    const hitRange = weapon.range + (p.weapon === "staff" ? 42 : 28);
    const target = r.enemies
      .map(enemy => ({ enemy, distance: Math.hypot(p.x - enemy.x, p.y - enemy.y) }))
      .filter(entry => entry.distance <= hitRange)
      .sort((a, b) => a.distance - b.distance)[0]?.enemy;
    if (!target) {
      reject("no_target");
      return;
    }

    p.lastAttack = now;
    const attackAngle = Math.atan2(target.y - p.y, target.x - p.x);
    io.to(r.code).emit("playerAttack", {
      playerId: socket.id, x: p.x, y: p.y,
      targetX: target.x, targetY: target.y,
      angle: attackAngle, weapon: p.weapon, mythicWeapon: p.mythicWeapon || null, transcended: weapon.transcended, projectileSpeed: weapon.projectileSpeed
    });

    // Include enemy body radius in the wand's splash check so the visible
    // overlap of a slime with the impact ring is treated as a real hit.
    const splashRadius = weapon.area ? weapon.area + 24 : 0;
    const hits = weapon.area
      ? r.enemies.filter(e =>
          Math.hypot(e.x - target.x, e.y - target.y) <= splashRadius &&
          Math.hypot(p.x - e.x, p.y - e.y) <= hitRange)
      : [target];
    const hasSlimeRune = Array.isArray(p.runes) && p.runes.includes("slime-rune");
    for (const enemy of hits) {
      if (hasSlimeRune) {
        p.slimeRuneHitCount = (Number(p.slimeRuneHitCount) || 0) + 1;
        if (p.slimeRuneHitCount >= 5) {
          p.slimeRuneHitCount = 0;
          const existingPuddle = (r.slimePuddles || []).find(puddle =>
            Math.hypot(enemy.x - puddle.x, enemy.y - puddle.y) <= 24
          );
          if (existingPuddle) {
            existingPuddle.x = enemy.x;
            existingPuddle.y = enemy.y;
            existingPuddle.expiresAt = now + 3500;
          } else {
            r.slimePuddles.push({
              id: crypto.randomUUID(), x: enemy.x, y: enemy.y,
              radius: 52, expiresAt: now + 3500
            });
          }
          if (r.slimePuddles.length > 24) r.slimePuddles = r.slimePuddles.slice(-24);
        }
      }
      enemy.hp = Math.max(0, enemy.hp - weapon.damage);
      io.to(r.code).emit("damageNumber", { targetId: enemy.id, x: enemy.x, y: enemy.y, damage: weapon.damage });
    }
    if (p.weapon === "staff") io.to(r.code).emit("staffExplosion", { x: target.x, y: target.y, radius: splashRadius, transcended: weapon.transcended, mythicWeapon: p.mythicWeapon || null });

    const bossKilled = hits.some(e => e.type === "boss" && e.hp <= 0) && !r.bossDefeated;
    const defeated = r.enemies.filter(e => e.hp <= 0);
    if (defeated.length) {
      const defeatedIds = new Set(defeated.map(e => e.id));
      r.enemies = r.enemies.filter(e => !defeatedIds.has(e.id));
      for (const pl of r.players.values()) {
        pl.coins = (pl.coins || 0) + defeated.length * 5;
        pl.xp = (pl.xp || 0) + defeated.length * 10;
        savePlayer(pl);
      }
    }
    if (bossKilled) {
      r.bossDefeated = true;
      r.bossCount = (r.bossCount || 0) + 1;
      const tier = r.bossCount;
      for (const player of r.players.values()) {
        const progress = normalizeWeaponProgress(player.weaponProgress);
        const entry = progress[player.weapon];
        const goldReward = 100 + tier * 35 + entry.level * 12;
        const materialReward = 2 + Math.min(8, Math.floor((tier + entry.level) / 4));
        if (player.betaUnlimited) {
          player.coins = MAX_RESOURCE_BALANCE;
          player.gems = MAX_RESOURCE_BALANCE;
          for (const key of STARTER_WEAPONS) progress[key].materials = MAX_RESOURCE_BALANCE;
        } else {
          player.coins = (player.coins || 0) + goldReward;
          player.gems = (player.gems || 0) + 100;
          entry.materials += materialReward;
        }
        player.weaponProgress = progress;
        savePlayer(player);
        let slimeRuneDrop = null;
        if (player.accountId && Math.random() < 0.25) {
          try {
            const insertedRune = await pool.query(
              "INSERT INTO account_inventory(account_id,item_type,item_key,rarity) VALUES($1,'rune','slime-rune','rare') RETURNING id",
              [player.accountId]
            );
            slimeRuneDrop = { id: String(insertedRune.rows[0].id), key: "slime-rune", name: "점액 룬", rarity: "rare" };
          } catch (dropError) {
            console.error("Slime rune chest drop error:", dropError.message);
          }
        }
        io.to(player.id).emit("bossChestReward", {weapon:player.weapon,tier,level:entry.level,gold:goldReward,gems:100,gemBalance:player.gems,materials:materialReward,materialCount:entry.materials,weaponProgress:progress,slimeRuneDrop});
      }
      io.to(r.code).emit("bossDefeated", { x: target.x, y: target.y });
    }
    emitRoom(r);
    acknowledge({
      ok: true, x: p.x, y: p.y, targetX: target.x, targetY: target.y,
      angle: attackAngle, weapon: p.weapon, hitCount: hits.length
    });
  });
  socket.on("upgradeWeapon", ({stat} = {}, cb = () => {}) => {
    const r=rooms.get(socket.data.room),p=r?.players.get(socket.id);
    if(!r||!p)return cb({ok:false,error:"게임 방에 없습니다."});
    const choices={sword:["damage","speed"],staff:["damage","speed","area"],bow:["damage","speed","projectile"]};
    if(!choices[p.weapon]?.includes(stat))return cb({ok:false,error:"선택할 수 없는 강화 능력이에요."});
    const progress=normalizeWeaponProgress(p.weaponProgress),entry=progress[p.weapon];
    if(entry.transcended)return cb({ok:false,error:"초월한 무기는 더 이상 강화할 수 없어요."});
    if(entry.level>=30)return cb({ok:false,error:"최대 강화 레벨이에요. 초월을 진행해 주세요."});
    const goldCost=60+entry.level*15,materialCost=1+Math.floor(entry.level/5);
    if(!p.betaUnlimited&&(p.coins||0)<goldCost)return cb({ok:false,error:"골드가 부족해요.",goldCost,materialCost});
    if(!p.betaUnlimited&&entry.materials<materialCost)return cb({ok:false,error:"강화 재료가 부족해요.",goldCost,materialCost});
    if(p.betaUnlimited){
      p.coins=MAX_RESOURCE_BALANCE;p.gems=MAX_RESOURCE_BALANCE;
      for(const key of STARTER_WEAPONS)progress[key].materials=MAX_RESOURCE_BALANCE;
    }else{
      p.coins-=goldCost;entry.materials-=materialCost;
    }
    entry.level++;
    if(stat==="damage")entry.damageLevel++;else if(stat==="speed")entry.speedLevel++;else entry.specialLevel++;
    p.weaponProgress=progress;savePlayer(p);emitRoom(r);
    cb({ok:true,weapon:p.weapon,weaponProgress:progress,coins:p.coins,goldCost,materialCost,stats:getPlayerWeaponStats(p)});
  });
  socket.on("transcendWeapon",(cb=()=>{})=>{
    const r=rooms.get(socket.data.room),p=r?.players.get(socket.id);
    if(!r||!p)return cb({ok:false,error:"게임 방에 없습니다."});
    const progress=normalizeWeaponProgress(p.weaponProgress),entry=progress[p.weapon],cost=30;
    if(entry.transcended)return cb({ok:false,error:"이미 초월한 무기예요."});
    if(entry.level<30)return cb({ok:false,error:"강화 레벨 30에서 초월할 수 있어요."});
    if(!p.betaUnlimited&&entry.materials<cost)return cb({ok:false,error:"초월 재료가 부족해요.",materialCost:cost});
    if(p.betaUnlimited){for(const key of STARTER_WEAPONS)progress[key].materials=MAX_RESOURCE_BALANCE;}
    else entry.materials-=cost;
    entry.transcended=true;p.weaponProgress=progress;
    savePlayer(p);emitRoom(r);
    cb({ok:true,weapon:p.weapon,weaponProgress:progress,stats:getPlayerWeaponStats(p)});
  });
  socket.on("bossCycleReset", () => {
    const r = rooms.get(socket.data.room);
    if (!r || !r.started || !r.bossDefeated || r.cycleResetting) return;
    r.cycleResetting = true;
    r.enemies = [];
    r.bossSpawned = false;
    r.bossDefeated = false;
    r.bossIntroUntil = 0;
    r.startedAt = Date.now();
    for (let i = 0; i < 5; i++) spawnEnemy(r);
    if (r.spawnTimer) clearInterval(r.spawnTimer);
    r.spawnTimer = setInterval(() => {
      if (!rooms.has(r.code) || !r.started || r.bossSpawned || (r.transitionUntil && Date.now() < r.transitionUntil)) return;
      const elapsed = Math.floor((Date.now() - r.startedAt) / 1000);
      if (elapsed < 30 && elapsed % 2 === 1) return;
      spawnEnemy(r); emitRoom(r);
    }, 1300);
    r.cycleResetting = false;
    emitRoom(r);
  });
  socket.on("leaveRoom", async (cb = () => {}) => { await removePlayer(socket); cb({ ok: true }); });
  socket.on("claimMythic", async ({ itemId }, cb = () => {}) => {
    const r = rooms.get(socket.data.room), p = r?.players.get(socket.id);
    if (!r || !p) return cb({ ok: false, error: "게임 방에 없습니다." });
    const allowed = new Set(["mythic_sword", "mythic_staff", "mythic_bow"]);
    const mythicType = String(itemId || "");
    if (!allowed.has(mythicType)) return cb({ ok: false, error: "존재하지 않는 신화 무기예요." });
    try {
      const result = await pool.query(
        "INSERT INTO mythic_ownership(item_type, account_id) VALUES($1,$2) ON CONFLICT(item_type) DO NOTHING RETURNING item_type",
        [mythicType, p.accountId]
      );
      cb(result.rowCount ? { ok: true } : { ok: false, error: "이미 다른 플레이어가 소유한 신화 무기입니다." });
    } catch (e) { console.error("Mythic claim error:", e.message); cb({ ok: false, error: "신화 장비 데이터베이스를 확인해 주세요." }); }
  });
  const saveTimer = setInterval(() => {
    const r = rooms.get(socket.data.room), p = r?.players.get(socket.id);
    if (p) savePlayer(p);
  }, 10000);
  socket.on("disconnect", async () => {
    clearInterval(saveTimer);
    if (onlineAccounts.get(String(socket.data.account.id)) === socket.id) onlineAccounts.delete(String(socket.data.account.id));
    await removePlayer(socket);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, async () => {
  console.log("Game server listening on " + PORT);
  try { await initDatabase(); } catch (err) { dbReady = false; console.error("Database initialization failed:", err.message); }
});
