/**
 * GameScene.js  — Main combat scene
 * Handles all game logic: player input, physics, AI tick, combat resolution, VFX.
 */
class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene' });
    }

    // ───────────────────────────────────────────────────────────
    //  INIT & CREATE
    // ───────────────────────────────────────────────────────────
    create() {
        this.W = this.scale.width;
        this.H = this.scale.height;

        // Systems
        this.memory = new PatternMemory();
        this.bossAI = new BossAI(this.memory);
        this.playerData = SaveSystem.loadPlayer();

        // Session stats
        this.stats = {
            combo: 0,
            maxCombo: 0,
            damageDealt: 0,
            damageTaken: 0,
            roundsWon: 0,
            roundsLost: 0,
        };

        this.roundTime = 99;
        this.roundNumber = 1;
        this.gameActive = false;
        this.roundActive = false;

        this._buildArena();
        this._buildPlayer();
        this._buildBoss();
        this._buildVFX();
        this._buildInput();
        this._buildAudio();

        // Start round after brief delay
        this.time.delayedCall(600, () => this._startRound());

        // Show game container
        document.getElementById('loading-screen').style.display = 'none';
        document.getElementById('game-container').style.display = 'block';
        document.getElementById('main-menu').classList.add('hidden');

        // Setup UI event listeners
        this._setupUIListeners();

        // Round timer
        this.roundTimer = this.time.addEvent({
            delay: 1000,
            callback: this._tickTimer,
            callbackScope: this,
            loop: true,
            paused: true,
        });

        // AI decision timer
        this.aiTimer = this.time.addEvent({
            delay: Math.max(200, 600 - this.bossAI.level * 20),
            callback: this._tickAI,
            callbackScope: this,
            loop: true,
        });

        // AI notification check
        this.time.addEvent({
            delay: 800,
            callback: this._checkAINotifications,
            callbackScope: this,
            loop: true,
        });

        // Update brain bar
        this._updateBrainUI();
        this._updateHUD();
    }

    // ───────────────────────────────────────────────────────────
    //  ARENA
    // ───────────────────────────────────────────────────────────
    _buildArena() {
        // Background
        this.add.image(this.W / 2, this.H / 2, 'background').setDisplaySize(this.W, this.H);

        // Ground group
        this.platforms = this.physics.add.staticGroup();

        // Main ground
        const groundY = this.H - 60;
        const ground = this.platforms.create(this.W / 2, groundY, 'ground')
            .setDisplaySize(this.W, 40)
            .refreshBody();

        // Floating platforms
        const platData = [
            { x: this.W * 0.18, y: groundY - 120 },
            { x: this.W * 0.5, y: groundY - 160 },
            { x: this.W * 0.82, y: groundY - 120 },
        ];
        platData.forEach(p => {
            this.platforms.create(p.x, p.y, 'platform')
                .setDisplaySize(160, 18)
                .refreshBody();
        });

        // Neon ground line glow
        const gfx = this.add.graphics();
        gfx.lineStyle(2, 0x00f5ff, 0.6);
        gfx.moveTo(0, groundY - 20);
        gfx.lineTo(this.W, groundY - 20);
        gfx.strokePath();

        // Animated scan lines
        this.scanlines = [];
        for (let i = 0; i < 3; i++) {
            const sl = this.add.graphics();
            sl.lineStyle(1, 0x00f5ff, 0.08);
            sl.moveTo(0, 0); sl.lineTo(this.W, 0);
            sl.strokePath();
            sl.y = (i / 3) * this.H;
            this.scanlines.push(sl);
        }

        this.groundY = groundY - 20;
    }

    // ───────────────────────────────────────────────────────────
    //  PLAYER
    // ───────────────────────────────────────────────────────────
    _buildPlayer() {
        const spawnX = this.W * 0.25;
        const spawnY = this.groundY - 40;

        this.player = this.physics.add.sprite(spawnX, spawnY, 'player_idle');
        this.player.setDisplaySize(48, 80);
        this.player.setCollideWorldBounds(true);
        this.player.setGravityY(800);
        this.player.setBounce(0);
        this.player.setDepth(10);

        this.physics.add.collider(this.player, this.platforms);

        // Player state
        this.pState = {
            hp: 100, maxHp: 100,
            stamina: 100, maxStamina: 100,
            staminaRegen: 18,
            facing: 1,
            isGrounded: false,
            isJumping: false,
            isBlocking: false,
            isAttacking: false,
            isHurt: false,
            isDashing: false,
            isCountering: false,
            currentMove: null,
            attackTimer: 0,
            hurtTimer: 0,
            dashTimer: 0,
            comboTimer: 0,
            comboMoves: [],
            speed: 220,
            jumpPower: -580,
        };

        // Player trail effect
        this.playerTrail = [];
        this.time.addEvent({
            delay: 50,
            callback: () => this._spawnTrail(this.player, 0x00f5ff),
            callbackScope: this,
            loop: true,
        });

        // Glow
        this.pGlow = this.add.graphics();
        this.pGlow.setDepth(9);
    }

    // ───────────────────────────────────────────────────────────
    //  BOSS
    // ───────────────────────────────────────────────────────────
    _buildBoss() {
        const spawnX = this.W * 0.75;
        const spawnY = this.groundY - 42;

        this.boss = this.physics.add.sprite(spawnX, spawnY, 'boss_idle');
        this.boss.setDisplaySize(52, 84);
        this.boss.setFlipX(true);
        this.boss.setCollideWorldBounds(true);
        this.boss.setGravityY(800);
        this.boss.setBounce(0);
        this.boss.setDepth(10);

        this.physics.add.collider(this.boss, this.platforms);

        // Scale health with boss level
        const bossMaxHp = 100 + (this.bossAI.level - 1) * 10;

        this.bState = {
            hp: bossMaxHp, maxHp: bossMaxHp,
            stamina: 100, maxStamina: 100,
            facing: -1,
            isGrounded: false,
            isAttacking: false,
            isBlocking: false,
            isHurt: false,
            currentMove: null,
            attackTimer: 0,
            hurtTimer: 0,
            pendingAction: null,
            speed: 150 + this.bossAI.level * 5,
            jumpPower: -550,
        };

        // Boss glow
        this.bGlow = this.add.graphics();
        this.bGlow.setDepth(9);

        // Brain aura (shows when learning)
        this.brainAura = this.add.image(spawnX, spawnY, 'brain_aura')
            .setAlpha(0).setDepth(8).setDisplaySize(120, 120);
    }

    // ───────────────────────────────────────────────────────────
    //  VFX
    // ───────────────────────────────────────────────────────────
    _buildVFX() {
        // Hit particles
        this.hitParticles = this.add.particles(0, 0, 'particle', {
            speed: { min: 80, max: 220 },
            scale: { start: 1, end: 0 },
            lifespan: 500,
            quantity: 0,
            tint: [0xffd700, 0xff4444, 0x00f5ff],
            emitting: false,
        });
        this.hitParticles.setDepth(20);

        // Special particles
        this.specialParticles = this.add.particles(0, 0, 'particle', {
            speed: { min: 60, max: 180 },
            scale: { start: 1.5, end: 0 },
            lifespan: 800,
            quantity: 0,
            tint: [0xbf00ff, 0x00f5ff, 0xff00ff],
            emitting: false,
        });
        this.specialParticles.setDepth(20);

        // Effects group
        this.effectRings = this.add.group();
        this.flashGraphics = this.add.graphics().setDepth(30);
        this.hitFlashes = [];
    }

    // ───────────────────────────────────────────────────────────
    //  INPUT
    // ───────────────────────────────────────────────────────────
    _buildInput() {
        const kb = this.input.keyboard;
        this.keys = {
            left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
            right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
            up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
            down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
            light: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
            heavy: kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
            special: kb.addKey(Phaser.Input.Keyboard.KeyCodes.L),
            dash: kb.addKey(Phaser.Input.Keyboard.KeyCodes.U),
            counter: kb.addKey(Phaser.Input.Keyboard.KeyCodes.I),
        };

        // One-shot key handlers
        this.keys.up.on('down', () => this._playerJump());
        this.keys.light.on('down', () => this._playerAttack('light'));
        this.keys.heavy.on('down', () => this._playerAttack('heavy'));
        this.keys.special.on('down', () => this._playerAttack('special'));
        this.keys.dash.on('down', () => this._playerDash());
        this.keys.counter.on('down', () => this._playerCounter());
    }

    _buildAudio() {
        // Create simple procedural audio cues using Web Audio API
        try {
            this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            this.audioCtx = null;
        }
    }

    _playSound(type) {
        if (!this.audioCtx) return;
        try {
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.connect(gain);
            gain.connect(this.audioCtx.destination);

            const sounds = {
                hit_light: { freq: 220, type: 'sawtooth', dur: 0.08, vol: 0.15 },
                hit_heavy: { freq: 110, type: 'sawtooth', dur: 0.15, vol: 0.2 },
                hit_special: { freq: 440, type: 'sine', dur: 0.3, vol: 0.25 },
                jump: { freq: 330, type: 'sine', dur: 0.1, vol: 0.1 },
                block: { freq: 180, type: 'square', dur: 0.06, vol: 0.12 },
                dash: { freq: 660, type: 'sine', dur: 0.08, vol: 0.1 },
                boss_attack: { freq: 100, type: 'sawtooth', dur: 0.2, vol: 0.18 },
                level_up: { freq: 523, type: 'sine', dur: 0.5, vol: 0.3 },
            };

            const s = sounds[type] || sounds.hit_light;
            osc.type = s.type;
            osc.frequency.setValueAtTime(s.freq, this.audioCtx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(s.freq * 0.5, this.audioCtx.currentTime + s.dur);
            gain.gain.setValueAtTime(s.vol, this.audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + s.dur);
            osc.start();
            osc.stop(this.audioCtx.currentTime + s.dur);
        } catch (e) { }
    }

    // ───────────────────────────────────────────────────────────
    //  UPDATE LOOP
    // ───────────────────────────────────────────────────────────
    update(time, delta) {
        const dt = delta / 1000;

        this._updateScanlines(dt);
        this._updateGlows();

        if (!this.roundActive) return;

        this._updatePlayerState(dt);
        this._updatePlayerMovement(dt);
        this._updateBossMovement(dt);
        this._updateCombat(dt);
        this._updateHUD();
        this._updateTrails();

        // Face toward opponent
        if (this.player.x < this.boss.x) {
            this.player.setFlipX(false); this.pState.facing = 1;
            this.boss.setFlipX(true); this.bState.facing = -1;
        } else {
            this.player.setFlipX(true); this.pState.facing = -1;
            this.boss.setFlipX(false); this.bState.facing = 1;
        }

        // Check grounded
        this.pState.isGrounded = this.player.body.blocked.down;
        this.bState.isGrounded = this.boss.body.blocked.down;
        if (this.pState.isGrounded) this.pState.isJumping = false;
    }

    _updateScanlines(dt) {
        this.scanlines.forEach((sl, i) => {
            sl.y = ((sl.y + dt * 80) % this.H);
        });
    }

    _updateGlows() {
        // Player glow
        this.pGlow.clear();
        const pColor = this.pState.isAttacking ? 0xffd700 :
            this.pState.isBlocking ? 0x00ff88 : 0x00f5ff;
        this.pGlow.fillStyle(pColor, 0.12);
        this.pGlow.fillEllipse(this.player.x, this.player.y + 30, 60, 20);

        // Boss glow
        this.bGlow.clear();
        const bColor = this.bState.isAttacking ? 0xff6b00 :
            this.bState.isBlocking ? 0x9900cc : 0xff2d55;
        this.bGlow.fillStyle(bColor, 0.12);
        this.bGlow.fillEllipse(this.boss.x, this.boss.y + 32, 65, 22);

        // Brain aura
        if (this.brainAura.alpha > 0) {
            this.brainAura.x = this.boss.x;
            this.brainAura.y = this.boss.y;
            this.brainAura.angle += 1;
        }
    }

    // ───────────────────────────────────────────────────────────
    //  PLAYER LOGIC
    // ───────────────────────────────────────────────────────────
    _updatePlayerState(dt) {
        const p = this.pState;

        // Timers
        if (p.attackTimer > 0) { p.attackTimer -= dt; if (p.attackTimer <= 0) { p.isAttacking = false; p.currentMove = null; } }
        if (p.hurtTimer > 0) { p.hurtTimer -= dt; if (p.hurtTimer <= 0) { p.isHurt = false; } }
        if (p.dashTimer > 0) { p.dashTimer -= dt; if (p.dashTimer <= 0) { p.isDashing = false; } }
        if (p.comboTimer > 0) { p.comboTimer -= dt; if (p.comboTimer <= 0) { p.comboMoves = []; } }

        // Blocking
        p.isBlocking = this.keys.down.isDown && p.isGrounded && !p.isAttacking && !p.isHurt;

        // Stamina regen (slower when blocking)
        const regenMultiplier = p.isBlocking ? 0.3 : 1;
        if (p.stamina < p.maxStamina) p.stamina = Math.min(p.maxStamina, p.stamina + p.staminaRegen * regenMultiplier * dt);

        // Update texture
        const tex = p.isHurt ? 'player_hurt' :
            p.isBlocking ? 'player_block' :
                p.isAttacking ? 'player_attack' :
                    p.isJumping ? 'player_jump' : 'player_idle';
        if (this.player.texture.key !== tex) this.player.setTexture(tex);
    }

    _updatePlayerMovement(dt) {
        const p = this.pState;
        if (p.isHurt || p.isDashing) return;

        const vx = this.player.body.velocity.x;
        let targetVx = 0;

        if (!p.isAttacking || !p.isGrounded) {
            if (this.keys.left.isDown) targetVx = -p.speed;
            if (this.keys.right.isDown) targetVx = p.speed;
        }

        this.player.setVelocityX(targetVx);
    }

    _playerJump() {
        if (!this.roundActive) return;
        const p = this.pState;
        if (p.isHurt || p.isDashing) return;
        if (p.isGrounded) {
            this.player.setVelocityY(p.jumpPower);
            p.isJumping = true;
            this.memory.recordJump();
            this._playSound('jump');
            this._spawnEffect(this.player.x, this.player.y + 30, 0x00f5ff, 0.4);
        } else {
            // Double jump
            if (!p.hasDoubleJumped) {
                this.player.setVelocityY(p.jumpPower * 0.8);
                p.hasDoubleJumped = true;
                this._spawnEffect(this.player.x, this.player.y, 0xbf00ff, 0.6);
                this._playSound('jump');
            }
        }
        if (p.isGrounded) p.hasDoubleJumped = false;
    }

    _playerAttack(type) {
        if (!this.roundActive) return;
        const p = this.pState;
        if (p.isHurt || p.isAttacking) return;

        const move = CombatSystem.PLAYER_MOVES[type];
        if (!move) return;
        if (!this.playerData.unlockedMoves.includes(type)) {
            this._showFloatingText('Move Locked!', this.player.x, this.player.y - 60, '#888');
            return;
        }
        if (p.stamina < move.staminaCost) {
            this._showFloatingText('No Stamina!', this.player.x, this.player.y - 60, '#ff8800');
            return;
        }

        p.stamina -= move.staminaCost;
        p.isAttacking = true;
        p.currentMove = type;
        p.attackTimer = move.duration / 1000;
        this.memory.recordMove(type);

        // Combo tracking
        p.comboMoves.push(type);
        p.comboTimer = 1.5;
        this.memory.recordCombo(p.comboMoves);

        // Execute hit check after short startup
        this.time.delayedCall(move.duration * 0.4, () => {
            this._resolvePlayerHit(type, move);
        });

        this._playSound(`hit_${move.type === 'special' ? 'special' : move.damage > 15 ? 'heavy' : 'light'}`);
        this._spawnAttackEffect(type);
    }

    _playerDash() {
        if (!this.roundActive) return;
        const p = this.pState;
        if (p.isHurt || p.isDashing || p.stamina < 12) return;
        p.stamina -= 12;
        p.isDashing = true;
        p.dashTimer = 0.25;
        const dashVx = p.facing * 420;
        this.player.setVelocityX(dashVx);
        this.memory.recordDash();
        this._playSound('dash');
        this._spawnEffect(this.player.x, this.player.y, 0x00f5ff, 0.7);

        // Dash attack if holding attack key
        this.time.delayedCall(50, () => {
            if (this.keys.light.isDown) this._playerAttack('dash_attack');
        });
    }

    _playerCounter() {
        if (!this.roundActive) return;
        const p = this.pState;
        if (p.isHurt || p.isAttacking || p.stamina < 20) return;
        p.stamina -= 20;
        p.isCountering = true;
        p.isAttacking = true;
        p.currentMove = 'counter';
        p.attackTimer = CombatSystem.PLAYER_MOVES.counter.duration / 1000;
        this.memory.recordCounter();
        this._playSound('dash');

        // Counter window
        this.time.delayedCall(100, () => {
            this._resolvePlayerHit('counter', CombatSystem.PLAYER_MOVES.counter);
            p.isCountering = false;
        });
    }

    _resolvePlayerHit(type, move) {
        const p = this.pState;
        const b = this.bState;

        if (CombatSystem.checkHit(
            { x: this.player.x },
            { x: this.boss.x },
            move.range
        )) {
            // Block?
            const { finalDamage, blocked } = CombatSystem.resolveBlock(move.damage, b.isBlocking);

            // Crit?
            const isCrit = CombatSystem.checkCrit(this.stats.combo);
            const damage = CombatSystem.applyCrit(finalDamage, isCrit);

            // Apply
            b.hp = Math.max(0, b.hp - damage);
            this.stats.damageDealt += damage;

            if (!blocked) {
                // Combo
                this.stats.combo++;
                this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.combo);

                // Knockback
                const kb = move.knockback * (p.facing > 0 ? 1 : -1);
                this.boss.setVelocityX(kb * 0.5);
                b.isHurt = true;
                b.hurtTimer = move.hitstun / 1000;
                b.isAttacking = false;
                b.pendingAction = null;
                this.boss.setTexture('boss_hurt');

                // Hitstun
                this.time.delayedCall(move.hitstun, () => { b.isHurt = false; });
            } else {
                this.stats.combo = 0;
                this._showFloatingText('BLOCKED', this.boss.x, this.boss.y - 60, '#9900cc');
                b.stamina -= 10;
            }

            // VFX
            const dmgClass = isCrit ? 'dmg-crit' : move.damage > 15 ? 'dmg-heavy' : 'dmg-light';
            const label = isCrit ? `💥 ${damage}!` : `${damage}`;
            this._showDamageNumber(label, this.boss.x, this.boss.y - 40, dmgClass);
            this._spawnHitEffect(this.boss.x, this.boss.y, isCrit ? 0xff0044 : 0xffd700);

            this._updateComboUI();
        } else {
            // Whiff
            this.stats.combo = 0;
            this._updateComboUI();
        }
    }

    // ───────────────────────────────────────────────────────────
    //  BOSS MOVEMENT
    // ───────────────────────────────────────────────────────────
    _updateBossMovement(dt) {
        const b = this.bState;
        if (b.isHurt) {
            this.boss.setVelocityX(this.boss.body.velocity.x * 0.85);
            return;
        }
        if (b.isAttacking) return;

        // Execute pending action
        if (b.pendingAction) {
            const action = b.pendingAction;
            b.pendingAction = null;
            this._executeBossAction(action);
        }
    }

    _tickAI() {
        if (!this.roundActive || this.bState.isHurt || this.bState.isAttacking) return;

        const bState = {
            x: this.boss.x, y: this.boss.y,
            hp: this.bState.hp, maxHp: this.bState.maxHp,
        };
        const pState = {
            x: this.player.x, y: this.player.y,
            hp: this.pState.hp, maxHp: this.pState.maxHp,
            isAttacking: this.pState.isAttacking,
            isJumping: this.pState.isJumping,
            currentMove: this.pState.currentMove,
        };

        const action = this.bossAI.update(0, bState, pState);
        this.bState.pendingAction = action;
    }

    _executeBossAction(action) {
        const b = this.bState;
        const type = action.type;

        switch (type) {
            case 'approach':
                const dir = this.player.x < this.boss.x ? -1 : 1;
                this.boss.setVelocityX(b.speed * dir);
                break;

            case 'dodge': {
                const dodgeDir = this.player.x < this.boss.x ? 1 : -1;
                this.boss.setVelocityX(b.speed * 1.5 * dodgeDir);
                this._spawnEffect(this.boss.x, this.boss.y, 0xff2d55, 0.5);
                break;
            }

            case 'light': case 'heavy': case 'special':
            case 'counter': case 'counter_strike': case 'parry':
            case 'dodge_punish': case 'block_retaliate':
            case 'anti_air': case 'anti_dash': case 'bait_counter':
                this._bossAttack(type);
                break;

            case 'block':
                b.isBlocking = true;
                this.boss.setTexture('boss_block');
                this.time.delayedCall(600, () => { b.isBlocking = false; });
                break;

            case 'anti_air':
                if (this.pState.isJumping) this._bossAttack('anti_air');
                break;

            default:
                break;
        }
    }

    _bossAttack(type) {
        const b = this.bState;
        if (b.isAttacking || b.isHurt) return;

        const move = CombatSystem.BOSS_MOVES[type];
        if (!move || move.isMovement) return;

        // Must be in range
        const dist = Math.abs(this.player.x - this.boss.x);
        if (dist > move.range + 40 && type !== 'special') return;

        b.isAttacking = true;
        b.currentMove = type;
        b.attackTimer = move.duration / 1000;
        this.boss.setTexture('boss_attack');
        this._playSound('boss_attack');

        this.time.delayedCall(move.duration * 0.45, () => {
            this._resolveBossHit(type, move);
        });

        this.time.delayedCall(move.duration, () => {
            b.isAttacking = false;
            b.currentMove = null;
            this.boss.setTexture('boss_idle');
        });
    }

    _resolveBossHit(type, move) {
        const p = this.pState;
        const b = this.bState;

        if (!CombatSystem.checkHit(
            { x: this.boss.x },
            { x: this.player.x },
            move.range
        )) return;

        // Counter window — if player is countering, they block and deal damage
        if (p.isCountering) {
            this._showDamageNumber('COUNTER!', this.player.x, this.player.y - 70, 'dmg-crit');
            b.hp = Math.max(0, b.hp - CombatSystem.PLAYER_MOVES.counter.damage);
            this.stats.damageDealt += CombatSystem.PLAYER_MOVES.counter.damage;
            this._spawnHitEffect(this.boss.x, this.boss.y, 0xffd700);
            return;
        }

        const { finalDamage, blocked } = CombatSystem.resolveBlock(move.damage, p.isBlocking);
        p.hp = Math.max(0, p.hp - finalDamage);
        this.stats.damageTaken += finalDamage;

        if (!blocked) {
            const kb = move.knockback * (b.facing < 0 ? -1 : 1);
            this.player.setVelocityX(kb);
            p.isHurt = true;
            p.hurtTimer = move.hitstun / 1000;
            p.isAttacking = false;
            p.currentMove = null;
            this.stats.combo = 0;
            this._updateComboUI();
            this.player.setTexture('player_hurt');
            this.time.delayedCall(move.hitstun, () => { p.isHurt = false; });
        } else {
            p.stamina -= 8;
        }

        const dmgClass = move.damage > 20 ? 'dmg-heavy' : 'dmg-boss';
        this._showDamageNumber(`-${finalDamage}`, this.player.x, this.player.y - 50, dmgClass);
        this._spawnHitEffect(this.player.x, this.player.y, 0xff2d55);

        this._screenShake(blocked ? 3 : 6);

        // Check player KO
        if (p.hp <= 0) this._onRoundEnd(false);
    }

    // ───────────────────────────────────────────────────────────
    //  COMBAT UPDATE
    // ───────────────────────────────────────────────────────────
    _updateCombat(dt) {
        const b = this.bState;
        const p = this.pState;

        // Boss state timers
        if (b.attackTimer > 0) { b.attackTimer -= dt; if (b.attackTimer <= 0) { b.isAttacking = false; } }
        if (b.hurtTimer > 0) { b.hurtTimer -= dt; if (b.hurtTimer <= 0) { b.isHurt = false; } }

        // Stamina regens
        if (b.stamina < b.maxStamina) b.stamina = Math.min(b.maxStamina, b.stamina + 12 * dt);

        // Check KO conditions
        if (b.hp <= 0) this._onRoundEnd(true);
        if (p.hp <= 0) this._onRoundEnd(false);

        // Push apart if overlapping
        const dist = Math.abs(this.player.x - this.boss.x);
        if (dist < 36) {
            const pushDir = this.player.x < this.boss.x ? -1 : 1;
            this.player.setVelocityX(this.player.body.velocity.x + pushDir * -60);
            this.boss.setVelocityX(this.boss.body.velocity.x + pushDir * 60);
        }
    }

    // ───────────────────────────────────────────────────────────
    //  ROUND LOGIC
    // ───────────────────────────────────────────────────────────
    _startRound() {
        this.roundActive = true;
        this.gameActive = true;
        this.roundTimer.paused = false;

        // Reset positions
        this.player.setPosition(this.W * 0.25, this.groundY - 40);
        this.boss.setPosition(this.W * 0.75, this.groundY - 42);
        this.player.setVelocity(0, 0);
        this.boss.setVelocity(0, 0);

        // Reset HP/stamina
        this.pState.hp = this.pState.maxHp;
        this.pState.stamina = this.pState.maxStamina;
        const bossMaxHp = 100 + (this.bossAI.level - 1) * 10;
        this.bState.hp = bossMaxHp;
        this.bState.maxHp = bossMaxHp;
        this.bState.stamina = 100;

        this.stats.combo = 0;
        this._updateComboUI();
        this._updateHUD();

        // FIGHT! text
        this._showCenterText('FIGHT!', '#00f5ff');
    }

    _tickTimer() {
        if (!this.roundActive) return;
        this.roundTime--;
        const el = document.getElementById('round-timer');
        if (el) {
            el.textContent = this.roundTime;
            if (this.roundTime <= 10) {
                el.style.color = '#ff2d55';
                el.style.textShadow = '0 0 15px #ff2d55';
            }
        }
        if (this.roundTime <= 0) {
            // Time out — whoever has more HP wins
            this._onRoundEnd(this.pState.hp > this.bState.hp);
        }
    }

    _onRoundEnd(playerWon) {
        if (!this.roundActive) return;
        this.roundActive = false;
        this.roundTimer.paused = true;

        if (playerWon) {
            this.stats.roundsWon++;
            this._showCenterText('K.O.!', '#ffd700');
        } else {
            this.stats.roundsLost++;
            this._showCenterText('DEFEATED', '#ff2d55');
        }

        // Trigger learning effects
        this._triggerBossLearning();

        // End session after delay
        this.time.delayedCall(2000, () => this._showGameOver(playerWon));
    }

    _triggerBossLearning() {
        // Boss glows purple when learning
        this.boss.setTexture('boss_learn');
        this.tweens.add({
            targets: this.brainAura,
            alpha: { from: 0, to: 0.8 },
            duration: 400,
            yoyo: true,
            repeat: 3,
        });

        // Flash boss purple
        this.tweens.add({
            targets: this.boss,
            tint: { from: 0xbf00ff, to: 0xff2d55 },
            duration: 200,
            repeat: 3,
        });
    }

    _showGameOver(playerWon) {
        const screen = document.getElementById('game-over-screen');
        const title = document.getElementById('game-over-title');
        const sub = document.getElementById('game-over-subtitle');

        title.textContent = playerWon ? 'VICTORY' : 'DEFEATED';
        title.className = playerWon ? 'title-victory' : 'title-defeat';
        sub.textContent = playerWon ? 'The Boss has learned from this loss...' : 'The Boss grows stronger from each encounter.';

        document.getElementById('go-combo').textContent = this.stats.maxCombo;
        document.getElementById('go-damage').textContent = this.stats.damageDealt;
        document.getElementById('go-ai-level').textContent = this.memory.data.bossLevel;
        const patCount = Object.keys(this.memory.data.learnedCounters).length;
        document.getElementById('go-patterns').textContent = patCount + ' patterns';

        // AI report
        const report = document.getElementById('report-content');
        const msgs = this.bossAI.popLearnedNotifications();
        const topMoves = this.memory.getTopMoves(3);
        const topCombos = this.memory.getTopCombos(2);

        let html = '';
        if (msgs.length > 0) msgs.forEach(m => html += `🔴 ${m}<br>`);

        topMoves.forEach(({ move, count }) => {
            html += `📊 Your most used: <b>${move}</b> (×${count})<br>`;
        });
        topCombos.forEach(({ combo }) => {
            html += `⚔ Learned combo: <b>${combo.replace(/-/g, ' → ')}</b><br>`;
        });
        if (html === '') html = 'The boss is watching your every move...';
        report.innerHTML = html;

        // Save
        this.bossAI.endSession(playerWon, {
            damageDealt: this.stats.damageDealt,
            damageTaken: this.stats.damageTaken,
        });
        if (playerWon) {
            this.playerData.wins++;
            const result = SaveSystem.addXP(this.playerData, 100);
            if (result.leveledUp) {
                this._showFloatingText(`Level Up! Unlocked: ${result.newMove || 'stat boost'}`, this.W / 2, this.H / 2 - 80, '#ffd700');
            }
        } else {
            this.playerData.losses++;
            SaveSystem.addXP(this.playerData, 30);
        }
        this.playerData.bestCombo = Math.max(this.playerData.bestCombo, this.stats.maxCombo);
        this.playerData.totalDamageDealt += this.stats.damageDealt;
        SaveSystem.savePlayer(this.playerData);

        screen.classList.remove('hidden');
    }

    // ───────────────────────────────────────────────────────────
    //  UI
    // ───────────────────────────────────────────────────────────
    _updateHUD() {
        const p = this.pState;
        const b = this.bState;

        const pHpPct = (p.hp / p.maxHp) * 100;
        const bHpPct = (b.hp / b.maxHp) * 100;
        const pStPct = (p.stamina / p.maxStamina) * 100;
        const bStPct = (b.stamina / b.maxStamina) * 100;

        this._setBar('player-health-bar', pHpPct, pHpPct < 30 ? '#ff1744' : pHpPct < 60 ? '#ffea00' : '#00e676');
        this._setBar('boss-health-bar', bHpPct, null, true);
        this._setBar('player-stamina-bar', pStPct);
        this._setBar('boss-stamina-bar', bStPct);

        const pHpEl = document.getElementById('player-health-text');
        const bHpEl = document.getElementById('boss-health-text');
        if (pHpEl) pHpEl.textContent = Math.ceil(p.hp);
        if (bHpEl) bHpEl.textContent = Math.ceil(b.hp);
    }

    _setBar(id, pct, color, isReverse) {
        const el = document.getElementById(id);
        if (!el) return;
        const safePct = Math.max(0, Math.min(100, pct));
        el.style.width = safePct + '%';
        if (isReverse) el.style.marginLeft = (100 - safePct) + '%';
        if (color) el.style.background = color;
    }

    _updateComboUI() {
        const el = document.getElementById('combo-display');
        const cnt = document.getElementById('combo-count');
        if (!el || !cnt) return;
        if (this.stats.combo >= 2) {
            el.classList.remove('hidden');
            cnt.textContent = this.stats.combo;
            cnt.style.animation = 'none';
            requestAnimationFrame(() => { cnt.style.animation = 'comboPulse 0.3s ease'; });
        } else {
            el.classList.add('hidden');
        }
    }

    _updateBrainUI() {
        const xp = this.bossAI.adaptationScore;
        const bar = document.getElementById('ai-brain-bar');
        const lvl = document.getElementById('ai-level-display');
        if (bar) bar.style.width = Math.min(100, xp) + '%';
        if (lvl) lvl.textContent = this.memory.data.bossLevel;
    }

    _checkAINotifications() {
        const msgs = this.bossAI.popLearnedNotifications();
        msgs.forEach((msg, i) => {
            this.time.delayedCall(i * 2000, () => {
                this._showAINotification(msg);
                this._triggerBossLearningPulse();
                this._updateBrainUI();
            });
        });
    }

    _showAINotification(msg) {
        const el = document.getElementById('ai-notification');
        const text = document.getElementById('ai-notif-text');
        if (!el || !text) return;
        text.textContent = msg;
        el.classList.remove('hidden');
        el.style.opacity = '1';
        setTimeout(() => {
            el.style.opacity = '0';
            setTimeout(() => el.classList.add('hidden'), 500);
        }, 3000);
    }

    _triggerBossLearningPulse() {
        this.tweens.add({
            targets: this.brainAura,
            alpha: { from: 0, to: 0.6 },
            duration: 300,
            yoyo: true,
            repeat: 1,
        });
    }

    _showCenterText(text, color) {
        const t = this.add.text(this.W / 2, this.H / 2, text, {
            fontFamily: 'Orbitron',
            fontSize: '64px',
            fontStyle: 'bold',
            color: color,
            stroke: '#000',
            strokeThickness: 4,
            shadow: { blur: 20, color: color, fill: true },
        }).setOrigin(0.5).setDepth(50).setAlpha(0);

        this.tweens.add({
            targets: t,
            alpha: { from: 0, to: 1 },
            scale: { from: 0.5, to: 1 },
            duration: 300,
            ease: 'Back.easeOut',
            yoyo: false,
            onComplete: () => {
                this.time.delayedCall(1200, () => {
                    this.tweens.add({
                        targets: t,
                        alpha: 0,
                        scale: 1.2,
                        duration: 400,
                        onComplete: () => t.destroy(),
                    });
                });
            },
        });
    }

    _showFloatingText(text, x, y, color) {
        const t = this.add.text(x, y, text, {
            fontFamily: 'Orbitron',
            fontSize: '16px',
            color: color || '#ffd700',
        }).setOrigin(0.5).setDepth(40);

        this.tweens.add({
            targets: t,
            y: y - 50,
            alpha: { from: 1, to: 0 },
            duration: 1200,
            onComplete: () => t.destroy(),
        });
    }

    // ───────────────────────────────────────────────────────────
    //  VFX HELPERS
    // ───────────────────────────────────────────────────────────
    _spawnHitEffect(x, y, color) {
        this.hitParticles.setPosition(x, y);
        this.hitParticles.explode(12);

        const ring = this.add.image(x, y, 'effect_ring')
            .setTint(color).setDepth(25).setAlpha(0.9);
        this.tweens.add({
            targets: ring,
            scale: { from: 0.5, to: 2 },
            alpha: { from: 0.9, to: 0 },
            duration: 300,
            onComplete: () => ring.destroy(),
        });
    }

    _spawnEffect(x, y, color, strength) {
        this.specialParticles.setPosition(x, y);
        this.specialParticles.explode(Math.round(strength * 10));
    }

    _spawnAttackEffect(type) {
        const p = this.pState;
        const effectX = this.player.x + p.facing * 50;
        const effectY = this.player.y;
        const colors = { light: 0xffffff, heavy: 0xffd700, special: 0xbf00ff, counter: 0x00ff88 };
        this._spawnEffect(effectX, effectY, colors[type] || 0xffffff, 0.8);

        if (type === 'special') {
            this.specialParticles.setPosition(effectX, effectY);
            this.specialParticles.explode(20);
        }
    }

    _spawnTrail(sprite, color) {
        const g = this.add.graphics();
        g.fillStyle(color, 0.15);
        g.fillEllipse(sprite.x, sprite.y + 20, 20, 8);
        g.setDepth(8);
        this.playerTrail.push(g);
        this.tweens.add({
            targets: g,
            alpha: 0,
            duration: 250,
            onComplete: () => { g.destroy(); this.playerTrail = this.playerTrail.filter(t => t !== g); },
        });
    }

    _showDamageNumber(text, x, y, cssClass) {
        const container = document.getElementById('damage-numbers');
        if (!container) return;
        const el = document.createElement('div');
        el.className = `damage-number ${cssClass}`;
        el.textContent = text;
        // Convert game coords to screen coords approx
        const rect = document.getElementById('phaser-container').getBoundingClientRect();
        const scaleX = rect.width / this.W;
        const scaleY = rect.height / this.H;
        el.style.left = (rect.left + x * scaleX + (Math.random() - 0.5) * 30) + 'px';
        el.style.top = (rect.top + y * scaleY) + 'px';
        container.appendChild(el);
        setTimeout(() => el.remove(), 1200);
    }

    _screenShake(intensity) {
        this.cameras.main.shake(150, intensity / 200);
    }

    // ───────────────────────────────────────────────────────────
    //  UI LISTENERS
    // ───────────────────────────────────────────────────────────
    _setupUIListeners() {
        document.getElementById('btn-rematch')?.addEventListener('click', () => {
            document.getElementById('game-over-screen').classList.add('hidden');
            this.roundTime = 99;
            const timerEl = document.getElementById('round-timer');
            if (timerEl) { timerEl.textContent = '99'; timerEl.style.color = ''; timerEl.style.textShadow = ''; }
            this.roundNumber++;
            document.getElementById('round-number').textContent = this.roundNumber;
            this.stats.combo = 0; this.stats.damageDealt = 0; this.stats.damageTaken = 0;
            this._startRound();
        });

        document.getElementById('btn-menu')?.addEventListener('click', () => {
            document.getElementById('game-over-screen').classList.add('hidden');
            this._showStatsPanel();
        });

        document.getElementById('btn-close-stats')?.addEventListener('click', () => {
            document.getElementById('stats-panel').classList.add('hidden');
        });

        document.getElementById('btn-reset-boss')?.addEventListener('click', () => {
            if (confirm('Reset all boss memory? This cannot be undone.')) {
                this.memory.reset();
                this.bossAI = new BossAI(this.memory);
                document.getElementById('stats-panel').classList.add('hidden');
                this._showAINotification('Boss memory erased. Starting fresh...');
                this._updateBrainUI();
            }
        });
    }

    _showStatsPanel() {
        const panel = document.getElementById('stats-panel');
        const body = document.getElementById('stats-body');
        const m = this.memory.data;
        const p = this.playerData;

        const topMoves = this.memory.getTopMoves(5);
        const topCombos = this.memory.getTopCombos(3);
        const counters = Object.entries(m.learnedCounters);

        body.innerHTML = `
      <div class="stats-section">
        <div class="stats-section-title">🧠 Boss Intelligence</div>
        <div class="stats-item"><span class="stats-item-label">Boss Level</span><span class="stats-item-value highlight">${m.bossLevel}</span></div>
        <div class="stats-item"><span class="stats-item-label">Total Fights</span><span class="stats-item-value">${m.totalFights}</span></div>
        <div class="stats-item"><span class="stats-item-label">Boss Wins</span><span class="stats-item-value danger">${m.totalBossWins}</span></div>
        <div class="stats-item"><span class="stats-item-label">Your Wins</span><span class="stats-item-value">${m.totalPlayerWins}</span></div>
      </div>
      <div class="stats-section">
        <div class="stats-section-title">📊 Patterns Detected</div>
        ${topMoves.map(({ move, count }) => `<div class="stats-item"><span class="stats-item-label">${move}</span><span class="stats-item-value">×${count}</span></div>`).join('')}
      </div>
      <div class="stats-section">
        <div class="stats-section-title">⚔ Learned Counters (${counters.length})</div>
        ${counters.map(([move, counter]) => `<div class="learned-pattern"><span>${move}</span><span>→ ${counter}</span></div>`).join('') || '<div style="color:#888;font-size:0.75rem">None yet — keep fighting!</div>'}
      </div>
      <div class="stats-section">
        <div class="stats-section-title">🔥 Your Stats</div>
        <div class="stats-item"><span class="stats-item-label">Player Level</span><span class="stats-item-value highlight">${p.level}</span></div>
        <div class="stats-item"><span class="stats-item-label">Best Combo</span><span class="stats-item-value">${p.bestCombo}</span></div>
        <div class="stats-item"><span class="stats-item-label">Total Damage</span><span class="stats-item-value">${p.totalDamageDealt}</span></div>
      </div>
    `;

        panel.classList.remove('hidden');
    }

    _updateTrails() { /* trail handled by timer */ }
}

window.GameScene = GameScene;
