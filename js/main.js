/**
 * main.js — Entry point
 * Initializes Phaser and the main menu flow.
 */

(function () {
    'use strict';

    // Global flag: after BootScene finishes textures, show menu
    window.BOOT_READY = false;

    const config = {
        type: Phaser.AUTO,
        parent: 'phaser-container',
        width: 800,
        height: 500,
        backgroundColor: '#060a0f',
        scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
            width: 800,
            height: 500,
        },
        physics: {
            default: 'arcade',
            arcade: { gravity: { y: 800 }, debug: false }
        },
        scene: [BootScene, GameScene],
        render: { antialias: false, pixelArt: false, roundPixels: true }
    };

    window.addEventListener('DOMContentLoaded', () => {
        try {
            const game = new Phaser.Game(config);
            window.phaserGame = game;
        } catch (e) {
            console.error('Phaser init failed:', e);
            document.getElementById('loading-screen').style.display = 'none';
            document.getElementById('game-container').style.display = 'block';
            showErrorMessage(e.message);
        }
    });

    // Called by BootScene when textures are ready
    window.onBootComplete = function (bootScene) {
        document.getElementById('loading-screen').style.display = 'none';
        document.getElementById('game-container').style.display = 'block';

        if (window.initMainMenu) window.initMainMenu();

        // Wire up FIGHT button — start GameScene
        const btn = document.getElementById('btn-start-game');
        if (btn) {
            // Remove old listener if any and add fresh
            const newBtn = btn.cloneNode(true);
            btn.parentNode.replaceChild(newBtn, btn);
            newBtn.addEventListener('click', () => {
                document.getElementById('main-menu').classList.add('hidden');
                bootScene.scene.start('GameScene');
            });
        }
    };

    // ESC = show controls temporarily
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const hint = document.getElementById('controls-hint');
            if (hint) hint.style.opacity = '1';
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.key === 'Escape') {
            setTimeout(() => {
                const hint = document.getElementById('controls-hint');
                if (hint) hint.style.opacity = '';
            }, 2000);
        }
    });

    function showErrorMessage(msg) {
        document.body.innerHTML += `
      <div style="position:fixed;inset:0;background:#000;display:flex;
        align-items:center;justify-content:center;font-family:monospace;
        color:#ff2d55;text-align:center;padding:20px;z-index:99999;">
        <div>
          <div style="font-size:2rem;margin-bottom:16px">⚠ Error</div>
          <div>${msg}</div>
          <div style="margin-top:16px;color:#888;font-size:0.8rem">Try Chrome or Firefox.</div>
        </div>
      </div>`;
    }

})();
