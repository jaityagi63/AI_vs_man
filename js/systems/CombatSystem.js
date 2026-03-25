/**
 * CombatSystem.js
 * Defines moves, hitboxes, damage values, and combat resolution.
 */
const CombatSystem = {
    // === PLAYER MOVES ===
    PLAYER_MOVES: {
        light: {
            name: 'Quick Strike',
            damage: 8,
            staminaCost: 5,
            duration: 300,
            range: 80,
            hitstun: 200,
            comboWindow: 350,
            knockback: 40,
            type: 'light',
        },
        heavy: {
            name: 'Power Crush',
            damage: 22,
            staminaCost: 18,
            duration: 550,
            range: 90,
            hitstun: 400,
            comboWindow: 200,
            knockback: 90,
            type: 'heavy',
        },
        special: {
            name: 'Dragon Wave',
            damage: 35,
            staminaCost: 30,
            duration: 700,
            range: 200,
            hitstun: 500,
            comboWindow: 0,
            knockback: 150,
            type: 'special',
        },
        dash_attack: {
            name: 'Blitz Rush',
            damage: 14,
            staminaCost: 12,
            duration: 400,
            range: 180,
            hitstun: 350,
            comboWindow: 300,
            knockback: 70,
            type: 'light',
        },
        counter: {
            name: 'Counter',
            damage: 28,
            staminaCost: 20,
            duration: 600,
            range: 85,
            hitstun: 450,
            comboWindow: 0,
            knockback: 100,
            type: 'counter',
        },
        aerial: {
            name: 'Sky Drop',
            damage: 18,
            staminaCost: 15,
            duration: 500,
            range: 75,
            hitstun: 380,
            comboWindow: 200,
            knockback: 80,
            type: 'light',
        },
    },

    // === BOSS MOVES ===
    BOSS_MOVES: {
        light: {
            name: 'Claw Slash',
            damage: 7,
            duration: 320,
            range: 85,
            hitstun: 180,
            knockback: 35,
        },
        heavy: {
            name: 'Nemesis Smash',
            damage: 20,
            duration: 600,
            range: 100,
            hitstun: 420,
            knockback: 100,
        },
        special: {
            name: 'Dark Pulse',
            damage: 30,
            duration: 750,
            range: 220,
            hitstun: 550,
            knockback: 160,
        },
        approach: {
            name: 'Rush In',
            damage: 0,
            duration: 300,
            range: 0,
            hitstun: 0,
            knockback: 0,
            isMovement: true,
        },
        dodge: {
            name: 'Shadow Step',
            damage: 0,
            duration: 250,
            range: 0,
            hitstun: 0,
            knockback: 0,
            isMovement: true,
        },
        counter: {
            name: 'Nemesis Counter',
            damage: 25,
            duration: 400,
            range: 85,
            hitstun: 400,
            knockback: 120,
        },
        counter_strike: {
            name: 'Parry Counter',
            damage: 18,
            duration: 350,
            range: 80,
            hitstun: 350,
            knockback: 80,
        },
        parry: {
            name: 'Perfect Parry',
            damage: 15,
            duration: 300,
            range: 80,
            hitstun: 300,
            knockback: 60,
        },
        dodge_punish: {
            name: 'Dodge Punish',
            damage: 20,
            duration: 450,
            range: 90,
            hitstun: 380,
            knockback: 90,
        },
        block_retaliate: {
            name: 'Block Retaliate',
            damage: 14,
            duration: 350,
            range: 80,
            hitstun: 280,
            knockback: 60,
        },
        anti_air: {
            name: 'Rising Fist',
            damage: 22,
            duration: 400,
            range: 80,
            hitstun: 450,
            knockback: 120,
        },
        anti_dash: {
            name: 'Intercept',
            damage: 16,
            duration: 350,
            range: 100,
            hitstun: 350,
            knockback: 70,
        },
        bait_counter: {
            name: 'Counter Bait',
            damage: 18,
            duration: 500,
            range: 90,
            hitstun: 350,
            knockback: 80,
        },
        idle: {
            name: 'Wait',
            damage: 0,
            duration: 500,
            range: 0,
            hitstun: 0,
            knockback: 0,
        },
    },

    // Returns true if attack lands (within range and angle)
    checkHit(attacker, defender, range) {
        const dist = Math.abs(attacker.x - defender.x);
        const facing = attacker.x < defender.x ? 1 : -1;
        const dir = defender.x - attacker.x;
        const inFront = facing > 0 ? dir > 0 : dir < 0;
        return inFront && dist <= range;
    },

    // Block reduces damage
    resolveBlock(damage, isBlocking) {
        if (!isBlocking) return { finalDamage: damage, blocked: false };
        const reduction = 0.75;
        return { finalDamage: Math.ceil(damage * (1 - reduction)), blocked: true };
    },

    // Critical hit check
    checkCrit(comboCount) {
        const critChance = Math.min(0.4, 0.05 + comboCount * 0.03);
        return Math.random() < critChance;
    },

    // Damage after crit
    applyCrit(damage, isCrit) {
        return isCrit ? Math.round(damage * 1.75) : damage;
    },
};

window.CombatSystem = CombatSystem;
