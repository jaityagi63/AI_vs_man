/**
 * BootScene.js
 * Handles loading assets and initialization.
 */
class BootScene extends Phaser.Scene {
    constructor() {
        super({ key: 'BootScene' });
    }

    preload() {
        // We generate graphics procedurally — no external assets needed
        // Update loading bar
        this.load.on('progress', (v) => {
            const bar = document.getElementById('loading-bar');
            if (bar) bar.style.width = (v * 100) + '%';
        });

        this.load.on('complete', () => {
            const bar = document.getElementById('loading-bar');
            if (bar) bar.style.width = '100%';
        });
    }

    create() {
        // Generate all textures procedurally
        this._createGroundTexture();
        this._createBackgroundTexture();
        this._createPlayerFrames();
        this._createBossFrames();
        this._createEffectTextures();
        this._createPlatformTexture();

        // Short delay for loading screen effect
        const statuses = [
            'Initializing AI Neural Core...',
            'Loading Pattern Memory...',
            'Calibrating Combat Systems...',
            'Preparing Arena...',
            'Boss is watching...',
            'READY TO FIGHT',
        ];
        let i = 0;
        const statusEl = document.getElementById('loading-status');
        const barEl = document.getElementById('loading-bar');

        const updateStatus = () => {
            if (i < statuses.length) {
                if (statusEl) statusEl.textContent = statuses[i];
                if (barEl) barEl.style.width = ((i + 1) / statuses.length * 100) + '%';
                i++;
                this.time.delayedCall(350, updateStatus);
            } else {
                // Create loading particles then signal main.js
                this._spawnLoadingParticles();
                this.time.delayedCall(600, () => {
                    if (window.onBootComplete) {
                        window.onBootComplete(this);
                    } else {
                        this.scene.start('GameScene');
                    }
                });
            }
        };
        updateStatus();
    }

    _spawnLoadingParticles() {
        const container = document.getElementById('loading-particles');
        if (!container) return;
        for (let i = 0; i < 30; i++) {
            const p = document.createElement('div');
            p.style.cssText = `
        position:absolute;
        width:${2 + Math.random() * 4}px;
        height:${2 + Math.random() * 4}px;
        background: hsl(${180 + Math.random() * 80}, 100%, 60%);
        border-radius:50%;
        left:${Math.random() * 100}%;
        top:${Math.random() * 100}%;
        animation: floatUp ${1 + Math.random() * 2}s ease forwards;
        animation-delay:${Math.random() * 0.5}s;
      `;
            container.appendChild(p);
        }
    }

    // --- Texture Generation ---

    _createGroundTexture() {
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        // Ground base
        g.fillGradientStyle(0x0a1628, 0x0a1628, 0x0d2040, 0x0d2040, 1);
        g.fillRect(0, 0, 800, 40);
        // Grid lines
        g.lineStyle(1, 0x00f5ff, 0.15);
        for (let x = 0; x < 800; x += 40) {
            g.moveTo(x, 0); g.lineTo(x, 40);
        }
        g.lineStyle(1, 0x00f5ff, 0.3);
        g.moveTo(0, 2); g.lineTo(800, 2);
        g.strokePath();
        g.generateTexture('ground', 800, 40);
        g.destroy();
    }

    _createBackgroundTexture() {
        const w = 800, h = 500;
        const g = this.make.graphics({ x: 0, y: 0, add: false });

        // Sky gradient
        g.fillGradientStyle(0x020510, 0x020510, 0x050d20, 0x030815, 1);
        g.fillRect(0, 0, w, h);

        // Stars
        for (let i = 0; i < 120; i++) {
            const a = 0.3 + Math.random() * 0.7;
            const size = Math.random() < 0.1 ? 2 : 1;
            g.fillStyle(0xffffff, a);
            g.fillRect(Math.random() * w, Math.random() * h * 0.7, size, size);
        }

        // Distant city skyline silhouette
        g.fillStyle(0x060e1f, 1);
        const buildings = [
            [0, h - 140, 60, 100], [60, h - 110, 40, 70], [100, h - 160, 50, 120], [150, h - 90, 35, 50],
            [185, h - 140, 55, 100], [240, h - 80, 30, 40], [270, h - 170, 60, 130], [330, h - 100, 40, 60],
            [370, h - 130, 50, 90], [420, h - 150, 65, 110], [485, h - 90, 35, 50], [520, h - 140, 45, 100],
            [565, h - 120, 50, 80], [615, h - 160, 60, 120], [675, h - 100, 40, 60], [715, h - 130, 50, 90],
            [765, h - 80, 35, 40],
        ];
        buildings.forEach(([x, y, w2, h2]) => g.fillRect(x, y, w2, h2));

        // Building windows
        g.fillStyle(0x00f5ff, 0.15);
        buildings.forEach(([x, y, w2]) => {
            for (let wy = y + 10; wy < y + 60; wy += 12) {
                for (let wx = x + 5; wx < x + w2 - 5; wx += 10) {
                    if (Math.random() > 0.4) g.fillRect(wx, wy, 5, 7);
                }
            }
        });

        // Ground glow
        g.fillGradientStyle(0x00f5ff, 0x00f5ff, 0x00f5ff, 0x00f5ff, 0, 0, 0.08, 0.08);
        g.fillRect(0, h - 80, w, 20);

        g.generateTexture('background', w, h);
        g.destroy();
    }

