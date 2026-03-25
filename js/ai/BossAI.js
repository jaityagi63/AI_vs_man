/**
 * BossAI.js
 * Real-time adaptive AI combat controller.
 * Uses Q-Learning style decision tables + pattern memory.
 */
class BossAI {
    constructor(memory) {
        this.memory = memory;
        this.level = memory.data.bossLevel;

        // Short-term session tracking
        this.sessionMoves = [];
        this.sessionDamageDealt = 0;
        this.sessionDamageReceived = 0;
        this.adaptationScore = 0;     // goes up as AI learns this session
        this.learnedThisSession = []; // notifications to show player

        // Q-table: state -> action -> value
        // States: [distance, playerAction, myHP, theirHP]
        this.qTable = this._initQTable();

        // Current active counter strategy
        this.activeCounter = null;
        this.counterCooldown = 0;

        // Behavior state machine
        this.state = 'idle'; // idle | aggressive | defensive | bait | counter
        this.stateTimer = 0;
        this.lastPlayerMove = null;
        this.consecutivePlayerMoves = {};

        // Adapt parameters based on level
        this.learningRate = 0.1 + (this.level * 0.025);
        this.aggressionBase = Math.min(0.9, 0.3 + this.level * 0.04);
        this.reactionWindow = Math.max(300, 800 - this.level * 30); // ms
        this.counterChance = Math.min(0.85, 0.1 + this.level * 0.05);

        // Load long-term counters
        this.learnedCounters = { ...memory.data.learnedCounters };

        this.ADAPTATION_THRESHOLD = 5; // hits before adapting
        this.sessionHitCounts = {};
    }

    _initQTable() {
        // Simplified Q-table mapping situation -> boss action weights
        return {
            'far': { light: 0.1, heavy: 0.1, special: 0.3, approach: 0.7, dodge: 0.4, block: 0.1 },
            'mid': { light: 0.6, heavy: 0.5, special: 0.4, approach: 0.4, dodge: 0.5, block: 0.4 },
            'close': { light: 0.8, heavy: 0.6, special: 0.2, approach: 0.1, dodge: 0.6, block: 0.5 },
            'hitstun': { light: 0.9, heavy: 0.8, special: 0.6, approach: 0.3, dodge: 0.1, block: 0.0 },
        };
    }

    // Called every frame. Returns an action object.
    update(dt, bossState, playerState) {
        this.stateTimer -= dt;
        if (this.counterCooldown > 0) this.counterCooldown -= dt;

        const dist = this._getDistance(bossState, playerState);
        const distKey = dist < 120 ? 'close' : dist < 260 ? 'mid' : 'far';

        // Detect if player is attacking
        const playerAttacking = playerState.isAttacking;
        const playerMove = playerState.currentMove;

        // Track player moves for short-term memory
        if (playerMove && playerMove !== this.lastPlayerMove) {
            this._recordPlayerMove(playerMove);
            this.lastPlayerMove = playerMove;
        }

        // Decide action
        const action = this._decide(distKey, bossState, playerState, playerAttacking);
        return action;
    }

    _recordPlayerMove(move) {
        this.sessionMoves.push(move);
        this.memory.recordMove(move);

        if (!this.sessionHitCounts[move]) this.sessionHitCounts[move] = 0;
        this.sessionHitCounts[move]++;

        // Check adaptation threshold
        if (this.sessionHitCounts[move] >= this.ADAPTATION_THRESHOLD) {
            this._adaptToMove(move);
        }

        // Track combos
        if (this.sessionMoves.length >= 2) {
            this.memory.recordCombo(this.sessionMoves.slice(-3));
        }
    }

