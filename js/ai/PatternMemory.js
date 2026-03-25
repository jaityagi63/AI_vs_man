/**
 * PatternMemory.js
 * Stores and analyzes player combat patterns for the AI boss.
 * Persists to LocalStorage across sessions.
 */
class PatternMemory {
  constructor() {
    this.STORAGE_KEY = 'aiboss_memory_v2';
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch(e) {}
    return this._defaultData();
  }

  _defaultData() {
    return {
      totalFights: 0,
      totalPlayerWins: 0,
      totalBossWins: 0,
      bossLevel: 1,
      bossXP: 0,
      moveFrequency: {},       // move -> count
      comboSequences: {},      // "move1-move2-move3" -> count
      preferredDistance: 'mid',
      aggressionScore: 0.5,    // 0=defensive 1=aggressive
      blockFrequency: 0,
      jumpFrequency: 0,
      dashFrequency: 0,
      counterFrequency: 0,
      favoriteOpener: null,
      mostDangerousCombo: null,
      learnedCounters: {},     // playerMove -> bossCounter
      weaknesses: [],
      sessionHistory: [],       // last N sessions summary
      lastFightDate: null,
    };
  }

  save() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data));
    } catch(e) {
      console.warn('Could not save boss memory:', e);
    }
  }

  reset() {
    this.data = this._defaultData();
    this.save();
  }

  // Record a player action
  recordMove(moveName) {
    if (!this.data.moveFrequency[moveName]) {
      this.data.moveFrequency[moveName] = 0;
    }
    this.data.moveFrequency[moveName]++;
  }

  // Record a combo sequence (array of move names)
  recordCombo(moves) {
    if (!moves || moves.length < 2) return;
    const key = moves.slice(-3).join('-');
    if (!this.data.comboSequences[key]) {
      this.data.comboSequences[key] = 0;
    }
    this.data.comboSequences[key]++;
  }

  recordBlock() { this.data.blockFrequency++; }
  recordJump()  { this.data.jumpFrequency++;  }
  recordDash()  { this.data.dashFrequency++;  }
  recordCounter() { this.data.counterFrequency++; }

  // Update boss knowledge at end of session
  endSession(playerWon, sessionStats) {
    this.data.totalFights++;
    if (playerWon) this.data.totalPlayerWins++;
    else this.data.totalBossWins++;

    // Gain XP — more XP if player won (boss learns from defeat)
    const xpGain = playerWon ? 150 : 60;
    this.data.bossXP += xpGain;

    const xpNeeded = this.data.bossLevel * 200;
    if (this.data.bossXP >= xpNeeded) {
      this.data.bossXP -= xpNeeded;
      this.data.bossLevel = Math.min(this.data.bossLevel + 1, 20);
    }

    // Compute aggression score from move frequency
    const totalMoves = Object.values(this.data.moveFrequency).reduce((a,b)=>a+b, 0) || 1;
    const heavyMoves = (this.data.moveFrequency['heavy'] || 0) + (this.data.moveFrequency['special'] || 0);
    const lightMoves = this.data.moveFrequency['light'] || 0;
    this.data.aggressionScore = Math.min(1, (heavyMoves / totalMoves) * 2);

    // Favorite opener
    const seqEntries = Object.entries(this.data.comboSequences);
    if (seqEntries.length > 0) {
      seqEntries.sort((a,b) => b[1]-a[1]);
      this.data.favoriteOpener = seqEntries[0][0].split('-')[0];
      this.data.mostDangerousCombo = seqEntries[0][0];
    }

    // Build learned counters
    const topMoves = Object.entries(this.data.moveFrequency)
      .sort((a,b) => b[1]-a[1])
      .slice(0, 3)
      .map(([m]) => m);

    topMoves.forEach(move => {
      // Assign counter based on move type
      if (!this.data.learnedCounters[move]) {
        const counters = {
          light: 'counter_strike',
          heavy: 'dodge_and_punish',
          special: 'block_and_retaliate',
          dash: 'anti_dash',
          jump: 'anti_air',
        };
        this.data.learnedCounters[move] = counters[move] || 'dodge';
      }
    });

    this.data.lastFightDate = new Date().toISOString();
    this.data.sessionHistory.push({
      date: this.data.lastFightDate,
      playerWon,
      ...sessionStats,
    });
    if (this.data.sessionHistory.length > 20) {
      this.data.sessionHistory = this.data.sessionHistory.slice(-20);
    }

    this.save();
  }

  // Get top N most used player moves
  getTopMoves(n = 3) {
    return Object.entries(this.data.moveFrequency)
      .sort((a,b) => b[1]-a[1])
      .slice(0, n)
      .map(([move, count]) => ({ move, count }));
  }

  // Get top N most used combos
  getTopCombos(n = 3) {
    return Object.entries(this.data.comboSequences)
      .sort((a,b) => b[1]-a[1])
      .slice(0, n)
      .map(([combo, count]) => ({ combo, count }));
  }

  hasMemory() {
    return this.data.totalFights > 0;
  }

  getSummaryText() {
    if (!this.hasMemory()) return 'No boss memory. This is a fresh opponent.';
    const { bossLevel, totalFights, totalPlayerWins } = this.data;
    const winRate = totalFights > 0 ? Math.round((totalPlayerWins/totalFights)*100) : 0;
    return `Lvl ${bossLevel} Boss | ${totalFights} fights | Your win rate: ${winRate}%`;
  }
}

window.PatternMemory = PatternMemory;
