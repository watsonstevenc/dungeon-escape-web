// ============================================================
//  DUNGEON ESCAPE — Web version
//  Mirrors the Java version's structure in plain JS
// ============================================================

// --- Game state ---
let player = {};
let rooms = {};
let currentRoom = null;
let gameOver = false;

// --- Room / dungeon setup ---
function buildDungeon() {
  rooms = {
    entrance: {
      name: 'Dungeon Entrance',
      desc: 'A cold, damp stone room. Torchlight flickers on the walls. You hear dripping water.',
      exits: { east: 'guardRoom' },
      items: [],
      enemy: null,
    },
    guardRoom: {
      name: 'Guard Room',
      desc: 'A cluttered barracks. Broken chains hang from the ceiling. Something moves in the shadows.',
      exits: { east: 'armory' },
      items: [],
      enemy: makeEnemy('Dungeon Guard', 50, 12),
    },
    armory: {
      name: 'Armory',
      desc: 'Weapon racks line the walls. Most are empty, but one holds a rusty sword.',
      exits: { west: 'guardRoom', south: 'potionRoom' },
      items: [makeWeapon('Rusty Sword', 15)],
      enemy: null,
    },
    potionRoom: {
      name: "Alchemist's Storeroom",
      desc: 'Shelves of bottles and vials. Most are shattered, but a glowing flask catches your eye.',
      exits: { north: 'armory', east: 'exit' },
      items: [makePotion('Glowing Flask', 40)],
      enemy: null,
    },
    exit: {
      name: 'Escape Tunnel',
      desc: 'A narrow tunnel leads upward toward daylight!',
      exits: { west: 'potionRoom' },
      items: [],
      enemy: null,
      isExit: true,
    },
  };
}

// --- Entity factories ---
function makeEnemy(name, hp, attack) {
  return { name, hp, maxHp: hp, attack };
}

function makeWeapon(name, bonus) {
  return { name, type: 'weapon', bonus, desc: name + ' (+' + bonus + ' attack)' };
}

function makePotion(name, heal) {
  return { name, type: 'potion', heal, desc: name + ' (heals ' + heal + ' HP)' };
}

// --- Start / reset ---
function startGame() {
  const nameInput = document.getElementById('name-input');
  const name = nameInput.value.trim() || 'Hero';

  player = {
    name,
    hp: 100,
    maxHp: 100,
    baseAttack: 10,
    weapon: null,
    inventory: [],
  };

  buildDungeon();
  currentRoom = rooms.entrance;
  gameOver = false;

  show('game-screen');
  hide('start-screen');
  hide('end-screen');
  document.getElementById('log').innerHTML = '';

  printLine('Welcome, ' + name + '! You are trapped in a dungeon. Find the exit.', 'line-system');
  printLine('Type commands below or use the quick buttons. Type <b>help</b> for a list.', 'line-system');
  printDivider();
  describeRoom();
  updateStatus();
  document.getElementById('cmd-input').focus();
}

function resetGame() {
  hide('end-screen');
  show('start-screen');
  document.getElementById('name-input').value = '';
  document.getElementById('name-input').focus();
}

// --- Command handling ---
function submitCommand() {
  const input = document.getElementById('cmd-input');
  const raw = input.value.trim();
  input.value = '';
  if (!raw) return;
  runCmd(raw);
}

function runCmd(raw) {
  if (gameOver) return;
  const cmd = raw.toLowerCase().trim();

  printDivider();
  printLine('> ' + raw, 'line-input');

  if (cmd === 'help') {
    cmdHelp();
  } else if (cmd === 'look') {
    describeRoom();
  } else if (cmd === 'status') {
    cmdStatus();
  } else if (cmd === 'fight' || cmd === 'attack') {
    cmdFight();
  } else if (cmd.startsWith('go ')) {
    cmdGo(cmd.slice(3).trim());
  } else if (cmd.startsWith('pick up ')) {
    cmdPickUp(cmd.slice(8).trim());
  } else if (cmd.startsWith('use ')) {
    cmdUse(cmd.slice(4).trim());
  } else {
    printLine("Unknown command. Type 'help' for a list.", 'line-system');
  }

  updateStatus();
}

// --- Commands ---
function cmdGo(dir) {
  const enemy = currentRoom.enemy;
  if (enemy && enemy.hp > 0) {
    printLine('The ' + enemy.name + ' blocks your path! Defeat it first.', 'line-danger');
    return;
  }

  const destKey = currentRoom.exits[dir];
  if (!destKey) {
    printLine('There is no exit to the ' + dir + '.', 'line-system');
    return;
  }

  currentRoom = rooms[destKey];

  if (currentRoom.isExit) {
    describeRoom();
    endGame(true);
    return;
  }

  describeRoom();
}

function cmdPickUp(itemName) {
  const idx = currentRoom.items.findIndex(i => i.name.toLowerCase() === itemName.toLowerCase());
  if (idx === -1) {
    printLine("There's no '" + itemName + "' here.", 'line-system');
    return;
  }
  const item = currentRoom.items.splice(idx, 1)[0];
  player.inventory.push(item);
  printLine('Picked up: ' + item.desc, 'line-item');
}

function cmdUse(itemName) {
  const idx = player.inventory.findIndex(i => i.name.toLowerCase() === itemName.toLowerCase());
  if (idx === -1) {
    printLine("You don't have a '" + itemName + "'.", 'line-system');
    return;
  }
  const item = player.inventory[idx];

  if (item.type === 'weapon') {
    player.weapon = item;
    printLine('You equipped the ' + item.name + '. Attack +' + item.bonus + '!', 'line-item');
  } else if (item.type === 'potion') {
    const before = player.hp;
    player.hp = Math.min(player.hp + item.heal, player.maxHp);
    const gained = player.hp - before;
    printLine('You drink the ' + item.name + ' and restore ' + gained + ' HP!', 'line-success');
    player.inventory.splice(idx, 1);
  }
}

