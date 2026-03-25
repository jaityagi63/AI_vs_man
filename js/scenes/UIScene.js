/**
 * UIScene.js — Not used as a separate Phaser scene (HTML overlay handles UI)
 * This file holds the main menu controller.
 */

// Animated menu background canvas
function initMenuBackground() {
    const canvas = document.getElementById('menu-bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles = [];
    for (let i = 0; i < 60; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 0.4,
            vy: (Math.random() - 0.5) * 0.4,
            r: 1 + Math.random() * 2,
            color: Math.random() < 0.5 ? '#00f5ff' : '#bf00ff',
            opacity: 0.3 + Math.random() * 0.5,
        });
    }

    // Lines connecting nearby particles
    function drawLines() {
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 120) {
                    ctx.beginPath();
                    ctx.strokeStyle = `rgba(0, 245, 255, ${(1 - dist / 120) * 0.1})`;
                    ctx.lineWidth = 1;
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.stroke();
                }
            }
        }
    }

    let frame;
    function animate() {
        ctx.fillStyle = 'rgba(6, 10, 15, 0.3)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        drawLines();

        particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            if (p.x < 0) p.x = canvas.width;
            if (p.x > canvas.width) p.x = 0;
            if (p.y < 0) p.y = canvas.height;
            if (p.y > canvas.height) p.y = 0;

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.opacity;
            ctx.fill();
            ctx.globalAlpha = 1;
        });

        frame = requestAnimationFrame(animate);
    }
    animate();
    return () => cancelAnimationFrame(frame);
}

// Main Menu Controller
function initMainMenu() {
    const memory = new PatternMemory();
    const playerData = SaveSystem.loadPlayer();

    // Update memory preview
    const previewEl = document.getElementById('memory-preview-text');
    if (previewEl) {
        if (memory.hasMemory()) {
            previewEl.textContent = memory.getSummaryText();
        } else {
            previewEl.textContent = 'No boss memory found. First encounter!';
        }
    }

    // Update neural status
    const statusEl = document.getElementById('neural-status');
    if (statusEl) {
        statusEl.className = 'status-active';
        statusEl.textContent = memory.hasMemory() ? 'LEARNING' : 'INITIALIZING';
    }

    const stopBg = initMenuBackground();

    // Buttons
    document.getElementById('btn-start-game')?.addEventListener('click', () => {
        if (stopBg) stopBg();
        document.getElementById('main-menu').classList.add('hidden');
        // Phaser will start via main.js
        if (window.phaserGame) {
            window.phaserGame.scene.start('BootScene');
        }
    });

    document.getElementById('btn-view-stats')?.addEventListener('click', () => {
        showMenuStats(memory, playerData);
    });

    document.getElementById('btn-reset-memory')?.addEventListener('click', () => {
        if (confirm('Erase ALL boss memory permanently? This will reset the boss to level 1.')) {
            memory.reset();
            SaveSystem.resetPlayer();
            if (previewEl) previewEl.textContent = 'Boss memory erased. Fresh start!';
            if (statusEl) statusEl.textContent = 'RESET';
        }
    });
}

function showMenuStats(memory, playerData) {
    const panel = document.getElementById('stats-panel');
    const body = document.getElementById('stats-body');
    const m = memory.data;
    const p = playerData;

    const topMoves = memory.getTopMoves(5);
    const counters = Object.entries(m.learnedCounters);

    body.innerHTML = `
    <div class="stats-section">
      <div class="stats-section-title">🧠 Boss Intelligence Summary</div>
      <div class="stats-item"><span class="stats-item-label">Boss Level</span><span class="stats-item-value highlight">${m.bossLevel}</span></div>
      <div class="stats-item"><span class="stats-item-label">Total Fights</span><span class="stats-item-value">${m.totalFights}</span></div>
      <div class="stats-item"><span class="stats-item-label">Your Wins / Boss Wins</span><span class="stats-item-value">${m.totalPlayerWins} / ${m.totalBossWins}</span></div>
      <div class="stats-item"><span class="stats-item-label">Aggression Level</span><span class="stats-item-value">${Math.round(m.aggressionScore * 100)}%</span></div>
      <div class="stats-item"><span class="stats-item-label">Favorite Opener Detected</span><span class="stats-item-value">${m.favoriteOpener || 'None'}</span></div>
    </div>
    <div class="stats-section">
      <div class="stats-section-title">🔍 Top Detected Moves</div>
      ${topMoves.length > 0
            ? topMoves.map(({ move, count }) => `<div class="stats-item"><span class="stats-item-label">${move}</span><span class="stats-item-value">×${count}</span></div>`).join('')
            : '<div style="color:#888;font-size:0.75rem">No moves tracked yet</div>'}
    </div>
    <div class="stats-section">
      <div class="stats-section-title">⚡ Learned Counters (${counters.length})</div>
      ${counters.length > 0
            ? counters.map(([move, counter]) => `<div class="learned-pattern"><span>${move}</span><span>→ ${counter.replace(/_/g, ' ')}</span></div>`).join('')
            : '<div style="color:#888;font-size:0.75rem">Fight more to unlock counters!</div>'}
    </div>
    <div class="stats-section">
      <div class="stats-section-title">👤 Your Profile</div>
      <div class="stats-item"><span class="stats-item-label">Level</span><span class="stats-item-value highlight">${p.level}</span></div>
      <div class="stats-item"><span class="stats-item-label">Best Combo</span><span class="stats-item-value">${p.bestCombo}</span></div>
      <div class="stats-item"><span class="stats-item-label">Unlocked Moves</span><span class="stats-item-value">${p.unlockedMoves.join(', ')}</span></div>
    </div>
  `;

    panel.classList.remove('hidden');

    document.getElementById('btn-close-stats')?.addEventListener('click', () => {
        panel.classList.add('hidden');
    }, { once: true });
}

window.initMainMenu = initMainMenu;
