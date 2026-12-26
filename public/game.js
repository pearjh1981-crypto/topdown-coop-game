const socket = io({ autoConnect: false });
let authToken = localStorage.getItem("starlightToken") || "";
let currentWeapon = "staff";
let facing = -1, movingNow = false, lastFrameAt = 0;
const weaponStats = { sword: { range: 105, cooldown: 650, label: "닳은 검 · 근거리" }, staff: { range: 300, cooldown: 950, label: "낡은 마법 지팡이 · 범위 공격" }, bow: { range: 500, cooldown: 800, label: "해진 활 · 장거리" } };
// Four supplied character poses form a 4-frame walk cycle; weapons are separate transparent layers.
const heroWalkAtlas = new Image();
heroWalkAtlas.decoding = "async";
heroWalkAtlas.src = "/hero-mascot-walk.png?v=1";
const weaponImages = {
  sword: new Image(),
  staff: new Image(),
  bow: new Image()
};
weaponImages.sword.decoding = "async";
weaponImages.staff.decoding = "async";
weaponImages.bow.decoding = "async";
weaponImages.sword.src = window.HERO_SPRITE_ASSETS?.sword || "/weapon-sword.png?v=90";
weaponImages.staff.src = window.HERO_SPRITE_ASSETS?.staff || "/weapon-staff.png?v=90";
weaponImages.bow.src = window.HERO_SPRITE_ASSETS?.bow || "/weapon-bow.png?v=90";

// Weathered starter weapon art: chipped steel, cracked wood, worn wraps; no contour strokes.
const flatWeaponArt = {};
function getFlatWeaponArt(kind) {
  if (flatWeaponArt[kind]) return flatWeaponArt[kind];
  const art = document.createElement("canvas");
  art.width = 128; art.height = 160;
  const c = art.getContext("2d");
  c.lineJoin = "round"; c.lineCap = "round";
  if (kind === "sword") {
    // Nicked, dulled blade with uneven edges and small rust marks.
    c.fillStyle = "#929da0";
    c.beginPath();
    c.moveTo(62,7); c.lineTo(78,35); c.lineTo(73,72); c.lineTo(82,105);
    c.lineTo(65,124); c.lineTo(48,107); c.lineTo(53,77); c.lineTo(43,51);
    c.lineTo(51,29); c.closePath(); c.fill();
    c.fillStyle = "#c2c9c4";
    c.beginPath(); c.moveTo(62,12); c.lineTo(68,43); c.lineTo(62,91);
    c.lineTo(58,111); c.lineTo(51,103); c.lineTo(57,73); c.lineTo(50,51); c.closePath(); c.fill();
    c.fillStyle = "#687579";
    c.beginPath(); c.moveTo(78,35); c.lineTo(72,47); c.lineTo(76,54); c.lineTo(70,62); c.lineTo(73,72); c.lineTo(68,70); c.lineTo(68,43); c.closePath(); c.fill();
    c.fillStyle = "#76543a";
    c.beginPath(); c.moveTo(28,105); c.lineTo(48,110); c.lineTo(64,106); c.lineTo(81,111); c.lineTo(101,104); c.lineTo(96,121); c.lineTo(78,126); c.lineTo(64,121); c.lineTo(48,127); c.lineTo(31,119); c.closePath(); c.fill();
    c.fillStyle = "#a17b4e";
    c.beginPath(); c.moveTo(31,108); c.lineTo(49,115); c.lineTo(64,111); c.lineTo(79,116); c.lineTo(97,108); c.lineTo(91,117); c.lineTo(77,121); c.lineTo(64,117); c.lineTo(49,122); c.lineTo(35,116); c.closePath(); c.fill();
    c.fillStyle = "#4d3b32"; c.fillRect(57,121,14,27);
    c.fillStyle = "#92765d";
    c.save(); c.translate(64,134); c.rotate(-.12); c.fillRect(-8,-8,16,3); c.fillRect(-8,3,16,3); c.restore();
    c.fillStyle = "#70513a";
    c.beginPath(); c.moveTo(53,148); c.lineTo(75,148); c.lineTo(69,158); c.lineTo(59,158); c.closePath(); c.fill();
    c.fillStyle = "#a65e42";
    [[48,58,3,2],[75,87,2,3],[58,96,3,2],[84,114,3,2]].forEach(([x,y,w,h])=>c.fillRect(x,y,w,h));
    // Missing bites along the blade edge.
    c.fillStyle = "#172a2a";
    c.beginPath(); c.moveTo(48,44); c.lineTo(55,48); c.lineTo(50,53); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(74,79); c.lineTo(80,83); c.lineTo(73,86); c.closePath(); c.fill();
  } else if (kind === "staff") {
    // Crooked, cracked branch with a chipped blue crystal and frayed cloth.
    c.fillStyle = "#69482f";
    c.beginPath(); c.moveTo(57,35); c.lineTo(68,31); c.lineTo(73,58); c.lineTo(68,79);
    c.lineTo(75,101); c.lineTo(69,124); c.lineTo(74,148); c.lineTo(59,153);
    c.lineTo(55,128); c.lineTo(61,103); c.lineTo(54,82); c.lineTo(60,59); c.closePath(); c.fill();
    c.fillStyle = "#9a7048";
    c.beginPath(); c.moveTo(61,40); c.lineTo(66,38); c.lineTo(66,72); c.lineTo(61,91);
    c.lineTo(68,111); c.lineTo(62,139); c.lineTo(59,125); c.lineTo(64,104);
    c.lineTo(57,82); c.lineTo(63,60); c.closePath(); c.fill();
    c.fillStyle = "#49392f";
    c.beginPath(); c.moveTo(64,72); c.lineTo(69,80); c.lineTo(63,91); c.lineTo(68,101); c.lineTo(62,98); c.lineTo(59,83); c.closePath(); c.fill();
    // Tattered bindings.
    c.fillStyle = "#8b7767";
    [[57,51,-.18],[59,91,.12],[57,119,-.14]].forEach(([x,y,a])=>{c.save();c.translate(x,y);c.rotate(a);c.fillRect(-3,-5,17,8);c.restore();});
    c.fillStyle = "#59483e";
    c.beginPath(); c.moveTo(53,146); c.lineTo(75,145); c.lineTo(70,157); c.lineTo(58,158); c.closePath(); c.fill();
    // Chipped, cracked crystal.
    c.fillStyle = "#286f9b";
    c.beginPath(); c.moveTo(63,5); c.lineTo(89,28); c.lineTo(81,58); c.lineTo(64,72);
    c.lineTo(45,60); c.lineTo(38,30); c.lineTo(54,13); c.closePath(); c.fill();
    c.fillStyle = "#69b5d0";
    c.beginPath(); c.moveTo(63,9); c.lineTo(78,30); c.lineTo(63,53); c.lineTo(47,31); c.closePath(); c.fill();
    c.fillStyle = "#9bd4d7";
    c.beginPath(); c.moveTo(63,9); c.lineTo(63,53); c.lineTo(47,31); c.closePath(); c.fill();
    c.fillStyle = "#194d70";
    c.beginPath(); c.moveTo(78,30); c.lineTo(84,42); c.lineTo(75,48); c.lineTo(69,40); c.closePath(); c.fill();
    c.fillStyle = "#172a2a";
    c.beginPath(); c.moveTo(87,20); c.lineTo(95,25); c.lineTo(87,31); c.closePath(); c.fill();
    c.fillStyle = "#9b784b";
    c.beginPath(); c.moveTo(45,60); c.lineTo(83,58); c.lineTo(88,70); c.lineTo(66,77); c.lineTo(43,69); c.closePath(); c.fill();
    c.fillStyle = "#6c5038";
    c.beginPath(); c.moveTo(51,65); c.lineTo(78,64); c.lineTo(75,70); c.lineTo(53,72); c.closePath(); c.fill();
    // Small splinter and worn wood marks.
    c.fillStyle = "#c09a65";
    c.beginPath(); c.moveTo(70,95); c.lineTo(78,103); c.lineTo(71,101); c.closePath(); c.fill();
  } else {
    // Uneven, splintered bow limbs, faded grip wrap and a fraying string.
    c.fillStyle = "#70482f";
    c.beginPath();
    c.moveTo(62,8); c.lineTo(78,14); c.lineTo(69,32); c.lineTo(53,50);
    c.lineTo(48,72); c.lineTo(59,91); c.lineTo(76,112); c.lineTo(81,137);
    c.lineTo(67,151); c.lineTo(58,139); c.lineTo(65,128); c.lineTo(54,110);
    c.lineTo(38,91); c.lineTo(31,70); c.lineTo(39,48); c.lineTo(54,27); c.closePath(); c.fill();
    c.fillStyle = "#9a6943";
    c.beginPath();
    c.moveTo(62,14); c.lineTo(70,18); c.lineTo(62,38); c.lineTo(47,56);
    c.lineTo(43,72); c.lineTo(54,91); c.lineTo(70,113); c.lineTo(74,135);
    c.lineTo(66,142); c.lineTo(63,132); c.lineTo(59,116); c.lineTo(43,94);
    c.lineTo(36,72); c.lineTo(44,51); c.lineTo(58,31); c.closePath(); c.fill();
    c.fillStyle = "#b18150";
    c.beginPath(); c.moveTo(59,20); c.lineTo(65,23); c.lineTo(50,51); c.lineTo(43,67);
    c.lineTo(48,77); c.lineTo(41,78); c.lineTo(35,70); c.lineTo(41,49); c.closePath(); c.fill();
    // Worn leather grip and cracked brass fittings.
    c.fillStyle = "#51413e";
    c.save(); c.translate(51,82); c.rotate(-.24); c.fillRect(-8,-11,18,23); c.restore();
    c.fillStyle = "#a17a45";
    c.save(); c.translate(43,46); c.rotate(.52); c.fillRect(-12,-5,24,10); c.restore();
    c.save(); c.translate(68,126); c.rotate(-.45); c.fillRect(-11,-5,22,10); c.restore();
    c.fillStyle = "#6b5238";
    c.beginPath(); c.moveTo(61,12); c.lineTo(67,15); c.lineTo(64,22); c.lineTo(58,20); c.closePath(); c.fill();
    // Frayed string with a slight kink.
    c.strokeStyle = "#b9ad8e"; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(64,10); c.lineTo(62,48); c.lineTo(65,83); c.lineTo(63,117); c.lineTo(68,147); c.stroke();
    c.strokeStyle = "#d0c4a4"; c.lineWidth = .8;
    c.beginPath(); c.moveTo(62,48); c.lineTo(57,53); c.moveTo(65,117); c.lineTo(70,122); c.stroke();
    // Splinter marks and chips.
    c.fillStyle = "#4d3327";
    [[46,41,7,2],[38,65,8,2],[61,106,8,2],[66,137,7,2]].forEach(([x,y,w,h])=>c.fillRect(x,y,w,h));
    c.fillStyle = "#172a2a";
    c.beginPath(); c.moveTo(39,54); c.lineTo(48,57); c.lineTo(42,62); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(69,25); c.lineTo(77,29); c.lineTo(70,34); c.closePath(); c.fill();
  }
  flatWeaponArt[kind] = art;
  return art;
}


const mythicWeaponArtCache = {};
function getMythicWeaponArt(key) {
  if (mythicWeaponArtCache[key]) return mythicWeaponArtCache[key];
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 160;
  const c = canvas.getContext("2d");
  c.lineJoin = "round"; c.lineCap = "round";
  c.shadowColor = "rgba(255,218,112,.7)"; c.shadowBlur = 8;
  if (key === "mythic_bow") {
    // Divine revolver silhouette: compact barrel, chamber, trigger and grip.
    c.save(); c.translate(5, 6);
    c.fillStyle = "#272c38"; c.strokeStyle = "#111722"; c.lineWidth = 5;
    c.beginPath(); c.roundRect(27,56,86,31,8); c.fill(); c.stroke();
    c.fillStyle = "#b99a54"; c.fillRect(68,61,45,7);
    c.fillStyle = "#d9d2b5"; c.fillRect(83,53,28,5);
    c.fillStyle = "#8f7951"; c.beginPath(); c.arc(67,91,19,0,Math.PI*2); c.fill(); c.stroke();
    c.fillStyle = "#d8bd78"; c.beginPath(); c.arc(67,91,9,0,Math.PI*2); c.fill();
    c.fillStyle = "#3e3a42"; c.beginPath(); c.moveTo(42,82); c.lineTo(69,88); c.lineTo(62,133); c.quadraticCurveTo(47,144,37,129); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = "#d5b96f"; c.lineWidth = 4; c.beginPath(); c.arc(51,103,11,.1,2.8); c.stroke();
    c.fillStyle = "#f6df9a"; c.beginPath(); c.arc(33,68,4,0,Math.PI*2); c.fill();
    c.restore();
  } else if (key === "mythic_sword") {
    c.fillStyle = "#c9d6d9"; c.strokeStyle = "#51452e"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(62,5); c.lineTo(82,67); c.lineTo(71,111); c.lineTo(55,111); c.lineTo(45,67); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#fff4bc"; c.beginPath(); c.moveTo(62,10); c.lineTo(67,69); c.lineTo(59,98); c.lineTo(51,69); c.closePath(); c.fill();
    c.fillStyle = "#d6b35b"; c.beginPath(); c.moveTo(25,101); c.quadraticCurveTo(63,85,103,101); c.lineTo(96,114); c.quadraticCurveTo(64,104,32,116); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#49372e"; c.beginPath(); c.roundRect(57,108,14,34,5); c.fill(); c.stroke();
    c.fillStyle = "#d8b85c"; c.beginPath(); c.arc(64,147,10,0,Math.PI*2); c.fill(); c.stroke();
    c.fillStyle = "#fff0a6"; c.beginPath(); c.arc(62,55,5,0,Math.PI*2); c.fill();
  } else {
    // Divine staff with a warm, faceted crystal and a halo-like crown.
    c.strokeStyle = "#68482d"; c.lineWidth = 13; c.beginPath(); c.moveTo(66,42); c.lineTo(58,152); c.stroke();
    c.strokeStyle = "#c8a15b"; c.lineWidth = 4; c.beginPath(); c.moveTo(69,47); c.lineTo(63,141); c.stroke();
    c.fillStyle = "#e6c36b"; c.strokeStyle = "#71562d"; c.lineWidth = 4;
    c.beginPath(); c.moveTo(64,5); c.lineTo(89,28); c.lineTo(82,58); c.lineTo(64,72); c.lineTo(43,58); c.lineTo(37,28); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#fff4c4"; c.beginPath(); c.moveTo(64,11); c.lineTo(77,31); c.lineTo(64,52); c.lineTo(51,31); c.closePath(); c.fill();
    c.strokeStyle = "#fff0a2"; c.lineWidth = 3; c.beginPath(); c.ellipse(64,39,39,19,-.15,Math.PI*1.08,Math.PI*1.95); c.stroke();
    c.fillStyle = "#fff7cb"; c.beginPath(); c.arc(64,31,4,0,Math.PI*2); c.fill();
    c.fillStyle = "#c89f52"; c.fillRect(47,77,35,5);
  }
  mythicWeaponArtCache[key] = canvas;
  return canvas;
}

// Four-frame walk atlas based directly on the supplied mascot artwork.
const HERO_FRAME_WIDTH = 128;
const HERO_FRAME_HEIGHT = 125;
const HERO_WALK_FRAME_COUNT = 4;

// Weapon placement is fixed in the character's local coordinate space.
// The character and weapon share one transform, so they cannot drift apart.
const WEAPON_HOLD = {
  sword: { x: 130, y: 54, w: 128, h: 128 },
  staff: { x: 132, y: 51, w: 128, h: 128 },
  bow: { x: 139, y: 69, w: 112, h: 112 }
};

function getTransparentBowArt(image) {
  if (weaponImages.bowTransparentCanvas) return weaponImages.bowTransparentCanvas;
  if (!image.complete || !image.naturalWidth) return image;
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const tintCtx = canvas.getContext("2d", { willReadFrequently: true });
  tintCtx.drawImage(image, 0, 0);
  const pixels = tintCtx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const r = pixels.data[i], g = pixels.data[i + 1], b = pixels.data[i + 2], a = pixels.data[i + 3];
    // The bright empty interior of the bow is transparent, not painted white.
    if (a > 0 && r > 220 && g > 220 && b > 220) pixels.data[i + 3] = 0;
  }
  tintCtx.putImageData(pixels, 0, 0);
  weaponImages.bowTransparentCanvas = canvas;
  return canvas;
}