function cmdFight() {
  const enemy = currentRoom.enemy;
  if (!enemy || enemy.hp <= 0) {
    printLine('There is nothing to fight here.', 'line-system');
    return;
  }

  printLine('--- Combat: ' + player.name + ' vs ' + enemy.name + ' ---', 'line-room');

  // Player attacks first, then enemy — one round per command
  const playerAtk = getPlayerAttack();
  const playerDmg = Math.max(1, Math.floor(playerAtk / 2 + Math.random() * playerAtk));
  enemy.hp = Math.max(0, enemy.hp - playerDmg);
  printLine('You hit the ' + enemy.name + ' for ' + playerDmg + ' damage! (' + enemy.hp + '/' + enemy.maxHp + ' HP left)', 'line-normal');

  if (enemy.hp <= 0) {
    printLine('The ' + enemy.name + ' is defeated!', 'line-success');
    return;
  }

  // Enemy attacks back
  const enemyDmg = Math.max(1, Math.floor(enemy.attack / 2 + Math.random() * enemy.attack));
  player.hp = Math.max(0, player.hp - enemyDmg);
  printLine('The ' + enemy.name + ' hits you for ' + enemyDmg + ' damage! (' + player.hp + '/' + player.maxHp + ' HP left)', 'line-danger');

  if (player.hp <= 0) {
    endGame(false);
  }
}

function cmdStatus() {
  const weaponStr = player.weapon ? player.weapon.name + ' (+' + player.weapon.bonus + ')' : 'none';
  const invStr = player.inventory.length
    ? player.inventory.map(i => i.desc).join(', ')
    : 'empty';
  printLine('Name:      ' + player.name, 'line-normal');
  printLine('HP:        ' + player.hp + '/' + player.maxHp, 'line-normal');
  printLine('Attack:    ' + getPlayerAttack(), 'line-normal');
  printLine('Weapon:    ' + weaponStr, 'line-normal');
  printLine('Inventory: ' + invStr, 'line-normal');
}

function cmdHelp() {
  printLine('Commands:', 'line-room');
  printLine('  go &lt;direction&gt;   — north / south / east / west (or n/s/e/w)', 'line-normal');
  printLine('  look             — describe the current room', 'line-normal');
  printLine('  pick up &lt;item&gt;  — pick up an item from the floor', 'line-normal');
  printLine('  use &lt;item&gt;      — use an item from your inventory', 'line-normal');
  printLine('  fight            — attack the enemy in this room', 'line-normal');
  printLine('  status           — show HP, attack, and inventory', 'line-normal');
}

// --- Room description ---
function describeRoom() {
  printLine(currentRoom.name, 'line-room');
  printLine(currentRoom.desc, 'line-normal');

  const exitList = Object.keys(currentRoom.exits);
  printLine('Exits: ' + exitList.join(', '), 'line-system');

  if (currentRoom.items.length) {
    printLine('Items: ' + currentRoom.items.map(i => i.desc).join(', '), 'line-item');
  }

  const enemy = currentRoom.enemy;
  if (enemy && enemy.hp > 0) {
    printLine('Enemy: ' + enemy.name + ' (' + enemy.hp + '/' + enemy.maxHp + ' HP) — blocks your path!', 'line-danger');
  }
}

// --- Win / lose ---
function endGame(won) {
  gameOver = true;
  const msgEl = document.getElementById('end-message');

  if (won) {
    msgEl.className = 'win';
    msgEl.innerHTML = 'You escaped the dungeon!<br><small>Well done, ' + player.name + '.</small>';
  } else {
    msgEl.className = 'lose';
    msgEl.innerHTML = 'You have been defeated.<br><small>Better luck next time, ' + player.name + '.</small>';
  }

  setTimeout(() => {
    hide('game-screen');
    show('end-screen');
  }, 1200);
}

// --- Status bar update ---
function updateStatus() {
  document.getElementById('player-name').textContent = player.name;

  const hpPct = Math.max(0, (player.hp / player.maxHp) * 100);
  document.getElementById('hp-bar').style.width = hpPct + '%';
  document.getElementById('hp-bar').style.background =
    hpPct > 50 ? '#22c55e' : hpPct > 25 ? '#f59e0b' : '#ef4444';
  document.getElementById('hp-text').textContent = player.hp + '/' + player.maxHp;
  document.getElementById('atk-text').textContent = getPlayerAttack();

  const inv = player.inventory;
  document.getElementById('inventory-text').textContent =
    inv.length ? inv.map(i => i.name).join(', ') : 'empty';
}

// --- Helpers ---
function getPlayerAttack() {
  return player.baseAttack + (player.weapon ? player.weapon.bonus : 0);
}

function printLine(text, cls) {
  const log = document.getElementById('log');
  const p = document.createElement('p');
  p.className = cls || 'line-normal';
  p.innerHTML = text;
  log.appendChild(p);
  log.scrollTop = log.scrollHeight;
}

function printDivider() {
  const log = document.getElementById('log');
  const hr = document.createElement('hr');
  hr.className = 'divider';
  log.appendChild(hr);
  log.scrollTop = log.scrollHeight;
}

function show(id) { document.getElementById(id).classList.remove('hidden'); }
function hide(id) { document.getElementById(id).classList.add('hidden'); }

// --- Keyboard support ---
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('name-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') startGame();
  });
  document.addEventListener('keydown', e => {
    const cmdInput = document.getElementById('cmd-input');
    if (e.key === 'Enter' && document.activeElement === cmdInput) submitCommand();
  });
});