    _adaptToMove(move) {
        const counterMap = {
            light: { counter: 'parry', msg: `Boss learned to parry your ${move} attacks!` },
            heavy: { counter: 'dodge_punish', msg: `Boss learned to dodge and punish your heavy!` },
            special: { counter: 'block_retaliate', msg: `Boss learned to block your special!` },
            dash: { counter: 'anti_dash', msg: `Boss learned to read your dash timing!` },
            jump: { counter: 'anti_air', msg: `Boss learned your jump patterns!` },
            counter: { counter: 'bait_counter', msg: `Boss learned to bait your counter moves!` },
        };

        const adaptation = counterMap[move] || { counter: 'dodge', msg: `Boss adapted to your ${move}!` };

        if (!this.learnedCounters[move]) {
            this.learnedCounters[move] = adaptation.counter;
            this.memory.learnedCounters[move] = adaptation.counter;
            this.adaptationScore += 15;
            this.learnedThisSession.push(adaptation.msg);

            // Update Q-table for this move type
            const states = ['close', 'mid', 'far'];
            states.forEach(s => {
                if (this.qTable[s]) {
                    // Boost counter actions
                    this.qTable[s].dodge = Math.min(1, (this.qTable[s].dodge || 0) + 0.15);
                    this.qTable[s].block = Math.min(1, (this.qTable[s].block || 0) + 0.1);
                    this.qTable[s].special = Math.min(1, (this.qTable[s].special || 0) + 0.05);
                }
            });

            return adaptation.msg;
        }
        return null;
    }

    _decide(distKey, bossState, playerState, playerAttacking) {
        const bossHP = bossState.hp / bossState.maxHp;
        const playerHP = playerState.hp / playerState.maxHp;
        const weights = { ...this.qTable[distKey] };

        // Personality adjustments based on level and session learning
        const aggression = Math.min(1, this.aggressionBase + this.adaptationScore * 0.003);

        // Low HP desperation mode
        if (bossHP < 0.25) {
            weights.special = Math.min(1, (weights.special || 0) + 0.4);
            weights.heavy = Math.min(1, (weights.heavy || 0) + 0.3);
            weights.dodge = Math.min(1, (weights.dodge || 0) + 0.2);
        }

        // Player is attacking — check for counter opportunity
        if (playerAttacking && this.counterCooldown <= 0) {
            const counter = this.learnedCounters[playerState.currentMove];
            if (counter && Math.random() < this.counterChance) {
                this.counterCooldown = 1500;
                return { type: 'counter', counterType: counter, priority: 'high' };
            }
            // Even without learned counter, higher level = more reactive
            if (Math.random() < (this.level / 30)) {
                return { type: 'dodge', priority: 'high' };
            }
        }

        // Player HP very low — go aggressive
        if (playerHP < 0.3) {
            weights.approach = Math.min(1, (weights.approach || 0) + 0.3);
            weights.heavy = Math.min(1, (weights.heavy || 0) + 0.2);
        }

        // Player tends to block — use grabs / specials
        if (this.memory.data.blockFrequency > 10) {
            weights.special = Math.min(1, (weights.special || 0) + 0.2);
        }

        // Player tends to jump — boost anti-air
        if (this.memory.data.jumpFrequency > 8 && playerState.isJumping) {
            return { type: 'anti_air', priority: 'high' };
        }

        // Pick weighted random action
        return this._weightedChoice(weights, aggression);
    }

    _weightedChoice(weights, aggression) {
        const actions = Object.keys(weights);
        let total = 0;
        const biased = {};
        actions.forEach(a => {
            // Bias towards aggressive actions based on aggression level
            const aggressiveActions = ['light', 'heavy', 'special', 'approach'];
            const bias = aggressiveActions.includes(a) ? aggression : (1 - aggression * 0.5);
            biased[a] = weights[a] * bias;
            total += biased[a];
        });

        let r = Math.random() * total;
        for (const a of actions) {
            r -= biased[a];
            if (r <= 0) return { type: a, priority: 'normal' };
        }
        return { type: 'idle', priority: 'normal' };
    }

    _getDistance(boss, player) {
        return Math.abs(player.x - boss.x);
    }

    popLearnedNotifications() {
        const msgs = [...this.learnedThisSession];
        this.learnedThisSession = [];
        return msgs;
    }

    getAdaptationLevel() {
        return Math.min(100, this.adaptationScore);
    }

    endSession(playerWon, stats) {
        this.memory.endSession(playerWon, {
            bossAdaptation: this.adaptationScore,
            playerMovesRecorded: this.sessionMoves.length,
            ...stats,
        });
    }
}

window.BossAI = BossAI;