function drawHeroFallback(ctx, centerX, footY, targetWidth, walkFrame = 0, weapon = "staff", direction = 1, deathProgress = 0, mythicWeapon = null) {
  // Procedural low-detail hero: always renders even if an image asset fails to load.
  // Local canvas coordinates are 64x72; all body parts share one transform.
  const scale = targetWidth / 64;
  const phase = Math.max(0, Math.min(3, Math.floor(walkFrame)));
  const walking = walkFrame > 0;
  const step = walking ? [0, 1, 0, -1][phase] : 0;
  const top = footY - 72 * scale;
  const death = Math.max(0, Math.min(1, Number(deathProgress) || 0));
  const fallSide = direction < 0 ? -1 : 1;

  ctx.save();
  ctx.translate(centerX + fallSide * targetWidth * .15 * death, footY);
  ctx.rotate(fallSide * death * Math.PI * .43);
  ctx.scale(scale * (direction < 0 ? -1 : 1), scale * (1 - death * .18));
  ctx.translate(0, -72);
  ctx.globalAlpha = 1 - death * .14;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Soft ground shadow.
  ctx.fillStyle = "rgba(20,45,20,0.24)";
  ctx.beginPath(); ctx.ellipse(0, 68, 18, 5, 0, 0, Math.PI * 2); ctx.fill();

  // Legs and boots: alternate only while moving.
  const legSwing = step * 3.2;
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#211b20";
  ctx.fillStyle = "#41404b";
  ctx.beginPath();
  ctx.roundRect(-10 + legSwing, 48, 9, 15, 3); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(2 - legSwing, 48, 9, 15, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#29242b";
  ctx.beginPath(); ctx.roundRect(-12 + legSwing, 59, 14, 7, 3); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(0 - legSwing, 59, 14, 7, 3); ctx.fill(); ctx.stroke();

  // Compact body and scarf.
  ctx.fillStyle = "#454653";
  ctx.beginPath(); ctx.roundRect(-14, 31, 28, 23, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#d7d7df";
  ctx.beginPath(); ctx.roundRect(-15, 34, 9, 13, 4); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(6, 34, 9, 13, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e34850";
  ctx.beginPath(); ctx.moveTo(-15, 29); ctx.quadraticCurveTo(0, 34, 15, 28);
  ctx.lineTo(12, 37); ctx.quadraticCurveTo(0, 41, -12, 36); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#f0bd55";
  ctx.beginPath(); ctx.roundRect(-5, 45, 10, 8, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#5b3829";
  ctx.fillRect(-2, 47, 4, 4);

  // Simple round head and hair silhouette.
  ctx.fillStyle = "#ffd4ad";
  ctx.beginPath(); ctx.ellipse(0, 20, 17, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#4a302f";
  ctx.beginPath();
  ctx.moveTo(-17, 17); ctx.lineTo(-19, 7); ctx.lineTo(-12, 5);
  ctx.lineTo(-14, -1); ctx.lineTo(-4, 2); ctx.lineTo(2, -3);
  ctx.lineTo(7, 2); ctx.lineTo(15, 0); ctx.lineTo(19, 10);
  ctx.lineTo(15, 18); ctx.lineTo(9, 12); ctx.lineTo(2, 17);
  ctx.lineTo(-5, 12); ctx.lineTo(-12, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#2c2024";
  ctx.beginPath(); ctx.ellipse(-6, 21, 2.4, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(6, 21, 2.4, 4, 0, 0, Math.PI * 2); ctx.fill();

  // Hand/weapon held at a stable local anchor; weapon and hero mirror together.
  const selectedWeaponArt = mythicWeapon ? getMythicWeaponArt(mythicWeapon) : getFlatWeaponArt(weapon);
  if (selectedWeaponArt && selectedWeaponArt.width > 0 && selectedWeaponArt.height > 0) {
    const weaponSize = mythicWeapon === "mythic_bow" ? { x: 19, y: 29, w: 76, h: 45 }
      : mythicWeapon === "mythic_sword" ? { x: 5, y: 2, w: 79, h: 105 }
      : mythicWeapon === "mythic_staff" ? { x: 7, y: 0, w: 75, h: 112 }
      : weapon === "bow" ? { x: 12, y: 19, w: 61.2, h: 88.4 }
      : weapon === "sword" ? { x: 9, y: 13, w: 81.6, h: 88.4 }
      : { x: 10, y: 12, w: 74.8, h: 95.2 };
    if (weapon === "bow" && !mythicWeapon) {
      ctx.drawImage(getTransparentBowArt(selectedWeaponArt), weaponSize.x - weaponSize.w * 0.1, weaponSize.y - weaponSize.h * 0.1, weaponSize.w * 1.2, weaponSize.h * 1.2);
    } else {
      ctx.drawImage(selectedWeaponArt, weaponSize.x - weaponSize.w * 0.1, weaponSize.y - weaponSize.h * 0.1, weaponSize.w * 1.2, weaponSize.h * 1.2);
    }
  }
  ctx.fillStyle = "#49352e";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(14, 38 + step * 1.2, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  ctx.restore();
  return { top, height: 72 * scale, width: 64 * scale };
}

function drawHeroReference(ctx, centerX, footY, targetWidth, walkFrame = 0, weapon = "staff", direction = 1, attackPose = null, deathProgress = 0, mythicWeapon = null) {
  // The supplied hooded mascot is the shared player model for local and remote players.
  if (!heroWalkAtlas.complete || !heroWalkAtlas.naturalWidth) {
    return drawHeroFallback(ctx, centerX, footY, targetWidth, walkFrame, weapon, direction, deathProgress, mythicWeapon);
  }

  const moving = walkFrame > 0;
  const phase = moving
    ? ((walkFrame % HERO_WALK_FRAME_COUNT) + HERO_WALK_FRAME_COUNT) % HERO_WALK_FRAME_COUNT
    : 0;
  const frame = moving ? Math.floor(phase) : 0;
  const drawWidth = targetWidth * 1.08;
  const drawHeight = drawWidth * (HERO_FRAME_HEIGHT / HERO_FRAME_WIDTH);
  const death = Math.max(0, Math.min(1, Number(deathProgress) || 0));
  const fallSide = direction < 0 ? -1 : 1;

  // A full rise-and-land hop repeats once per four-frame walk cycle.
  const hop = moving ? Math.sin((phase / HERO_WALK_FRAME_COUNT) * Math.PI) : 0;
  const hopLift = hop * drawHeight * 0.19;
  const top = footY - drawHeight - hopLift;

  ctx.save();
  ctx.globalAlpha = 1 - hop * 0.22;
  ctx.fillStyle = "rgba(20,45,20,0.24)";
  ctx.beginPath();
  ctx.ellipse(
    centerX,
    footY - 1,
    drawWidth * (0.28 - hop * 0.055 + death * .22),
    drawWidth * (0.075 - hop * 0.012 + death * .025),
    0, 0, Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(centerX + fallSide * drawWidth * .15 * death, footY);
  ctx.rotate(fallSide * death * Math.PI * .43);
  ctx.scale(direction < 0 ? -1 : 1, 1 - death * .18);
  ctx.translate(0, -drawHeight);
  ctx.globalAlpha = 1 - death * .14;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(
    heroWalkAtlas,
    frame * HERO_FRAME_WIDTH, 0, HERO_FRAME_WIDTH, HERO_FRAME_HEIGHT,
    -drawWidth / 2, 0, drawWidth, drawHeight
  );

  // A short attack pose moves the arm and held weapon together.
  const attackDuration = weapon === "sword" ? 260 : weapon === "staff" ? 390 : 310;
  const attackAge = attackPose ? Date.now() - attackPose.born : Infinity;
  const attacking = !!attackPose && attackPose.weapon === weapon && attackAge >= 0 && attackAge < attackDuration;
  const attackT = attacking ? Math.max(0, Math.min(1, attackAge / attackDuration)) : 0;
  const attackPulse = attacking ? Math.sin(Math.PI * attackT) : 0;
  const localAim = attackPose ? Math.atan2(Math.sin(attackPose.angle), Math.max(.22, Math.abs(Math.cos(attackPose.angle)))) : 0;

  // Add a short sleeve/arm that reaches the weapon grip, so the weapon reads
  // as held by the mascot rather than floating beside it.
  const gripX = drawWidth * (0.245 + (attacking && weapon === "sword" ? attackPulse * .035 : 0));
  const gripY = drawHeight * (0.705 + (attacking && weapon === "sword" ? Math.sin(attackT * Math.PI * 2) * .055 : 0) - (attacking && weapon === "bow" ? attackPulse * .025 : 0));
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#062f3a";
  ctx.lineWidth = Math.max(3, drawWidth * 0.105);
  ctx.beginPath();
  ctx.moveTo(drawWidth * 0.055, drawHeight * 0.575);
  ctx.lineTo(gripX, gripY);
  ctx.stroke();

  const held = mythicWeapon ? getMythicWeaponArt(mythicWeapon) : getFlatWeaponArt(weapon);
  if (held && held.width > 0 && held.height > 0) {
    const layouts = {
      sword: { w: drawWidth * 1.02, h: drawHeight * 1.428, anchorY: 0.84, angle: -0.10 },
      staff: { w: drawWidth * 0.7752, h: drawHeight * 1.6728, anchorY: 0.88, angle: -0.035 },
      bow: { w: drawWidth * 0.816, h: drawHeight * 1.224, anchorY: 0.52, angle: 0.08 },
      mythic_bow: { w: drawWidth * 1.02, h: drawHeight * 0.68, anchorY: 0.6, angle: 0.04 },
      mythic_sword: { w: drawWidth * 1.02, h: drawHeight * 1.52, anchorY: 0.83, angle: -0.08 },
      mythic_staff: { w: drawWidth * 0.88, h: drawHeight * 1.68, anchorY: 0.88, angle: -0.02 }
    };
    const layout = layouts[mythicWeapon] || layouts[weapon] || layouts.staff;
    const image = held;
    const sway = moving ? Math.sin(phase * Math.PI / 2) * 0.055 : 0;
    const actionTilt = attacking
      ? (weapon === "sword" ? (-0.58 + attackT * 1.05) : weapon === "staff" ? -0.2 * attackPulse : 0.16 * attackPulse)
      : 0;
    const aimTilt = attacking ? localAim * (weapon === "sword" ? .34 : .2) : 0;
    ctx.save();
    ctx.translate(gripX, gripY);
    ctx.rotate(layout.angle + sway + actionTilt + aimTilt);
    ctx.drawImage(
      image,
      -layout.w * 0.47,
      -layout.h * layout.anchorY,
      layout.w,
      layout.h
    );
    ctx.restore();

    // Staff cast pulse and bowstring draw are visible on the character.
    if (attacking && weapon === "staff" && !mythicWeapon) {
      // A tired old wand leaks a muted, rune-like pulse instead of a pristine neon ring.
      const gx = gripX + drawWidth * .16, gy = gripY - drawHeight * .2;
      ctx.save();
      ctx.globalAlpha = attackPulse * .9;
      ctx.strokeStyle = "#80b9a1"; ctx.lineWidth = 1.5;
      ctx.shadowColor = "#659e87"; ctx.shadowBlur = 8;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(gx, gy, drawWidth * (.12 + attackPulse * .08), -.35, Math.PI * 1.6); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#d4d0a0";
      ctx.fillRect(gx - 4, gy - 2, 3, 3);
      ctx.fillRect(gx + 4, gy - 5, 2, 2);
      ctx.fillStyle = "#91c5ad";
      ctx.fillRect(gx + 1, gy + 4, 3, 2);
      ctx.restore();
    } else if (attacking && weapon === "bow" && !mythicWeapon) {
      // Frayed flax string: a taut center strand with two loose thread ends.
      ctx.save();
      ctx.globalAlpha = .65 + attackPulse * .3;
      ctx.strokeStyle = "#b7a18a"; ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(gripX - drawWidth * .025, gripY - drawHeight * .18);
      ctx.quadraticCurveTo(gripX + drawWidth * (.08 + attackPulse * .1), gripY, gripX - drawWidth * .025, gripY + drawHeight * .16);
      ctx.stroke();
      ctx.strokeStyle = "#d0bda0"; ctx.lineWidth = .8;
      ctx.beginPath();
      ctx.moveTo(gripX - drawWidth * .02, gripY - drawHeight * .16);
      ctx.lineTo(gripX - drawWidth * .11, gripY - drawHeight * .2);
      ctx.moveTo(gripX - drawWidth * .02, gripY + drawHeight * .13);
      ctx.lineTo(gripX - drawWidth * .12, gripY + drawHeight * .19);
      ctx.stroke();
      ctx.restore();
    }

    // Small matching mitten over the grip hides the joint and visually joins
    // the hand to the weapon handle.
    ctx.fillStyle = "#073b46";
    ctx.strokeStyle = "#061c23";
    ctx.lineWidth = Math.max(1.2, drawWidth * 0.025);
    ctx.beginPath();
    ctx.arc(gripX, gripY, drawWidth * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  // Close the outer character transform as well as the arm transform above.
  // Without this second restore, the canvas save stack and coordinate system
  // drift once per rendered player per frame, displacing nameplates and HP bars.
  ctx.restore();

  return { top, height: drawHeight, width: drawWidth };
}

// Cache-bust the artwork URLs so mobile browsers don't keep an older failed image response.
const $ = id => document.getElementById(id);
let state = null, me = null, keys = {}, lastAttack = 0, attackRequestPending = false;
let stickVec = { x: 0, y: 0 };
const attackEffects = [];
const explosionEffects = [];
const damageTexts = [];
const mythicSkillEffects = [];
let mythicMapFlashBorn = 0;
const remoteAttackPoses = new Map();
let heroAttackPose = null, bossArrivalEffect = null;
let cameraFocus = null, bossAnnouncementUntil = 0, chestEffect = null, chestResetSent = false, defeatShown = false;
let localDeathAnimationStartedAt = 0, deathScreenTimer = null;
let betaUnlimited = false, runLoot = [], chestLootPopup = null, pendingChestLootLines = [];
const terrain = Array.from({ length: 260 }, (_, i) => {
  const seed = (i * 9301 + 49297) % 233280;
  const rand = n => ((seed * (n + 17) * 16807) % 2147483647) / 2147483647;
  return { x: 18 + rand(1) * 1760, y: 18 + rand(2) * 1160, size: 2 + rand(3) * 4, turn: rand(4) * Math.PI * 2 };
});
// Deterministic, independently distributed world-space details.
// Separate hash channels prevent the old diagonal-looking correlation between X and Y.
const decorRandom = (index, channel) => {
  let value = Math.imul(index + 1, 0x45d9f3b) ^ Math.imul(channel + 11, 0x27d4eb2d);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
};
const fieldDecorations = Array.from({ length: 860 }, (_, i) => {
  const roll = decorRandom(i, 1);
  const type = roll < .36 ? "grass"
    : roll < .52 ? "stone"
    : roll < .64 ? "flower"
    : roll < .78 ? "bush"
    : roll < .96 ? "mushroom" : "rune";
  return {
    x: 18 + decorRandom(i, 2) * 1764,
    y: 18 + decorRandom(i, 3) * 1164,
    type,
    size: 3 + decorRandom(i, 4) * (type === "bush" ? 12 : 7),
    tint: Math.floor(decorRandom(i, 5) * 4),
    turn: decorRandom(i, 6) * Math.PI * 2
  };
});
const forestWisps = Array.from({ length: 22 }, (_, i) => ({
  x: 50 + ((i * 317 + 113) % 1700),
  y: 40 + ((i * 191 + 67) % 1120),
  radius: 42 + (i % 4) * 16,
  phase: i * .73
}));
const FOREST_TREES = [[250,220,34],[500,350,38],[1500,260,40],[1400,900,38],[300,950,42],[700,160,34],[1100,220,38],[1650,600,42],[650,1030,38],[1150,980,40],[1600,1050,36],[200,600,38],[1450,480,34],[430,730,36]].map(([x,y,r]) => ({x,y,r}));
const BOSS_ARENA = Object.freeze({ x: 900, y: 300 });
const RUINS_PILLARS = [[220,220,27],[560,220,27],[1240,220,27],[1580,220,27],[220,980,27],[560,980,27],[1240,980,27],[1580,980,27],[350,600,27],[1450,600,27]].map(([x,y,r]) => ({x,y,r}));
const RUINS_WALLS = [[680,390,390,34],[680,780,390,34],[350,430,34,170],[1415,430,34,170],[850,170,34,120],[920,910,34,120]].map(([x,y,w,h]) => ({x,y,w,h}));
const canvas = $("arena"), ctx = canvas.getContext("2d");
const mapCanvas = $("minimap"), mapCtx = mapCanvas.getContext("2d");
const renderPositions = new Map();
const LOCAL_MOVE_SPEED = 165;       // measured, deliberate movement (world units per second)
const LOCAL_MOVE_SEND_MS = 50;      // 20 position updates per second
let localPrediction = null;
let localWalkDistance = 0;
let lastMovePacketAt = 0;
let wasMovingInput = false;

function predictedBlockedAt(map, x, y, radius = 18) {
  if (map === "ruins") {
    for (const p of RUINS_PILLARS) {
      if (Math.hypot(x - p.x, y - p.y) < radius + p.r) return true;
    }
    for (const wall of RUINS_WALLS) {
      const nearX = Math.max(wall.x, Math.min(x, wall.x + wall.w));
      const nearY = Math.max(wall.y, Math.min(y, wall.y + wall.h));
      if (Math.hypot(x - nearX, y - nearY) < radius) return true;
    }
  }
  return false;
}

function advanceLocalPrediction(map, dx, dy) {
  if (!localPrediction) return 0;
  const oldX = localPrediction.x, oldY = localPrediction.y;
  const radius = 18;
  const nextX = Math.max(radius, Math.min(1800 - radius, oldX + dx));
  const nextY = Math.max(radius, Math.min(1200 - radius, oldY + dy));

  // Match server moveWithCollision: resolve horizontal, then vertical.
  if (!predictedBlockedAt(map, nextX, localPrediction.y, radius)) localPrediction.x = nextX;
  if (!predictedBlockedAt(map, localPrediction.x, nextY, radius)) localPrediction.y = nextY;
  return Math.hypot(localPrediction.x - oldX, localPrediction.y - oldY);
}

let lastMoveAck = "waiting";
let lastMoveAckAt = 0;
let lastMoveServerPosition = null;
function sendLocalMove(force = false, inputX = 0, inputY = 0) {
  if (!socket.connected) { lastMoveAck = "socket-disconnected"; return; }
  const now = performance.now();
  if (!force && now - lastMovePacketAt < LOCAL_MOVE_SEND_MS) return;
  lastMovePacketAt = now;
  const length = Math.hypot(inputX, inputY);
  if (length > 1) { inputX /= length; inputY /= length; }
  const payload = force ? { x: 0, y: 0 } : { x: inputX, y: inputY };
  socket.emit("moveInput", payload, response => {
    lastMoveAckAt = performance.now();
    lastMoveAck = response?.ok ? (response.moved ? "moved" : "received-no-move") : (response?.reason || "rejected");
    if (response?.ok && Number.isFinite(response.x) && Number.isFinite(response.y)) {
      lastMoveServerPosition = { x: response.x, y: response.y };
      if (localPrediction && Math.hypot(response.x - localPrediction.x, response.y - localPrediction.y) > 120) {
        localPrediction = { x: response.x, y: response.y };
      }
    }
    updateMovementDiagnostics();
  });
  updateMovementDiagnostics();
}

let cameraState = { x: 0, y: 0, w: 0, h: 0 };
let frameDelta = 16;
let canvasDpr = 1;
let worldFrameCounter = 0;
function smoothEntity(kind, entity) {
  const key = kind + ":" + entity.id;
  let point = renderPositions.get(key);
  if (!point) { point = { x: entity.x, y: entity.y, moving: false, facing: 1, walkDistance: 0 }; renderPositions.set(key, point); return point; }
  const dx = entity.x - point.x, dy = entity.y - point.y;
  point.moving = Math.hypot(dx, dy) > 0.12;
  if (Math.abs(dx) > 0.12) point.facing = dx > 0 ? -1 : 1;
  const blend = 1 - Math.exp(-14 * Math.min(40, frameDelta) / 1000);
  const oldX = point.x, oldY = point.y;
  point.x += dx * blend; point.y += dy * blend;
  const travelled = Math.hypot(point.x - oldX, point.y - oldY);
  point.walkDistance = (point.walkDistance || 0) + travelled;
  point.moving = travelled > 0.015;
  return point;
}

function setAuthMode(mode) {
  const registering = mode === "register";
  $("authTitle").textContent = registering ? "회원가입" : "계정 로그인";
  $("confirmPasswordWrap").hidden = !registering;
  $("register").textContent = registering ? "가입 완료" : "회원가입";
  $("login").textContent = registering ? "로그인으로 돌아가기" : "로그인";
  $("authMsg").textContent = "";
}
let authMode = "login";
async function startAccountSession() {
  if (!authToken) {
    $("homeScreen").hidden = true;
    $("bottomNav").hidden = true;
    $("lobby").hidden = false;
    $("authPanel").hidden = false;
    $("retryGuest").hidden = true;
    setAuthMode("login");
    $("lobbyMsg").textContent = "게임을 시작하려면 계정으로 로그인하거나 회원가입해 주세요.";
    return;
  }
  $("lobby").hidden = true;
  $("authPanel").hidden = true;
  $("roomActions").hidden = true;
  $("homeScreen").hidden = false;
  $("bottomNav").hidden = false;
  socket.auth = { token: authToken };
  if (!socket.connected) socket.connect();
  loadPersistentInventory();
}
async function submitAccountAuth(mode) {
  if (mode === "register" && authMode !== "register") {
    authMode = "register";
    setAuthMode("register");
    $("confirmPassword").focus();
    return;
  }
  if (mode === "login" && authMode === "register") {
    authMode = "login";
    setAuthMode("login");
    return;
  }
  const username = $("username").value.trim();
  const password = $("password").value;
  const message = $("authMsg");
  if (!username || !password) { message.textContent = "아이디와 비밀번호를 입력해 주세요."; return; }
  if (mode === "register" && password !== $("confirmPassword").value) {
    message.textContent = "비밀번호가 서로 일치하지 않아요.";
    $("confirmPassword").focus();
    return;
  }
  const buttons = [$("login"), $("register")];
  buttons.forEach(button => button.disabled = true);
  message.textContent = mode === "login" ? "로그인 중..." : "계정 생성 중...";
  try {
    const response = await fetch("/api/" + mode, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, confirmPassword: $("confirmPassword").value })
    });
    const data = await response.json();
    if (!response.ok || !data.ok || !data.token) throw new Error(data.error || "요청을 처리하지 못했어요.");
    authToken = data.token;
    localStorage.setItem("starlightToken", authToken);
    $("homeUsername").textContent = data.username || username;
    message.textContent = "연결 중...";
    authMode = "login";
    await startAccountSession();
  } catch (error) {
    message.textContent = error.message || "로그인에 실패했어요.";
  } finally {
    buttons.forEach(button => button.disabled = false);
  }
}
$("login").onclick = () => submitAccountAuth("login");
$("register").onclick = () => submitAccountAuth("register");
$("password").addEventListener("keydown", event => { if (event.key === "Enter") submitAccountAuth(authMode === "register" ? "register" : "login"); });
$("confirmPassword").addEventListener("keydown", event => { if (event.key === "Enter") submitAccountAuth("register"); });
$("create").onclick = () => {};
$("join").onclick = () => {};
$("create").onclick = () => {};
$("join").onclick = () => {};
async function performLogout() {
  if (!window.confirm("로그아웃할까요? 저장된 계정과 게임 데이터는 그대로 유지됩니다.")) return;
  if (!window.confirm("한 번 더 확인해 주세요. 지금 로그아웃하시겠습니까?")) return;
  const token = authToken;
  // Revoke the server session first; local logout still completes if the network is unavailable.
  try {
    if (token) await fetch("/api/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token })
    });
  } catch (_) {}
  authToken = "";
  localStorage.removeItem("starlightToken");
  socket.disconnect();
  state = null;
  me = null;
  localPrediction = null;
  renderPositions.clear();
  $("homeScreen").hidden = true;
  $("bottomNav").hidden = true;
  $("lobby").hidden = false;
  $("roomActions").hidden = true;
  $("authPanel").hidden = false;
  $("retryGuest").hidden = true;
  $("lobbyMsg").textContent = "로그아웃했어요. 다시 로그인하거나 새 계정을 만들어 주세요.";
  $("authMsg").textContent = "";
  $("username").value = "";
  $("password").value = "";
  $("confirmPassword").value = "";
  authMode = "login";
  setAuthMode("login");
  $("username").focus();
}
$("logout").onclick = performLogout;
const retryGuest = $("retryGuest");
if (retryGuest) retryGuest.onclick = () => { retryGuest.disabled = true; retryGuest.textContent = "연결 중..."; startAccountSession().finally(() => { retryGuest.disabled = false; retryGuest.textContent = "다시 연결"; }); };
socket.on("connect_error", error => {
  const status = $("lobbyMsg");
  if (error.message === "AUTH_REQUIRED") {
    authToken = ""; localStorage.removeItem("starlightToken"); socket.disconnect();
    $("homeScreen").hidden = true; $("bottomNav").hidden = true; $("lobby").hidden = false; $("authPanel").hidden = false; $("retryGuest").hidden = true;
    setAuthMode("login"); $("lobbyMsg").textContent = "로그인이 만료됐어요. 다시 로그인해 주세요.";
  } else if (status) status.textContent = error.message === "DATABASE_UNAVAILABLE" ? "저장 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요." : "서버 연결에 실패했어요. 다시 연결해 주세요.";
});
startAccountSession();

socket.on("connect", () => $("lobbyMsg").textContent = "서버 연결 완료");
socket.on("bossSpawned", point => {
  cameraFocus = { x: point.x, y: point.y, until: Date.now() + 3000 };
  bossArrivalEffect = { x: point.x, y: point.y, born: Date.now() };
  bossAnnouncementUntil = Date.now() + 3000;
  $("bossAnnouncement").hidden = false;
  $("bossAnnouncement").textContent = "킹 슬라임";
  setTimeout(() => { if (Date.now() >= bossAnnouncementUntil) $("bossAnnouncement").hidden = true; }, 3100);
});
socket.on("bossDefeated", point => {
  chestEffect = { x: point.x, y: point.y, born: Date.now() };
  chestLootPopup = pendingChestLootLines.length
    ? { lines: pendingChestLootLines.slice(), born: Date.now() }
    : null;
  pendingChestLootLines = [];
  chestResetSent = false;
});
socket.on("bossChestReward",reward=>{
  if(!reward||!["sword","staff","bow"].includes(reward.weapon))return;
  persistentWeaponProgress=reward.weaponProgress||persistentWeaponProgress;
  if(Number.isFinite(Number(reward.gemBalance))) $("homeGems").textContent=betaUnlimited?"∞":Number(reward.gemBalance).toLocaleString("ko-KR");
  const materialNames={sword:"검 강화 재료",staff:"마법 지팡이 강화 재료",bow:"활 강화 재료"};
  const lootRows=[
    {label:"골드",amount:Number(reward.gold)||0},
    {label:"보석",amount:Number(reward.gems)||0},
    {label:materialNames[reward.weapon],amount:Number(reward.materials)||0}
  ];
  if(reward.slimeRuneDrop) lootRows.push({label:"점액 룬",amount:1});
  pendingChestLootLines=lootRows.filter(item=>item.label&&item.amount>0).map(item=>"+"+item.label+" "+item.amount);
  for(const item of lootRows) if(item.label&&item.amount>0) runLoot.push(item);
  if(reward.slimeRuneDrop) loadPersistentInventory();
  const rewardForUpgrade={...reward};
  // Let the short chest-top reward labels finish before opening the upgrade choices.
  setTimeout(()=>{if(state&&!defeatShown)openWeaponUpgradeModal(rewardForUpgrade);},2550);
});

socket.on("monsterDiscovered", payload => {
  const keys = Array.isArray(payload?.monsterCodex) ? payload.monsterCodex : [payload?.key];
  for (const key of keys) if (["slime","king-slime"].includes(key)) discoveredMonsterKeys.add(key);
  if (activeMainView === "codex") renderCodex();
});

socket.on("playerAttack", shot => {
  if (!shot || !shot.playerId || shot.playerId === me ||
      !Number.isFinite(shot.x) || !Number.isFinite(shot.y) ||
      !Number.isFinite(shot.targetX) || !Number.isFinite(shot.targetY)) return;
  const born = Date.now();
  const angle = Number.isFinite(shot.angle) ? shot.angle : Math.atan2(shot.targetY - shot.y, shot.targetX - shot.x);
  const weapon = ["sword", "staff", "bow"].includes(shot.weapon) ? shot.weapon : "staff";
  remoteAttackPoses.set(shot.playerId, { weapon, born, angle, mythicWeapon:shot.mythicWeapon||null });
  attackEffects.push({ x: shot.x, y: shot.y, tx: shot.targetX, ty: shot.targetY, born, angle, weapon, mythicWeapon:shot.mythicWeapon||null, playerId: shot.playerId, transcended: !!shot.transcended, projectileSpeed: shot.projectileSpeed || 1 });
});

socket.on("staffExplosion", impact => {
  if (!impact || !Number.isFinite(impact.x) || !Number.isFinite(impact.y)) return;
  const mythicWeapon=impact.mythicWeapon||null;
  explosionEffects.push({ x: impact.x, y: impact.y, radius: impact.radius || 55, born: Date.now(), transcended: !!impact.transcended, mythicWeapon });
});
socket.on("mythicSkillEffect", effect => {
  if (!effect || !effect.kind) return;
  mythicSkillEffects.push({...effect,born:Date.now()});
  // Only the unlocked, transcended divine staff's active heal/revive skill
  // carries this marker; ordinary attacks and passive healing stay unflashed.
  if(effect.mythicWeapon==="mythic_staff" && ["heal","revive"].includes(effect.kind)){
    mythicMapFlashBorn=Date.now();
  }
});
socket.on("playerRevived", result => {
  if (!result || result.playerId !== me) return;
  localDeathAnimationStartedAt = 0;
  if (deathScreenTimer) clearTimeout(deathScreenTimer);
  deathScreenTimer = null;
  defeatShown = false;
  $("defeatOverlay").hidden = true;
  $("mythicSkillFeedback").textContent = "신의 가호로 부활했어!";
  $("mythicSkillFeedback").hidden = false;
});
socket.on("damageNumber", hit => {
  if (!hit || !Number.isFinite(hit.x) || !Number.isFinite(hit.y)) return;
  damageTexts.push({ x: hit.x, y: hit.y, damage: Number(hit.damage) || 0, born: Date.now() });
});
socket.on("connect_error", error => {
  $("lobbyMsg").textContent = error.message === "DATABASE_UNAVAILABLE" ? "저장 서버가 연결되지 않았어요. Render 데이터베이스 설정이 필요해요." : "로그인 연결 실패. 다시 로그인해 주세요.";
  if (error.message === "AUTH_REQUIRED" || error.message === "AUTH_FAILED") {
    localStorage.removeItem("starlightToken"); authToken = "";
    $("homeScreen").hidden = true; $("bottomNav").hidden = true; $("lobby").hidden = false;
    const status = $("lobbyMsg"); if (status) status.textContent = "접속 정보가 만료되어 새 접속 정보를 만들고 있어요...";
    startAccountSession();
  }
});
$("startGame").onclick = () => startRoomWithTransition($("waitingMsg"));

function result(r) {
  if (!r.ok) { $("lobbyMsg").textContent = r.error; return; }
  defeatShown = false;
  localDeathAnimationStartedAt = 0;
  if (deathScreenTimer) clearTimeout(deathScreenTimer);
  deathScreenTimer = null;
  $("defeatOverlay").hidden = true;
  me = r.playerId;
  currentRoomMode = r.mode || "coop";
  if (r.player?.weapon) currentWeapon = r.player.weapon;
  $("lobby").hidden = true;
  $("homeScreen").hidden = true;
  $("modeSelect").hidden = true;
  $("mapVoteScreen").hidden = true;
  $("game").hidden = true;
  $("waitingRoom").hidden = currentRoomMode === "solo";
  $("waitingCode").textContent = r.code || "------";
  $("bottomNav").hidden = true;
  activeMainView = currentRoomMode === "solo" ? "game" : "waiting";
  if (currentRoomMode === "solo") startRoomWithTransition($("lobbyMsg"));
}

socket.on("playerDefeated", result => {
  if (!state) state = { started: true, players: [], enemies: [], map: result?.map || "forest", runElapsedSeconds: result?.elapsedSeconds || 0 };
  const local = state.players?.find(p => p.id === me);
  if (local) { local.hp = 0; local.defeated = true; local.defeatedAt = local.defeatedAt || Number(result?.defeatedAt) || Date.now(); }
  if (result) {
    state.map = result.map || state.map;
    state.runElapsedSeconds = result.elapsedSeconds || state.runElapsedSeconds || 0;
    if (local) {
      local.coins = result.coins ?? local.coins;
      local.weapon = result.weapon || local.weapon;
      local.ownedWeapons = result.ownedWeapons || local.ownedWeapons;
    }
  }
  beginDeathSequence(local?.defeatedAt || result?.defeatedAt);
});
socket.on("state", s => {
  const wasStarted = Boolean(state?.started);
  if(s.started&&!wasStarted){
    runLoot=[];
    pendingChestLootLines=[];
    chestLootPopup=null;
  }
  state = s;
  const localPlayer = s.players.find(p => p.id === me);
  if (Array.isArray(localPlayer?.monsterCodex)) {
    for (const key of localPlayer.monsterCodex) if (["slime","king-slime"].includes(key)) discoveredMonsterKeys.add(key);
    if (activeMainView === "codex") renderCodex();
  }
  betaUnlimited=Boolean(localPlayer?.betaUnlimited);
  if(localPlayer?.weaponProgress)persistentWeaponProgress=localPlayer.weaponProgress;
  if(localPlayer && Number.isFinite(Number(localPlayer.gems))) $("homeGems").textContent=betaUnlimited?"∞":Number(localPlayer.gems).toLocaleString("ko-KR");
  if (localPlayer) {
    if (!localPrediction) {
      localPrediction = { x: localPlayer.x, y: localPlayer.y };
    } else {
      // Ignore normal packet lag, including the stale state that can arrive just after release.
      // Only reconcile a large divergence caused by a collision mismatch or server relocation.
      const error = Math.hypot(localPlayer.x - localPrediction.x, localPlayer.y - localPrediction.y);
      if (error > 96) {
        localPrediction.x = localPlayer.x;
        localPrediction.y = localPlayer.y;
      }
    }
  }
  if (localPlayer && (localPlayer.defeated === true || Number(localPlayer.hp) <= 0) && !defeatShown) {
    beginDeathSequence(localPlayer.defeatedAt);
  }
  if (!s.started) document.body.classList.remove("in-game");
  renderHud();
  updateBossHud();
  renderRunLoadout();
  renderGameMenu();
  if (activeMainView === "lobby" || activeMainView === "waiting" || activeMainView === "mapVote" || activeMainView === "game") {
    if (s.started && !wasStarted) {
      if (!irisTransitionBusy) playStartTransition(showGameScreen);
    } else if (s.started && !irisTransitionBusy) {
      showGameScreen();
    } else if (s.mode === "solo") {
      activeMainView = "game"; $("lobby").hidden = true; $("mapVoteScreen").hidden = true; $("waitingRoom").hidden = true; $("game").hidden = true; $("bottomNav").hidden = true;
    } else if (activeMainView === "mapVote") {
      $("lobby").hidden = true; $("mapVoteScreen").hidden = false; $("waitingRoom").hidden = true; $("game").hidden = true; $("bottomNav").hidden = true;
    } else {
      activeMainView = "waiting"; $("lobby").hidden = true; $("waitingRoom").hidden = false; $("mapVoteScreen").hidden = true; $("game").hidden = true; $("bottomNav").hidden = true;
    }
  }
});

let irisTransitionBusy = false;
function showGameScreen() {
  document.body.classList.add("in-game");
  activeMainView = "game";
  $("lobby").hidden = true; $("mapVoteScreen").hidden = true; $("waitingRoom").hidden = true;
  $("game").hidden = false; $("bottomNav").hidden = true;
}
function startRoomWithTransition(errorTarget) {
  if (irisTransitionBusy) return;
  let resolveStart;
  const startPromise = new Promise(resolve => { resolveStart = resolve; });
  // Send the start request immediately; the iris closes at the same time.
  socket.emit("startRoom", response => resolveStart(response || { ok: false, error: "게임을 시작하지 못했어요." }));
  playStartTransition(async () => {
    const response = await startPromise;
    if (response.ok) showGameScreen();
    else if (errorTarget) errorTarget.textContent = response.error || "게임을 시작하지 못했어요.";
  });
}
function playStartTransition(onCovered) {
  const overlay = $("startTransition");
  if (!overlay || irisTransitionBusy) return;
  irisTransitionBusy = true;
  overlay.classList.remove("play", "closing", "opening");
  overlay.onanimationend = async event => {
    if (event.animationName === "irisClose") {
      try { if (onCovered) await onCovered(); }
      finally {
        overlay.classList.remove("closing");
        overlay.classList.add("opening");
        void overlay.offsetWidth;
      }
    } else if (event.animationName === "irisOpen") {
      overlay.classList.remove("opening");
      overlay.onanimationend = null;
      irisTransitionBusy = false;
    }
  };
  void overlay.offsetWidth;
  overlay.classList.add("closing");
}

function beginDeathSequence(serverStartedAt = 0) {
  const timestamp = Number(serverStartedAt) || Date.now();
  if (!localDeathAnimationStartedAt) localDeathAnimationStartedAt = timestamp;
  stickVec = { x: 0, y: 0 };
  keys = {};
  movingNow = false;
  if (deathScreenTimer) return;
  const elapsed = Math.max(0, Date.now() - localDeathAnimationStartedAt);
  deathScreenTimer = setTimeout(() => {
    deathScreenTimer = null;
    showDefeatScreen();
  }, Math.max(140, 900 - elapsed));
}

function showDefeatScreen() {
  if (defeatShown || !state) return;
  const resultTitle = $("defeatOverlay")?.querySelector("h1, .result-title, [data-result-title]");
  if (resultTitle) resultTitle.textContent = "결산";
  const resultBanner = $("defeatOverlay")?.querySelector(".defeatBanner");
  if (resultBanner) resultBanner.textContent = "결산";
  defeatShown = true;
  const elapsed = Math.max(0, state.runElapsedSeconds || state.elapsedSeconds || 0);
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");
  const mePlayer = state.players.find(p => p.id === me);
  setRarityTheme($("defeatOverlay").querySelector(".defeatResult"),weaponRarityForKey(mePlayer?.weapon));
  $("defeatTime").textContent = minutes + ":" + seconds;
  $("defeatTimeStat").textContent = minutes + ":" + seconds;
  const mapId = state.map === "ruins" ? "ruins" : "forest";
  $("defeatOverlay").dataset.map = mapId;
  const resultHeading = $("defeatOverlay").querySelector("h1, .result-title, [data-result-title]");
  if (resultHeading) resultHeading.textContent = "결산";
  $("defeatMap").textContent = mapId === "ruins" ? "고대 유적" : "숲";
  $("defeatGold").textContent = (mePlayer?.betaUnlimited || betaUnlimited) ? "∞" : Number(mePlayer?.coins || 0).toLocaleString("ko-KR");
  const weaponNames = { sword:"닳은 검", staff:"낡은 마법 지팡이", bow:"부서진 활", mythic_bow:"신의 은총", mythic_sword:"신의 심판", mythic_staff:"신의 가호" };
  const ownedWeapons = Array.isArray(mePlayer?.ownedWeapons) ? mePlayer.ownedWeapons : [];
  const weapons = [...new Set(ownedWeapons)].filter(key => weaponNames[key]);
  const equippedWeaponKey = mePlayer?.mythicWeapon || mePlayer?.weapon;
  const currentWeapon = equippedWeaponKey && weaponNames[equippedWeaponKey] ? equippedWeaponKey : null;
  $("defeatWeapons").innerHTML = [
    '<div class="defeatWeaponGroup"><span>이번 판 사용 무기</span><b>' + (currentWeapon ? weaponNames[currentWeapon] : "정보 없음") + '</b></div>',
    '<div class="defeatWeaponGroup"><span>보유 무기</span><b>' + (weapons.length ? weapons.map(key => weaponNames[key]).join(" · ") : "없음") + '</b></div>'
  ].join("");
  const lootTotals=new Map();
  for(const item of runLoot) lootTotals.set(item.label,(lootTotals.get(item.label)||0)+(Number(item.amount)||0));
  $("defeatLoot").innerHTML='<h3 class="defeatLootTitle">이번 판 획득 보상</h3>'+
    (lootTotals.size?[...lootTotals.entries()].map(([label,amount])=>
      '<div class="defeatLootRow"><span>'+esc(label)+'</span><b>+'+Number(amount).toLocaleString("ko-KR")+'</b></div>'
    ).join(""):'<p class="defeatLootEmpty">이번 판에 획득한 보상이 없어.</p>');
  closeGameMenu();
  $("defeatOverlay").hidden = false;
  $("teamHealthHud").hidden = true;
  stickVec = { x: 0, y: 0 };
  keys = {};
}
function returnToHomeAfterRun() {
  if (irisTransitionBusy) return;
  playStartTransition(() => new Promise(resolve => {
    const finish = () => {
      state = null;
      me = null;
      defeatShown = false;
      closeGameMenu();
      $("defeatOverlay").hidden = true;
      $("game").hidden = true;
      $("waitingRoom").hidden = true;
      $("mapVoteScreen").hidden = true;
      document.body.classList.remove("in-game");
      showMainView("home");
      $("lobbyMsg").textContent = "이번 플레이 결과를 저장했어요.";
      resolve();
    };
    if (!socket.connected) { finish(); return; }
    socket.emit("leaveRoom", response => {
      if (!response?.ok) {
        $("defeatConfirm").textContent = "다시 확인";
        $("defeatOverlay").hidden = false;
      } else finish();
    });
  }));
}
$("defeatConfirm").onclick = returnToHomeAfterRun;

function updateBossHud() {
  if (!state || !state.started) return;
  const boss = state.enemies.find(e => e.type === "boss");
  const elapsed = Math.max(0, Number(state.runElapsedSeconds ?? state.elapsedSeconds) || 0);
  const elapsedMinutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const elapsedRemainder = String(elapsed % 60).padStart(2, "0");
  const mePlayer = state.players.find(p => p.id === me);
  const weapon = mePlayer?.weapon || currentWeapon || "staff";
  const weaponNames = { sword: "닳은 검", staff: "낡은 마법 지팡이", bow: "부서진 활" };
  const weaponIcons = { sword: "⚔", staff: "✦", bow: "➶" };

  $("runMapName").textContent = state.map === "ruins" ? "고대 유적" : "잊혀진 숲";
  $("runElapsedText").textContent = elapsedMinutes + ":" + elapsedRemainder;
  $("runClockCaption").textContent = state.bossSpawned ? "BOSS BATTLE" : "SURVIVAL";
  $("runPlayerCount").textContent = state.players.length + " / 5";
  $("runGoldCount").textContent = (mePlayer?.betaUnlimited || betaUnlimited) ? "∞" : (Number(mePlayer?.coins) || 0).toLocaleString("ko-KR");
  if(mePlayer && Number.isFinite(Number(mePlayer.gems))) $("homeGems").textContent=(mePlayer.betaUnlimited||betaUnlimited)?"∞":Number(mePlayer.gems).toLocaleString("ko-KR");
  $("runPlayerName").textContent = mePlayer?.name || "모험가";
  $("runWeaponName").textContent = weaponNames[weapon] || "장착 무기";
  $("runWeaponIcon").textContent = weaponIcons[weapon] || "✦";

  const remaining = Math.max(0, 60 - (state.elapsedSeconds || 0));
  $("survivalTimer").hidden = !!state.bossSpawned;
  $("survivalTimerFill").style.width = ((60 - remaining) / 60 * 100) + "%";
  $("survivalTimerText").textContent = "킹 슬라임 등장까지 " + String(remaining).padStart(2, "0") + "초";
  $("bossHealthPanel").hidden = !state.bossSpawned || !boss;
  if (boss) {
    $("bossHealthText").textContent = boss.hp + " / 50";
    $("bossHealthFill").style.width = Math.max(0, boss.hp / 50 * 100) + "%";
  }

  $("myHealthText").textContent = mePlayer ? mePlayer.hp + " / " + mePlayer.maxHp : "-- / 10";
  $("myHealthFill").style.width = (mePlayer ? Math.max(0, mePlayer.hp / mePlayer.maxHp * 100) : 0) + "%";
  $("teamHealthHud").hidden = state.mode !== "coop" || defeatShown;
  $("teamHealthHud").innerHTML = state.mode === "coop" ? state.players.filter(p => p.id !== me).map(p =>
    '<div class="teamHpRow"><span>' + esc(p.name) + '</span><b>' + p.hp + '/' + p.maxHp + '</b><i><em style="width:' + Math.max(0, p.hp / p.maxHp * 100) + '%"></em></i></div>'
  ).join("") : "";
}
function renderMythicSkillButton() {
  const button=$("mythicSkillButton");
  if(!button)return;
  const player=state?.players?.find(p=>p.id===me);
  const info=MYTHIC_WEAPON_INFO[player?.mythicWeapon];
  button.hidden=!info || !state?.started;
  if(!info)return;
  $("mythicSkillName").textContent=info.skillName;
  $("mythicSkillIcon").textContent=info.icon;
  const progress=player?.weaponProgress?.[info.baseWeapon];
  const unlocked=Number(progress?.level)>=30 && progress?.transcended===true;
  const left=Math.max(0,Number(player?.mythicSkillReadyAt||0)-Date.now());
  const seconds=Math.ceil(left/1000);
  $("mythicSkillState").textContent=!unlocked?"30강·초월":seconds>0?seconds+"초":"E";
  button.disabled=!unlocked || seconds>0 || Number(player?.hp)<=0;
  button.title=unlocked?info.skill:"무기 강화 30레벨과 초월이 필요해요.";
  button.classList.toggle("locked",!unlocked);
  button.classList.toggle("cooling",unlocked&&seconds>0);
}
function useMythicSkill() {
  const player=state?.players?.find(p=>p.id===me);
  const info=MYTHIC_WEAPON_INFO[player?.mythicWeapon];
  if(!state?.started || !info)return;
  const progress=player?.weaponProgress?.[info.baseWeapon];
  if(Number(progress?.level)<30 || progress?.transcended!==true){
    $("mythicSkillFeedback").textContent="강화 30레벨을 달성하고 무기를 초월해야 스킬을 사용할 수 있어요.";
    $("mythicSkillFeedback").hidden=false;
    renderMythicSkillButton();
    return;
  }
  const button=$("mythicSkillButton");
  if(button?.disabled)return;
  if(button)button.disabled=true;
  $("mythicSkillFeedback").textContent="신화 스킬 발동 중...";
  $("mythicSkillFeedback").hidden=false;
  socket.emit("mythicSkill", result => {
    if(!result?.ok){
      $("mythicSkillFeedback").textContent=result?.error||"스킬을 사용할 수 없어요.";
      renderMythicSkillButton();
      return;
    }
    $("mythicSkillFeedback").textContent=result.message||"신화 스킬 발동!";
    renderMythicSkillButton();
  });
}
$("mythicSkillButton").onclick=useMythicSkill;
setInterval(renderMythicSkillButton,250);

function renderHud() {
  if (!state) return;
  $("players").textContent = state.players.length + " / 5";
  $("waitingCount").textContent = state.players.length + " / 5";
  if ($("mapVotePlayers")) $("mapVotePlayers").textContent = "협동 모드 · " + state.players.length + " / 5명";
  if (currentRoomMode === "coop" && $("startAfterVote")) {
    $("startAfterVote").hidden = state.hostId !== me;
    $("startAfterVote").disabled = false;
    $("startAfterVote").textContent = "선택한 맵으로 게임 시작";
  }
  $("waitingPlayers").innerHTML = state.players.map(p =>
    '<div class="waitingPlayer"><span>✦ ' + esc(p.name) + '</span>' +
    (p.id === state.hostId ? '<b class="hostTag">방장</b>' : '<span>참가자</span>') + '</div>'
  ).join("");
  $("party").innerHTML = state.players.map(p =>
    '<div class="member">✦ ' + esc(p.name) + ' <b>' + p.hp + '/' + p.maxHp + ' HP</b></div>'
  ).join("");
  const p = state.players.find(x => x.id === me);
  $("coins").textContent = p?.betaUnlimited ? "∞" : (p?.coins || 0);
  if (p?.weapon && p.weapon !== currentWeapon) currentWeapon = p.weapon;
  $("startGame").hidden = state.started || state.hostId !== me;
  renderRunLoadout();
  renderMythicSkillButton();
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

window.addEventListener("keydown", e => {
  const key=e.key.toLowerCase();
  keys[key] = true;
  if(key==="e" && !e.repeat && !e.target?.matches("input,textarea,select")) useMythicSkill();
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) e.preventDefault();
});
window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

const stick = $("stick"), knob = $("knob");
let dragging = false;
let activePointerId = null;
const movementDebugEnabled = new URLSearchParams(window.location.search).get("debug") === "1";
let movementDebugPanel = null;
if (movementDebugEnabled) {
  movementDebugPanel = document.createElement("pre");
  movementDebugPanel.id = "movementDebug";
  movementDebugPanel.style.cssText = "position:fixed;z-index:9999;left:8px;top:120px;max-width:calc(100vw - 16px);padding:7px 9px;margin:0;border:1px solid #ffe08a;border-radius:7px;background:#101820e8;color:#fff;font:11px/1.35 monospace;white-space:pre-wrap;pointer-events:none";
  document.body.appendChild(movementDebugPanel);
}
function updateMovementDiagnostics() {
  if (!movementDebugPanel) return;
  const player = state?.players?.find(p => p.id === me);
  const age = lastMoveAckAt ? Math.max(0, (performance.now() - lastMoveAckAt) / 1000).toFixed(1) + "s" : "none";
  const serverPosition = lastMoveServerPosition
    ? Math.round(lastMoveServerPosition.x) + "," + Math.round(lastMoveServerPosition.y)
    : "none";
  movementDebugPanel.textContent =
    "socket: " + (socket.connected ? "connected" : "disconnected") +
    " | player: " + (player ? "found" : "missing") +
    " | started: " + Boolean(state?.started) +
    "\\ninput: " + stickVec.x.toFixed(2) + "," + stickVec.y.toFixed(2) +
    " | dragging: " + dragging +
    "\\nack: " + lastMoveAck + " (" + age + ")" +
    "\\nserver: " + serverPosition +
    " | state pos: " + (player ? Math.round(player.x) + "," + Math.round(player.y) : "none") +
    "\\nrender pos: " + (renderPositions.get("player:" + me) ? Math.round(renderPositions.get("player:" + me).x) + "," + Math.round(renderPositions.get("player:" + me).y) : "none") +
    "\\ncamera: " + Math.round(cameraState.x) + "," + Math.round(cameraState.y) +
    "\\nenemies: " + (state?.enemies?.length ?? "none");
}
function stickMove(e) {
  const r = stick.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const len = Math.hypot(dx, dy), max = 35;
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  stickVec = { x: dx / max, y: dy / max };
  knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
}
function beginStickInput(e) {
  if (e.cancelable) e.preventDefault();
  dragging = true;
  if (typeof e.pointerId === "number") {
    activePointerId = e.pointerId;
    try { stick.setPointerCapture(e.pointerId); } catch (_) {}
  }
  stickMove(e);
}
function moveStickInput(e) {
  if (!dragging) return;
  if (typeof e.pointerId === "number" && activePointerId !== null && e.pointerId !== activePointerId) return;
  if (e.cancelable) e.preventDefault();
  stickMove(e);
}
function release(force = false) {
  if (!dragging && !force) return;
  dragging = false;
  activePointerId = null;
  stickVec = { x: 0, y: 0 };
  movingNow = false;
  wasMovingInput = false;
  localWalkDistance = 0;
  knob.style.transform = "translate(0px,0px)";
  sendLocalMove(true);
}

// Pointer Events for modern browsers; window-level movement keeps input alive
// even if the finger drifts outside the joystick's circular hit area.
stick.style.touchAction = "none";
stick.addEventListener("pointerdown", beginStickInput, { passive: false });
window.addEventListener("pointermove", moveStickInput, { passive: false });
window.addEventListener("pointerup", release);
window.addEventListener("pointercancel", () => release(true));

// Explicit Touch Events fallback for Android webviews that fail to forward
// pointer movement reliably. Prevent scrolling while the joystick is held.
let activeTouchIdentifier = null;
stick.addEventListener("touchstart", e => {
  const t = e.changedTouches[0];
  if (t) {
    activeTouchIdentifier = t.identifier;
    beginStickInput(touchPoint(t, e));
  }
}, { passive: false });
function moveTouchInput(e) {
  if (!dragging || activeTouchIdentifier === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === activeTouchIdentifier) {
      if (e.cancelable) e.preventDefault();
      moveStickInput(touchPoint(t, e));
      break;
    }
  }
}
function endTouchInput(e) {
  if (activeTouchIdentifier === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === activeTouchIdentifier) {
      if (e.cancelable) e.preventDefault();
      activeTouchIdentifier = null;
      release(true);
      break;
    }
  }
}
function touchPoint(t, event) {
  return { clientX: t.clientX, clientY: t.clientY, cancelable: event.cancelable, preventDefault: () => event.preventDefault() };
}
window.addEventListener("touchmove", moveTouchInput, { passive: false });
window.addEventListener("touchend", endTouchInput, { passive: false });
window.addEventListener("touchcancel", endTouchInput, { passive: false });
window.addEventListener("blur", () => { keys = {}; release(true); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { keys = {}; release(true); } });

function autoAttack() {
  if (!state || !state.started || defeatShown || attackRequestPending ||
      Date.now() - lastAttack < (state?.players?.find(player=>player.id===me)?.weaponStats?.cooldown || weaponStats[currentWeapon]?.cooldown || 950)) return;
  const p = state.players.find(x => x.id === me);
  if (!p || !socket.connected) return;

  // The server now selects the target from its authoritative player/enemy
  // coordinates. Do not reject an attack using a potentially stale client snapshot.
  attackRequestPending = true;
  socket.emit("attack", {}, response => {
    attackRequestPending = false;
    if (!response?.ok) return;

    const born = Date.now();
    const attackX = Number.isFinite(response.x) ? response.x : (localPrediction?.x ?? p.x);
    const attackY = Number.isFinite(response.y) ? response.y : (localPrediction?.y ?? p.y);
    const targetX = response.targetX;
    const targetY = response.targetY;
    const angle = Number.isFinite(response.angle) ? response.angle : Math.atan2(targetY - attackY, targetX - attackX);
    const weapon = ["sword", "staff", "bow"].includes(response.weapon) ? response.weapon : currentWeapon;
    lastAttack = born;
    facing = Math.cos(angle) >= 0 ? -1 : 1;
    heroAttackPose = { weapon, born, angle };
    const localWeaponState=state?.players?.find(player=>player.id===me);
    attackEffects.push({x:attackX,y:attackY,tx:targetX,ty:targetY,born,angle,weapon,mythicWeapon:localWeaponState?.mythicWeapon||null,transcended:!!localWeaponState?.weaponProgress?.[weapon]?.transcended,projectileSpeed:localWeaponState?.weaponStats?.projectileSpeed||1});
  });
}
function loop() {
  requestAnimationFrame(loop);
  const frameNow = performance.now();
  const elapsedMs = frameNow - (lastFrameAt || frameNow);
  frameDelta = Math.min(40, elapsedMs);
  const dt = Math.min(0.033, Math.max(0, elapsedMs / 1000));
  lastFrameAt = frameNow;
  if (!state || !me || !state.started) {
    updateMovementDiagnostics();
    return;
  }

  const bossIntro = Date.now() < bossAnnouncementUntil || !!state.bossIntro;
  const defeated = defeatShown || (state.players.find(x => x.id === me)?.hp ?? 1) <= 0;
  const dxRaw = bossIntro || defeated ? 0 : (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + stickVec.x;
  const dyRaw = bossIntro || defeated ? 0 : (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + stickVec.y;
  let dx = dxRaw, dy = dyRaw;
  const inputLength = Math.hypot(dx, dy);
  const hasInput = inputLength > 0.08;
  if (inputLength > 1) { dx /= inputLength; dy /= inputLength; }

  const p = state.players.find(x => x.id === me);
  if (p) {
    if (!localPrediction) localPrediction = { x: p.x, y: p.y };
    if (hasInput && dt > 0) {
      if (dx < -0.001) facing = 1;
      else if (dx > 0.001) facing = -1;
      const travelled = advanceLocalPrediction(state.map, dx * LOCAL_MOVE_SPEED * dt, dy * LOCAL_MOVE_SPEED * dt);
      movingNow = hasInput;
      localWalkDistance += travelled;
      // Send direction, not a client-computed absolute position. The server
      // advances authoritative coordinates on its fixed movement tick.
      sendLocalMove(false, dx, dy);
    } else {
      movingNow = false;
      if (wasMovingInput) {
        sendLocalMove(true);
        localWalkDistance = 0;
      }
    }
  } else {
    movingNow = false;
    localPrediction = null;
    localWalkDistance = 0;
  }
  wasMovingInput = hasInput;

  if (!bossIntro && !defeated) autoAttack();
  draw();
  updateMovementDiagnostics();
}

function drawBossStump(point, mapType, now, active) {
  ctx.save();
  ctx.translate(point.x, point.y);
  const woodDark = mapType === "ruins" ? "#3a332c" : "#3b241a";
  const woodMid = mapType === "ruins" ? "#6c5b43" : "#86502b";
  const woodLight = mapType === "ruins" ? "#ad9870" : "#c18449";
  const pulse = .5 + Math.sin(now / 430) * .12;

  // Roots and shadow establish a permanent boss arena.
  ctx.fillStyle = "rgba(2,12,13,.58)";
  ctx.beginPath(); ctx.ellipse(0, 25, 94, 43, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = woodDark; ctx.strokeStyle = "#211a18"; ctx.lineWidth = 5;
  const roots = [
    [[-38,12],[-92,25],[-78,39],[-24,30]],
    [[-18,23],[-48,48],[-25,52],[2,31]],
    [[25,20],[60,49],[79,39],[42,12]],
    [[43,5],[88,12],[96,25],[50,25]]
  ];
  for (const root of roots) {
    ctx.beginPath(); ctx.moveTo(root[0][0], root[0][1]);
    ctx.quadraticCurveTo(root[1][0], root[1][1], root[2][0], root[2][1]);
    ctx.quadraticCurveTo(root[3][0], root[3][1], root[0][0], root[0][1]);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  const bark = ctx.createLinearGradient(-68, 0, 68, 20);
  bark.addColorStop(0, woodDark); bark.addColorStop(.34, woodMid); bark.addColorStop(.72, woodLight); bark.addColorStop(1, woodDark);
  ctx.fillStyle = bark; ctx.strokeStyle = "#211a18"; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-67, -25); ctx.quadraticCurveTo(-73, 0, -57, 27);
  ctx.quadraticCurveTo(-22, 43, 8, 34); ctx.quadraticCurveTo(49, 39, 65, 16);
  ctx.quadraticCurveTo(75, -5, 62, -27); ctx.closePath(); ctx.fill(); ctx.stroke();

  const top = ctx.createLinearGradient(0, -64, 0, 10);
  top.addColorStop(0, "#dfb875"); top.addColorStop(.55, woodLight); top.addColorStop(1, woodMid);
  ctx.fillStyle = top; ctx.strokeStyle = "#2a1b17"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -22, 65, 39, -.04, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#80502d"; ctx.lineWidth = 3;
  for (let ring = 0; ring < 4; ring++) {
    ctx.beginPath(); ctx.ellipse(-2 + ring * 1.5, -23 + ring * .5, 48 - ring * 10, 27 - ring * 5.3, -.04, .15, Math.PI * 1.88); ctx.stroke();
  }
  ctx.fillStyle = "#3e251b"; ctx.beginPath(); ctx.ellipse(8, -21, 5, 3, .2, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = "#39251b"; ctx.lineWidth = 3;
  for (const x of [-48,-28,31,49]) {
    ctx.beginPath(); ctx.moveTo(x, -5); ctx.quadraticCurveTo(x - 5, 8, x + 2, 23); ctx.stroke();
  }
  ctx.fillStyle = "#47754a";
  ctx.beginPath(); ctx.ellipse(-45, -43, 17, 6, -.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(43, -46, 13, 5, .25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8ed17d"; ctx.fillRect(-53, -45, 9, 3); ctx.fillRect(38, -48, 7, 3);

  ctx.globalAlpha = .35 + pulse * .28;
  ctx.strokeStyle = active ? "#f7d56b" : "#75bf8b";
  ctx.lineWidth = 2; ctx.setLineDash([5, 7]);
  ctx.beginPath(); ctx.ellipse(0, 7, 91, 48, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function draw() {
  const now = Date.now();
  worldFrameCounter++;
  // Re-establish a known canvas state every frame so stale drawing transforms
  // cannot freeze or offset the world layer across frames.
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";
  const viewW = canvas.clientWidth || canvas.width / canvasDpr || window.innerWidth;
  const viewH = canvas.clientHeight || canvas.height / canvasDpr || window.innerHeight;
  ctx.clearRect(0, 0, viewW, viewH);
  if (!state) return;
  const meP = state.players.find(p => p.id === me);
  // Use the latest server snapshot directly for the world and camera, matching
  // the authoritative coordinates already used by the minimap and combat.
  // Render the local player from the per-frame client prediction, not the
  // 20 Hz server snapshots. Server state remains authoritative for gameplay;
  // state packets reconcile prediction only when a large correction is needed.
  const meVisual = meP
    ? {
        x: Number(localPrediction?.x ?? meP.x) || 0,
        y: Number(localPrediction?.y ?? meP.y) || 0,
        moving: movingNow,
        facing,
        walkDistance: localWalkDistance
      }
    : null;
  const focusActive = cameraFocus && Date.now() < cameraFocus.until;
  if (!focusActive) cameraFocus = null;
  const cameraTarget = focusActive ? cameraFocus : meVisual;
  const camX = cameraTarget ? Math.max(0, Math.min(1800 - viewW, cameraTarget.x - viewW / 2)) : 0;
  const camY = cameraTarget ? Math.max(0, Math.min(1200 - viewH, cameraTarget.y - viewH / 2)) : 0;
  cameraState = { x: camX, y: camY, w: viewW, h: viewH };
  function pos(o) { return { x: o.x - camX, y: o.y - camY }; }
function traceStar(ctx,x,y,outerRadius,innerRadius,points=5,rotation=-Math.PI/2){
  ctx.beginPath();
  for(let i=0;i<points*2;i++){
    const radius=i%2===0?outerRadius:innerRadius;
    const angle=rotation+i*Math.PI/points;
    const px=x+Math.cos(angle)*radius,py=y+Math.sin(angle)*radius;
    if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
  }
  ctx.closePath();
}

  // Brighter map-specific ground: natural grass in the forest, hand-laid brickwork in ruins.
  if (state.map === "ruins") {
    ctx.fillStyle = "#d2c5a8"; ctx.fillRect(0, 0, viewW, viewH);
    const brickW = 76, brickH = 38;
    const startX = -((camX % brickW) + brickW), startY = -((camY % brickH) + brickH);
    for (let row = 0, y = startY; y < viewH + brickH; row++, y += brickH) {
      const offset = row % 2 ? brickW / 2 : 0;
      for (let x = startX - offset; x < viewW + brickW; x += brickW) {
        const wx = x + camX, wy = y + camY;
        const shade = (Math.floor(wx / brickW) * 7 + row * 11) % 5;
        ctx.fillStyle = ["#e2d5b8","#d9c9a9","#d1c09e","#eadfc5","#ddcfb2"][shade];
        ctx.fillRect(x + 1, y + 1, brickW - 2, brickH - 2);
        ctx.strokeStyle = "#887b66"; ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, brickW - 2, brickH - 2);
        ctx.strokeStyle = "#e1d2b4"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 7, y + 7); ctx.lineTo(x + 22, y + 7); ctx.stroke();
      }
    }
  } else {
    // Dark emerald pixel-meadow inspired by the reference: open play space,
    // layered grass texture, scattered stones and restrained magical light.
    ctx.fillStyle = "#5d7652"; ctx.fillRect(0, 0, viewW, viewH);
    // Smooth, uninterrupted grass floor. No repeating tile edges or runic grid.
    // Sparse world-space foliage below supplies natural detail without visual chatter.
    const meadowShade = ctx.createRadialGradient(viewW * .5, viewH * .48, 40, viewW * .5, viewH * .48, Math.max(viewW, viewH) * .8);
    meadowShade.addColorStop(0, "rgba(176,184,137,.09)");
    meadowShade.addColorStop(1, "rgba(25,43,29,.16)");
    ctx.fillStyle = meadowShade;
    ctx.fillRect(0, 0, viewW, viewH);
    // Soft pools of green light are fixed to world coordinates, not screen space.
    for (const w of forestWisps) {
      const q = pos(w);
      if (q.x < -w.radius * 2 || q.x > viewW + w.radius * 2 || q.y < -w.radius * 2 || q.y > viewH + w.radius * 2) continue;
      const pulse = .72 + Math.sin(now / 1250 + w.phase) * .12;
      const glow = ctx.createRadialGradient(q.x, q.y, 2, q.x, q.y, w.radius);
      glow.addColorStop(0, "rgba(224,218,166," + (.075 * pulse) + ")");
      glow.addColorStop(.42, "rgba(177,191,137," + (.035 * pulse) + ")");
      glow.addColorStop(1, "rgba(120,145,94,0)");
      ctx.fillStyle = glow; ctx.fillRect(q.x - w.radius, q.y - w.radius, w.radius * 2, w.radius * 2);
    }
    for (const d of fieldDecorations) {
      const q = pos(d);
      if (q.x < -14 || q.x > viewW + 14 || q.y < -14 || q.y > viewH + 14) continue;
      if (d.type === "grass") {
        ctx.fillStyle = ["#3e7843","#4d8748","#5d984f","#356f3e"][d.tint];
        ctx.fillRect(q.x, q.y - d.size, 2, d.size + 2);
        ctx.fillRect(q.x + 3, q.y - d.size * .65, 2, d.size);
        if (d.size > 5) ctx.fillRect(q.x - 3, q.y - d.size * .45, 2, d.size * .55);
        ctx.fillStyle = "#819b73"; ctx.fillRect(q.x + 1, q.y - d.size, 1, 2);
      } else if (d.type === "stone") {
        ctx.fillStyle = "#101f29"; ctx.fillRect(q.x - d.size, q.y - 1, d.size * 2 + 2, d.size + 3);
        ctx.fillStyle = d.tint === 0 ? "#788b79" : d.tint === 1 ? "#879987" : "#667e70";
        ctx.fillRect(q.x - d.size + 1, q.y - d.size * .45, d.size * 2, d.size + 1);
        ctx.fillStyle = "#b0c3a0"; ctx.fillRect(q.x - d.size + 2, q.y - d.size * .45, Math.max(2, d.size * .65), 2);
      } else if (d.type === "flower") {
        const petals = ["#e3a8dc","#f0d77e","#a8d9ed","#f3b2a0"][d.tint];
        ctx.fillStyle = "#365f36"; ctx.fillRect(q.x, q.y + 2, 2, 5);
        ctx.fillStyle = petals;
        ctx.fillRect(q.x - 2, q.y, 3, 3); ctx.fillRect(q.x + 1, q.y - 1, 3, 3);
        ctx.fillRect(q.x, q.y - 3, 3, 3);
        ctx.fillStyle = "#fff0b1"; ctx.fillRect(q.x, q.y, 2, 2);
      } else if (d.type === "bush") {
        ctx.fillStyle = "rgba(25,53,29,.30)";
        ctx.beginPath(); ctx.ellipse(q.x, q.y + d.size * .45, d.size * 1.25, d.size * .42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ["#37683b","#426f3d","#315f34","#4e7c40"][d.tint];
        ctx.beginPath(); ctx.arc(q.x - d.size * .42, q.y, d.size * .62, 0, Math.PI * 2);
        ctx.arc(q.x + d.size * .28, q.y - d.size * .18, d.size * .72, 0, Math.PI * 2);
        ctx.arc(q.x + d.size * .72, q.y + d.size * .08, d.size * .48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#789e57";
        ctx.fillRect(q.x - d.size * .25, q.y - d.size * .38, 3, 2);
        ctx.fillRect(q.x + d.size * .35, q.y - d.size * .42, 2, 2);
      } else if (d.type === "log") {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(d.turn);
        ctx.fillStyle = "rgba(48,73,39,.25)";
        ctx.fillRect(-d.size * .9, 2, d.size * 1.8, d.size * .48);
        ctx.fillStyle = "#805b38"; ctx.fillRect(-d.size, -d.size * .22, d.size * 2, d.size * .52);
        ctx.fillStyle = "#b18a58"; ctx.fillRect(-d.size * .86, -d.size * .2, d.size * 1.65, 2);
        ctx.fillStyle = "#d0ad78"; ctx.beginPath(); ctx.ellipse(d.size * .92, 0, 2.5, d.size * .25, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (d.type === "mushroom") {
        ctx.fillStyle = "#f0e6c9"; ctx.fillRect(q.x, q.y, 3, d.size * .65);
        ctx.fillStyle = d.tint % 2 ? "#d87955" : "#bd6b55";
        ctx.beginPath(); ctx.ellipse(q.x + 1, q.y, d.size * .55, d.size * .32, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f4e6c9"; ctx.fillRect(q.x - 1, q.y - 1, 2, 1);
      } else {
        ctx.fillStyle = "#a3b6b9"; ctx.globalAlpha = .68;
        ctx.fillRect(q.x - 4, q.y, 4, 2); ctx.fillRect(q.x + 2, q.y, 4, 2);
        ctx.fillRect(q.x - 1, q.y - 4, 2, 4); ctx.fillRect(q.x - 1, q.y + 2, 2, 4);
        ctx.globalAlpha = 1;
      }
    }
    // Gentle edge vignette keeps the center readable during crowded co-op fights.
    const vignette = ctx.createRadialGradient(viewW * .5, viewH * .48, Math.min(viewW, viewH) * .18, viewW * .5, viewH * .48, Math.max(viewW, viewH) * .76);
    vignette.addColorStop(0, "rgba(0,10,12,0)");
    vignette.addColorStop(.68, "rgba(0,10,12,.045)");
    vignette.addColorStop(1, "rgba(0,8,12,.29)");
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, viewW, viewH);
  }

  // Large map landmarks are drawn in-world and match the server-side collision shapes.
  if (state.map === "forest") {
    for (const tree of FOREST_TREES) {
      const q = pos(tree); if (q.x < -100 || q.x > viewW + 100 || q.y < -110 || q.y > viewH + 100) continue;
      ctx.save(); ctx.translate(q.x, q.y);
      // Low mossy ruin-stones mark the existing collision spots without blocking
      // sightlines across the open meadow or hiding other players and monsters.
      ctx.fillStyle = "rgba(5,18,22,.55)"; ctx.fillRect(-tree.r * .72, 7, tree.r * 1.5, 9);
      ctx.fillStyle = "#263e3d"; ctx.fillRect(-tree.r * .62, -5, tree.r * 1.3, 13);
      ctx.fillStyle = "#405b55"; ctx.fillRect(-tree.r * .42, -10, tree.r * .9, 7);
      ctx.fillStyle = "#62836a"; ctx.fillRect(-tree.r * .24, -9, tree.r * .42, 3);
      ctx.fillStyle = "#1b302f"; ctx.fillRect(tree.r * .35, -2, tree.r * .24, 5);
      ctx.restore();
    }
  } else {
    for (const wall of RUINS_WALLS) {
      const q = pos(wall); if (q.x > viewW + wall.w || q.x + wall.w < -wall.w || q.y > viewH + wall.h || q.y + wall.h < -wall.h) continue;
      ctx.fillStyle = "#75634e"; ctx.fillRect(q.x, q.y + 9, wall.w, wall.h);
      ctx.fillStyle = "#d0bd98"; ctx.fillRect(q.x, q.y, wall.w, wall.h);
      ctx.strokeStyle = "#8f7b5c"; ctx.lineWidth = 3; ctx.strokeRect(q.x, q.y, wall.w, wall.h);
      for (let by = 0; by < wall.h; by += 18) for (let bx = 0; bx < wall.w; bx += 38) {
        ctx.strokeStyle = "#9e8968"; ctx.lineWidth = 1;
        ctx.strokeRect(q.x + bx, q.y + by, Math.min(38, wall.w - bx), Math.min(18, wall.h - by));
      }
    }
    for (const pillar of RUINS_PILLARS) {
      const q = pos(pillar); if (q.x < -70 || q.x > viewW + 70 || q.y < -70 || q.y > viewH + 70) continue;
      ctx.fillStyle = "#75634e"; ctx.beginPath(); ctx.ellipse(q.x + 7, q.y + 15, pillar.r * 1.1, pillar.r * .72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d0bd98"; ctx.fillRect(q.x - 19, q.y - 42, 38, 78);
      ctx.fillStyle = "#e1d0ae"; ctx.fillRect(q.x - 25, q.y - 45, 50, 12);
      ctx.fillStyle = "#a58f6d"; ctx.fillRect(q.x - 25, q.y + 29, 50, 12);
      ctx.strokeStyle = "#887456"; ctx.lineWidth = 2; ctx.strokeRect(q.x - 19, q.y - 42, 38, 78);
      ctx.strokeStyle = "#9b8769"; ctx.lineWidth = 1;
      for (let yy = -25; yy < 30; yy += 20) { ctx.beginPath(); ctx.moveTo(q.x - 18, q.y + yy); ctx.lineTo(q.x + 18, q.y + yy); ctx.stroke(); }
    }
  }

  // Permanent boss stump, shared by every player; the king slime appears on its cut surface.
  const stumpPoint = pos(BOSS_ARENA);
  drawBossStump(stumpPoint, state.map, now, !!state.bossSpawned);
  if (bossArrivalEffect) {
    const age = now - bossArrivalEffect.born;
    if (age > 950) bossArrivalEffect = null;
    else {
      const t = age / 950;
      const center = pos(bossArrivalEffect);
      ctx.save(); ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = "#f5d77a"; ctx.lineWidth = 4 - t * 2; ctx.shadowColor = "#f5bb57"; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.ellipse(center.x, center.y + 8, 22 + t * 105, 14 + t * 58, 0, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6 + t * .25, r = 18 + t * 78;
        ctx.fillStyle = k % 2 ? "#c5f29a" : "#ffe19a";
        ctx.fillRect(center.x + Math.cos(a) * r - 2, center.y + 6 + Math.sin(a) * r * .58 - 2, 4, 4);
      }
      ctx.restore();
    }
  }

  // Draw slime rune puddles beneath monsters and fade them as the slow expires.
  for (const puddle of state.slimePuddles || []) {
    const remaining = Math.max(0, puddle.expiresAt - now);
    if (!remaining) continue;
    const q = pos(puddle);
    const radius = puddle.radius || 52;
    const fade = Math.min(1, remaining / 550);
    const pulse = 1 + Math.sin(now / 170 + (puddle.x || 0) * .02) * .045;
    ctx.save();
    ctx.globalAlpha = .64 * fade;
    ctx.fillStyle = "#396f49";
    ctx.strokeStyle = "#a4d98a";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#8dcc70";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.ellipse(q.x, q.y + 9, radius * pulse, radius * .48 * pulse, -.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = .42 * fade;
    ctx.fillStyle = "#b8e98b";
    for (let bubble = 0; bubble < 3; bubble++) {
      const bx = q.x + Math.sin(now / 260 + bubble * 2.1) * radius * .48;
      const by = q.y + 5 + Math.cos(now / 310 + bubble * 1.7) * radius * .16;
      ctx.beginPath();
      ctx.arc(bx, by, 2.5 + bubble * .7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Cute monsters with thick, sticker-like outlines.
  for (const e of state.enemies) {
    const smoothEnemy = smoothEntity("enemy", e);
    const q = pos(smoothEnemy), boss = e.type === "boss";
    const wobble = Math.sin(now / (boss ? 135 : 105) + e.x * .02) * (boss ? 4 : 2);
    const attackPulse = !boss && e.attacking ? Math.max(0, 1 - Math.abs(now - (e.attackStartedAt || now)) / 300) : 0;
    const radius = boss ? 39 : 15;
    ctx.fillStyle = "#263027";
    ctx.beginPath(); ctx.ellipse(q.x, q.y + radius * .72, radius * 1.05, radius * .38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(q.x, q.y + wobble);
    if (!boss && e.attacking) {
      const squash = 1 - attackPulse * .28;
      const leap = attackPulse * 7;
      ctx.translate(0, -leap);
      ctx.scale(1 + attackPulse * .18, squash);
    }
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.fillStyle = boss ? "#83df50" : e.attacking ? "#ff927d" : "#77c98b";
    ctx.strokeStyle = "#17151b"; ctx.lineWidth = boss ? 7 : 5;
    ctx.beginPath();
    ctx.moveTo(-radius, radius * .48);
    ctx.quadraticCurveTo(-radius * 1.18, -radius * .12, -radius * .72, -radius * .72);
    ctx.quadraticCurveTo(-radius * .28, -radius * 1.18, radius * .2, -radius * .96);
    ctx.quadraticCurveTo(radius * 1.08, -radius * .82, radius, radius * .12);
    ctx.quadraticCurveTo(radius * .94, radius * .82, radius * .25, radius * .9);
    ctx.lineTo(-radius * .35, radius * .9);
    ctx.quadraticCurveTo(-radius * .9, radius * .9, -radius, radius * .48);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Bright cheek highlight and oversized friendly eyes.
    ctx.fillStyle = boss ? "#b9f28b" : "#a8e9ad";
    ctx.beginPath(); ctx.ellipse(-radius * .3, -radius * .48, radius * .3, radius * .18, -.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff7e9";
    ctx.beginPath(); ctx.ellipse(-radius * .3, -radius * .02, boss ? 6 : 4.5, boss ? 8 : 6, 0, 0, Math.PI * 2);
    ctx.ellipse(radius * .34, -radius * .02, boss ? 6 : 4.5, boss ? 8 : 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#30222a";
    ctx.beginPath(); ctx.arc(-radius * .27, -radius * .01, boss ? 3 : 2.4, 0, Math.PI * 2);
    ctx.arc(radius * .36, -radius * .01, boss ? 3 : 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#30222a"; ctx.lineWidth = boss ? 3 : 2;
    ctx.beginPath(); ctx.arc(radius * .04, radius * .25, radius * .16, .15, Math.PI - .15); ctx.stroke();
    if (boss) {
      ctx.fillStyle = "#f8c844"; ctx.strokeStyle = "#17151b"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-25, -31); ctx.lineTo(-22, -54); ctx.lineTo(-8, -42); ctx.lineTo(0, -61); ctx.lineTo(9, -42); ctx.lineTo(23, -54); ctx.lineTo(25, -29); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff2a8"; ctx.beginPath(); ctx.arc(0, -43, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (!boss) {
      ctx.fillStyle = "#17151b"; ctx.fillRect(q.x - 17, q.y - 25, 34, 6);
      ctx.fillStyle = "#ff718c"; ctx.fillRect(q.x - 17, q.y - 25, 34 * e.hp / e.maxHp, 6);
    }
  }

  // Mythic abilities use distinct holy visual effects, synchronized from the server.
  for (let i = mythicSkillEffects.length - 1; i >= 0; i--) {
    const effect = mythicSkillEffects[i], age = now - effect.born;
    const duration = Number(effect.duration) || 800;
    if (age > duration) { mythicSkillEffects.splice(i, 1); continue; }
    const progress = Math.max(0,Math.min(1,age/duration));
    ctx.save();
    ctx.globalAlpha = 1 - progress * .72;
    if (effect.kind === "beam") {
      const from=pos({x:effect.x,y:effect.y+10}),to=pos({x:effect.tx,y:effect.ty+10});
      ctx.lineCap="round";
      ctx.shadowColor="#fff0a0";ctx.shadowBlur=22;
      ctx.strokeStyle="#fff9d9";ctx.lineWidth=18*(1-progress*.45);
      ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke();
      ctx.strokeStyle="#e4b64d";ctx.lineWidth=6*(1-progress*.35);
      ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke();
      ctx.fillStyle="#fffbd8";ctx.beginPath();ctx.arc(from.x,from.y,9,0,Math.PI*2);ctx.fill();
    } else if (effect.kind === "pillar") {
      const q=pos(effect),radius=(Number(effect.radius)||118)*(0.55+progress*.45);
      ctx.shadowColor="#ffe7a0";ctx.shadowBlur=22;
      ctx.fillStyle="rgba(255,244,188,.24)";
      ctx.beginPath();ctx.ellipse(q.x,q.y+8,radius*.42,radius*.34,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="#f9e7a5";ctx.lineWidth=5;
      ctx.beginPath();ctx.ellipse(q.x,q.y+8,radius,radius*.72,0,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle="rgba(255,250,216,.7)";
      ctx.beginPath();ctx.moveTo(q.x-14,q.y+12);ctx.lineTo(q.x-9,q.y-105*(1-progress));ctx.lineTo(q.x+9,q.y-105*(1-progress));ctx.lineTo(q.x+14,q.y+12);ctx.closePath();ctx.fill();
      ctx.strokeStyle="#fff7d0";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(q.x,q.y-130*(1-progress));ctx.lineTo(q.x,q.y+7);ctx.stroke();
    } else {
      const targets=Array.isArray(effect.targets)?effect.targets:[{x:effect.x,y:effect.y}];
      for(const target of targets){
        const q=pos(target),radius=16+progress*42;
        ctx.shadowColor="#a9f4c8";ctx.shadowBlur=18;
        ctx.strokeStyle="#d8ffe5";ctx.lineWidth=4;
        ctx.beginPath();ctx.arc(q.x,q.y,radius,0,Math.PI*2);ctx.stroke();
        ctx.fillStyle="rgba(159,255,199,.18)";
        ctx.beginPath();ctx.arc(q.x,q.y,radius*.58,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#f7ffe0";ctx.font="bold 18px sans-serif";ctx.textAlign="center";ctx.fillText("+",q.x,q.y-8);
      }
    }
    ctx.restore();
  }

  // Floating damage numbers appear above the monster that was hit.
  for (let i = damageTexts.length - 1; i >= 0; i--) {
    const hit = damageTexts[i], age = now - hit.born;
    if (age > 850) { damageTexts.splice(i, 1); continue; }
    const q = pos(hit), rise = age / 850 * 22;
    ctx.save(); ctx.globalAlpha = 1 - age / 850; ctx.font = "900 17px Nunito, 'Noto Sans KR', sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 4; ctx.strokeStyle = "#182016"; ctx.strokeText("-" + hit.damage, q.x, q.y - 24 - rise);
    ctx.fillStyle = "#fff0a8"; ctx.fillText("-" + hit.damage, q.x, q.y - 24 - rise); ctx.restore();
  }

  // The old wand's area burst is a subdued moss-green pulse with broken amber runes.
  for (let i = explosionEffects.length - 1; i >= 0; i--) {
    const blast = explosionEffects[i], age = now - blast.born;
    const maxAge=blast.mythicWeapon==="mythic_staff"?700:470;
    if (age > maxAge) { explosionEffects.splice(i, 1); continue; }
    const q = pos(blast);
    const progress = age / maxAge;
    const radius = blast.mythicWeapon==="mythic_staff" ? 18 + blast.radius * progress : 9 + blast.radius * progress;
    ctx.save();
    ctx.globalAlpha = 1 - progress;
    if(blast.mythicWeapon==="mythic_staff"){
      // Oversized eight-point starburst and radial golden sparks.
      ctx.shadowColor="#ffe21b";ctx.shadowBlur=30;
      ctx.fillStyle="#ffd928";ctx.strokeStyle="#fff4a3";ctx.lineWidth=4;
      traceStar(ctx,q.x,q.y,radius,radius*.48,8,-Math.PI/2+progress*.18);
      ctx.fill();ctx.stroke();
      ctx.strokeStyle="#ffdf27";ctx.lineWidth=4;ctx.shadowBlur=18;
      for(let k=0;k<12;k++){
        const angle=k*Math.PI/6-progress*.35;
        ctx.beginPath();
        ctx.moveTo(q.x+Math.cos(angle)*radius*.58,q.y+Math.sin(angle)*radius*.58);
        ctx.lineTo(q.x+Math.cos(angle)*(radius+24),q.y+Math.sin(angle)*(radius+24));
        ctx.stroke();
      }
      ctx.fillStyle="#fff6be";
      for(let k=0;k<8;k++){
        const angle=k*Math.PI/4+progress;
        traceStar(ctx,q.x+Math.cos(angle)*radius*.72,q.y+Math.sin(angle)*radius*.72,8,3,4,angle);
        ctx.fill();
      }
    }else{
      ctx.fillStyle = blast.transcended ? "#ff5267" : "#8fb9a0";
      ctx.shadowColor = blast.transcended ? "#ff334f" : "#6da58a"; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(q.x, q.y, radius * .34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = blast.transcended ? "#ff9aa5" : "#bdd0a7"; ctx.lineWidth = 3.5 - progress * 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(q.x, q.y, radius, .2 + progress * .3, Math.PI * 1.9 + progress * .3); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#b58c54"; ctx.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        const angle = k * Math.PI / 3 - progress * .22;
        const inner = radius * .52, outer = radius * .72;
        ctx.beginPath();
        ctx.moveTo(q.x + Math.cos(angle) * inner, q.y + Math.sin(angle) * inner);
        ctx.lineTo(q.x + Math.cos(angle) * outer, q.y + Math.sin(angle) * outer);
        ctx.stroke();
        ctx.fillStyle = "#c8a66c";
        ctx.fillRect(q.x + Math.cos(angle) * outer - 1.5, q.y + Math.sin(angle) * outer - 1.5, 3, 3);
      }
    }
    ctx.restore();
  }

  // Adventurer characters with a weapon model that matches the equipped weapon.
  for (const p of state.players) {
    const isMe = p.id === me;
    const visual = isMe ? meVisual : p;
    const q = pos(visual);
    const nearby = state.enemies.reduce((best, e) => {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      return d < best.d ? { d, e } : best;
    }, { d: Infinity, e: null }).e;
    const angle = nearby ? Math.atan2(nearby.y - p.y, nearby.x - p.x) : 0;
    const isDefeated = p.defeated === true || Number(p.hp) <= 0;
    const deathStartedAt = Number(p.defeatedAt) || (isMe ? localDeathAnimationStartedAt : 0);
    const deathProgress = isDefeated && deathStartedAt ? Math.max(0, Math.min(1, (now - deathStartedAt) / 900)) : 0;
    const walking = !isDefeated && (isMe ? movingNow : false);
    const walkDistance = isMe ? localWalkDistance : 0;
    const walkFrame = walking ? (performance.now() / 190) % HERO_WALK_FRAME_COUNT : 0;
    // Keep the mascot compact relative to enemies and scale it gently with the viewport.
    const heroWidth = Math.max(24, Math.min(30, viewW * 0.04)) * 1.5;
    const heroDrawWidth = heroWidth * 1.08;
    const heroDrawHeight = heroDrawWidth * (HERO_FRAME_HEIGHT / HERO_FRAME_WIDTH);
    const heldWeapon = ["sword", "staff", "bow"].includes(p.weapon)
      ? p.weapon
      : (isMe ? currentWeapon : "sword");

    // Entity coordinates mark the character's feet/ground point in world space.
    // Center the shorter sprite on that point instead of placing its head at q.y.
    const heroBounds = drawHeroReference(
      ctx,
      q.x,
      q.y + heroDrawHeight,
      heroWidth,
      walkFrame,
      heldWeapon,
      isMe ? facing : (remoteAttackPoses.get(p.id) ? (Math.cos(remoteAttackPoses.get(p.id).angle) < 0 ? 1 : -1) : (visual.facing || -1)),
      isDefeated ? null : (isMe ? heroAttackPose : remoteAttackPoses.get(p.id) || null),
      deathProgress,
      p.mythicWeapon || null
    );
    if (deathProgress > 0.08) continue;

    // Nameplate sits above a clearly visible HP bar, both anchored to the
    // actual rendered sprite bounds (including the current hop height).
    const name = String(p.name || (isMe ? "나" : "플레이어"));
    const nameFont = Math.max(9, Math.min(11, heroWidth * 0.31));
    const nameY = heroBounds.top - 17;
    const barWidth = Math.max(30, heroBounds.width * 0.92);
    const barHeight = 4;
    const barX = q.x - barWidth / 2;
    const barY = heroBounds.top - 9;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = "800 " + nameFont + "px Nunito, 'Noto Sans KR', sans-serif";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(20,31,25,.92)";
    ctx.strokeText(name, q.x, nameY);
    ctx.fillStyle = "#fff8e8";
    ctx.shadowColor = "#14251b";
    ctx.shadowBlur = 3;
    ctx.fillText(name, q.x, nameY);

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(20,25,20,.92)";
    ctx.beginPath();
    ctx.roundRect(barX - 1, barY - 1, barWidth + 2, barHeight + 2, 3);
    ctx.fill();
    const hpRatio = p.maxHp > 0 ? Math.max(0, Math.min(1, p.hp / p.maxHp)) : 0;
    ctx.fillStyle = hpRatio > 0.35 ? "#50db78" : "#ff5968";
    ctx.beginPath();
    ctx.roundRect(barX, barY, barWidth * hpRatio, barHeight, 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,246,212,.9)";
    ctx.lineWidth = 0.8;
    ctx.strokeRect(barX - 0.5, barY - 0.5, barWidth + 1, barHeight + 1);
    ctx.restore();
  }
  // Starter weapon effects begin just beyond the hero's front hand.
  // Sword: worn steel cut. Staff: cracked moss-green rune bolt. Bow: handmade arrow.
  for (let i = attackEffects.length - 1; i >= 0; i--) {
    const a = attackEffects[i], age = now - a.born;
    const duration = a.weapon === "sword" ? 300 : a.weapon === "staff" ? 560 : 360;
    if (age > duration) { attackEffects.splice(i, 1); continue; }
    const origin = pos({ x: a.x, y: a.y + 16 });
    const front = a.weapon === "sword" ? 30 : a.weapon === "staff" ? 25 : 28;
    const from = { x: origin.x + Math.cos(a.angle) * front, y: origin.y + Math.sin(a.angle) * front };
    const to = pos({ x: a.tx, y: a.ty + 8 });
    const travelDuration = a.weapon === "staff" ? 500 : a.weapon === "bow" ? 285 / Math.max(1,a.projectileSpeed||1) : duration;
    const progress = Math.max(0, Math.min(1, age / travelDuration));
    ctx.save();
    if (a.mythicWeapon === "mythic_sword") {
      // One broad forward-facing black energy crescent edged with bright gold.
      const x=from.x+(to.x-from.x)*progress,y=from.y+(to.y-from.y)*progress;
      ctx.globalAlpha=Math.max(0,1-age/duration);
      ctx.translate(x,y);ctx.rotate(a.angle);
      ctx.shadowColor="#ffe21c";ctx.shadowBlur=25;
      ctx.beginPath();
      ctx.moveTo(-72,19);
      ctx.quadraticCurveTo(-18,-35,78,-13);
      ctx.quadraticCurveTo(38,11,-60,34);
      ctx.quadraticCurveTo(-82,32,-72,19);
      ctx.closePath();
      ctx.fillStyle="#101015";ctx.strokeStyle="#ffd91a";ctx.lineWidth=4;
      ctx.fill();ctx.stroke();
      ctx.shadowBlur=10;ctx.strokeStyle="#fff1a0";ctx.lineWidth=1.8;
      ctx.beginPath();ctx.moveTo(-54,18);ctx.quadraticCurveTo(8,-17,61,-10);ctx.stroke();
      ctx.shadowBlur=25;
      ctx.fillStyle="#fff3a4";
      for(let k=0;k<7;k++){const t=k*Math.PI*2/7;ctx.beginPath();ctx.arc(Math.cos(t)*92,Math.sin(t)*54,2.5,0,Math.PI*2);ctx.fill();}
    } else if (a.mythicWeapon === "mythic_bow") {
      // Divine revolver shot: a large yellow bullet and a bright tracer.
      const x=from.x+(to.x-from.x)*progress,y=from.y+(to.y-from.y)*progress;
      ctx.globalAlpha=Math.max(0,1-age/duration);
      ctx.translate(x,y);ctx.rotate(a.angle);ctx.lineCap="round";ctx.shadowColor="#ffe51f";ctx.shadowBlur=24;
      ctx.strokeStyle="rgba(255,220,28,.8)";ctx.lineWidth=9;
      ctx.beginPath();ctx.moveTo(-65,0);ctx.lineTo(-12,0);ctx.stroke();
      ctx.fillStyle="#ffc928";ctx.strokeStyle="#fff6ac";ctx.lineWidth=2.5;
      ctx.beginPath();ctx.roundRect(-14,-6,30,12,6);ctx.fill();ctx.stroke();
      ctx.fillStyle="#fff7be";ctx.beginPath();ctx.arc(12,0,3,0,Math.PI*2);ctx.fill();
      if(progress>.88){
        ctx.globalAlpha*=Math.max(0,(1-progress)/.12);
        for(let k=0;k<8;k++){const t=k*Math.PI/4;ctx.strokeStyle="#ffe044";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(23,0);ctx.lineTo(23+Math.cos(t)*22,Math.sin(t)*22);ctx.stroke();}
      }
    } else if (a.mythicWeapon === "mythic_staff") {
      // A star-shaped golden projectile expands toward its impact.
      const x=from.x+(to.x-from.x)*progress,y=from.y+(to.y-from.y)*progress;
      ctx.globalAlpha=Math.max(0,1-age/duration);
      const starRadius=17+Math.sin(progress*Math.PI)*10;
      ctx.shadowColor="#ffe52b";ctx.shadowBlur=25;ctx.fillStyle="#ffd928";ctx.strokeStyle="#fff4a6";ctx.lineWidth=3;
      traceStar(ctx,x,y,starRadius,starRadius*.43,6,age/180);ctx.fill();ctx.stroke();
      ctx.strokeStyle="#fff0a0";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x-36,y);ctx.lineTo(x-8,y);ctx.stroke();
    } else if (a.weapon === "sword") {
      // Rounded fan-shaped sword sweep: a broad curved arc, never a pointed triangle.
      ctx.globalAlpha = Math.max(0, 1 - age / duration);
      ctx.translate(from.x + Math.cos(a.angle) * 8, from.y + Math.sin(a.angle) * 8);
      ctx.rotate(a.angle);
      const swing = Math.sin(progress * Math.PI);
      const radius = 48 + swing * 5;
      const start = -1.02 + progress * .12;
      const end = 1.02 + progress * .12;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      // Soft, rounded dark-iron fan band with a curved outer edge.
      ctx.strokeStyle = a.transcended ? "#8f2636" : "#49372d"; ctx.lineWidth = 13;
      ctx.shadowColor = a.transcended ? "#ff354f" : "#9b5933"; ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.arc(0, 0, radius, start, end);
      ctx.stroke();
      // Inner dull-steel glint follows the same rounded arc.
      ctx.strokeStyle = a.transcended ? "#ff8b96" : "#b9b5a5"; ctx.lineWidth = 4;
      ctx.shadowBlur = 1;
      ctx.beginPath();
      ctx.arc(0, 0, radius - 5, start + .08, end - .08);
      ctx.stroke();
      // Rounded rust flecks sit along the curved sweep, avoiding sharp tips.
      ctx.fillStyle = a.transcended ? "#ff435c" : "#c47b45";
      for (let k = 0; k < 4; k++) {
        const t = start + (end - start) * (k / 3);
        const r = radius + (k % 2 ? 7 : -4);
        ctx.beginPath();
        ctx.arc(Math.cos(t) * r, Math.sin(t) * r, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // A few small rounded impact particles drift outward.
      ctx.fillStyle = a.transcended ? "#ff253f" : "#b56d43";
      for (let k = 0; k < 3; k++) {
        const t = start + (end - start) * ((k + .5) / 3);
        const d = radius + 12 + progress * 7;
        ctx.beginPath();
        ctx.arc(Math.cos(t) * d, Math.sin(t) * d, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (a.weapon === "staff") {
      // Uneven old mana with a muted green core and small amber rune fragments.
      const x = from.x + (to.x - from.x) * progress, y = from.y + (to.y - from.y) * progress;
      ctx.globalAlpha = Math.max(0, 1 - age / duration);
      ctx.strokeStyle = a.transcended ? "#d52d45" : "#668f78"; ctx.lineWidth = 2.2; ctx.shadowColor = a.transcended ? "#ff334f" : "#6c9c7e"; ctx.shadowBlur = 7;
      for (let k = 1; k <= 6; k++) { const t = Math.max(0, progress - k * .045), tx = from.x + (to.x - from.x) * t, ty = from.y + (to.y - from.y) * t; ctx.beginPath(); ctx.arc(tx, ty, Math.max(1, 3.4 - k * .38), 0, Math.PI * 2); ctx.stroke(); }
      const pulse = 4.5 + Math.sin(age / 42) * 1.1;
      ctx.fillStyle = a.transcended ? "#ff586b" : "#c5d4ad"; ctx.shadowColor = a.transcended ? "#ff334f" : "#7ea98a"; ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.arc(x, y, pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = a.transcended ? "#ff8793" : "#a2b990"; ctx.lineWidth = 1.2; ctx.shadowBlur = 3; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(x, y, 9 + Math.sin(age / 36) * 1.5, age / 180, age / 180 + Math.PI * 1.45); ctx.stroke(); ctx.setLineDash([]);
      for (let k = 0; k < 3; k++) { const runeAngle = age / 135 + k * Math.PI * 2 / 3, rx = x + Math.cos(runeAngle) * 12, ry = y + Math.sin(runeAngle) * 8; ctx.save(); ctx.translate(rx, ry); ctx.rotate(runeAngle); ctx.fillStyle = k === 1 ? "#b58a50" : "#a9c39a"; ctx.fillRect(-2, -1.5, 4, 3); ctx.restore(); }
    } else {
      // Handmade arrow: crooked wood shaft, dull metal tip, worn feathers and loose fibers.
      const x = from.x + (to.x - from.x) * progress, y = from.y + (to.y - from.y) * progress;
      ctx.globalAlpha = Math.max(0, 1 - age / duration);
      ctx.translate(x, y); ctx.rotate(a.angle); ctx.lineCap = "round";
      ctx.strokeStyle = a.transcended ? "#8f2636" : "#493426"; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(-16, 1); ctx.lineTo(10, 0); ctx.stroke();
      ctx.strokeStyle = "#b18a59"; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = a.transcended ? "#ff6577" : "#777d70"; ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(7, -4); ctx.lineTo(9, 0); ctx.lineTo(7, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#879575"; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-17, -5); ctx.lineTo(-13, 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#aa9874"; ctx.beginPath(); ctx.moveTo(-10, 1); ctx.lineTo(-16, 6); ctx.lineTo(-12, 1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#a6a07f"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(-19, -6); ctx.moveTo(-10, 2); ctx.lineTo(-17, 7); ctx.stroke();
      ctx.fillStyle = "#a0a27d"; ctx.fillRect(-23, -3, 2, 2); ctx.fillRect(-27, 3, 2, 2);
    }
    ctx.restore();
  }

  // Single chest opening: ornate chest appears, opens once, fades away, then the next timer begins.
  if (chestEffect) {
    const age = now - chestEffect.born, q = pos(chestEffect);
    const fadeIn = Math.min(1, age / 220), fadeOut = age < 2100 ? 1 : Math.max(0, 1 - (age - 2100) / 350);
    ctx.save(); ctx.globalAlpha = fadeIn * fadeOut;
    if (age < 520) {
      for (let i=0;i<18;i++) {
        const a=i*Math.PI*2/18, travel=Math.min(age/330,1)*(18+(i%4)*8);
        ctx.fillStyle=i%2?"#8df16c":"#d7ff9b";
        ctx.beginPath(); ctx.arc(q.x+Math.cos(a)*travel,q.y+Math.sin(a)*travel,2.5+(i%3),0,Math.PI*2); ctx.fill();
      }
    }
    if (age >= 180 && age < 2450) {
      const open=Math.max(0,Math.min(1,(age-650)/480));
      ctx.save(); ctx.translate(q.x,q.y);
      ctx.shadowColor="#f7d36d"; ctx.shadowBlur=age>650?22:8;
      ctx.fillStyle="#42291b"; ctx.beginPath(); ctx.ellipse(0,17,31,8,0,0,Math.PI*2); ctx.fill();
      // Reinforced lower chest with beveled corners.
      const body=ctx.createLinearGradient(-25,0,25,0); body.addColorStop(0,"#71401f"); body.addColorStop(.45,"#c27a32"); body.addColorStop(1,"#653719");
      ctx.fillStyle=body; ctx.beginPath(); ctx.roundRect(-27,-4,54,31,6); ctx.fill();
      ctx.strokeStyle="#f1c66d"; ctx.lineWidth=3; ctx.stroke();
      ctx.fillStyle="#e9bd61"; ctx.fillRect(-25,3,50,4); ctx.fillRect(-25,19,50,4);
      ctx.fillStyle="#f5df9c"; ctx.fillRect(-4,1,8,22);
      ctx.fillStyle="#81501f"; ctx.beginPath(); ctx.roundRect(-6,7,12,12,3); ctx.fill();
      ctx.fillStyle="#ffe38a"; ctx.beginPath(); ctx.arc(0,12,2.5,0,Math.PI*2); ctx.fill();
      // Hinged lid rotates open once.
      ctx.save(); ctx.translate(0,-4); ctx.translate(0,0); ctx.rotate(-open*1.02);
      ctx.fillStyle="#9a5a28"; ctx.beginPath(); ctx.roundRect(-27,-15,54,16,5); ctx.fill();
      ctx.strokeStyle="#f4d27b"; ctx.lineWidth=3; ctx.stroke();
      ctx.fillStyle="#d99b45"; ctx.fillRect(-21,-12,42,4);
      ctx.restore();
      if (open>0) {
        const glow=ctx.createRadialGradient(0,-12,2,0,-12,45+open*14);
        glow.addColorStop(0,"#fff9c5"); glow.addColorStop(.35,"#ffe27b99"); glow.addColorStop(1,"#ffcf3300");
        ctx.globalAlpha*=open; ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(0,-12,60,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha*=.9; ctx.fillStyle="#fff3b0"; ctx.font="bold 18px Nunito, 'Noto Sans KR', sans-serif"; ctx.textAlign="center"; ctx.fillText("✦",0,-33-open*12);
      }
      ctx.restore();
    }
    if (chestLootPopup) {
      const popupAge=now-chestLootPopup.born;
      if(popupAge<2450){
        ctx.save();
        ctx.globalAlpha=Math.min(1,popupAge/160)*Math.max(0,1-popupAge/2450);
        ctx.textAlign="center";
        ctx.font="bold 14px Nunito, 'Noto Sans KR', sans-serif";
        chestLootPopup.lines.forEach((line,index)=>{
          const y=q.y-43-(popupAge/2450)*18-index*17;
          ctx.lineWidth=3;
          ctx.strokeStyle="#38220d";
          ctx.fillStyle="#fff0a8";
          ctx.strokeText(line,q.x,y);
          ctx.fillText(line,q.x,y);
        });
        ctx.restore();
      }
    }
    ctx.restore();
    if (age >= 2450 && !chestResetSent) {
      chestResetSent = true;
      chestEffect = null;
      chestLootPopup = null;
      socket.emit("bossCycleReset");
    }
  }
  if(mythicMapFlashBorn){
    const flashAge=now-mythicMapFlashBorn;
    if(flashAge<2000){
      const fade=flashAge<1400?1:Math.max(0,(2000-flashAge)/600);
      ctx.save();ctx.globalCompositeOperation="source-over";ctx.globalAlpha=.28*fade;
      ctx.fillStyle="#ffd51c";ctx.fillRect(0,0,viewW,viewH);ctx.restore();
    }else mythicMapFlashBorn=0;
  }
  drawMinimap();
}
function drawMinimap() {
  const w = mapCanvas.width, h = mapCanvas.height;
  mapCtx.clearRect(0, 0, w, h);
  const ruins = state?.map === "ruins";
  mapCtx.fillStyle = ruins ? "#403d32" : "#123d32"; mapCtx.fillRect(0, 0, w, h);
  mapCtx.globalAlpha = .5;
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
    const n = Math.abs((x * 17 + y * 29 + x * y) % 7);
    mapCtx.fillStyle = ruins ? (n < 3 ? "#81745b" : "#6d6654") : (n < 3 ? "#1e5944" : "#174b3b");
    mapCtx.fillRect(x, y, 7, 7);
  }
  mapCtx.globalAlpha = 1;
  mapCtx.strokeStyle = ruins ? "#b5a17c" : "#6b9b73"; mapCtx.lineWidth = 3; mapCtx.strokeRect(1, 1, w - 2, h - 2);
  if (!state) return;
  const sx = w / 1800, sy = h / 1200;
  if (ruins) {
    mapCtx.fillStyle = "#a48c68";
    for (const wall of RUINS_WALLS) mapCtx.fillRect(wall.x * sx, wall.y * sy, wall.w * sx, wall.h * sy);
    for (const pillar of RUINS_PILLARS) { mapCtx.beginPath(); mapCtx.arc(pillar.x * sx, pillar.y * sy, Math.max(2, pillar.r * sx), 0, Math.PI * 2); mapCtx.fill(); }
  } else {
    mapCtx.fillStyle = "#34483a";
    for (const tree of FOREST_TREES) { mapCtx.beginPath(); mapCtx.arc(tree.x * sx, tree.y * sy, Math.max(2, tree.r * sx), 0, Math.PI * 2); mapCtx.fill(); }
  }
  // Permanent boss-site marker changes color when the King Slime is active.
  const bossX = BOSS_ARENA.x * sx, bossY = BOSS_ARENA.y * sy;
  const bossActive = !!state.bossSpawned || state.enemies.some(e => e.type === "boss");
  mapCtx.save();
  mapCtx.fillStyle = bossActive ? "#9f3e48" : "#9b713e";
  mapCtx.strokeStyle = "#ffe49a"; mapCtx.lineWidth = 2;
  mapCtx.beginPath(); mapCtx.arc(bossX, bossY, 7, 0, Math.PI * 2); mapCtx.fill(); mapCtx.stroke();
  mapCtx.fillStyle = "#fff2bf"; mapCtx.font = "900 9px Nunito, 'Noto Sans KR', sans-serif"; mapCtx.textAlign = "center"; mapCtx.textBaseline = "middle";
  mapCtx.fillText("B", bossX, bossY + .5);
  mapCtx.restore();

  mapCtx.strokeStyle = "#eaf4e9"; mapCtx.lineWidth = 1.5; mapCtx.globalAlpha = .75;
  mapCtx.strokeRect(cameraState.x * sx, cameraState.y * sy, Math.min(w, cameraState.w * sx), Math.min(h, cameraState.h * sy));
  mapCtx.globalAlpha = 1;
  for (const e of state.enemies) {
    mapCtx.fillStyle = e.type === "boss" ? "#ffcf5c" : "#ff7188";
    mapCtx.beginPath(); mapCtx.arc(e.x * sx, e.y * sy, e.type === "boss" ? 5.5 : 3, 0, Math.PI * 2); mapCtx.fill();
  }
  for (const p of state.players) {
    mapCtx.fillStyle = p.id === me ? "#ffe08a" : "#8ebcff";
    mapCtx.beginPath(); mapCtx.arc(p.x * sx, p.y * sy, p.id === me ? 5 : 4, 0, Math.PI * 2); mapCtx.fill();
    if (p.id === me) { mapCtx.strokeStyle = "#fff5c9"; mapCtx.lineWidth = 1.5; mapCtx.beginPath(); mapCtx.arc(p.x * sx, p.y * sy, 8, 0, Math.PI * 2); mapCtx.stroke(); }
  }
}

function resizeArena() {
  canvasDpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, rect.width || window.innerWidth);
  const height = Math.max(320, rect.height || window.innerHeight);
  canvas.width = Math.round(width * canvasDpr);
  canvas.height = Math.round(height * canvasDpr);
  ctx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);
  mapCanvas.width = 300;
  mapCanvas.height = 200;
}
window.addEventListener("resize", resizeArena);
resizeArena();
loop();

function closeGameMenu() {
  $("gameMenuPanel").hidden = true;
  $("gameMenuButton").setAttribute("aria-expanded", "false");
}
function renderGameMenu() {
  if (!state) return;
  const mePlayer = state.players.find(p => p.id === me);
  setRarityTheme($("gameMenuPanel"),weaponRarityForKey(mePlayer?.weapon));
  const names = { sword:"닳은 검", staff:"낡은 마법 지팡이", bow:"해진 활", "starter-armor":"헌 옷",
    "slime-rune":"점액 룬",
  "mythic_bow":"신의 은총", "mythic_sword":"신의 심판", "mythic_staff":"신의 가호" };
  const label = key => key ? (names[key] || key) : "없음";
  const runes = Array.isArray(mePlayer?.runes) ? mePlayer.runes : [];
  $("menuEquippedItems").innerHTML =
    '<div class="menuEquipItem"><span>⚔️ 무기</span><b>' + esc(label(mePlayer?.mythicWeapon || mePlayer?.weapon)) + '</b></div>' +
    '<div class="menuEquipItem"><span>🛡️ 갑옷</span><b>' + esc(label(mePlayer?.armor)) + '</b></div>' +
    '<div class="menuEquipItem"><span>🔮 룬</span><b>' + esc(runes.length ? runes.map(label).join(" · ") : "없음") + '</b></div>';
  $("menuPartyPlayers").innerHTML = state.players.map(p =>
    '<div class="menuPartyPlayer"><span>' + esc(p.name) + (p.id === state.hostId ? ' <small>방장</small>' : '') +
    (p.id === me ? ' <small>나</small>' : '') + '</span><b>' + p.hp + ' / ' + p.maxHp + ' HP</b></div>'
  ).join("");
}
$("gameMenuButton").onclick = () => {
  if (defeatShown) return;
  const panel = $("gameMenuPanel");
  panel.hidden = !panel.hidden;
  $("gameMenuButton").setAttribute("aria-expanded", String(!panel.hidden));
  if (!panel.hidden) renderGameMenu();
};
$("gameMenuClose").onclick = closeGameMenu;
$("menuLeaveGame").onclick = () => {
  // Leaving voluntarily should show the same run summary as a defeat.
  showDefeatScreen();
};

$("leaveGame").onclick = returnToHomeAfterRun;

let activeMainView = "lobby";
let currentRoomMode = "coop";
function renderAccountSettings() {
  const accountId = $("homeUsername").textContent && $("homeUsername").textContent !== "저장된 계정" ? $("homeUsername").textContent : "계정 정보를 불러오는 중...";
  $("settingsDetail").innerHTML = '<div class="accountSettings"><h3>계정 정보</h3><div class="accountBadge">🧭 모험가 계정</div><p>계정 아이디</p><strong class="accountIdValue">' + esc(accountId) + '</strong><section class="accountDataReset"><h3>계정 데이터만 삭제</h3><p>계정 아이디와 비밀번호, 로그인 상태는 유지돼. 골드·보석·장비·강화·도감·기록은 초기화돼.</p><label for="accountResetPassword">현재 비밀번호 확인</label><input id="accountResetPassword" type="password" maxlength="72" autocomplete="current-password" placeholder="현재 비밀번호 입력"><button id="settingsResetData" class="accountDataResetButton" type="button">게임 데이터 삭제</button><p id="accountResetMessage" class="accountResetMessage" role="status" aria-live="polite"></p></section><button id="settingsLogout" class="secondaryButton">로그아웃</button></div>' +
    '<section class="settingsCodePanel"><h3>🏷 이벤트 코드 입력</h3><p>이벤트 코드를 입력하고 보상을 받아.</p><div class="settingsCodeForm"><input id="settingsRedeemCodeInput" maxlength="24" placeholder="이벤트 코드 입력"><button id="settingsRedeemCodeButton" type="button">보상 받기</button></div><p id="settingsRedeemCodeMessage" class="message" aria-live="polite"></p></section>' +
    '<section class="howToPlay"><h3>플레이 방법</h3>' +
    '<div class="howToGroup"><b>1. 게임 시작</b><p>홈에서 모험 시작을 누르고 싱글 플레이 또는 협동 모드를 선택해. 협동 모드는 방 코드를 친구에게 공유해 최대 5명이 함께할 수 있어.</p></div>' +
    '<div class="howToGroup"><b>2. 맵 선택</b><p>플레이할 맵을 선택하고 투표해. 싱글 플레이는 선택한 맵으로 바로 시작하고, 협동 모드는 방장이 시작 버튼을 눌러 출발해.</p></div>' +
    '<div class="howToGroup"><b>3. 이동과 전투</b><p>PC에서는 WASD 또는 방향키, 모바일에서는 화면의 조이스틱으로 이동해. 공격은 자동으로 진행되며 사거리 안의 가까운 몬스터를 공격해.</p></div>' +
    '<div class="howToGroup"><b>4. 장비와 룬</b><p>아래 장비 메뉴에서 무기와 갑옷, 룬을 확인하고 장착할 수 있어. 아이템을 선택하면 능력치와 효과 설명을 볼 수 있어.</p></div>' +
    '<div class="howToGroup"><b>5. 도감과 친구</b><p>도감에서 몬스터·장비·룬 정보를 확인해. 친구 메뉴에서는 친구 검색과 요청, 장비 거래를 할 수 있어.</p></div>' +
    '<div class="howToGroup"><b>6. 게임 나가기</b><p>플레이 중 저장 후 나가기를 누르면 진행 상황을 저장하고 홈으로 돌아가.</p></div></section>';
  const logout = $("settingsLogout"); if (logout) logout.onclick = performLogout;
  const resetButton = $("settingsResetData");
  if (resetButton) resetButton.onclick = async () => {
    const passwordInput = $("accountResetPassword");
    const message = $("accountResetMessage");
    const password = passwordInput.value;
    if (!password) { message.textContent = "현재 비밀번호를 입력해 주세요."; passwordInput.focus(); return; }
    if (!window.confirm("골드, 보석, 장비, 강화, 도감과 기록이 모두 초기화됩니다. 계정만 남깁니다. 계속할까요?")) return;
    resetButton.disabled = true;
    message.textContent = "비밀번호 확인 및 데이터 초기화 중...";
    try {
      await api("/api/account/reset-data", { method: "POST", body: JSON.stringify({ password }) });
      message.textContent = "초기화 완료! 계정은 유지됩니다.";
      passwordInput.value = "";
      window.location.reload();
    } catch (error) {
      message.textContent = error.message || "데이터를 초기화하지 못했어요.";
      passwordInput.value = "";
      resetButton.disabled = false;
    }
  };
  const redeemButton = $("settingsRedeemCodeButton");
  if (redeemButton) redeemButton.onclick = async () => {
    const input = $("settingsRedeemCodeInput"), message = $("settingsRedeemCodeMessage");
    const code = input.value.trim();
    if (!code) { message.textContent = "코드를 입력해 줘."; return; }
    redeemButton.disabled = true;
    try {
      const data = await api("/api/redeem", { method: "POST", body: JSON.stringify({ code }) });
      if(data.betaUnlimited) betaUnlimited=true;
      message.textContent = data.message + (data.betaUnlimited ? "" : " 보석 " + data.gems + "개 · 골드 " + data.coins + "개를 받았어.");
      input.value = "";
      await loadPersistentInventory();
      renderShop();
    } catch (error) { message.textContent = error.message; }
    finally { redeemButton.disabled = false; }
  };
}
let inventoryCategory = "weapon";
let inventoryItems = { weapon: [], armor: [], rune: [] };
let equippedItems = { weapon: "staff", armor: null, rune1: null, rune2: null };
let persistentWeaponProgress = {};
const weaponDisplayNames={sword:"닳은 검",staff:"낡은 마법 지팡이",bow:"해진 활"};
const transcendedWeaponNames={sword:"시작의 검",staff:"시작의 마법 지팡이",bow:"시작의 활"};
function clientWeaponProgress(){const player=state?.players?.find(p=>p.id===me);return persistentWeaponProgress&&Object.keys(persistentWeaponProgress).length?persistentWeaponProgress:(player?.weaponProgress||{});}
function displayWeaponName(key,progress=clientWeaponProgress()){return progress?.[key]?.transcended?transcendedWeaponNames[key]:weaponDisplayNames[key];}
const MYTHIC_WEAPON_INFO = {
  mythic_bow: {name:"신의 은총",baseWeapon:"bow",icon:"🔫",skillName:"관통 광선",cooldown:45,skill:"45초마다 전방으로 빛의 광선을 발사해 일직선의 몬스터를 관통 공격해."},
  mythic_sword: {name:"신의 심판",baseWeapon:"sword",icon:"⚔️",skillName:"성스러운 기둥",cooldown:35,skill:"35초마다 가까운 적 위치에 성스러운 기둥을 내려 반경 118 범위의 적을 공격해."},
  mythic_staff: {name:"신의 가호",baseWeapon:"staff",icon:"✨",skillName:"창조의 힘",cooldown:90,skill:"패시브 생명의 빛: 10초마다 자신과 180 거리 안의 생존 아군을 HP 1 회복해. 액티브 창조의 힘: 90초마다 쓰러진 아군 1명을 HP 절반으로 부활시켜. 쓰러진 아군이 없으면 생존자 전원의 HP를 완전히 회복해."}
};
const weaponInventoryArt = {
  sword: "/weapon-sword.png?v=90",
  staff: "/weapon-staff.png?v=90",
  bow: "/weapon-bow.png?v=90",
  "starter-armor": "/armor-starter.png?v=1"
};
const inventoryRarityLabels = {
  common: "일반", uncommon: "고급", rare: "희귀",
  epic: "영웅", legendary: "전설", mythic: "신화"
};
function inventoryRarityLabel(value) {
  return inventoryRarityLabels[String(value || "common").toLowerCase()] || "일반";
}
const weaponInventoryDataUris = {};
function weaponInventoryImage(key) {
  if (["sword","staff","bow"].includes(key) || MYTHIC_WEAPON_INFO[key]) {
    if (!weaponInventoryDataUris[key]) {
      weaponInventoryDataUris[key] = (MYTHIC_WEAPON_INFO[key] ? getMythicWeaponArt(key) : getFlatWeaponArt(key)).toDataURL("image/png");
    }
    return '<img src="' + weaponInventoryDataUris[key] + '" alt="" draggable="false">';
  }
  const src = weaponInventoryArt[key];
  return src ? '<img src="' + src + '" alt="" draggable="false">' : '<span class="weaponArtFallback">⚔</span>';
}
const itemNames = {
  sword:"닳은 검", staff:"낡은 마법 지팡이", bow:"해진 활",
  "starter-armor":"헌 옷",
  "slime-rune":"점액 룬",
  "mythic_bow":"신의 은총", "mythic_sword":"신의 심판", "mythic_staff":"신의 가호"
};
async function loadPersistentInventory() {
  if (!authToken) return;
  try {
    const headers = { Authorization: "Bearer " + authToken };
    const [inventoryResponse, profileResponse] = await Promise.all([
      fetch("/api/inventory", { headers }), fetch("/api/me", { headers })
    ]);
    const inventoryData = await inventoryResponse.json();
    const profileData = await profileResponse.json();
    if (profileData.ok && Array.isArray(profileData.progress?.monster_codex)) {
      for (const key of profileData.progress.monster_codex) if (["slime","king-slime"].includes(key)) discoveredMonsterKeys.add(key);
    }
    if (!inventoryResponse.ok || !inventoryData.ok) throw new Error(inventoryData.error || "인벤토리 조회 실패");
    inventoryItems = { weapon: [], armor: [], rune: [] };
    for (const row of inventoryData.items || []) {
      const key = row.item_key;
      const type = row.item_type;
      if (!inventoryItems[type]) continue;
      inventoryItems[type].push({
        id: String(row.id), key, type, name: type==="weapon" && profileData.progress?.weapon_effects?.[key]?.transcended ? transcendedWeaponNames[key] : (itemNames[key] || key),
        detail: row.rarity || "common", rarity: row.rarity,
        itemData: row.item_data || {}
      });
    }
    if (profileData.ok) { $("homeUsername").textContent = profileData.username || $("homeUsername").textContent; $("signedName").textContent = profileData.username || $("signedName").textContent; }
    if (profileData.ok && profileData.progress) {
      betaUnlimited=Boolean(profileData.progress.beta_unlimited);
      $("homeCoins").textContent = betaUnlimited ? "∞" : (profileData.progress.coins || 0);
      $("homeGems").textContent = betaUnlimited ? "∞" : (Number(profileData.progress.gems) || 0);
      equippedItems.weapon = profileData.progress.equipped_weapon || "staff";
      persistentWeaponProgress = profileData.progress.weapon_effects || {};
      equippedItems.armor = profileData.progress.equipped_armor || null;
      const runes = Array.isArray(profileData.progress.equipped_runes)
        ? [...new Set(profileData.progress.equipped_runes.filter(Boolean))].slice(0, 2)
        : [];
      equippedItems.rune1 = runes[0] || null;
      equippedItems.rune2 = runes[1] || null;
          }
    renderInventory();
    renderRunLoadout();
  } catch (error) {
    console.warn("Persistent inventory load failed:", error.message);
  }
}
function hideMainScreens() {
  ["lobby","homeScreen","modeSelect","mapVoteScreen","waitingRoom","game","equipmentScreen","forgeScreen","codexScreen","settingsScreen","shopScreen"].forEach(id => $(id).hidden = true);
}
function showMainView(view) {
  activeMainView = view;
  const navViews={navEquipment:"equipment",navShop:"shop",navPlay:"home",navCodex:"codex"};
  document.querySelectorAll("#bottomNav button").forEach(button=>{
    const active=navViews[button.id]===view;
    button.classList.toggle("active",active);
    if(active)button.setAttribute("aria-current","page");else button.removeAttribute("aria-current");
  });
  hideMainScreens();
  $("bottomNav").hidden = !["home", "equipment", "codex", "settings", "shop"].includes(view);
  if (view === "home") $("homeScreen").hidden = false;
  else if (view === "equipment") { $("equipmentScreen").hidden = false; loadPersistentInventory(); }
  else if (view === "forge") $("forgeScreen").hidden = false;
  else if (view === "codex") { $("codexScreen").hidden = false; loadPersistentInventory().then(renderCodex); renderCodex(); }
  else if (view === "settings") { $("settingsScreen").hidden = false; renderAccountSettings(); }
  else if (view === "shop") { $("shopScreen").hidden = false; renderShop(); loadPersistentInventory().then(renderShop); }
  else if (view === "game" && state?.started) { $("game").hidden = false; $("bottomNav").hidden = true; }
  else if (view === "waiting" && state && !state.started) $("waitingRoom").hidden = false;
  else $("lobby").hidden = false;
}
function renderRunLoadout() {
  const names = { sword:"닳은 검", staff:"낡은 마법 지팡이", bow:"해진 활", "starter-armor":"헌 옷",
    "slime-rune":"점액 룬" };
  const label = key => key ? (MYTHIC_WEAPON_INFO[key]?.name || names[key] || key) : "없음";
  const activePlayer = state?.players.find(p => p.id === me);
  const weapon = activePlayer?.mythicWeapon || activePlayer?.weapon || equippedItems.weapon || currentWeapon;
  const weaponName=MYTHIC_WEAPON_INFO[weapon]?.name || displayWeaponName(weapon);
  if ($("runWeapon")) $("runWeapon").textContent = "무기 · " + (weaponName||label(weapon));
  if ($("runWeaponName")) $("runWeaponName").textContent = weaponName||label(weapon);
  if ($("runWeaponIcon")) $("runWeaponIcon").textContent = MYTHIC_WEAPON_INFO[weapon]?.icon || "✦";
  if ($("runArmor")) $("runArmor").textContent = "갑옷 · " + label(equippedItems.armor);
  const runes = [equippedItems.rune1, equippedItems.rune2].filter(Boolean).map(label);
  if ($("runRunes")) $("runRunes").textContent = "룬 · " + (runes.length ? runes.join(" / ") : "없음");
  renderMythicSkillButton();
}

let activeCodex = "monsters";
const discoveredMonsterKeys = new Set();
const codexEntries = {
  monsters: [
    {key:"slime",icon:"🟢",name:"슬라임",rarity:"일반 몬스터",detail:"숲과 유적에 등장하는 기본 몬스터. 플레이어를 따라오며 가까워지면 공격해.",stats:"체력 2 · 공격력 2"},
    {key:"king-slime",icon:"👑",name:"킹 슬라임",rarity:"보스 몬스터",detail:"모험 시작 후 1분이 지나면 보스 구역에 등장하는 거대한 슬라임. 처치하면 보물 상자를 남겨.",stats:"체력 50 · 공격력 8"}
  ],
  equipment: [
    {key:"sword",icon:"⚔️",name:"검",rarity:"기본 장비",detail:"가까운 적을 빠르게 베는 근접 무기.",stats:"공격력 2 · 사거리 105"},
    {key:"staff",icon:"🪄",name:"마법 지팡이",rarity:"기본 장비",detail:"중거리에서 공격하며 적중 지점 주변에 폭발 피해를 줘.",stats:"공격력 1 · 사거리 260 · 폭발 범위 45"},
    {key:"bow",icon:"🏹",name:"활",rarity:"기본 장비",detail:"먼 거리의 적을 공격하는 원거리 무기.",stats:"공격력 1 · 사거리 500"},
    {key:"mythic_bow",icon:"🔫",name:"신의 은총",rarity:"신화 무기",detail:"리볼버 외형을 사용하지만 활의 기존 원거리 공격 시스템을 유지해.",stats:"공격력 10 · 관통 광선 · 45초 재사용"},
    {key:"mythic_sword",icon:"⚔️",name:"신의 심판",rarity:"신화 무기",detail:"성스러운 검으로 근거리의 적을 강하게 베고 성스러운 기둥을 소환해.",stats:"공격력 20 · 성스러운 기둥 · 35초 재사용"},
    {key:"mythic_staff",icon:"✨",name:"신의 가호",rarity:"신화 무기",detail:"생명의 빛을 품은 지팡이. 쓰러진 아군을 부활시키거나 생존자 전원을 회복해.",stats:"공격력 10 · 창조의 힘 · 90초 재사용"},
    {key:"starter-armor",icon:"🛡️",name:"헌 옷",rarity:"기본 갑옷",detail:"낡았지만 몸을 보호해 주는 기본 갑옷.",stats:"방어력 1 · 몬스터 피해 1 감소"}
  ],
  runes: [
    {key:"slime-rune",icon:"🫧",name:"점액 룬",rarity:"희귀 룬",detail:"공격이 적중한 적의 발밑에 3.5초 동안 점액 장판을 생성해.",stats:"장판 위 적 이동속도 45% 감소"}
  ]
};
function renderCodex() {
  document.querySelectorAll(".codexTab").forEach(button=>button.classList.toggle("active",button.dataset.codex===activeCodex));
  const ownedKeys = new Set(Object.values(inventoryItems).flat().map(item=>item.key));
  const entries = codexEntries[activeCodex] || [];
  $("codexList").innerHTML = entries.map(entry => {
    const owned = activeCodex === "monsters" ? discoveredMonsterKeys.has(entry.key) : ownedKeys.has(entry.key);
    return '<article class="codexEntry'+(owned?'':' undiscovered')+'"><div class="codexIcon">'+(owned?entry.icon:'❔')+'</div><div class="codexEntryInfo"><b>'+(owned?esc(entry.name):'미발견')+'</b><small>'+esc(owned?entry.rarity:'아직 발견하지 못했어')+'</small><p>'+esc(owned?entry.detail:'모험을 진행하며 정보를 모아 보자.')+'</p><strong>'+esc(owned?entry.stats:'정보 미등록')+'</strong></div></article>';
  }).join("");
}
document.querySelectorAll(".codexTab").forEach(button=>button.addEventListener("click",()=>{activeCodex=button.dataset.codex;renderCodex();}));
let selectedInventoryItemId = null;
let selectedEquipSlot = "weapon";
let inlineWeaponUpgradeOpen = false;
let itemActionMessage = "";
const itemDetails = {
  sword:{stats:"공격력 2 · 사거리 105 · 공격 간격 0.65초",skill:"근접 강타: 가까운 적 하나를 공격해."},
  staff:{stats:"공격력 1 · 사거리 260 · 공격 간격 0.95초 · 폭발 범위 45",skill:"마력 폭발: 적중 지점 주변의 몬스터도 공격해."},
  bow:{stats:"공격력 1 · 사거리 500 · 공격 간격 0.8초",skill:"정밀 사격: 먼 거리의 적을 공격해."},
  mythic_bow:{stats:"공격력 10 · 사거리 500 · 공격 간격 0.8초 · 기본 활 대비 10배",skill:MYTHIC_WEAPON_INFO.mythic_bow.skill},
  mythic_sword:{stats:"공격력 20 · 사거리 105 · 공격 간격 0.65초 · 기본 검 대비 10배",skill:MYTHIC_WEAPON_INFO.mythic_sword.skill},
  mythic_staff:{stats:"공격력 10 · 사거리 260 · 공격 간격 0.95초 · 기본 지팡이 대비 10배",skill:MYTHIC_WEAPON_INFO.mythic_staff.skill},
  "starter-armor":{stats:"방어력 1 · 몬스터 피해 1 감소",skill:"헌 옷을 장착하면 몬스터의 기본 공격 피해가 4에서 3으로 감소해."},
  "slime-rune":{stats:"점액 룬 · 희귀도 희귀",skill:"공격 적중 시 적의 발밑에 3.5초 동안 점액 장판을 생성해. 장판 위에 있는 적의 이동속도가 45% 감소해."}
};
function getInventoryItem(id){return Object.values(inventoryItems).flat().find(item=>item.id===String(id));}
function slimeRuneArt(){return '<span class="slimeRuneMark" aria-hidden="true"><i></i></span>';}
function inventoryCardArt(item){return '<span class="weaponCardArt">'+(item.type==="rune"?slimeRuneArt():weaponInventoryImage(item.key))+'</span>';}
function inventoryRarityClass(value){return ({common:"common",uncommon:"uncommon",rare:"rare",epic:"epic",legendary:"legendary",mythic:"mythic"}[String(value||"common").toLowerCase()]||"common");}
const rarityThemeClasses=["rarity-common","rarity-uncommon","rarity-rare","rarity-epic","rarity-legendary","rarity-mythic"];
function setRarityTheme(element,value){
  if(!element)return;
  element.classList.remove(...rarityThemeClasses);
  element.classList.add("rarity-"+inventoryRarityClass(value));
}
function weaponRarityForKey(key){
  return inventoryItems.weapon.find(item=>item.key===key)?.rarity||"common";
}
function weaponProgressKey(key){return MYTHIC_WEAPON_INFO[key]?.baseWeapon||key;}
function weaponDetailStats(key){
  const mythic=MYTHIC_WEAPON_INFO[key]||null;
  const baseKey=mythic?mythic.baseWeapon:key;
  const p=clientWeaponProgress()?.[baseKey]||{};
  const base={sword:{damage:2,range:105,cooldown:650},staff:{damage:1,range:260,cooldown:950,area:45},bow:{damage:1,range:500,cooldown:800}}[baseKey];
  if(!base)return null;
  const damage=(base.damage+(Number(p.damageLevel)||0)*.08)*(mythic?10:1);
  return {damage:Number(damage.toFixed(2)),range:base.range,
    cooldown:Math.max(420,Math.round(base.cooldown*Math.pow(.994,Number(p.speedLevel)||0))),
    level:Number(p.level)||0,materials:Number(p.materials)||0,transcended:Boolean(p.transcended),
    isMythic:!!mythic,
    special:mythic?mythic.skillName+" · "+mythic.cooldown+"초":
      baseKey==="staff"?"폭발 범위 "+(base.area+(Number(p.specialLevel)||0)*1.5).toFixed(1):
      baseKey==="bow"?"투사체 속도 +"+((Number(p.specialLevel)||0)*1.5).toFixed(1)+"%":"근접 단일 공격"};
}
function renderItemDetail(){
  const item=getInventoryItem(selectedInventoryItemId),panel=$("itemDetail");
  const equipButton=$("equipSelected"),upgradeButton=$("upgradeSelected");
  if(!item){panel.hidden=true;equipButton.disabled=true;upgradeButton.hidden=true;$("weaponUpgradeInline").hidden=true;return;}
  const info=itemDetails[item.key]||{stats:"희귀도: "+(item.rarity||"일반"),skill:item.itemData?.skill||"등록된 스킬 설명이 없어."};
  const isWeapon=item.type==="weapon",rarity=inventoryRarityClass(item.rarity);
  setRarityTheme($("itemDetail").querySelector(".itemDetailDialog"),item.rarity);
  $("itemDetailArt").innerHTML=inventoryCardArt(item);
  $("itemDetailName").textContent=item.name;
  $("itemDetailRarity").textContent=inventoryRarityLabel(item.rarity);
  $("itemDetailRarity").className="itemDetailRarity rarity-"+rarity;
  if(isWeapon){
    const stats=weaponDetailStats(item.key);
    $("itemDetailStats").innerHTML='<div><small>공격력</small><b>'+stats.damage+'</b></div>'+
      '<div><small>사거리</small><b>'+stats.range+'</b></div>'+
      '<div><small>공격 간격</small><b>'+(stats.cooldown/1000).toFixed(2)+'초</b></div>'+
      '<div class="itemDetailExtra"><small>특수 능력</small><b>'+esc(stats.special)+'</b></div>';
    $("itemDetailProgress").textContent=(stats.isMythic?"기본 무기 대비 공격력 10배 · 전용 스킬 보유 · ":"")+"강화 Lv. "+stats.level+" / 30 · 강화 재료 "+(betaUnlimited?"∞":stats.materials)+"개"+(stats.transcended?" · 초월 완료":"");
    upgradeButton.hidden=false;
    upgradeButton.innerHTML='<span class="anvilGlyph">⚒</span><small>강화</small>';
    equipButton.textContent=equippedItems.weapon===item.key?"장착 중":"장착";
    $("weaponUpgradeInline").hidden=true;
  }else{
    $("itemDetailStats").innerHTML='<div class="itemDetailPlainStat">'+esc(info.stats)+'</div>';
    $("itemDetailProgress").textContent="";$("weaponUpgradeInline").hidden=true;upgradeButton.hidden=true;
    equipButton.textContent=item.type==="rune"?"룬 장착":"장착";
  }
  $("itemDetailSkill").textContent=info.skill;
  $("itemActionMessage").textContent=itemActionMessage;$("itemActionMessage").hidden=!itemActionMessage;
  equipButton.disabled=false;
}
function renderInlineWeaponUpgrade(item=getInventoryItem(selectedInventoryItemId)){
  const wrap=$("weaponUpgradeInline");
  if(!item||item.type!=="weapon"||!inlineWeaponUpgradeOpen){wrap.hidden=true;return;}
  wrap.hidden=false;
  const progressKey=weaponProgressKey(item.key);
  const p=clientWeaponProgress()?.[progressKey]||{level:0,materials:0},level=Number(p.level)||0;
  $("weaponUpgradeInlineLevel").textContent="현재 강화 Lv. "+level+" / 30";
  $("weaponUpgradeInlineCost").textContent=betaUnlimited?"골드·강화 재료 무제한":"다음 강화 비용 · "+(60+level*15)+" 골드 · "+(1+Math.floor(level/5))+" 재료";
  if(p.transcended){$("weaponUpgradeInlineChoices").innerHTML='<p class="upgradeInlineNotice">초월한 무기는 더 이상 강화할 수 없어.</p>';return;}
  if(level>=30){$("weaponUpgradeInlineChoices").innerHTML='<p class="upgradeInlineNotice">최대 강화 레벨이야.</p>';return;}
  $("weaponUpgradeInlineChoices").innerHTML=(upgradeStatOptions[progressKey]||[]).map(([stat,title,detail])=>
    '<button type="button" class="upgradeInlineChoice" data-inline-upgrade="'+stat+'"><b>'+title+'</b><small>'+detail+'</small></button>').join("");
  $("weaponUpgradeInlineChoices").querySelectorAll("[data-inline-upgrade]").forEach(button=>button.onclick=async()=>{
    button.disabled=true;
    try{
      const data=await api("/api/weapon/upgrade",{method:"POST",body:JSON.stringify({weapon:item.key,stat:button.dataset.inlineUpgrade})});
      persistentWeaponProgress=data.weaponProgress||persistentWeaponProgress;
      $("homeCoins").textContent=betaUnlimited?"∞":Number(data.coins||0).toLocaleString("ko-KR");
      itemActionMessage="강화 완료! "+item.name+" · Lv. "+data.weaponProgress[progressKey].level;renderInventory();
    }catch(error){
      itemActionMessage=error.message||"강화에 실패했어.";
      $("itemActionMessage").textContent=itemActionMessage;$("itemActionMessage").hidden=false;button.disabled=false;
    }
  });
}
function renderInventory(){
  if($("equipmentAttack"))$("equipmentAttack").textContent=MYTHIC_WEAPON_INFO[equippedItems.weapon]?({mythic_bow:10,mythic_sword:20,mythic_staff:10}[equippedItems.weapon]):({sword:2,staff:1,bow:1}[equippedItems.weapon]||1);
  if($("equipmentHp"))$("equipmentHp").textContent="100";
  if($("equipmentDefense"))$("equipmentDefense").textContent=equippedItems.armor?"1":"0";
  $("inventoryCategory").textContent=inventoryCategory==="weapon"?"장비":inventoryCategory==="armor"?"갑옷":"룬";
  document.querySelectorAll(".inventoryTab").forEach(b=>b.classList.toggle("active",b.dataset.category===inventoryCategory));
  $("inventoryList").innerHTML=inventoryItems[inventoryCategory].map(item=>{
    const isGear=["weapon","armor","rune"].includes(item.type);
    const isMythicWeapon=item.type==="weapon"&&Boolean(MYTHIC_WEAPON_INFO[item.key]);
    // Weapon artwork follows the requested two-tone rule: divine series red, all normal weapons grey.
    const rarity=item.type==="weapon"?(isMythicWeapon?"mythic":"common"):inventoryRarityClass(item.rarity);
    const rarityLabel=isMythicWeapon?"신화":inventoryRarityLabel(item.rarity);
    const contents=isGear?inventoryCardArt(item)+'<b class="weaponItemName">'+esc(item.name)+'</b><small class="weaponItemRarity">'+rarityLabel+'</small>':'<b>'+esc(item.name)+'</b><small>'+esc(item.detail)+'</small>';
    return '<button type="button" class="inventoryItem rarity-'+rarity+(isGear?' weaponInventoryItem':'')+(item.type==="rune"?' rune-item':' common-item')+(item.id===selectedInventoryItemId?' selected':'')+'" data-item="'+item.id+'">'+contents+'</button>';
  }).join("");
  const labels={weapon:"equippedWeapon",armor:"equippedArmor",rune1:"equippedRune1",rune2:"equippedRune2"};
  const emptyIcons={weapon:"⚔",armor:"🛡",rune1:"◆",rune2:"◆"};
  const rarityClasses=["rarity-common","rarity-uncommon","rarity-rare","rarity-epic","rarity-legendary","rarity-mythic"];
  for(const [slot,id] of Object.entries(labels)){
    const item=Object.values(inventoryItems).flat().find(x=>x.key===equippedItems[slot]||x.id===equippedItems[slot]);
    const slotButton=document.querySelector('.equipSlot[data-slot="'+slot+'"]');
    // Rarity tint belongs to inventory artwork only; equipped slots keep their own neutral finish.
    slotButton?.classList.remove("weaponInventoryItem",...rarityClasses);
    if(item){
      slotButton?.classList.add("weaponInventoryItem");
      $(id).innerHTML=inventoryCardArt(item)+'<b class="weaponItemName">'+esc(item.name)+'</b><small class="weaponItemRarity">'+inventoryRarityLabel(item.rarity)+'</small>';
    }else $(id).innerHTML='<span class="emptyGearIcon">'+emptyIcons[slot]+'</span><b class="weaponItemName">비어 있음</b>';
  }
  document.querySelectorAll(".equipSlot").forEach(b=>b.classList.toggle("selectedSlot",b.dataset.slot===selectedEquipSlot));
  renderMythicWeaponPicker();
  renderItemDetail();renderRunLoadout();
}
function setInventoryCategory(category){closeItemDetailPopup();inventoryCategory=category;selectedInventoryItemId=null;inlineWeaponUpgradeOpen=false;itemActionMessage="";renderInventory();}
async function equipSelectedItem(){
  const item=getInventoryItem(selectedInventoryItemId);if(!item)return;
  const slot=item.type==="weapon"?"weapon":item.type==="armor"?"armor":item.type==="rune"?(selectedEquipSlot.startsWith("rune")?selectedEquipSlot:(!equippedItems.rune1?"rune1":"rune2")):null;
  if(!slot)return;
  $("equipSelected").disabled=true;
  try{
    const response=await api("/api/equip",{method:"POST",body:JSON.stringify({slot,itemId:Number(item.id)})});
    if(slot==="weapon")equippedItems.weapon=item.key;
    else if(slot==="armor")equippedItems.armor=item.key;
    else if(Array.isArray(response.equippedRunes)){
      equippedItems.rune1=response.equippedRunes[0]||null;
      equippedItems.rune2=response.equippedRunes[1]||null;
    }else{
      const otherSlot=slot==="rune1"?"rune2":"rune1";
      if(equippedItems[otherSlot]===item.key)equippedItems[otherSlot]=null;
      equippedItems[slot]=item.key;
    }
    itemActionMessage="장착 완료! "+item.name+" 장착했어.";renderInventory();closeItemDetailPopup();
  }catch(error){
    itemActionMessage=error.message||"장착에 실패했어요.";
    $("itemActionMessage").textContent=itemActionMessage;$("itemActionMessage").hidden=false;
  }finally{$("equipSelected").disabled=false;}
}
$("navEquipment").onclick=()=>showMainView("equipment");
$("navShop").onclick=()=>showMainView("shop");
$("navCodex").onclick=()=>showMainView("codex");
$("navPlay").onclick=()=>showMainView("home");
$("shopItems").addEventListener("click",async e=>{
  const button=e.target.closest("[data-buy-material]");if(!button)return;
  button.disabled=true;
  try{const data=await api("/api/shop/buy",{method:"POST",body:JSON.stringify({weapon:button.dataset.buyMaterial})});
    persistentWeaponProgress=data.weaponProgress;$("homeCoins").textContent=betaUnlimited?"∞":data.coins;$("shopMessage").textContent="강화 재료 3개를 구매했어.";renderShop();
  }catch(err){$("shopMessage").textContent=err.message;}finally{button.disabled=false;}
});
function renderShop(){
  const progress=clientWeaponProgress(),names={sword:"검 강화 재료",staff:"마법지팡이 강화 재료",bow:"활 강화 재료"},icons={sword:"⚔️",staff:"🪄",bow:"🏹"};
  const materials=["sword","staff","bow"].map(key=>'<article class="stallProduct"><div class="stallProductIcon">'+icons[key]+'</div><div class="stallProductInfo"><b>'+names[key]+'</b><small>보유 '+(betaUnlimited?"∞":(Number(progress?.[key]?.materials)||0))+'개 · 3개 묶음</small></div><button type="button" data-buy-material="'+key+'">'+(betaUnlimited?"무료":"🪙 200")+'</button></article>').join("");
  const mythics=[
    {key:"mythic_bow",name:"신의 은총",detail:"리볼버 외형 · 활 공격 방식",icon:"🔫"},
    {key:"mythic_sword",name:"신의 심판",detail:"검 · 성스러운 기둥",icon:"⚔️"},
    {key:"mythic_staff",name:"신의 가호",detail:"지팡이 · 생명의 빛",icon:"✨"}
  ];
  const owned=new Set((inventoryItems.weapon||[]).map(x=>x.key));
  const choices=mythics.map(item=>'<button type="button" class="mythicChoice" data-mythic-choice="'+item.key+'" '+(owned.has(item.key)?"disabled":"")+'><span class="mythicChoiceIcon">'+item.icon+'</span><b>'+item.name+'</b><small>'+item.detail+'</small><em>'+(owned.has(item.key)?"보유 중":"선택")+'</em></button>').join("");
  const gacha='<article class="stallProduct gachaProduct"><div class="gachaProductArt" aria-hidden="true"><span>✦</span><b>💎</b></div><div class="stallProductInfo"><b>신화 무기 선택</b><small>원하는 무기 1종 선택 · 1회 1,000보석'+(betaUnlimited?' · 테스트 계정 무료':'')+'</small></div></article><div class="mythicChoiceGrid">'+choices+'</div>';
  $("shopItems").innerHTML=materials+gacha;
  document.querySelectorAll("[data-mythic-choice]").forEach(button=>button.onclick=()=>purchaseMythic(button.dataset.mythicChoice,button));
  $("shopCoins").textContent=betaUnlimited?"∞":Number($("homeCoins").textContent||0).toLocaleString("ko-KR");
  $("shopGems").textContent=betaUnlimited?"∞":Number($("homeGems").textContent||0).toLocaleString("ko-KR");
}
async function purchaseMythic(itemKey,button){
  if(!itemKey||button.disabled)return;
  const choices=[...document.querySelectorAll("[data-mythic-choice]")];choices.forEach(b=>b.disabled=true);
  $("gachaMessage").textContent="신화 무기를 구매하는 중...";
  try{
    const data=await api("/api/gacha/mythic",{method:"POST",body:JSON.stringify({itemKey})});
    $("homeGems").textContent=betaUnlimited?"∞":data.gems;
    inventoryItems.weapon=inventoryItems.weapon||[];
    inventoryItems.weapon.unshift({id:data.item.id,key:data.item.key,type:"weapon",name:data.item.name,detail:"mythic",rarity:"mythic",itemData:{description:data.item.description}});
    $("gachaResults").innerHTML='<div class="gachaResult mythic"><b>신화 무기 획득</b><span>'+esc(data.item.name)+' · '+esc(data.item.description)+'</span></div>';
    $("gachaMessage").textContent=data.item.name+" 획득 완료! "+(betaUnlimited?"보석 소모 없음":"보석 1,000개 사용");
    renderShop();renderInventory();
  }catch(error){$("gachaMessage").textContent=error.message;choices.forEach(b=>b.disabled=inventoryItems.weapon?.some(x=>x.key===b.dataset.mythicChoice));}
}
$("homeStart").onclick=()=>{ $("modeSelect").hidden=false; $("homeScreen").hidden=false; };
$("soloMode").onclick=()=>socket.emit("createRoom",{mode:"solo",map:selectedMap},result);
$("coopMode").onclick=()=>socket.emit("createRoom",{mode:"coop",map:selectedMap},result);
$("modeCancel").onclick=()=>{ $("modeSelect").hidden=true; $("homeScreen").hidden=false; };
$("joinFromMode").onclick=()=>socket.emit("joinRoom",{code:$("modeRoomCode").value},result);
$("voteMapBtn").onclick=()=>{};
$("startAfterVote").onclick=()=>startRoomWithTransition($("mapVoteMsg"));
$("copyMapRoomCode").onclick=async()=>{
  const code=$("mapVoteRoomCode").textContent;
  try{await navigator.clipboard.writeText(code);$("mapVoteMsg").textContent="방 코드를 복사했어. 친구에게 보내 줘.";}
  catch(_){$("mapVoteMsg").textContent="방 코드 "+code+" 를 친구에게 알려 줘.";}
};
$("joinFromVote").onclick=()=>socket.emit("joinRoom",{code:$("voteRoomCode").value},result);
let selectedMap="forest";
const homeMaps=[{id:"forest",name:"잊혀진 숲",desc:"나무가 우거진 생존 지역"}];
function renderHomeMap(){const m=homeMaps.find(x=>x.id===selectedMap)||homeMaps[0];selectedMap=m.id;$("homeMapName").textContent=m.name;$("homeMapDesc").textContent=m.desc;document.body.classList.toggle("map-ruins",m.id==="ruins");document.body.classList.toggle("map-forest",m.id==="forest");["homeScreen","modeSelect"].forEach(id=>{ $(id).classList.toggle("map-ruins",m.id==="ruins");$(id).classList.toggle("map-forest",m.id==="forest");});}
// Only the forest map is currently available; map navigation is disabled.
renderHomeMap();
$("homeSettingsCard").onclick=()=>showMainView("settings");
document.querySelectorAll(".inventoryTab").forEach(b=>b.addEventListener("click",()=>setInventoryCategory(b.dataset.category)));
$("inventoryList").addEventListener("click",e=>{const b=e.target.closest("[data-item]");if(!b)return;selectedInventoryItemId=b.dataset.item;inlineWeaponUpgradeOpen=false;itemActionMessage="";renderInventory();openItemDetailPopup();});
document.querySelectorAll(".equipSlot").forEach(b=>b.addEventListener("click",()=>{
  selectedEquipSlot=b.dataset.slot;
  inventoryCategory=selectedEquipSlot==="weapon"?"weapon":selectedEquipSlot==="armor"?"armor":"rune";
  const currentKey=equippedItems[selectedEquipSlot];
  selectedInventoryItemId=inventoryItems[inventoryCategory].find(item=>item.key===currentKey)?.id||null;
  inlineWeaponUpgradeOpen=false;itemActionMessage="";renderInventory();
  if(selectedInventoryItemId)openItemDetailPopup();
}));
let mythicWeaponPickerMessage="";
let mythicWeaponPickerBusy=false;
function renderMythicWeaponPicker(){
  const owned=inventoryItems.weapon.filter(item=>MYTHIC_WEAPON_INFO[item.key]);
  const openButton=$("openMythicWeaponPicker");
  if(openButton)openButton.hidden=owned.length===0;
  const toolbar=document.querySelector("#equipmentScreen .mythicPickerToolbar");
  if(toolbar)toolbar.hidden=owned.length===0;
  const options=$("mythicWeaponPickerOptions");
  if(!options)return;
  options.innerHTML=owned.map(item=>{
    const info=MYTHIC_WEAPON_INFO[item.key],selected=equippedItems.weapon===item.key;
    return '<button type="button" class="mythicWeaponOption'+(selected?' selected':'')+'" data-mythic-item="'+esc(item.id)+'"'+(mythicWeaponPickerBusy?' disabled':'')+'>'+
      inventoryCardArt(item)+'<span class="mythicWeaponOptionInfo"><b>'+esc(item.name)+'</b><small>'+esc(info.skillName)+' · '+info.cooldown+'초</small></span>'+
      '<strong>'+(selected?'장착 중':'선택')+'</strong></button>';
  }).join("");
  const message=$("mythicWeaponPickerMessage");
  if(message){message.textContent=mythicWeaponPickerMessage;message.hidden=!mythicWeaponPickerMessage;}
}
function closeMythicWeaponPicker(){$("mythicWeaponPicker").hidden=true;}
async function equipMythicWeaponFromPicker(itemId){
  if(mythicWeaponPickerBusy)return;
  const item=inventoryItems.weapon.find(entry=>entry.id===String(itemId)&&MYTHIC_WEAPON_INFO[entry.key]);
  if(!item)return;
  mythicWeaponPickerBusy=true;
  mythicWeaponPickerMessage="신화 무기를 장착하는 중...";
  renderMythicWeaponPicker();
  try{
    await api("/api/equip",{method:"POST",body:JSON.stringify({slot:"weapon",itemId:Number(item.id)})});
    equippedItems.weapon=item.key;
    mythicWeaponPickerMessage=item.name+" 장착 완료!";
    renderInventory();
  }catch(error){
    mythicWeaponPickerMessage=error.message||"신화 무기 장착에 실패했어.";
  }finally{
    mythicWeaponPickerBusy=false;
    renderMythicWeaponPicker();
  }
}
$("openMythicWeaponPicker").addEventListener("click",()=>{
  mythicWeaponPickerMessage="";
  renderMythicWeaponPicker();
  $("mythicWeaponPicker").hidden=false;
});
$("closeMythicWeaponPicker").addEventListener("click",closeMythicWeaponPicker);
$("mythicWeaponPicker").addEventListener("click",event=>{
  if(event.target===$("mythicWeaponPicker"))closeMythicWeaponPicker();
});
$("mythicWeaponPickerOptions").addEventListener("click",event=>{
  const button=event.target.closest("[data-mythic-item]");
  if(button&&!button.disabled)equipMythicWeaponFromPicker(button.dataset.mythicItem);
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&!$("mythicWeaponPicker").hidden)closeMythicWeaponPicker();
});

function openItemDetailPopup(){const item=getInventoryItem(selectedInventoryItemId);if(!item)return;renderItemDetail();$("itemDetail").hidden=false;document.body.classList.add("itemPopupOpen");}
function closeItemDetailPopup(){ $("itemDetail").hidden=true;document.body.classList.remove("itemPopupOpen"); }
$("itemDetailClose").addEventListener("click",closeItemDetailPopup);
$("itemDetail").addEventListener("click",e=>{if(e.target===$("itemDetail"))closeItemDetailPopup();});
$("itemDetail").querySelector(".itemDetailDialog").addEventListener("click",e=>e.stopPropagation());
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("itemDetail").hidden)closeItemDetailPopup();});
$("equipSelected").addEventListener("click",equipSelectedItem);
$("upgradeSelected").addEventListener("click",openForgeScreen);


const oldStateHandler = null;
const upgradeStatOptions={
  sword:[["damage","공격력","한 단계마다 공격력 +0.08"],["speed","공격 속도","공격 간격 약 0.6% 단축"]],
  staff:[["damage","공격력","한 단계마다 공격력 +0.08"],["speed","공격 속도","공격 간격 약 0.6% 단축"],["area","폭발 범위","한 단계마다 폭발 반경 +1.5"]],
  bow:[["damage","공격력","한 단계마다 공격력 +0.08"],["speed","공격 속도","공격 간격 약 0.6% 단축"],["projectile","투사체 속도","한 단계마다 투사체 속도 +1.5%"]]
};
let forgeWeaponKey=null,forgeSelectedStat=null,forgeBusy=false,forgeMessage="";
function openForgeScreen(){
  const item=getInventoryItem(selectedInventoryItemId);
  if(!item||item.type!=="weapon")return;
  forgeWeaponKey=item.key;forgeSelectedStat=null;forgeMessage="";
  closeItemDetailPopup();showMainView("forge");renderForgeScreen();
}
function renderForgeScreen(){
  const key=forgeWeaponKey,item=inventoryItems.weapon.find(entry=>entry.key===key);
  if(!item){$("forgeWeaponName").textContent="무기를 선택해 주세요";$("forgeStatChoices").innerHTML="";return;}
  const progressKey=weaponProgressKey(key);
  const progress=clientWeaponProgress()?.[progressKey]||{level:0,materials:0,transcended:false};
  const level=Number(progress.level)||0,stats=weaponDetailStats(key);
  const goldCost=60+level*15,materialCost=1+Math.floor(level/5);
  $("forgeWeaponName").textContent=item.name;$("forgeWeaponRarity").textContent=inventoryRarityLabel(item.rarity);
  $("forgeWeaponLevel").textContent="강화 Lv. "+level+" / 30";
  $("forgeTranscendButton").hidden=level<30||Boolean(progress.transcended);
  $("forgeTranscendButton").disabled=forgeBusy;
  $("forgeTranscendButton").textContent=betaUnlimited?"초월하기 · 재료 ∞":"초월하기 · 재료 30개";
  $("forgeWeaponArt").innerHTML=inventoryCardArt(item);setRarityTheme($("forgeWeaponCard"),item.rarity);
  $("forgeWeaponStats").innerHTML=
    '<div><small>공격력</small><b>'+stats.damage+'</b></div>'+
    '<div><small>사거리</small><b>'+stats.range+'</b></div>'+
    '<div><small>공격 간격</small><b>'+(stats.cooldown/1000).toFixed(2)+'초</b></div>'+
    '<div><small>특수 능력</small><b>'+esc(stats.special)+'</b></div>';
  $("forgeCost").textContent=betaUnlimited?"골드 · 강화 재료 무제한":"강화 비용 · "+goldCost.toLocaleString("ko-KR")+" 골드 · "+materialCost+" 재료";
  $("forgeMaterials").textContent="보유 강화 재료 "+(betaUnlimited?"∞":Number(progress.materials||0))+"개";
  if(progress.transcended){
    $("forgeStatChoices").innerHTML='<p class="forgeNotice">초월한 무기는 더 이상 강화할 수 없어.</p>';forgeSelectedStat=null;
  }else if(level>=30){
    $("forgeStatChoices").innerHTML='<p class="forgeNotice">최대 강화 레벨이야. 초월을 진행할 수 있어.</p>';forgeSelectedStat=null;
  }else{
    $("forgeStatChoices").innerHTML=(upgradeStatOptions[progressKey]||[]).map(([stat,title,detail])=>
      '<button type="button" class="forgeStatChoice'+(forgeSelectedStat===stat?' selected':'')+'" data-forge-stat="'+stat+'"><b>'+title+'</b><small>'+detail+'</small></button>').join("");
    $("forgeStatChoices").querySelectorAll("[data-forge-stat]").forEach(button=>button.onclick=()=>{
      if(forgeBusy)return;forgeSelectedStat=button.dataset.forgeStat;renderForgeScreen();
    });
  }
  $("forgeEnhanceButton").disabled=forgeBusy||!forgeSelectedStat||level>=30||Boolean(progress.transcended);
  $("forgeEnhanceButton").textContent=forgeBusy?"강화 중...":forgeSelectedStat?"강화 시작":"능력치를 선택해 주세요";
  $("forgeResetButton").hidden=level<=0&&!progress.transcended;$("forgeResetButton").disabled=forgeBusy;  $("forgeTranscendButton").disabled=forgeBusy;
  $("forgeMessage").textContent=forgeMessage;$("forgeMessage").hidden=!forgeMessage;
}
async function performForgeEnhancement(){
  if(forgeBusy||!forgeWeaponKey||!forgeSelectedStat)return;
  const key=forgeWeaponKey,stat=forgeSelectedStat;
  forgeBusy=true;forgeMessage="모루에 무기를 올렸어. 망치질하는 중...";
  renderForgeScreen();$("forgeStage").classList.add("is-forging");
  try{
    await new Promise(resolve=>setTimeout(resolve,1050));
    const data=await api("/api/weapon/upgrade",{method:"POST",body:JSON.stringify({weapon:key,stat})});
    persistentWeaponProgress=data.weaponProgress||persistentWeaponProgress;
    $("homeCoins").textContent=betaUnlimited?"∞":Number(data.coins||0).toLocaleString("ko-KR");
    forgeMessage="강화 성공! "+item.name+" · Lv. "+data.weaponProgress[weaponProgressKey(key)].level;
    forgeSelectedStat=null;
  }catch(error){forgeMessage=error.message||"강화에 실패했어.";}
  finally{forgeBusy=false;$("forgeStage").classList.remove("is-forging");renderForgeScreen();}
}
async function performForgeTranscend(){
  if(forgeBusy||!forgeWeaponKey)return;
  const key=forgeWeaponKey,progressKey=weaponProgressKey(key);
  const progress=clientWeaponProgress()?.[progressKey]||{level:0,transcended:false,materials:0};
  if(Number(progress.level)<30||progress.transcended)return;
  forgeBusy=true;forgeMessage="초월의 힘을 모으는 중...";renderForgeScreen();
  try{
    const data=await api("/api/weapon/transcend",{method:"POST",body:JSON.stringify({weapon:key})});
    persistentWeaponProgress=data.weaponProgress||persistentWeaponProgress;
    forgeSelectedStat=null;
    forgeMessage="초월 완료! "+(inventoryItems.weapon.find(item=>item.key===key)?.name||"무기")+"의 봉인이 풀렸어.";
  }catch(error){forgeMessage=error.message||"초월에 실패했어.";}
  finally{forgeBusy=false;renderForgeScreen();}
}
async function resetForgeEnhancement(){
  if(forgeBusy||!forgeWeaponKey)return;
  const progress=clientWeaponProgress()?.[weaponProgressKey(forgeWeaponKey)]||{level:0,transcended:false};
  if((Number(progress.level)||0)<=0&&!progress.transcended)return;
  const spent=betaUnlimited?0:Array.from({length:Number(progress.level)||0},(_,index)=>1+Math.floor(index/5)).reduce((sum,value)=>sum+value,0)+(progress.transcended?30:0);
  const confirmText=betaUnlimited?"강화 능력치를 초기화할까? 무제한 강화 재료는 그대로 유지돼.":("강화를 초기화할까? 사용한 강화 재료 "+spent+"개를 100% 반환해. 골드는 반환되지 않아.");
  if(!confirm(confirmText))return;
  forgeBusy=true;forgeMessage="강화 기록을 정리하는 중...";renderForgeScreen();
  try{
    const data=await api("/api/weapon/reset",{method:"POST",body:JSON.stringify({weapon:forgeWeaponKey})});
    persistentWeaponProgress=data.weaponProgress||persistentWeaponProgress;forgeSelectedStat=null;
    forgeMessage="초기화 완료! 강화 재료 "+Number(data.refundedMaterials||0).toLocaleString("ko-KR")+"개를 반환했어.";
  }catch(error){forgeMessage=error.message||"초기화에 실패했어.";}
  finally{forgeBusy=false;renderForgeScreen();}
}
$("forgeBackButton").addEventListener("click",()=>{
  showMainView("equipment");
  const item=inventoryItems.weapon.find(entry=>entry.key===forgeWeaponKey);
  if(item){selectedInventoryItemId=item.id;renderInventory();openItemDetailPopup();}
});
$("forgeEnhanceButton").addEventListener("click",performForgeEnhancement);
$("forgeTranscendButton").addEventListener("click",performForgeTranscend);
$("forgeResetButton").addEventListener("click",resetForgeEnhancement);
let activeChestReward=null;
function openWeaponUpgradeModal(reward){activeChestReward=reward;renderWeaponUpgradeModal();$("weaponUpgradeModal").hidden=false;}
function renderWeaponUpgradeModal(){
  const reward=activeChestReward;if(!reward)return;
  setRarityTheme($("weaponUpgradeModal").querySelector(".upgradeModalCard"),weaponRarityForKey(reward.weapon));
  const progress=clientWeaponProgress()?.[reward.weapon]||{level:reward.level||0,materials:reward.materialCount||0};
  const level=Number(progress.level)||0,mats=Number(progress.materials)||0;
  $("upgradeWeaponTitle").textContent=displayWeaponName(reward.weapon)||weaponDisplayNames[reward.weapon];
  $("upgradeRewardSummary").textContent="강화할 능력을 선택해.";
  $("upgradeLevelText").textContent="무기 강화 레벨 "+level+" / 30 · 강화 재료 "+(betaUnlimited?"∞":mats)+"개";
  const goldCost=60+level*15,materialCost=1+Math.floor(level/5);
  $("upgradeChoices").innerHTML=level>=30?'<p class="upgradeMaxNotice">강화 최대 레벨 달성! 초월할 수 있어.</p>':
    upgradeStatOptions[reward.weapon].map(([stat,title,detail])=>'<button type="button" class="upgradeChoice" data-upgrade-stat="'+stat+'"><b>'+title+'</b><small>'+detail+'</small><span>'+(betaUnlimited?"무료 · 자원 무제한":"🪙 "+goldCost+" · 재료 "+materialCost+"개")+'</span></button>').join("");
  $("transcendButton").hidden=level<30||Boolean(progress.transcended);$("transcendButton").disabled=false;$("transcendButton").textContent=betaUnlimited?"초월하기 · 재료 ∞":"초월하기 · 재료 30개";
  $("upgradeChoices").querySelectorAll("[data-upgrade-stat]").forEach(button=>button.onclick=()=>{
    button.disabled=true;socket.emit("upgradeWeapon",{stat:button.dataset.upgradeStat},response=>{
      if(!response?.ok){$("upgradeActionMessage").textContent=response?.error||"강화에 실패했어.";button.disabled=false;return;}
      persistentWeaponProgress=response.weaponProgress;$("homeCoins").textContent=response.coins;
      $("homeCoins").textContent=betaUnlimited?"∞":response.coins;$("upgradeActionMessage").textContent="강화 완료! 현재 레벨 "+response.weaponProgress[reward.weapon].level;renderWeaponUpgradeModal();
    });
  });
}
$("upgradeModalClose").onclick=()=>{$("weaponUpgradeModal").hidden=true;activeChestReward=null;};
$("upgradeLater").onclick=()=>{$("weaponUpgradeModal").hidden=true;activeChestReward=null;};
$("transcendButton").onclick=()=>{
  $("transcendButton").disabled=true;socket.emit("transcendWeapon",response=>{
    if(!response?.ok){$("upgradeActionMessage").textContent=response?.error||"초월에 실패했어.";$("transcendButton").disabled=false;return;}
    persistentWeaponProgress=response.weaponProgress;$("upgradeActionMessage").textContent="초월 완료! "+transcendedWeaponNames[response.weapon]+"로 진화했어.";
    $("transcendButton").hidden=true;$("upgradeWeaponTitle").textContent=transcendedWeaponNames[response.weapon];renderRunLoadout();
  });
};


async function api(path,options={}){
  const response=await fetch(path,{...options,headers:{...(options.headers||{}),Authorization:"Bearer "+authToken,"Content-Type":"application/json"}});
  const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"요청 실패");return data;
}

