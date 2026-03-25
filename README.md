# 🤖⚔️ AI BOSS FIGHTER

<div align="center">

**The Boss That Never Forgets**

*A browser-based fighting game featuring an adaptive AI boss that learns your playstyle and evolves into your personal nemesis across every session.*

[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Phaser](https://img.shields.io/badge/Phaser_3-8C0000?style=for-the-badge&logo=phaser&logoColor=white)](https://phaser.io/)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

[▶ Play Now](#-play-now) · [Features](#-features) · [Controls](#️-controls) · [Architecture](#-architecture) · [Roadmap](#-roadmap)

</div>

---

## 🎮 Overview

**AI Boss Fighter** is a fully browser-based 2D fighting game where you battle an intelligent boss that **learns your fighting style in real-time** and **retains that knowledge permanently** across every gaming session. The more you play, the more dangerous your nemesis becomes — adapting specifically to counter *your* tendencies, combos, and patterns.

> ⚠️ **Warning:** The boss never forgets. By session 5, it knows your opener. By session 10, it knows everything.

---

## ✨ Features

### 🧠 Adaptive AI System
| Capability | Description |
|---|---|
| **Real-time Pattern Recognition** | Tracks every move you make during combat |
| **Persistent Memory** | Boss knowledge saved to `localStorage` — survives browser restarts |
| **Learned Counters** | After 5+ repeated uses, boss learns a specific counter to your move |
| **Progressive Difficulty** | Boss Level increases every fight; faster, stronger, more reactive |
| **Combo Analysis** | Detects your favorite 2–3 move sequences and prepares bait/counter tactics |
| **Aggression Profiling** | Adjusts from defensive to aggressive based on your play style |
| **Visual Learning Indicators** | Brain aura animation + purple notification when boss adapts |

### ⚔️ Combat System
- **6 Player Moves** — Light, Heavy, Special, Dash Attack, Counter, Aerial
- **Stamina System** — Every move costs stamina; blocks drain stamina
- **Combo Chaining** — Connect hits for escalating combos up to ×99
- **Critical Hits** — Combo count increases crit chance (up to 40%)
- **Block & Counter** — Block reduces 75% damage; perfect counter reverses the blow
- **Double Jump** — Mid-air mobility for platform navigation
- **Knockback Physics** — Phaser Arcade physics with authentic fighting game feel

### 🎨 Visual Design
- **Procedural Textures** — All sprites and backgrounds generated at runtime (zero external assets)
- **Cyberpunk Night City** — Animated skyline with neon-lit building windows
- **Particle Systems** — Hit sparks, special effects, dash trails
- **Neon HUD** — Health bars, stamina bars, AI brain meter, combo counter
- **Floating Damage Numbers** — Color-coded by hit type (light / heavy / crit / boss)
- **Screen Shake** — Intensity-scaled feedback on heavy impacts
- **Animated Main Menu** — Neural network particle canvas background

### 💾 Persistence
- Automatic save on every fight end — no manual save needed
- Full session history (last 20 fights retained)
- Player XP, levels, and unlocked moves persist across sessions
- **Reset Boss Memory** available in the Stats panel if you want a fresh start

---

## 🚀 Play Now

**No installation. No build step. No server required.**

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/ai-boss-fighter.git

# Open the game
cd ai-boss-fighter
start index.html        # Windows
open index.html         # macOS
xdg-open index.html     # Linux
```

> ✅ Works in **Chrome**, **Edge**, **Firefox**, and **Safari**.  
> 📱 Desktop-first; mobile layout supported.

---

## 🕹️ Controls

| Key | Action | Unlock Level |
|-----|--------|:---:|
| `A` / `D` | Move Left / Right | 1 |
| `W` | Jump (press again → Double Jump) | 1 |
| `S` (hold) | Block (−75% incoming damage) | 1 |
| `J` | **Light Attack** — Quick Strike (8 dmg, low stamina) | 1 |
| `K` | **Heavy Attack** — Power Crush (22 dmg, high knockback) | 1 |
| `L` | **Special Attack** — Dragon Wave (35 dmg, long range) | 3 |
| `U` | **Dash** (hold `J` during = Dash Attack) | 2 |
| `I` | **Counter** — Reverses the next boss attack | 4 |
| `ESC` | Toggle controls overlay | — |

---

## 🏗️ Architecture

```
ai-boss-fighter/
├── index.html                  # Entry point + full HTML UI overlay
├── README.md
├── css/
│   └── style.css               # Cyberpunk design system, animations, HUD
└── js/
    ├── main.js                 # Phaser config + boot → menu → game flow
    ├── ai/
    │   ├── BossAI.js           # Real-time AI decisions (Q-learning style)
    │   └── PatternMemory.js    # Persistent pattern tracking (localStorage)
    ├── systems/
    │   ├── CombatSystem.js     # All move data, hit detection, block/crit
    │   └── SaveSystem.js       # Player XP, levels, move unlock gates
    └── scenes/
        ├── BootScene.js        # Procedural texture generation (no external files)
        ├── GameScene.js        # Main game loop — input, physics, combat, VFX
        └── UIScene.js          # Main menu controller + stats panel
```

### AI Decision Flow

```
Every ~400ms (faster at higher boss levels):
  ┌─────────────────────────────────────────┐
  │  Read game state (distance, HP, action) │
  └────────────────┬────────────────────────┘
                   ▼
  ┌─────────────────────────────────────────┐
  │  Check learned counters for player move │◄── PatternMemory
  └────────────────┬────────────────────────┘
                   ▼
  ┌─────────────────────────────────────────┐
  │  Apply Q-table weights × aggression     │
  │  bias × desperation mode × HP delta     │
  └────────────────┬────────────────────────┘
                   ▼
  ┌─────────────────────────────────────────┐
  │  Weighted random action selection       │
  └────────────────┬────────────────────────┘
                   ▼
  ┌─────────────────────────────────────────┐
  │  Execute: attack / dodge / block /      │
  │  approach / counter / anti-air          │
  └─────────────────────────────────────────┘
```

### What The Boss Learns
| Your Habit | Boss Response |
|---|---|
| Spam Light attacks | Learns `parry` counter |
| Spam Heavy attacks | Learns `dodge and punish` |
| Spam Special | Learns `block and retaliate` |
| Frequent dashing | Learns `intercept` timing |
| Frequent jumping | Learns `anti-air` fist |
| Counter spamming | Learns `counter bait` trick |

---

## 📊 AI Level Scaling

| Boss Level | Reaction Time | Aggression | Counter Chance | Max HP |
|:---:|:---:|:---:|:---:|:---:|
| 1 | 580ms | 34% | 15% | 100 |
| 5 | 480ms | 50% | 35% | 140 |
| 10 | 380ms | 65% | 60% | 190 |
| 15 | 280ms | 75% | 77% | 240 |
| 20 | 200ms | 90% | 85% | 290 |

---

## 🛣️ Roadmap

### Phase 1 — MVP ✅ Complete
- [x] Full combat system (6 moves)
- [x] Adaptive AI with persistent pattern memory
- [x] LocalStorage save system
- [x] Procedural visual design + particle effects
- [x] Combo system, critical hits, stamina
- [x] AI learning notifications (brain aura)
- [x] Stats panel with learned counters

### Phase 2 — Core Features 🔲
- [ ] Firebase Firestore for cross-device persistence
- [ ] Multiple combat arenas with environmental hazards
- [ ] Deep Q-Network (DQN) reinforcement learning upgrade
- [ ] Player ability tree (aggressive / defensive / balanced)
- [ ] Move list overlay in-game

### Phase 3 — Polish 🔲
- [ ] Open world map with roaming boss
- [ ] 20+ player moves
- [ ] AI learning analytics dashboard
- [ ] Web Audio API procedural soundtrack
- [ ] Tutorial system

### Phase 4 — Advanced 🔲
- [ ] Cloud-based AI model sync
- [ ] Procedural combo generation
- [ ] Replay system
- [ ] Leaderboards
- [ ] Achievement system

---

## 🛠️ Tech Stack

| Technology | Usage |
|---|---|
| **Phaser 3** | Game engine, physics, rendering, scene management |
| **HTML5 Canvas / WebGL** | Hardware-accelerated rendering via Phaser |
| **Vanilla JS (ES6+)** | All game logic, AI, state management |
| **Web Audio API** | Procedural sound effects (no audio files) |
| **CSS3** | Full UI overlay, animations, glassmorphism |
| **LocalStorage** | Persistent AI memory + player save data |
| **Google Fonts** | Orbitron, Share Tech Mono, Rajdhani |

---

## 🤝 Contributing

Contributions are welcome! Feel free to open issues or pull requests for:
- New boss attack patterns
- Additional arenas
- AI improvements
- Bug fixes

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">

*Built with ❤️ and a lot of neural network thinking*

**⭐ Star this repo if the boss beats you more than 3 times**

</div>
