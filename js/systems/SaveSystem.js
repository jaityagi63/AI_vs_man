/**
 * SaveSystem.js
 * Handles player progression saves.
 */
const SaveSystem = {
    PLAYER_KEY: 'aiboss_player_v2',

    defaultPlayer() {
        return {
            level: 1,
            xp: 0,
            wins: 0,
            losses: 0,
            totalDamageDealt: 0,
            bestCombo: 0,
            unlockedMoves: ['light', 'heavy'],
            abilityPoints: 0,
            stats: {
                attack: 1,
                defense: 1,
                speed: 1,
                stamina: 1,
            },
        };
    },

    loadPlayer() {
        try {
            const raw = localStorage.getItem(this.PLAYER_KEY);
            if (raw) return { ...this.defaultPlayer(), ...JSON.parse(raw) };
        } catch (e) { }
        return this.defaultPlayer();
    },

    savePlayer(data) {
        try {
            localStorage.setItem(this.PLAYER_KEY, JSON.stringify(data));
        } catch (e) {
            console.warn('Save failed:', e);
        }
    },

    resetPlayer() {
        localStorage.removeItem(this.PLAYER_KEY);
    },

    // XP thresholds
    xpForLevel(level) {
        return level * 300;
    },

    addXP(playerData, amount) {
        playerData.xp += amount;
        const needed = this.xpForLevel(playerData.level);
        if (playerData.xp >= needed) {
            playerData.xp -= needed;
            playerData.level++;
            playerData.abilityPoints++;
            // Unlock moves based on level
            const moveUnlocks = {
                2: 'dash_attack',
                3: 'special',
                4: 'counter',
                6: 'aerial',
            };
            if (moveUnlocks[playerData.level] && !playerData.unlockedMoves.includes(moveUnlocks[playerData.level])) {
                playerData.unlockedMoves.push(moveUnlocks[playerData.level]);
                return { leveledUp: true, newMove: moveUnlocks[playerData.level], level: playerData.level };
            }
            return { leveledUp: true, newMove: null, level: playerData.level };
        }
        return { leveledUp: false };
    },
};

window.SaveSystem = SaveSystem;
