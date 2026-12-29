/**
 * Desafío del Puente Ninja 3D (Stick Hero Ninja 3D)
 * Motor 3D: Three.js
 * Motor de Audio: Tone.js
 * Refinamiento Visual y de Jugabilidad:
 *  - Encuadre de cámara adaptativo dinámico (elimina cortes en móvil y modo ventana)
 *  - Plataformas temáticas tradicionales (aleros kawara, vigas laqueadas, diana mon del clan ninja)
 *  - Fondo escénico 3D orgánico: Monte Fuji con nieve en lenguas, mar de nubes en el abismo,
 *    pinos japoneses matsu, pagodas tradicionales y astro celestial visible.
 *  - Artefactos ninja legendarios: Cerezas gemelas, Pergamino Makimono, Shuriken de jade,
 *    Calabaza Hyōtan, Máscara Kitsune y Amuleto de halcón.
 */

window.addEventListener('DOMContentLoaded', () => {
    // --- TEMAS / SKINS DEL NINJA ---
    const NINJA_SKINS = {
        rojo: {
            name: 'Carmesí',
            suit: 0xd63031,
            headband: 0xffffff,
            eyes: 0xfff200,
            accent: 0xe17055,
            trail: '#ff7675'
        },
        azul: {
            name: 'Sombra',
            suit: 0x0984e3,
            headband: 0x74b9ff,
            eyes: 0x55efc4,
            accent: 0x2980b9,
            trail: '#74b9ff'
        },
        rosa: {
            name: 'Sakura',
            suit: 0xe84393,
            headband: 0xfd79a8,
            eyes: 0xffffff,
            accent: 0xff7675,
            trail: '#fd79a8'
        },
        dorado: {
            name: 'Maestro Dorado',
            suit: 0xf1c40f,
            headband: 0xd35400,
            eyes: 0xffffff,
            accent: 0xf39c12,
            trail: '#f1c40f'
        }
    };

    let selectedSkinKey = 'rojo';

    // --- BIOMAS Y NIVELES CON PAISAJES PERSONALIZADOS ---
    const BIOMES = [
        {
            name: 'Valle Sakura',
            subtitle: 'Primavera de Cerezos',
            sky: 0xffe2e6,
            fog: 0xfac5d0,
            fogDensity: 0.011,
            light: 0xfffae6,
            ambient: 0x8a627a,
            groundCloud: 0xf5b5c5,
            pillarWood: 0x84563c,
            pillarTrim: 0xb33939,
            pillarTile: 0x2c3e50,
            mountainFar: 0x594f8d,
            mountainSnow: 0xffffff,
            mountainMid: 0x3d3b70,
            celestialColor: 0xff3b52,
            particleType: 'sakura'
        },
        {
            name: 'Bosque de Bambú',
            subtitle: 'Atardecer Dorado',
            sky: 0xffbe76,
            fog: 0xe67e22,
            fogDensity: 0.013,
            light: 0xffd32a,
            ambient: 0x6e4530,
            groundCloud: 0xd35400,
            pillarWood: 0x6d4c41,
            pillarTrim: 0xc0392b,
            pillarTile: 0x1e272e,
            mountainFar: 0x7d4a8e,
            mountainSnow: 0xfbc531,
            mountainMid: 0x4a235a,
            celestialColor: 0xff2d2d,
            particleType: 'leaves'
        },
        {
            name: 'Noche Shinobi',
            subtitle: 'Bajo la Luna Llena',
            sky: 0x060c1d,
            fog: 0x0b1633,
            fogDensity: 0.014,
            light: 0x48dbfb,
            ambient: 0x1f2c52,
            groundCloud: 0x081b40,
            pillarWood: 0x222f3e,
            pillarTrim: 0x10ac84,
            pillarTile: 0x0a101d,
            mountainFar: 0x0d2050,
            mountainSnow: 0x74b9ff,
            mountainMid: 0x0a1638,
            celestialColor: 0xf5f6fa,
            particleType: 'fireflies'
        },
        {
            name: 'Santuario Torii',
            subtitle: 'Mística Invernal',
            sky: 0xdff9fb,
            fog: 0xc7ecee,
            fogDensity: 0.013,
            light: 0xffffff,
            ambient: 0x5b6574,
            groundCloud: 0xa4b0be,
            pillarWood: 0x38414e,
            pillarTrim: 0xd63031,
            pillarTile: 0xffffff,
            mountainFar: 0x57606f,
            mountainSnow: 0xffffff,
            mountainMid: 0x747d8c,
            celestialColor: 0xfffa65,
            particleType: 'snow'
        },
        {
            name: 'Pico del Dragón',
            subtitle: 'Tormenta Mística',
            sky: 0x20072b,
            fog: 0x3e1054,
            fogDensity: 0.016,
            light: 0xf368e0,
            ambient: 0x4c1e5a,
            groundCloud: 0x2d0b3d,
            pillarWood: 0x2c1038,
            pillarTrim: 0x9b59b6,
            pillarTile: 0x170421,
            mountainFar: 0x341f97,
            mountainSnow: 0xee5253,
            mountainMid: 0x222f3e,
            celestialColor: 0xff9ff3,
            particleType: 'sparks'
        }
    ];

    // --- ELEMENTOS DEL DOM ---
    const container = document.getElementById('game-container');
    const canvas = document.getElementById('game-canvas');
    const scoreElement = document.getElementById('score');
    const comboTextElement = document.getElementById('combo-text');
    const perfectTextElement = document.getElementById('perfect-text');
    const substitutionText = document.getElementById('substitution-text');
    const powerupNotification = document.getElementById('powerup-notification');
    const activePowerupBar = document.getElementById('active-powerup-bar');
    const activePowerupIcon = document.getElementById('active-powerup-icon');
    const activePowerupName = document.getElementById('active-powerup-name');
    const activePowerupTimerFill = document.getElementById('active-powerup-timer-fill');
    const instructionsElement = document.getElementById('instructions');
    const progressFill = document.getElementById('progress-fill');
    const progressTargetText = document.getElementById('progress-target-text');
    const levelUpBanner = document.getElementById('level-up-banner');
    const newBiomeAnnouncement = document.getElementById('new-biome-announcement');
    const levelNumberText = document.getElementById('level-number');
    const biomeNameText = document.getElementById('biome-name');
    const gemsCountElement = document.getElementById('gems-count');
    const startScreen = document.getElementById('start-screen');
    const gameOverScreen = document.getElementById('game-over-screen');
    const startButton = document.getElementById('start-button');
    const restartButton = document.getElementById('restart-button');
    const muteButton = document.getElementById('mute-button');
    const iconUnmuted = document.getElementById('icon-unmuted');
    const iconMuted = document.getElementById('icon-muted');
    const fullscreenButton = document.getElementById('fullscreen-button');
    const finalScoreElement = document.getElementById('final-score');
    const highScoreElement = document.getElementById('high-score');
    const finalLevelElement = document.getElementById('final-level');
    const finalGemsElement = document.getElementById('final-gems');
    const finalPerfectsElement = document.getElementById('final-perfects');
    const newHighScoreText = document.getElementById('new-high-score-text');
    const skinButtons = document.querySelectorAll('.skin-btn');

    const lifeHearts = [
        document.getElementById('life-1'),
        document.getElementById('life-2'),
        document.getElementById('life-3')
    ];

    // Detección de dispositivo táctil para ajustar la calidad de render.
    const isMobileDevice = window.matchMedia('(pointer: coarse)').matches;

    // --- ALMACENAMIENTO SEGURO ---
    // En modo incógnito o con cookies bloqueadas, localStorage lanza excepción:
    // el récord es un extra, nunca debe romper la partida.
    const HIGH_SCORE_KEY = 'ninjaBridgeHighScore';

    function readHighScore() {
        try {
            return parseInt(window.localStorage.getItem(HIGH_SCORE_KEY) || '0', 10) || 0;
        } catch (e) {
            return 0;
        }
    }

    function persistHighScore(value) {
        try {
            window.localStorage.setItem(HIGH_SCORE_KEY, String(value));
        } catch (e) {
            /* sin persistencia disponible: se juega igual */
        }
    }

    // --- VARIABLES DE ESTADO ---
    let scene, camera, renderer;
    let dirLight, ambientLight, fog;
    let gamePhase = 'start';
    let score = 0;
    let highScore = readHighScore();
    let level = 1;
    let levelProgress = 0;
    let levelTarget = 6;
    let gemsCollected = 0;
    let perfectCount = 0;
    let comboStreak = 0;
    let lives = 3;
    let isPressing = false;
    let isFlipped = false;
    let isInvulnerable = false;
    let invulnerableTimer = 0;
    let screenShakeIntensity = 0;
    let cameraShakeOffset = new THREE.Vector3();

    // Power-ups
    let activePowerup = null;
    let powerupTimeLeft = 0;
    let powerupDuration = 10;
    let powerupNotificationTimeout = null;

    // Entidades
    let hero = null;
    let platforms = [];
    let currentStick = null;
    let activeItems = [];
    let ambientParticles = null;
    let effectParticles = [];
    let substitutionLogs = [];
    let laserGuideLine = null;
    let scenicEnvironment = null;

    // Configuración física
    const STICK_GROW_SPEED = 8.2;
    const HERO_WALK_SPEED = 6.4;
    const PILLAR_Y = -4;
    const PILLAR_DEPTH = 5;
    const PERFECT_RADIUS = 0.58;

    // Audio
    let audioReady = false;
    let isMuted = false;
    let synths = {};

    // --- SISTEMA DE AUDIO (TONE.JS) ---
    async function initAudio() {
        if (audioReady) return;
        try {
            if (window.Tone) {
                await Tone.start();
                
                synths.stretch = new Tone.Oscillator(160, "triangle").toDestination();
                synths.stretch.volume.value = -12;

                synths.thud = new Tone.MembraneSynth({
                    pitchDecay: 0.05,
                    octaves: 3,
                    oscillator: { type: "sine" },
                    envelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.2 }
                }).toDestination();
                synths.thud.volume.value = -4;

                synths.chime = new Tone.PolySynth(Tone.Synth, {
                    oscillator: { type: "sine" },
                    envelope: { attack: 0.01, decay: 0.3, sustain: 0.1, release: 0.5 }
                }).toDestination();
                synths.chime.volume.value = -6;

                synths.gem = new Tone.Synth({
                    oscillator: { type: "triangle" },
                    envelope: { attack: 0.005, decay: 0.15, sustain: 0, release: 0.1 }
                }).toDestination();
                synths.gem.volume.value = -8;

                synths.whoosh = new Tone.NoiseSynth({
                    noise: { type: "white" },
                    envelope: { attack: 0.01, decay: 0.18, sustain: 0 }
                }).toDestination();
                synths.whoosh.volume.value = -14;

                synths.kawarimi = new Tone.NoiseSynth({
                    noise: { type: "pink" },
                    envelope: { attack: 0.01, decay: 0.45, sustain: 0 }
                }).toDestination();
                synths.kawarimi.volume.value = -5;

                synths.fanfare = new Tone.PolySynth(Tone.Synth, {
                    oscillator: { type: "amsine" },
                    envelope: { attack: 0.02, decay: 0.6, sustain: 0.2, release: 0.8 }
                }).toDestination();
                synths.fanfare.volume.value = -6;

                audioReady = true;
            }
        } catch (e) {
            console.warn("Audio Tone.js en espera de interacción:", e);
        }
    }

    function playSound(name, ...args) {
        if (!audioReady || isMuted || !window.Tone) return;
        try {
            if (name === 'stretch_start' && synths.stretch) {
                synths.stretch.frequency.value = 160;
                synths.stretch.start();
            } else if (name === 'stretch_pitch' && synths.stretch) {
                synths.stretch.frequency.rampTo(args[0], 0.05);
            } else if (name === 'stretch_stop' && synths.stretch) {
                synths.stretch.stop();
            } else if (name === 'land' && synths.thud) {
                synths.thud.triggerAttackRelease("C2", "8n");
            } else if (name === 'perfect' && synths.chime) {
                synths.chime.triggerAttackRelease(["C5", "E5", "G5", "C6"], "8n");
            } else if (name === 'combo' && synths.chime) {
                const comboChords = [
                    ["C5", "G5"],
                    ["D5", "A5"],
                    ["E5", "B5"],
                    ["F5", "C6"],
                    ["G5", "D6"],
                    ["A5", "E6"]
                ];
                const noteGroup = comboChords[Math.min(args[0] || 0, comboChords.length - 1)];
                synths.chime.triggerAttackRelease(noteGroup, "8n");
            } else if (name === 'gem' && synths.gem) {
                synths.gem.triggerAttackRelease("B5", "16n");
            } else if (name === 'flip' && synths.whoosh) {
                synths.whoosh.triggerAttackRelease("16n");
            } else if (name === 'kawarimi' && synths.kawarimi) {
                synths.kawarimi.triggerAttackRelease("8n");
                if (synths.thud) synths.thud.triggerAttackRelease("G2", "16n");
            } else if (name === 'levelup' && synths.fanfare) {
                synths.fanfare.triggerAttackRelease(["C5", "E5", "G5", "B5", "C6"], "2n");
            }
        } catch (err) {}
    }

    // --- ENTORNO ESCÉNICO 3D ENRIQUECIDO (ACUARELA JAPONESA / UNKAI) ---
    class ScenicEnvironment3D {
        constructor() {
            this.group = new THREE.Group();
            const currentBiome = BIOMES[0];

            // 1. Astro Celestial Monumental (Visible y centrado en la vista)
            this.celestialGroup = new THREE.Group();
            this.celestialGroup.position.set(10, 8.5, -45);

            const sunGeom = new THREE.SphereGeometry(6.5, 24, 24);
            this.celestialMat = new THREE.MeshBasicMaterial({
                color: currentBiome.celestialColor,
                fog: false
            });
            this.celestialMesh = new THREE.Mesh(sunGeom, this.celestialMat);
            this.celestialGroup.add(this.celestialMesh);

            const haloGeom = new THREE.RingGeometry(6.6, 10.5, 32);
            this.haloMat = new THREE.MeshBasicMaterial({
                color: currentBiome.celestialColor,
                transparent: true,
                opacity: 0.38,
                side: THREE.DoubleSide,
                fog: false
            });
            this.haloMesh = new THREE.Mesh(haloGeom, this.haloMat);
            this.celestialGroup.add(this.haloMesh);

            this.group.add(this.celestialGroup);

            // 2. Mar de Nubes en el Abismo (Unkai) - Cubre el fondo inferior debajo de las plataformas
            this.abyssGroup = new THREE.Group();
            this.abyssGroup.position.set(0, -9.5, -12);
            this.abyssMats = [];
            this.createAbyssSeaOfClouds(currentBiome);
            this.group.add(this.abyssGroup);

            // 3. Cordillera Lejana Orgánica (Monte Fuji con lenguas de nieve y crestas asimétricas)
            this.mountainsFar = new THREE.Group();
            this.mountainsFar.position.set(0, -6, -38);
            this.farMats = [];
            this.snowMats = [];
            this.createFarMountains(currentBiome);
            this.group.add(this.mountainsFar);

            // 4. Cordillera Media con Templos Pagoda y Pinos Japoneses (Matsu)
            this.mountainsMid = new THREE.Group();
            this.mountainsMid.position.set(0, -5, -22);
            this.midMats = [];
            this.createMidMountains(currentBiome);
            this.group.add(this.mountainsMid);

            // 5. Nubes Kumo Flotantes
            this.cloudsGroup = new THREE.Group();
            this.clouds = [];
            this.createClouds();
            this.group.add(this.cloudsGroup);

            scene.add(this.group);
        }

        createAbyssSeaOfClouds(biome) {
            const cloudLayerMat = new THREE.MeshStandardMaterial({
                color: biome.groundCloud,
                roughness: 0.95,
                metalness: 0.05,
                flatShading: true,
                transparent: true,
                opacity: 0.88
            });
            this.abyssMats.push(cloudLayerMat);

            // Manto escalonado de nubes brumosas en el abismo
            for (let i = 0; i < 28; i++) {
                const r = 3.5 + Math.random() * 3.5;
                const cloudSphere = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), cloudLayerMat);
                cloudSphere.position.set(
                    (i - 14) * 3.8 + (Math.random() - 0.5) * 2,
                    (Math.random() - 0.5) * 1.5,
                    (Math.random() - 0.5) * 8
                );
                cloudSphere.scale.set(1.6, 0.45, 1.2);
                this.abyssGroup.add(cloudSphere);
            }
        }

        createFarMountains(biome) {
            // Monte Fuji esculpido con curva cóncava clásica
            const fujiGroup = new THREE.Group();
            fujiGroup.position.set(8, 0, -4);

            const fujiBaseGeom = new THREE.CylinderGeometry(4.0, 16.0, 16, 12);
            const fujiBaseMat = new THREE.MeshStandardMaterial({
                color: biome.mountainFar,
                roughness: 0.9,
                flatShading: true
            });
            this.farMats.push(fujiBaseMat);
            const fujiBase = new THREE.Mesh(fujiBaseGeom, fujiBaseMat);
            fujiBase.position.y = 8;
            fujiGroup.add(fujiBase);

            // Cima nevada asimétrica del Monte Fuji
            const snowGeom = new THREE.ConeGeometry(5.2, 7.5, 10);
            const snowMat = new THREE.MeshStandardMaterial({
                color: biome.mountainSnow,
                roughness: 0.5,
                flatShading: true
            });
            this.snowMats.push(snowMat);
            const fujiSnow = new THREE.Mesh(snowGeom, snowMat);
            fujiSnow.position.y = 17.5;
            fujiGroup.add(fujiSnow);

            this.mountainsFar.add(fujiGroup);

            // Cadenas montañosas orgánicas laterales
            const offsets = [-38, -22, -8, 25, 42, 62];
            offsets.forEach((xPos, idx) => {
                const w = 12 + (idx % 3) * 3;
                const h = 13 + (idx % 4) * 2.5;
                const geom = new THREE.ConeGeometry(w, h, 7);
                const mat = new THREE.MeshStandardMaterial({
                    color: biome.mountainFar,
                    roughness: 0.9,
                    flatShading: true
                });
                this.farMats.push(mat);
                const mountain = new THREE.Mesh(geom, mat);
                mountain.position.set(xPos, h / 2, (idx % 2) * -5);
                this.mountainsFar.add(mountain);

                if (h > 14) {
                    const s = new THREE.Mesh(new THREE.ConeGeometry(w * 0.42, h * 0.38, 7), snowMat);
                    s.position.set(xPos, h * 0.82, (idx % 2) * -5);
                    this.mountainsFar.add(s);
                }
            });
        }

        createMidMountains(biome) {
            const midPositions = [-30, -12, 6, 24, 46];
            midPositions.forEach((xPos, idx) => {
                const r = 9 + (idx % 2) * 2;
                const h = 7.5 + (idx % 3) * 2;
                const geom = new THREE.ConeGeometry(r, h, 6);
                const mat = new THREE.MeshStandardMaterial({
                    color: biome.mountainMid,
                    roughness: 0.85,
                    flatShading: true
                });
                this.midMats.push(mat);
                const hill = new THREE.Mesh(geom, mat);
                hill.position.set(xPos, h / 2 - 2, 0);
                this.mountainsMid.add(hill);

                // Pagoda tradicional en las colinas
                if (idx % 2 === 1) {
                    const pagoda = this.createPagoda();
                    pagoda.position.set(xPos + 1.2, h - 1.8, 0.4);
                    this.mountainsMid.add(pagoda);
                }

                // Pinos Japoneses (Matsu) en las laderas
                const pine = this.createJapanesePine();
                pine.position.set(xPos - 3.2, h * 0.55, 0.8);
                this.mountainsMid.add(pine);
            });
        }

        createJapanesePine() {
            const pineGroup = new THREE.Group();
            const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4e3629, roughness: 0.9 });
            const leafMat = new THREE.MeshStandardMaterial({ color: 0x1b4d3e, roughness: 0.8, flatShading: true });

            // Tronco retorcido
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 2.0, 5), trunkMat);
            trunk.rotation.z = 0.2;
            trunk.position.y = 1.0;
            pineGroup.add(trunk);

            // Capas horizontales de follaje escalonado estilo bonsái japonés
            for (let i = 0; i < 3; i++) {
                const tier = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.9 - i * 0.2, 0.35, 6), leafMat);
                tier.position.set(i * 0.15, 1.3 + i * 0.55, 0);
                pineGroup.add(tier);
            }
            return pineGroup;
        }

        createPagoda() {
            const pagodaGroup = new THREE.Group();
            pagodaGroup.scale.set(0.95, 0.95, 0.95);

            const woodMat = new THREE.MeshStandardMaterial({ color: 0x962d2d, roughness: 0.6 });
            const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e272e, roughness: 0.4 });
            const goldMat = new THREE.MeshStandardMaterial({ color: 0xf1c40f, metalness: 0.8 });

            for (let i = 0; i < 3; i++) {
                const yBase = i * 1.45;
                const size = 1.9 - i * 0.35;

                const room = new THREE.Mesh(new THREE.BoxGeometry(size * 0.7, 0.85, size * 0.7), woodMat);
                room.position.y = yBase + 0.42;
                pagodaGroup.add(room);

                // Alero curvado de tejado japonés
                const roof = new THREE.Mesh(new THREE.ConeGeometry(size * 1.35, 0.65, 4), roofMat);
                roof.position.y = yBase + 1.05;
                roof.rotation.y = Math.PI / 4;
                pagodaGroup.add(roof);
            }

            const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 1.2, 6), goldMat);
            spire.position.y = 4.8;
            pagodaGroup.add(spire);

            return pagodaGroup;
        }

        createClouds() {
            const cloudMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                transparent: true,
                opacity: 0.65,
                roughness: 0.9,
                flatShading: true
            });

            const cloudX = [-28, -8, 14, 34, 56];
            cloudX.forEach((cx, idx) => {
                const cloud = new THREE.Group();
                const numPuffs = 4 + (idx % 3);
                for (let p = 0; p < numPuffs; p++) {
                    const r = 1.3 + Math.random() * 1.1;
                    const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 7), cloudMat);
                    sphere.position.set((p - numPuffs / 2) * 1.7, Math.sin(p * 1.2) * 0.45, (Math.random() - 0.5) * 1.2);
                    sphere.scale.set(1.5, 0.62, 1.0);
                    cloud.add(sphere);
                }
                cloud.position.set(cx, 12 + (idx % 3) * 2.2, -34);
                this.clouds.push(cloud);
                this.cloudsGroup.add(cloud);
            });
        }

        update(dt, cameraX) {
            // Paralaje suave de cada plano
            this.celestialGroup.position.x = cameraX * 0.92 + 10;
            this.mountainsFar.position.x = cameraX * 0.82;
            this.mountainsMid.position.x = cameraX * 0.65;
            this.abyssGroup.position.x = cameraX * 0.9;

            for (let i = 0; i < this.clouds.length; i++) {
                const cl = this.clouds[i];
                cl.position.x += dt * 0.75;
                if (cl.position.x > cameraX + 50) {
                    cl.position.x = cameraX - 45;
                }
            }
        }

        updateBiome(biome) {
            this.celestialMat.color.setHex(biome.celestialColor);
            this.haloMat.color.setHex(biome.celestialColor);

            this.farMats.forEach(m => m.color.setHex(biome.mountainFar));
            this.snowMats.forEach(m => m.color.setHex(biome.mountainSnow));
            this.midMats.forEach(m => m.color.setHex(biome.mountainMid));
            this.abyssMats.forEach(m => m.color.setHex(biome.groundCloud));
        }
    }

    // --- INICIALIZACIÓN DE THREE.JS Y CÁMARA ADAPTATIVA ---
    function init3D() {
        const width = container.clientWidth || window.innerWidth;
        const height = container.clientHeight || window.innerHeight;

        scene = new THREE.Scene();
        const currentBiome = BIOMES[0];
        scene.background = new THREE.Color(currentBiome.sky);
        fog = new THREE.FogExp2(currentBiome.fog, currentBiome.fogDensity);
        scene.fog = fog;

        camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 400);
        updateCameraFraming();

        renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            powerPreference: 'high-performance'
        });
        renderer.setSize(width, height);
        // Calidad adaptativa: en celulares (puntero grueso) se limita la densidad
        // de píxeles. Con este estilo low-poly la diferencia visual es mínima y
        // baja casi a la mitad la cantidad de píxeles a dibujar por cuadro, que es
        // lo que hace que el juego se trabe en gama media.
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice ? 1.5 : 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = isMobileDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

        ambientLight = new THREE.AmbientLight(currentBiome.ambient, 1.55);
        scene.add(ambientLight);

        dirLight = new THREE.DirectionalLight(currentBiome.light, 1.85);
        dirLight.position.set(10, 22, 16);
        dirLight.castShadow = true;
        const shadowRes = isMobileDevice ? 512 : 1024;
        dirLight.shadow.mapSize.width = shadowRes;
        dirLight.shadow.mapSize.height = shadowRes;
        dirLight.shadow.camera.near = 5;
        dirLight.shadow.camera.far = 70;
        dirLight.shadow.camera.left = -16;
        dirLight.shadow.camera.right = 16;
        dirLight.shadow.camera.top = 16;
        dirLight.shadow.camera.bottom = -16;
        dirLight.shadow.bias = -0.001;
        scene.add(dirLight);

        scenicEnvironment = new ScenicEnvironment3D();

        createLaserGuide();
        createAmbientParticles();
        setupInitialPreviewScene();

        window.addEventListener('resize', onWindowResize);
    }

    function updateCameraFraming() {
        if (!camera) return;
        const aspect = camera.aspect;

        // Si la pantalla es estrecha/vertical (móviles o modo ventana):
        // Calculamos un FOV y distancia Z que garantizan que el ninja y el puente NUNCA se corten a la izquierda
        if (aspect < 0.95) {
            const targetHFOV = 64 * (Math.PI / 180);
            const vFOV = 2 * Math.atan(Math.tan(targetHFOV / 2) / aspect) * (180 / Math.PI);
            camera.fov = Math.min(Math.max(vFOV, 52), 76);
        } else {
            camera.fov = 46;
        }
        camera.updateProjectionMatrix();
    }

    function setupInitialPreviewScene() {
        const p1 = new Platform3D(-1.5, 3.5);
        const p2 = new Platform3D(4.2, 2.8);
        platforms.push(p1, p2);

        hero = new NinjaHero3D();
        hero.setPosition(p1.x + p1.width - 0.7, 0, 0);

        currentStick = new Stick3D(p1.rightEdgeX);
    }

    function onWindowResize() {
        if (!container || !renderer || !camera) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        updateCameraFraming();
        renderer.setSize(w, h);
    }

    function createLaserGuide() {
        const geom = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, 0)
        ]);
        const mat = new THREE.LineDashedMaterial({
            color: 0x00ffff,
            dashSize: 0.25,
            gapSize: 0.15,
            linewidth: 2,
            transparent: true,
            opacity: 0.85
        });
        laserGuideLine = new THREE.Line(geom, mat);
        laserGuideLine.computeLineDistances();
        laserGuideLine.visible = false;
        scene.add(laserGuideLine);
    }

    function updateLaserGuide(stickLength) {
        if (activePowerup !== 'laser' || gamePhase !== 'stretching') {
            laserGuideLine.visible = false;
            return;
        }
        if (!platforms[0]) return;
        const startX = platforms[0].rightEdgeX;
        const endX = startX + stickLength;

        const positions = laserGuideLine.geometry.attributes.position.array;
        positions[0] = startX;
        positions[1] = 0;
        positions[2] = 0;
        positions[3] = endX;
        positions[4] = 0;
        positions[5] = 0;
        laserGuideLine.geometry.attributes.position.needsUpdate = true;
        laserGuideLine.computeLineDistances();
        laserGuideLine.visible = true;
    }

    // --- PERSONAJE NINJA 3D (ORIENTADO EN SENTIDO DE CARRERA) ---
    class NinjaHero3D {
        constructor() {
            this.mesh = new THREE.Group();
            this.mesh.castShadow = true;

            this.flipPivot = new THREE.Group();
            this.flipPivot.position.y = 0.85;
            this.mesh.add(this.flipPivot);

            this.characterGroup = new THREE.Group();
            this.characterGroup.position.y = -0.85;
            this.characterGroup.rotation.y = Math.PI / 2 - 0.26;
            this.flipPivot.add(this.characterGroup);

            const skin = NINJA_SKINS[selectedSkinKey] || NINJA_SKINS.rojo;

            this.suitMat = new THREE.MeshStandardMaterial({
                color: skin.suit,
                roughness: 0.5,
                metalness: 0.1
            });
            this.skinMat = new THREE.MeshStandardMaterial({
                color: 0xffdbac,
                roughness: 0.6
            });
            this.ribbonMat = new THREE.MeshStandardMaterial({
                color: skin.headband,
                roughness: 0.3,
                side: THREE.DoubleSide
            });
            this.eyesMat = new THREE.MeshBasicMaterial({
                color: skin.eyes
            });
            this.darkMat = new THREE.MeshStandardMaterial({
                color: 0x1e272e,
                roughness: 0.7
            });
            this.goldMat = new THREE.MeshStandardMaterial({
                color: 0xf1c40f,
                metalness: 0.7,
                roughness: 0.3
            });

            // Torso
            const bodyGeom = new THREE.BoxGeometry(0.7, 0.85, 0.45);
            this.body = new THREE.Mesh(bodyGeom, this.suitMat);
            this.body.position.y = 1.05;
            this.body.castShadow = true;
            this.characterGroup.add(this.body);

            // Cinturón
            const beltGeom = new THREE.BoxGeometry(0.74, 0.18, 0.48);
            this.belt = new THREE.Mesh(beltGeom, this.darkMat);
            this.belt.position.y = 0.82;
            this.characterGroup.add(this.belt);

            // Cabeza
            this.headGroup = new THREE.Group();
            this.headGroup.position.y = 1.8;

            const headGeom = new THREE.BoxGeometry(0.65, 0.65, 0.65);
            this.head = new THREE.Mesh(headGeom, this.suitMat);
            this.head.castShadow = true;
            this.headGroup.add(this.head);

            const faceOpeningGeom = new THREE.BoxGeometry(0.55, 0.2, 0.1);
            const faceOpening = new THREE.Mesh(faceOpeningGeom, this.skinMat);
            faceOpening.position.set(0, 0.05, 0.3);
            this.headGroup.add(faceOpening);

            const eyeGeom = new THREE.BoxGeometry(0.12, 0.06, 0.08);
            this.leftEye = new THREE.Mesh(eyeGeom, this.eyesMat);
            this.leftEye.position.set(-0.16, 0.06, 0.33);
            this.headGroup.add(this.leftEye);

            this.rightEye = new THREE.Mesh(eyeGeom, this.eyesMat);
            this.rightEye.position.set(0.16, 0.06, 0.33);
            this.headGroup.add(this.rightEye);

            const plateGeom = new THREE.BoxGeometry(0.3, 0.12, 0.06);
            const plate = new THREE.Mesh(plateGeom, this.goldMat);
            plate.position.set(0, 0.22, 0.32);
            this.headGroup.add(plate);

            this.ribbonNodes = [];
            const ribbonGroup = new THREE.Group();
            ribbonGroup.position.set(0, 0.2, -0.34);
            const ribbonGeom = new THREE.BoxGeometry(0.15, 0.05, 0.26);
            for (let i = 0; i < 3; i++) {
                const rNode = new THREE.Mesh(ribbonGeom, this.ribbonMat);
                rNode.position.z = -i * 0.24;
                ribbonGroup.add(rNode);
                this.ribbonNodes.push(rNode);
            }
            this.headGroup.add(ribbonGroup);
            this.characterGroup.add(this.headGroup);

            const katanaGroup = new THREE.Group();
            katanaGroup.position.set(-0.08, 1.1, -0.28);
            katanaGroup.rotation.z = Math.PI / 4.2;
            katanaGroup.rotation.y = -0.15;

            const scabbardGeom = new THREE.BoxGeometry(0.08, 1.25, 0.08);
            const scabbard = new THREE.Mesh(scabbardGeom, this.darkMat);
            katanaGroup.add(scabbard);

            const hiltGeom = new THREE.BoxGeometry(0.09, 0.3, 0.09);
            const hilt = new THREE.Mesh(hiltGeom, this.goldMat);
            hilt.position.y = 0.65;
            katanaGroup.add(hilt);
            this.characterGroup.add(katanaGroup);

            const legGeom = new THREE.BoxGeometry(0.24, 0.65, 0.28);
            this.leftLeg = new THREE.Mesh(legGeom, this.darkMat);
            this.leftLeg.position.set(-0.2, 0.35, 0);
            this.leftLeg.castShadow = true;
            this.characterGroup.add(this.leftLeg);

            this.rightLeg = new THREE.Mesh(legGeom, this.darkMat);
            this.rightLeg.position.set(0.2, 0.35, 0);
            this.rightLeg.castShadow = true;
            this.characterGroup.add(this.rightLeg);

            const armGeom = new THREE.BoxGeometry(0.2, 0.65, 0.22);
            this.leftArm = new THREE.Mesh(armGeom, this.suitMat);
            this.leftArm.position.set(-0.46, 0.95, 0);
            this.leftArm.castShadow = true;
            this.characterGroup.add(this.leftArm);

            this.rightArm = new THREE.Mesh(armGeom, this.suitMat);
            this.rightArm.position.set(0.46, 0.95, 0);
            this.rightArm.castShadow = true;
            this.characterGroup.add(this.rightArm);

            const auraGeom = new THREE.SphereGeometry(1.4, 20, 20);
            const auraMat = new THREE.MeshBasicMaterial({
                color: 0x00cec9,
                transparent: true,
                opacity: 0,
                wireframe: true
            });
            this.shieldMesh = new THREE.Mesh(auraGeom, auraMat);
            this.shieldMesh.position.y = 1.1;
            this.characterGroup.add(this.shieldMesh);

            this.animTimer = 0;
            this.targetFlipAngle = 0;
            this.currentFlipAngle = 0;

            scene.add(this.mesh);
        }

        updateSkin() {
            const skin = NINJA_SKINS[selectedSkinKey] || NINJA_SKINS.rojo;
            this.suitMat.color.setHex(skin.suit);
            this.ribbonMat.color.setHex(skin.headband);
            this.eyesMat.color.setHex(skin.eyes);
        }

        setPosition(x, y, z = 0) {
            this.mesh.position.set(x, y, z);
        }

        update(dt) {
            this.animTimer += dt * 14;

            for (let i = 0; i < this.ribbonNodes.length; i++) {
                const node = this.ribbonNodes[i];
                node.position.y = Math.sin(this.animTimer * 0.6 + i * 1.5) * 0.08;
                node.rotation.x = Math.sin(this.animTimer * 0.5 + i) * 0.22;
            }

            if (gamePhase === 'walking') {
                this.leftLeg.rotation.x = Math.sin(this.animTimer) * 0.85;
                this.rightLeg.rotation.x = -Math.sin(this.animTimer) * 0.85;
                this.leftArm.rotation.x = -Math.sin(this.animTimer) * 0.85;
                this.rightArm.rotation.x = Math.sin(this.animTimer) * 0.85;
                this.body.position.y = 1.05 + Math.abs(Math.sin(this.animTimer * 2)) * 0.08;
                this.headGroup.position.y = 1.8 + Math.abs(Math.sin(this.animTimer * 2)) * 0.06;
            } else if (gamePhase === 'waiting' || gamePhase === 'stretching' || gamePhase === 'start') {
                this.leftLeg.rotation.x = 0;
                this.rightLeg.rotation.x = 0;
                this.leftArm.rotation.x = 0;
                this.rightArm.rotation.x = 0;
                this.body.position.y = 1.05 + Math.sin(this.animTimer * 0.2) * 0.04;
                this.headGroup.position.y = 1.8 + Math.sin(this.animTimer * 0.2) * 0.04;
            } else if (gamePhase === 'falling_hero') {
                this.mesh.rotation.z -= dt * 6.5;
                this.mesh.rotation.x += dt * 4;
            }

            this.targetFlipAngle = isFlipped ? Math.PI : 0;
            this.currentFlipAngle = THREE.MathUtils.lerp(this.currentFlipAngle, this.targetFlipAngle, dt * 16);
            this.flipPivot.rotation.x = this.currentFlipAngle;

            const hasShield = (activePowerup === 'shield') || isInvulnerable;
            if (hasShield) {
                this.shieldMesh.material.opacity = 0.4 + Math.sin(this.animTimer * 0.8) * 0.2;
                this.shieldMesh.rotation.y += dt * 2.5;
                this.shieldMesh.rotation.x += dt * 1.5;
                this.shieldMesh.material.color.setHex(isInvulnerable ? 0xf1c40f : 0x00cec9);
            } else {
                this.shieldMesh.material.opacity = 0;
            }
        }

        resetRotation() {
            this.currentFlipAngle = 0;
            this.targetFlipAngle = 0;
            this.flipPivot.rotation.x = 0;
            this.mesh.rotation.set(0, 0, 0);
        }

        destroy() {
            scene.remove(this.mesh);
        }
    }

    // --- TRONCO DE SUSTITUCIÓN (KAWARIMI LOG) ---
    class KawarimiLog {
        constructor(x, y, z) {
            const geom = new THREE.CylinderGeometry(0.4, 0.4, 1.8, 12);
            const barkMat = new THREE.MeshStandardMaterial({
                color: 0x6e4726,
                roughness: 0.9
            });
            this.mesh = new THREE.Mesh(geom, barkMat);
            this.mesh.position.set(x, y + 1, z);
            this.mesh.rotation.z = Math.random() * Math.PI;
            this.mesh.rotation.y = Math.random() * Math.PI;
            this.velocity = new THREE.Vector3(
                (Math.random() - 0.5) * 4,
                Math.random() * 5 + 3,
                (Math.random() - 0.5) * 4
            );
            this.rotSpeed = new THREE.Vector3(
                Math.random() * 8,
                Math.random() * 8,
                Math.random() * 8
            );
            this.life = 2.0;
            scene.add(this.mesh);
        }

        update(dt) {
            this.velocity.y -= 20 * dt;
            this.mesh.position.addScaledVector(this.velocity, dt);
            this.mesh.rotation.x += this.rotSpeed.x * dt;
            this.mesh.rotation.y += this.rotSpeed.y * dt;
            this.mesh.rotation.z += this.rotSpeed.z * dt;
            this.life -= dt;
            if (this.life <= 0) {
                scene.remove(this.mesh);
                return false;
            }
            return true;
        }
    }

    // --- PLATAFORMAS 3D TEMÁTICAS (TEMPLO JAPONÉS / DOJO NINJA) ---
    class Platform3D {
        constructor(x, width) {
            this.x = x;
            this.width = width;
            this.group = new THREE.Group();

            const biome = BIOMES[(level - 1) % BIOMES.length];

            // 1. Tarima de madera tradicional de cedro pulido
            const deckGeom = new THREE.BoxGeometry(width, 0.35, PILLAR_DEPTH);
            const deckMat = new THREE.MeshStandardMaterial({
                color: biome.pillarWood,
                roughness: 0.5,
                metalness: 0.15
            });
            this.deck = new THREE.Mesh(deckGeom, deckMat);
            this.deck.position.set(x + width / 2, -0.175, 0);
            this.deck.receiveShadow = true;
            this.group.add(this.deck);

            // 2. Alero superior con tejas japonesas curvadas (Kawara)
            const eaveGeom = new THREE.BoxGeometry(width + 0.3, 0.25, PILLAR_DEPTH + 0.3);
            const eaveMat = new THREE.MeshStandardMaterial({
                color: biome.pillarTile,
                roughness: 0.35,
                metalness: 0.3
            });
            this.eave = new THREE.Mesh(eaveGeom, eaveMat);
            this.eave.position.set(x + width / 2, -0.45, 0);
            this.eave.receiveShadow = true;
            this.group.add(this.eave);

            // Remates dorados en las 4 esquinas del alero
            const cornerMat = new THREE.MeshStandardMaterial({ color: 0xf1c40f, metalness: 0.8, roughness: 0.2 });
            const cOffsets = [
                [-width / 2 - 0.12, -PILLAR_DEPTH / 2 - 0.12],
                [width / 2 + 0.12, -PILLAR_DEPTH / 2 - 0.12],
                [-width / 2 - 0.12, PILLAR_DEPTH / 2 + 0.12],
                [width / 2 + 0.12, PILLAR_DEPTH / 2 + 0.12]
            ];
            cOffsets.forEach(([cx, cz]) => {
                const cornerTip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 4), cornerMat);
                cornerTip.position.set(x + width / 2 + cx, -0.38, cz);
                cornerTip.rotation.z = cx < 0 ? 0.35 : -0.35;
                this.group.add(cornerTip);
            });

            // 3. Pilar principal con vigas de madera laqueada bermellón
            const pillarGeom = new THREE.BoxGeometry(width - 0.1, 15, PILLAR_DEPTH - 0.1);
            const pillarMat = new THREE.MeshStandardMaterial({
                color: biome.pillarTrim,
                roughness: 0.7,
                metalness: 0.2
            });
            this.pillar = new THREE.Mesh(pillarGeom, pillarMat);
            this.pillar.position.set(x + width / 2, PILLAR_Y - 7.5, 0);
            this.pillar.receiveShadow = true;
            this.pillar.castShadow = true;
            this.group.add(this.pillar);

            // 4. Zona de Aterrizaje Perfecto (Emblema Mon circular del Clan Ninja)
            this.perfectCenterX = x + width / 2;
            const emblemGroup = new THREE.Group();
            emblemGroup.position.set(this.perfectCenterX, 0.01, 0);

            // Anillo exterior grabado dorado
            const outerRing = new THREE.Mesh(
                new THREE.RingGeometry(PERFECT_RADIUS * 0.75, PERFECT_RADIUS, 24),
                new THREE.MeshBasicMaterial({ color: 0xf1c40f, side: THREE.DoubleSide })
            );
            outerRing.rotation.x = -Math.PI / 2;
            emblemGroup.add(outerRing);

            // Núcleo rúnico brillante
            const innerCore = new THREE.Mesh(
                new THREE.CircleGeometry(PERFECT_RADIUS * 0.65, 24),
                new THREE.MeshBasicMaterial({ color: 0xe74c3c, side: THREE.DoubleSide })
            );
            innerCore.rotation.x = -Math.PI / 2;
            emblemGroup.add(innerCore);

            // Shuriken central de 4 puntas grabado en el mon
            const starCenter = new THREE.Mesh(
                new THREE.RingGeometry(0.08, PERFECT_RADIUS * 0.35, 4),
                new THREE.MeshBasicMaterial({ color: 0xf1c40f, side: THREE.DoubleSide })
            );
            starCenter.rotation.x = -Math.PI / 2;
            starCenter.rotation.z = Math.PI / 4;
            emblemGroup.add(starCenter);

            this.group.add(emblemGroup);

            // 5. Cuerda sagrada Shimenawa frontal
            const rope = new THREE.Mesh(
                new THREE.CylinderGeometry(0.06, 0.06, width * 0.8, 8),
                new THREE.MeshStandardMaterial({ color: 0xf5cd79, roughness: 0.9 })
            );
            rope.rotation.z = Math.PI / 2;
            rope.position.set(x + width / 2, -0.75, PILLAR_DEPTH / 2 + 0.08);
            this.group.add(rope);

            // Decoraciones folclóricas en plataformas más anchas
            if (width > 2.8 && Math.random() > 0.35) {
                this.addDecoration(biome);
            }

            scene.add(this.group);
        }

        get rightEdgeX() {
            return this.x + this.width;
        }

        addDecoration(biome) {
            const decGroup = new THREE.Group();
            const posX = this.x + this.width * 0.82;

            if (biome.name === 'Valle Sakura' && Math.random() > 0.4) {
                const trunk = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.1, 0.18, 1.4, 6),
                    new THREE.MeshStandardMaterial({ color: 0x5d4037, roughness: 0.9 })
                );
                trunk.position.set(posX, 0.7, -1.3);
                trunk.rotation.z = -0.15;
                decGroup.add(trunk);

                const foliage = new THREE.Mesh(
                    new THREE.SphereGeometry(0.85, 8, 8),
                    new THREE.MeshStandardMaterial({ color: 0xffb7b2, roughness: 0.8, flatShading: true })
                );
                foliage.position.set(posX - 0.15, 1.5, -1.3);
                foliage.scale.set(1.3, 0.9, 1.2);
                decGroup.add(foliage);
            } else {
                const baseGeom = new THREE.BoxGeometry(0.35, 0.8, 0.35);
                const lampMat = new THREE.MeshStandardMaterial({ color: 0x7f8c8d, roughness: 0.8 });
                const lamp = new THREE.Mesh(baseGeom, lampMat);
                lamp.position.set(posX, 0.4, -1.3);
                decGroup.add(lamp);

                const glowGeom = new THREE.BoxGeometry(0.24, 0.24, 0.24);
                const glowMat = new THREE.MeshBasicMaterial({ color: 0xffeaa7 });
                const glow = new THREE.Mesh(glowGeom, glowMat);
                glow.position.set(posX, 0.7, -1.3);
                decGroup.add(glow);
            }

            this.group.add(decGroup);
        }

        destroy() {
            scene.remove(this.group);
        }
    }

    // --- PUENTE 3D (STICK) ---
    class Stick3D {
        constructor(startX) {
            this.startX = startX;
            this.length = 0;
            this.rotation = 0;

            this.group = new THREE.Group();
            this.group.position.set(this.startX, 0, 0);

            const geom = new THREE.BoxGeometry(0.2, 1, 0.2);
            geom.translate(0, 0.5, 0);
            const mat = new THREE.MeshStandardMaterial({
                color: 0xb33939,
                roughness: 0.4,
                metalness: 0.1
            });

            this.stickMesh = new THREE.Mesh(geom, mat);
            this.stickMesh.castShadow = true;
            this.group.add(this.stickMesh);

            const ringGeom = new THREE.BoxGeometry(0.24, 0.08, 0.24);
            const ringMat = new THREE.MeshStandardMaterial({
                color: 0xf1c40f,
                metalness: 0.7,
                roughness: 0.3
            });
            this.ring = new THREE.Mesh(ringGeom, ringMat);
            this.ring.position.y = 0.5;
            this.group.add(this.ring);

            scene.add(this.group);
        }

        grow(dt) {
            const speed = activePowerup === 'speed' ? STICK_GROW_SPEED * 1.5 : STICK_GROW_SPEED;
            this.length += speed * dt;
            this.stickMesh.scale.y = this.length;
            this.ring.position.y = this.length;
            this.group.position.x = this.startX + (Math.random() - 0.5) * 0.02;
        }

        rotateDown(dt) {
            this.rotation -= dt * 6.5;
            if (this.rotation <= -Math.PI / 2) {
                this.rotation = -Math.PI / 2;
                this.group.rotation.z = this.rotation;
                return true;
            }
            this.group.rotation.z = this.rotation;
            return false;
        }

        fallOver(dt) {
            this.rotation -= dt * 8;
            this.group.rotation.z = this.rotation;
        }

        destroy() {
            scene.remove(this.group);
        }
    }

    // --- ARTEFACTOS NINJA LEGENDARIOS 3D ---
    class Item3D {
        constructor(x, y, type) {
            this.x = x;
            this.y = y;
            this.type = type;
            this.group = new THREE.Group();
            this.group.position.set(x, y, 0);

            if (type === 'cherry') {
                const cherryMat = new THREE.MeshStandardMaterial({
                    color: 0xe84118,
                    emissive: 0xc23616,
                    emissiveIntensity: 0.4,
                    roughness: 0.2,
                    metalness: 0.1
                });
                const stemMat = new THREE.MeshBasicMaterial({ color: 0x44bd32 });

                const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), cherryMat);
                c1.position.set(-0.16, -0.15, 0);
                this.group.add(c1);

                const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), cherryMat);
                c2.position.set(0.18, -0.12, 0.08);
                this.group.add(c2);

                const stem1 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45), stemMat);
                stem1.position.set(-0.07, 0.1, 0);
                stem1.rotation.z = -0.4;
                this.group.add(stem1);

                const stem2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42), stemMat);
                stem2.position.set(0.08, 0.1, 0.04);
                stem2.rotation.z = 0.4;
                this.group.add(stem2);

                const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 5), stemMat);
                leaf.position.set(0.12, 0.32, 0);
                leaf.rotation.z = -1.2;
                this.group.add(leaf);

            } else if (type === 'double') {
                const paperMat = new THREE.MeshStandardMaterial({ color: 0xf5f6fa, roughness: 0.6 });
                const woodMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.3 });
                const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xe84118, roughness: 0.4 });
                const goldMat = new THREE.MeshStandardMaterial({ color: 0xf1c40f, metalness: 0.8 });

                const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.9, 14), paperMat);
                body.rotation.z = Math.PI / 2;
                this.group.add(body);

                const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.25), woodMat);
                rodL.rotation.z = Math.PI / 2;
                this.group.add(rodL);

                const cap1 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), goldMat);
                cap1.position.set(-0.64, 0, 0);
                this.group.add(cap1);
                const cap2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), goldMat);
                cap2.position.set(0.64, 0, 0);
                this.group.add(cap2);

                const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 14), ribbonMat);
                ribbon.rotation.z = Math.PI / 2;
                this.group.add(ribbon);

            } else if (type === 'magnet') {
                const steelMat = new THREE.MeshStandardMaterial({
                    color: 0xdcdde1,
                    metalness: 0.9,
                    roughness: 0.2
                });
                const jadeMat = new THREE.MeshStandardMaterial({
                    color: 0x00b894,
                    emissive: 0x00cec9,
                    emissiveIntensity: 0.8,
                    roughness: 0.1
                });

                for (let i = 0; i < 4; i++) {
                    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 4), steelMat);
                    blade.rotation.z = (i * Math.PI) / 2;
                    blade.position.set(Math.cos((i * Math.PI) / 2) * 0.35, Math.sin((i * Math.PI) / 2) * 0.35, 0);
                    blade.scale.set(0.5, 1, 0.2);
                    this.group.add(blade);
                }

                const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), jadeMat);
                core.rotation.x = Math.PI / 2;
                this.group.add(core);

            } else if (type === 'heart') {
                const gourdMat = new THREE.MeshStandardMaterial({
                    color: 0xe67e22,
                    roughness: 0.4,
                    metalness: 0.1
                });
                const cordMat = new THREE.MeshStandardMaterial({ color: 0xd63031, roughness: 0.5 });
                const goldMat = new THREE.MeshStandardMaterial({ color: 0xf1c40f, metalness: 0.7 });

                const btm = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 14), gourdMat);
                btm.position.y = -0.16;
                this.group.add(btm);

                const topG = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), gourdMat);
                topG.position.y = 0.22;
                this.group.add(topG);

                const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22), goldMat);
                cork.position.y = 0.46;
                this.group.add(cork);

                const cord = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16), cordMat);
                cord.position.y = 0.05;
                cord.rotation.x = Math.PI / 2;
                this.group.add(cord);

            } else if (type === 'shield') {
                const maskMat = new THREE.MeshStandardMaterial({
                    color: 0xf5f6fa,
                    roughness: 0.3
                });
                const redMat = new THREE.MeshStandardMaterial({
                    color: 0xe74c3c,
                    emissive: 0xc0392b,
                    emissiveIntensity: 0.6
                });

                const face = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.75, 5), maskMat);
                face.rotation.z = Math.PI;
                face.scale.set(1.0, 1.0, 0.4);
                this.group.add(face);

                const earL = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 4), redMat);
                earL.position.set(-0.22, 0.35, 0);
                earL.rotation.z = 0.35;
                this.group.add(earL);

                const earR = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 4), redMat);
                earR.position.set(0.22, 0.35, 0);
                earR.rotation.z = -0.35;
                this.group.add(earR);

                const spiritAura = new THREE.Mesh(
                    new THREE.RingGeometry(0.48, 0.62, 16),
                    new THREE.MeshBasicMaterial({ color: 0x00cec9, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
                );
                this.group.add(spiritAura);

            } else {
                const amuletMat = new THREE.MeshStandardMaterial({
                    color: 0xf1c40f,
                    metalness: 0.8,
                    roughness: 0.2
                });
                const eyeMat = new THREE.MeshStandardMaterial({
                    color: 0x00cec9,
                    emissive: 0x0984e3,
                    emissiveIntensity: 0.9
                });

                const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 8), amuletMat);
                medallion.rotation.x = Math.PI / 2;
                this.group.add(medallion);

                const gemEye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), eyeMat);
                this.group.add(gemEye);
            }

            this.collected = false;
            this.animOffset = Math.random() * Math.PI * 2;

            scene.add(this.group);
        }

        update(dt, heroPos) {
            this.animOffset += dt * 3.5;
            this.group.rotation.y += dt * 2.8;
            if (this.type === 'magnet') {
                this.group.rotation.z += dt * 5.0;
            }

            // Si el poder de imán está activo y el héroe está en rango, atraer a gran velocidad directamente
            if (activePowerup === 'magnet' && heroPos) {
                const dist = this.group.position.distanceTo(heroPos);
                if (dist < 8.5) {
                    const dir = new THREE.Vector3().subVectors(heroPos, this.group.position).normalize();
                    const pullSpeed = Math.max(14.0, dist * 3.5);
                    this.group.position.addScaledVector(dir, pullSpeed * dt);
                    return;
                }
            }

            // Flotación natural
            this.group.position.y = this.y + Math.sin(this.animOffset) * 0.14;
        }

        destroy() {
            scene.remove(this.group);
        }
    }

    // --- SISTEMA DE PARTÍCULAS ---
    function createAmbientParticles() {
        const count = 75;
        const geom = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const velocities = [];

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.3) * 70;
            positions[i * 3 + 1] = Math.random() * 18 - 4;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 22;

            velocities.push({
                x: -(Math.random() * 1.5 + 0.8),
                y: -(Math.random() * 0.8 + 0.3),
                wobble: Math.random() * Math.PI * 2
            });
        }

        geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const mat = new THREE.PointsMaterial({
            color: 0xffb7b2,
            size: 0.28,
            transparent: true,
            opacity: 0.75
        });

        ambientParticles = {
            points: new THREE.Points(geom, mat),
            velocities: velocities
        };
        scene.add(ambientParticles.points);
    }

    function updateAmbientParticles(dt) {
        if (!ambientParticles) return;
        const positions = ambientParticles.points.geometry.attributes.position.array;
        const count = positions.length / 3;
        const heroX = hero ? hero.mesh.position.x : 0;

        for (let i = 0; i < count; i++) {
            const vel = ambientParticles.velocities[i];
            vel.wobble += dt * 2;

            positions[i * 3] += (vel.x + Math.sin(vel.wobble) * 0.4) * dt;
            positions[i * 3 + 1] += vel.y * dt;

            if (positions[i * 3 + 1] < -6) {
                positions[i * 3 + 1] = 14;
            }
            if (positions[i * 3] < heroX - 15) {
                positions[i * 3] = heroX + 38;
            }
        }
        ambientParticles.points.geometry.attributes.position.needsUpdate = true;
    }

    function spawnExplosionParticles(x, y, z, colorHex, count = 20) {
        for (let i = 0; i < count; i++) {
            const geom = new THREE.BoxGeometry(0.16, 0.16, 0.16);
            const mat = new THREE.MeshBasicMaterial({
                color: colorHex,
                transparent: true,
                opacity: 1
            });
            const p = new THREE.Mesh(geom, mat);
            p.position.set(x, y, z);

            const speed = Math.random() * 7 + 2;
            const angle = Math.random() * Math.PI * 2;
            const vY = Math.random() * 6 + 2;
            const vel = new THREE.Vector3(
                Math.cos(angle) * speed,
                vY,
                Math.sin(angle) * speed
            );

            effectParticles.push({
                mesh: p,
                velocity: vel,
                life: 0.8 + Math.random() * 0.4,
                maxLife: 1.2
            });
            scene.add(p);
        }
    }

    function spawnSmokePuff(x, y, z) {
        for (let i = 0; i < 25; i++) {
            const geom = new THREE.SphereGeometry(Math.random() * 0.45 + 0.25, 8, 8);
            const mat = new THREE.MeshStandardMaterial({
                color: 0xecf0f1,
                transparent: true,
                opacity: 0.85,
                roughness: 0.9
            });
            const p = new THREE.Mesh(geom, mat);
            p.position.set(
                x + (Math.random() - 0.5) * 0.8,
                y + Math.random() * 1.5,
                z + (Math.random() - 0.5) * 0.8
            );

            const vel = new THREE.Vector3(
                (Math.random() - 0.5) * 5,
                Math.random() * 4 + 2,
                (Math.random() - 0.5) * 5
            );

            effectParticles.push({
                mesh: p,
                velocity: vel,
                life: 0.7,
                maxLife: 0.7
            });
            scene.add(p);
        }
    }

    function updateEffectParticles(dt) {
        for (let i = effectParticles.length - 1; i >= 0; i--) {
            const p = effectParticles[i];
            p.velocity.y -= 14 * dt;
            p.mesh.position.addScaledVector(p.velocity, dt);
            p.life -= dt;
            p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);

            if (p.life <= 0) {
                scene.remove(p.mesh);
                effectParticles.splice(i, 1);
            }
        }
    }

    // --- MANEJO DE VIDAS Y JUTSU DE SUSTITUCIÓN ---
    function updateLivesHUD() {
        for (let i = 0; i < 3; i++) {
            if (i < lives) {
                lifeHearts[i].classList.add('active');
                lifeHearts[i].classList.remove('lost', 'broken');
            } else {
                lifeHearts[i].classList.remove('active');
                lifeHearts[i].classList.add('lost');
            }
        }
    }

    function triggerSubstitutionJutsu() {
        lives--;
        updateLivesHUD();

        if (lifeHearts[lives]) {
            lifeHearts[lives].classList.add('broken');
        }

        playSound('kawarimi');
        triggerHaptic([60, 40, 80]);
        triggerScreenShake(14);

        const fallX = hero.mesh.position.x;
        const fallY = hero.mesh.position.y;
        spawnSmokePuff(fallX, fallY + 0.5, 0);
        substitutionLogs.push(new KawarimiLog(fallX, fallY, 0));

        hero.mesh.visible = false;

        substitutionText.textContent = `¡SUSTITUCIÓN NINJA! 🪵 (${lives} ${lives === 1 ? 'vida' : 'vidas'} restante${lives === 1 ? '' : 's'})`;
        substitutionText.classList.remove('animate');
        void substitutionText.offsetWidth;
        substitutionText.classList.add('animate');

        gamePhase = 'respawning';
        setTimeout(() => {
            isFlipped = false;
            hero.resetRotation();
            const startP = platforms[0];
            hero.setPosition(startP.x + startP.width - 0.7, 0, 0);
            hero.mesh.visible = true;

            spawnSmokePuff(hero.mesh.position.x, 0.5, 0);

            isInvulnerable = true;
            invulnerableTimer = 2.5;

            if (currentStick) {
                currentStick.destroy();
            }
            currentStick = new Stick3D(startP.rightEdgeX);

            gamePhase = 'waiting';
            instructionsElement.style.display = 'flex';
        }, 550);
    }

    // --- GESTIÓN DE POWER-UPS ---
    function showPowerupToast(icon, text) {
        clearTimeout(powerupNotificationTimeout);
        powerupNotification.innerHTML = `<span>${icon}</span> <span>${text}</span>`;
        powerupNotification.classList.remove('active');
        void powerupNotification.offsetWidth;
        powerupNotification.classList.add('active');

        powerupNotificationTimeout = setTimeout(() => {
            powerupNotification.classList.remove('active');
        }, 2600);
    }

    function activatePowerup(type) {
        activePowerup = type;
        powerupTimeLeft = powerupDuration;

        let icon = '⚡';
        let name = 'Poder Ninja';

        if (type === 'shield') {
            icon = '🦊';
            name = 'Máscara Kitsune (Escudo)';
            showPowerupToast(icon, '¡Espíritu Kitsune Activado!');
        } else if (type === 'magnet') {
            icon = '🗡️';
            name = 'Shuriken de Jade (Imán)';
            showPowerupToast(icon, '¡Imán Shuriken Activado!');
        } else if (type === 'laser') {
            icon = '👁️';
            name = 'Amuleto Ojo de Halcón';
            showPowerupToast(icon, '¡Visión Láser Activada!');
        } else if (type === 'double') {
            icon = '📜';
            name = 'Pergamino Sagrado (x2)';
            showPowerupToast(icon, '¡Pergamino Sagrado: Puntos x2!');
        } else if (type === 'heart') {
            if (lives < 3) {
                lives++;
                updateLivesHUD();
                showPowerupToast('🍶', '¡Calabaza de Elixir: +1 Vida!');
                playSound('perfect');
            } else {
                updateScore(3);
                showPowerupToast('🍶', '¡Vida al Máximo! (+3 Puntos)');
            }
            activePowerup = null;
            return;
        }

        activePowerupIcon.textContent = icon;
        activePowerupName.textContent = name;
        activePowerupBar.style.display = 'flex';
        triggerHaptic([30, 20, 40]);
    }

    function deactivatePowerup() {
        activePowerup = null;
        activePowerupBar.style.display = 'none';
        laserGuideLine.visible = false;
    }

    // --- PUNTUACIÓN Y PROGRESIÓN DE NIVELES ---
    function updateScore(pts) {
        const multiplier = activePowerup === 'double' ? 2 : 1;
        const totalAdd = pts * multiplier;
        score += totalAdd;
        scoreElement.textContent = score;

        scoreElement.classList.add('bump');
        setTimeout(() => scoreElement.classList.remove('bump'), 160);

        levelProgress += totalAdd;
        checkLevelUp();
    }

    function checkLevelUp() {
        const progressPercent = Math.min((levelProgress / levelTarget) * 100, 100);
        progressFill.style.width = `${progressPercent}%`;
        progressTargetText.textContent = `${levelProgress} / ${levelTarget} para Nivel ${level + 1}`;

        if (levelProgress >= levelTarget) {
            triggerLevelUp();
        }
    }

    function triggerLevelUp() {
        level++;
        levelProgress = 0;
        levelTarget = Math.round(5 + level * 2.5);

        levelNumberText.textContent = `Nivel ${level}`;
        const newBiome = BIOMES[(level - 1) % BIOMES.length];
        biomeNameText.textContent = newBiome.name;

        newBiomeAnnouncement.textContent = `Has llegado a: ${newBiome.name}`;
        levelUpBanner.classList.add('active');
        playSound('levelup');
        triggerHaptic([50, 40, 70, 40]);

        setTimeout(() => {
            levelUpBanner.classList.remove('active');
        }, 2400);

        transitionToBiome(newBiome);
    }

    function transitionToBiome(biome) {
        scene.background.setHex(biome.sky);
        fog.color.setHex(biome.fog);
        fog.density = biome.fogDensity;
        ambientLight.color.setHex(biome.ambient);
        dirLight.color.setHex(biome.light);

        if (scenicEnvironment) {
            scenicEnvironment.updateBiome(biome);
        }

        if (ambientParticles) {
            const pColors = {
                sakura: 0xffb7b2,
                leaves: 0xf1c40f,
                fireflies: 0x00cec9,
                snow: 0xffffff,
                sparks: 0xff7675
            };
            ambientParticles.points.material.color.setHex(pColors[biome.particleType] || 0xffffff);
        }
    }

    function triggerScreenShake(intensity = 10) {
        screenShakeIntensity = intensity;
    }

    function triggerHaptic(pattern) {
        if (navigator.vibrate) {
            navigator.vibrate(pattern);
        }
    }

    // --- MECÁNICAS DE JUEGO ---
    function spawnNextPlatform() {
        const prevPlatform = platforms[platforms.length - 1];
        
        const minGap = Math.max(1.8, 2.4 - level * 0.08);
        const maxGap = Math.min(8.5, 4.5 + level * 0.45);
        const gap = minGap + Math.random() * (maxGap - minGap);

        const minWidth = Math.max(1.3, 2.3 - level * 0.07);
        const maxWidth = Math.max(2.5, 4.0 - level * 0.15);
        const width = minWidth + Math.random() * (maxWidth - minWidth);

        const nextX = prevPlatform.rightEdgeX + gap;
        const newPlatform = new Platform3D(nextX, width);
        platforms.push(newPlatform);

        spawnItemsBetween(prevPlatform, newPlatform);
    }

    function spawnItemsBetween(p1, p2) {
        const gapWidth = p2.x - p1.rightEdgeX;
        if (gapWidth > 2.2) {
            const itemX = p1.rightEdgeX + gapWidth * 0.5;
            const isUnderBridge = Math.random() > 0.45;
            const itemY = isUnderBridge ? -1.0 : 0.8;

            const rand = Math.random();
            let type = 'cherry';

            if (rand > 0.82) {
                const pTypes = ['shield', 'magnet', 'laser', 'double'];
                if (lives < 3 && Math.random() > 0.5) pTypes.push('heart');
                type = pTypes[Math.floor(Math.random() * pTypes.length)];
            }

            activeItems.push(new Item3D(itemX, itemY, type));
        }
    }

    function checkStickLanding() {
        const targetP = platforms[1];
        const stickEndX = currentStick.startX + currentStick.length;

        const perfectDist = Math.abs(stickEndX - targetP.perfectCenterX);
        const isPerfect = perfectDist <= PERFECT_RADIUS;
        const isSuccess = stickEndX >= targetP.x && stickEndX <= targetP.rightEdgeX;

        playSound('land');
        triggerScreenShake(isPerfect ? 12 : 6);
        triggerHaptic(isPerfect ? [20, 30] : 18);

        if (isPerfect) {
            comboStreak++;
            perfectCount++;
            playSound('perfect');
            if (comboStreak > 1) {
                playSound('combo', comboStreak);
                comboTextElement.textContent = `Combo x${comboStreak}`;
                comboTextElement.classList.add('active');
                setTimeout(() => comboTextElement.classList.remove('active'), 1100);
            }

            perfectTextElement.textContent = `¡PERFECTO! +${comboStreak > 1 ? comboStreak * 2 : 2}`;
            perfectTextElement.classList.remove('animate');
            void perfectTextElement.offsetWidth;
            perfectTextElement.classList.add('animate');

            spawnExplosionParticles(targetP.perfectCenterX, 0.2, 0, 0xf1c40f, 25);
            updateScore(2 * (comboStreak > 1 ? 2 : 1));
        } else {
            comboStreak = 0;
        }

        if (isSuccess) {
            gamePhase = 'walking';
        } else {
            gamePhase = 'walking';
            currentStick.isFailed = true;
        }
    }

    function onHeroFall() {
        gamePhase = 'falling_hero';
        triggerHaptic([50, 60]);

        if (activePowerup === 'shield') {
            deactivatePowerup();
            showPowerupToast('🦊', '¡La Máscara Kitsune te salvó!');
            playSound('perfect');
            spawnExplosionParticles(hero.mesh.position.x, 0, 0, 0x00cec9, 30);

            setTimeout(() => {
                isFlipped = false;
                hero.resetRotation();
                const startP = platforms[0];
                hero.setPosition(startP.x + startP.width - 0.7, 0, 0);

                if (currentStick) currentStick.destroy();
                currentStick = new Stick3D(startP.rightEdgeX);

                gamePhase = 'waiting';
                instructionsElement.style.display = 'flex';
            }, 400);
            return;
        }

        if (lives > 1) {
            triggerSubstitutionJutsu();
        } else {
            lives = 0;
            updateLivesHUD();
            playSound('land');
            setTimeout(() => {
                showGameOver();
            }, 650);
        }
    }

    function showGameOver() {
        gamePhase = 'gameover';
        finalScoreElement.textContent = score;
        finalLevelElement.textContent = level;
        finalGemsElement.textContent = gemsCollected;
        finalPerfectsElement.textContent = perfectCount;

        let isNewHighScore = false;
        if (score > highScore) {
            highScore = score;
            persistHighScore(highScore);
            isNewHighScore = true;
        }

        highScoreElement.textContent = highScore;
        newHighScoreText.style.display = isNewHighScore ? 'block' : 'none';

        gameOverScreen.classList.add('active');
        triggerHaptic([80, 50, 100]);
    }

    // --- LOOP PRINCIPAL DE ACTUALIZACIÓN CON ENCUADRE DE CÁMARA ADAPTATIVO ---
    let lastTime = 0;

    function animate(currentTime) {
        requestAnimationFrame(animate);

        const dt = Math.min((currentTime - lastTime) / 1000, 0.1);
        lastTime = currentTime;

        if (gamePhase === 'start') {
            if (hero) hero.update(dt);
            if (scenicEnvironment) scenicEnvironment.update(dt, 0);
            updateAmbientParticles(dt);
            renderer.render(scene, camera);
            return;
        }

        if (screenShakeIntensity > 0) {
            screenShakeIntensity *= 0.88;
            cameraShakeOffset.set(
                (Math.random() - 0.5) * screenShakeIntensity * 0.04,
                (Math.random() - 0.5) * screenShakeIntensity * 0.04,
                0
            );
            if (screenShakeIntensity < 0.1) screenShakeIntensity = 0;
        } else {
            cameraShakeOffset.set(0, 0, 0);
        }

        if (activePowerup && activePowerup !== 'shield') {
            powerupTimeLeft -= dt;
            const pct = Math.max(0, (powerupTimeLeft / powerupDuration) * 100);
            activePowerupTimerFill.style.width = `${pct}%`;
            if (powerupTimeLeft <= 0) {
                deactivatePowerup();
            }
        }

        if (isInvulnerable) {
            invulnerableTimer -= dt;
            if (invulnerableTimer <= 0) {
                isInvulnerable = false;
            }
        }

        // Fases del juego
        if (gamePhase === 'stretching') {
            currentStick.grow(dt);
            playSound('stretch_pitch', 160 + currentStick.length * 15);
            updateLaserGuide(currentStick.length);
        } else if (gamePhase === 'turning_stick') {
            const hasLanded = currentStick.rotateDown(dt);
            if (hasLanded) {
                checkStickLanding();
            }
        } else if (gamePhase === 'walking') {
            const targetP = platforms[1];
            const destinationX = targetP.x + targetP.width - 0.7;
            const stickEndX = currentStick.startX + currentStick.length;

            hero.mesh.position.x += HERO_WALK_SPEED * dt;

            // Recolección de ítems a lo largo del camino
            for (let i = activeItems.length - 1; i >= 0; i--) {
                const item = activeItems[i];
                const dx = Math.abs(hero.mesh.position.x - item.group.position.x);
                const dist = hero.mesh.position.distanceTo(item.group.position);

                // Si el imán está activo y el ítem se acercó, o si el jugador pasa cerca
                const isMagnetClose = (activePowerup === 'magnet' && dist < 2.0);
                const itemIsUnder = item.y < -0.2;

                // Si el imán lo atrajo, se recoge sin importar la orientación. Si no, debe coincidir la orientación.
                const canCollect = isMagnetClose || (itemIsUnder && isFlipped) || (!itemIsUnder && !isFlipped);

                if (canCollect && (dx < 1.15 || dist < 1.8)) {
                    if (item.type === 'cherry') {
                        gemsCollected++;
                        gemsCountElement.textContent = gemsCollected;
                        updateScore(1);
                        playSound('gem');
                    } else {
                        activatePowerup(item.type);
                    }
                    spawnExplosionParticles(item.group.position.x, item.group.position.y, 0, 0xe84393, 16);
                    item.destroy();
                    activeItems.splice(i, 1);
                }
            }

            if (currentStick.isFailed) {
                if (hero.mesh.position.x >= stickEndX) {
                    hero.mesh.position.x = stickEndX;
                    onHeroFall();
                }
            } else {
                if (isFlipped && hero.mesh.position.x >= targetP.x - 0.2) {
                    onHeroFall();
                } else if (hero.mesh.position.x >= destinationX) {
                    hero.mesh.position.x = destinationX;
                    isFlipped = false;
                    hero.resetRotation();
                    updateScore(1);

                    // Limpiar cualquier ítem rezagado que haya quedado atrás sin recoger
                    for (let i = activeItems.length - 1; i >= 0; i--) {
                        if (activeItems[i].group.position.x < destinationX - 0.5) {
                            activeItems[i].destroy();
                            activeItems.splice(i, 1);
                        }
                    }

                    platforms[0].destroy();
                    platforms.shift();
                    spawnNextPlatform();

                    currentStick.destroy();
                    currentStick = new Stick3D(platforms[0].rightEdgeX);

                    gamePhase = 'waiting';
                }
            }
        } else if (gamePhase === 'falling_hero') {
            hero.mesh.position.y -= 24 * dt;
            if (currentStick) currentStick.fallOver(dt);
        }

        // Actualizaciones de entidades
        if (hero) hero.update(dt);
        for (let i = 0; i < activeItems.length; i++) {
            activeItems[i].update(dt, hero ? hero.mesh.position : null);
        }
        for (let i = substitutionLogs.length - 1; i >= 0; i--) {
            if (!substitutionLogs[i].update(dt)) {
                substitutionLogs.splice(i, 1);
            }
        }
        updateAmbientParticles(dt);
        updateEffectParticles(dt);

        // CÁMARA DINÁMICA CON ENCUADRE ADAPTATIVO (ELIMINA CORTES EN MÓVIL/VENTANA)
        if (hero && gamePhase !== 'start') {
            const aspect = camera.aspect;
            const isPortrait = aspect < 0.95;

            // En modo vertical o ventana estrecha, reducimos el adelanto a la derecha para que el héroe nunca quede arrinconado a la izquierda
            const camLeadX = isPortrait ? 1.0 : 2.2;
            const targetCamX = hero.mesh.position.x + camLeadX;
            // En apaisado el alto visible es mucho menor que en vertical (mismo FOV
            // vertical con menos pantalla útil arriba y abajo): sin alejar la cámara
            // los pilares y el abismo quedaban cortados por el borde inferior.
            const targetCamZ = isPortrait ? 16.5 : 16.6;
            const targetCamY = isPortrait ? 6.8 : 7.3;
            const lookAheadX = isPortrait ? 0.35 : 1.2;

            camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX + cameraShakeOffset.x, dt * 5.0);
            camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY + cameraShakeOffset.y, dt * 4.0);
            camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, dt * 4.0);
            camera.lookAt(camera.position.x + lookAheadX, 1.2, 0);

            dirLight.position.x = camera.position.x + 8;
            dirLight.target.position.x = camera.position.x;
            dirLight.target.updateMatrixWorld();

            if (scenicEnvironment) {
                scenicEnvironment.update(dt, camera.position.x);
            }
        }

        renderer.render(scene, camera);
    }


    // --- GESTIÓN DE INPUTS Y CONTROLES ---
    function handleActionStart(e) {
        if (e && e.cancelable) e.preventDefault();
        initAudio();

        if (gamePhase === 'waiting') {
            isPressing = true;
            gamePhase = 'stretching';
            playSound('stretch_start');
            instructionsElement.style.display = 'none';
        } else if (gamePhase === 'walking') {
            isFlipped = !isFlipped;
            playSound('flip');
            triggerHaptic(12);
        }
    }

    function handleActionEnd(e) {
        if (e && e.cancelable) e.preventDefault();
        if (!isPressing) return;
        isPressing = false;

        if (gamePhase === 'stretching') {
            playSound('stretch_stop');
            laserGuideLine.visible = false;
            gamePhase = 'turning_stick';
        }
    }

    function setupControls() {
        container.addEventListener('pointerdown', (e) => {
            if (e.target.closest('#start-screen, #game-over-screen, #mute-button, #fullscreen-button, .skin-btn')) return;
            handleActionStart(e);
        });

        window.addEventListener('pointerup', handleActionEnd);
        window.addEventListener('pointercancel', handleActionEnd);

        window.addEventListener('keydown', (e) => {
            // El teclado repite la tecla mientras se mantiene apretada. Sin este
            // filtro, sostener ESPACIO durante la caminata invertía al ninja
            // decenas de veces por segundo en vez de una sola vez.
            if (e.repeat) return;

            if (e.code === 'Space') {
                if (gamePhase === 'start') {
                    startNewGame();
                } else if (gamePhase === 'gameover') {
                    restartGame();
                } else {
                    handleActionStart(e);
                }
            } else if (e.code === 'ArrowDown' && gamePhase === 'walking') {
                isFlipped = !isFlipped;
                playSound('flip');
            } else if (e.key === 'm' || e.key === 'M') {
                toggleMute();
            } else if (e.key === 'f' || e.key === 'F') {
                toggleFullscreen();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.code === 'Space') {
                handleActionEnd(e);
            }
        });

        // Al minimizar el navegador, atender una llamada o cambiar de app, el
        // navegador congela requestAnimationFrame. Si el dedo estaba apretado,
        // al volver el puente seguía creciendo y el sonido de estiramiento
        // quedaba sonando. Se cancela la pulsación y se suelta el puente.
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState !== 'hidden') return;
            if (isPressing) {
                handleActionEnd(null);
            } else if (gamePhase === 'stretching') {
                playSound('stretch_stop');
            }
        });

        // Si el navegador pierde el foco con el botón apretado, el pointerup
        // nunca llega a la página: se libera igual para no dejar el puente creciendo.
        window.addEventListener('blur', () => {
            if (isPressing) handleActionEnd(null);
        });
    }

    // --- SELECTOR DE SKINS ---
    skinButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            skinButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedSkinKey = btn.dataset.skin;
            if (hero) hero.updateSkin();
        });
    });

    // --- INICIO Y REINICIO ---
    function startNewGame() {
        initAudio();
        startScreen.classList.add('hidden');
        gameOverScreen.classList.remove('active');

        if (hero) hero.destroy();
        platforms.forEach(p => p.destroy());
        platforms = [];
        activeItems.forEach(it => it.destroy());
        activeItems = [];
        if (currentStick) currentStick.destroy();

        score = 0;
        level = 1;
        levelProgress = 0;
        levelTarget = 6;
        gemsCollected = 0;
        perfectCount = 0;
        comboStreak = 0;
        lives = 3;
        isFlipped = false;
        isInvulnerable = false;
        deactivatePowerup();

        scoreElement.textContent = '0';
        gemsCountElement.textContent = '0';
        levelNumberText.textContent = 'Nivel 1';
        biomeNameText.textContent = BIOMES[0].name;
        updateLivesHUD();
        checkLevelUp();
        transitionToBiome(BIOMES[0]);

        const startPlatform = new Platform3D(-1.5, 3.5);
        platforms.push(startPlatform);
        spawnNextPlatform();

        hero = new NinjaHero3D();
        hero.setPosition(startPlatform.x + startPlatform.width - 0.7, 0, 0);

        currentStick = new Stick3D(startPlatform.rightEdgeX);

        gamePhase = 'waiting';
        instructionsElement.style.display = 'flex';
    }

    function restartGame() {
        startNewGame();
    }

    startButton.addEventListener('click', (e) => {
        e.stopPropagation();
        startNewGame();
    });

    restartButton.addEventListener('click', (e) => {
        e.stopPropagation();
        restartGame();
    });

    function toggleMute() {
        isMuted = !isMuted;
        iconUnmuted.style.display = isMuted ? 'none' : 'block';
        iconMuted.style.display = isMuted ? 'block' : 'none';
        if (window.Tone) {
            if (typeof Tone.getDestination === 'function') {
                Tone.getDestination().mute = isMuted;
            } else if (Tone.Destination) {
                Tone.Destination.mute = isMuted;
            }
        }
    }

    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            if (container.requestFullscreen) {
                container.requestFullscreen();
            } else if (container.webkitRequestFullscreen) {
                container.webkitRequestFullscreen();
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            }
        }
    }

    muteButton.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleMute();
    });

    fullscreenButton.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFullscreen();
    });

    // --- ALTO REAL DE PANTALLA EN MÓVILES ---
    // El CSS usa var(--app-height) con 100dvh de reserva. En navegadores móviles
    // antiguos que no soportan dvh, esa reserva es inválida y el juego queda sin
    // alto. Fijando la variable desde JS el alto siempre es el real y además
    // acompaña el colapso de la barra de direcciones en iOS Safari.
    function syncAppHeight() {
        const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
        document.documentElement.style.setProperty('--app-height', `${Math.round(h)}px`);
        onWindowResize();
    }

    syncAppHeight();
    window.addEventListener('resize', syncAppHeight);
    window.addEventListener('orientationchange', () => setTimeout(syncAppHeight, 250));
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncAppHeight);
    }

    // Inicialización global
    init3D();
    setupControls();
    syncAppHeight();
    requestAnimationFrame(animate);
});