    _createPlayerFrames() {
        // Create player sprite frames (idle + run + attack states)
        const frames = {
            player_idle: { color: 0x00f5ff, glowColor: 0x0080ff },
            player_attack: { color: 0xffd700, glowColor: 0xff8800 },
            player_block: { color: 0x00ff88, glowColor: 0x00aa44 },
            player_hurt: { color: 0xff4466, glowColor: 0xff0022 },
            player_jump: { color: 0x88ddff, glowColor: 0x0080ff },
        };

        Object.entries(frames).forEach(([key, { color, glowColor }]) => {
            const g = this.make.graphics({ x: 0, y: 0, add: false });
            this._drawFighter(g, color, glowColor, false);
            g.generateTexture(key, 48, 80);
            g.destroy();
        });
    }

    _createBossFrames() {
        const frames = {
            boss_idle: { color: 0xff2d55, glowColor: 0xaa0033 },
            boss_attack: { color: 0xff6b00, glowColor: 0xff2200 },
            boss_block: { color: 0x9900cc, glowColor: 0x6600aa },
            boss_hurt: { color: 0xff8844, glowColor: 0xff4400 },
            boss_learn: { color: 0xbf00ff, glowColor: 0xff00ff },
        };

        Object.entries(frames).forEach(([key, { color, glowColor }]) => {
            const g = this.make.graphics({ x: 0, y: 0, add: false });
            this._drawFighter(g, color, glowColor, true);
            g.generateTexture(key, 52, 84);
            g.destroy();
        });
    }

    _drawFighter(g, bodyColor, glowColor, isBoss) {
        const cx = isBoss ? 26 : 24;
        const scale = isBoss ? 1.08 : 1;

        // Glow aura
        g.fillStyle(glowColor, 0.15);
        g.fillEllipse(cx, 55 * scale, 40 * scale, 30 * scale);

        // Legs
        g.fillStyle(bodyColor, 0.8);
        g.fillRect(cx - 14, 52 * scale, 12, 22 * scale);
        g.fillRect(cx + 2, 52 * scale, 12, 22 * scale);

        // Armor/body details
        if (isBoss) {
            g.fillStyle(0x660033, 0.6);
            g.fillRect(cx - 14, 52 * scale, 12, 10 * scale);
            g.fillRect(cx + 2, 52 * scale, 12, 10 * scale);
        }

        // Body
        g.fillStyle(bodyColor, 1);
        g.fillRect(cx - 15, 22 * scale, 30, 32 * scale);

        // Chest detail
        g.fillStyle(glowColor, 0.4);
        g.fillRect(cx - 10, 26 * scale, 20, 16 * scale);

        // Core glow (boss has larger core)
        g.fillStyle(isBoss ? 0xbf00ff : 0x00f5ff, 0.9);
        g.fillEllipse(cx, 33 * scale, isBoss ? 14 : 10, isBoss ? 14 : 10);

        // Arms
        g.fillStyle(bodyColor, 0.9);
        g.fillRect(cx - 22, 24 * scale, 10, 26 * scale);
        g.fillRect(cx + 12, 24 * scale, 10, 26 * scale);

        // Gloves/hands
        g.fillStyle(glowColor, 0.7);
        g.fillCircle(cx - 17, 50 * scale, 7);
        g.fillCircle(cx + 17, 50 * scale, 7);

        // Head
        g.fillStyle(bodyColor, 1);
        g.fillRect(cx - 13, 4, 26, 22 * scale);

        // Eyes
        g.fillStyle(isBoss ? 0xff0044 : 0x00eeff, 1);
        g.fillRect(cx - 9, 8, 6, 6);
        g.fillRect(cx + 3, 8, 6, 6);

        // Boss horns
        if (isBoss) {
            g.fillStyle(0xff2255, 1);
            g.fillTriangle(cx - 10, 4, cx - 14, -6, cx - 6, 4);
            g.fillTriangle(cx + 10, 4, cx + 6, -6, cx + 14, 4);
        }

        // Scan line effect
        g.lineStyle(1, glowColor, 0.3);
        for (let y = 10; y < 75 * scale; y += 6) {
            g.moveTo(cx - 18, y);
            g.lineTo(cx + 18, y);
        }
        g.strokePath();
    }

    _createEffectTextures() {
        // Hit flash
        const hf = this.make.graphics({ x: 0, y: 0, add: false });
        hf.fillStyle(0xffffff, 1);
        hf.fillCircle(20, 20, 20);
        hf.generateTexture('hit_flash', 40, 40);
        hf.destroy();

        // Special effect ring
        const sr = this.make.graphics({ x: 0, y: 0, add: false });
        sr.lineStyle(3, 0x00f5ff, 1);
        sr.strokeCircle(30, 30, 28);
        sr.lineStyle(1, 0xbf00ff, 0.5);
        sr.strokeCircle(30, 30, 20);
        sr.generateTexture('effect_ring', 60, 60);
        sr.destroy();

        // Particle dot
        const pd = this.make.graphics({ x: 0, y: 0, add: false });
        pd.fillStyle(0xffffff, 1);
        pd.fillCircle(4, 4, 4);
        pd.generateTexture('particle', 8, 8);
        pd.destroy();

        // Boss brain aura
        const ba = this.make.graphics({ x: 0, y: 0, add: false });
        for (let r = 50; r > 10; r -= 8) {
            ba.lineStyle(2, 0xbf00ff, (50 - r) / 50 * 0.5);
            ba.strokeCircle(50, 50, r);
        }
        ba.generateTexture('brain_aura', 100, 100);
        ba.destroy();
    }

    _createPlatformTexture() {
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(0x0d2040, 1);
        g.fillRoundedRect(0, 0, 160, 18, 4);
        g.lineStyle(1, 0x00f5ff, 0.5);
        g.strokeRoundedRect(0, 0, 160, 18, 4);
        g.lineStyle(1, 0x00f5ff, 0.2);
        g.moveTo(0, 4); g.lineTo(160, 4);
        g.strokePath();
        g.generateTexture('platform', 160, 18);
        g.destroy();
    }
}

window.BootScene = BootScene;
