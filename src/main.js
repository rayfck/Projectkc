(() => {
  "use strict";

  const canvas = document.getElementById("renderCanvas");
  const loading = document.getElementById("loading");
  const errorBox = document.getElementById("error");
  const status = document.getElementById("status");
  const joystick = document.getElementById("joystick");
  const stick = document.getElementById("stick");
  const resetButton = document.getElementById("reset-camera");

  if (!canvas || !window.BABYLON) {
    showError("Babylon.js could not load. Check your internet connection and reload the page.");
    return;
  }

  const B = window.BABYLON;
  let engine;
  let scene;
  let player;
  let cameraYaw = Math.PI;
  let cameraPitch = 0.28;
  let cameraDistance = 8;
  let joystickPointer = null;
  let lookPointer = null;
  let lastLook = null;
  let moveX = 0;
  let moveY = 0;
  let lastFrame = performance.now();
  const keys = Object.create(null);
  const obstacles = [];
  const citySeed = 42017;

  function showError(message) {
    if (loading) loading.classList.add("done");
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.textContent = message;
    }
    if (status) status.textContent = "3D ENGINE ERROR";
    console.error("[Project KC]", message);
  }

  function rngFactory(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function material(name, color, roughness = 1, emissive = null) {
    const mat = new B.StandardMaterial(name, scene);
    mat.diffuseColor = B.Color3.FromHexString(color);
    mat.specularColor = new B.Color3(0.12, 0.12, 0.12);
    mat.roughness = roughness;
    if (emissive) mat.emissiveColor = B.Color3.FromHexString(emissive);
    return mat;
  }

  function box(name, x, y, z, sx, sy, sz, mat, addObstacle = false) {
    const mesh = B.MeshBuilder.CreateBox(name, { width: sx, height: sy, depth: sz }, scene);
    mesh.position.set(x, y + sy / 2, z);
    mesh.material = mat;
    mesh.isPickable = false;
    if (addObstacle) obstacles.push({ minX: x - sx / 2 - 0.55, maxX: x + sx / 2 + 0.55, minZ: z - sz / 2 - 0.55, maxZ: z + sz / 2 + 0.55 });
    return mesh;
  }

  function makeCity() {
    const random = rngFactory(citySeed);
    const ground = material("asphalt", "#30383d");
    const sidewalk = material("concrete", "#858984");
    const curb = material("curb", "#b5b3a9");
    const roadLine = material("lane paint", "#d8c99b");
    const glass = material("dark glass", "#253b49", 0.35);
    const buildingMats = ["#777a78", "#9a9385", "#666e73", "#a49b8b", "#59636a", "#887d72"].map((c, i) => material("building " + i, c));
    const windowMats = ["#8a9ba0", "#b9a47a", "#536d7b"].map((c, i) => material("window " + i, c, 0.45, "#18242a"));
    const dark = material("street furniture", "#343b3d");
    const warm = material("street light", "#ffd28a", 0.3, "#d99a4d");

    box("city ground", 0, -0.5, 0, 180, 0.5, 180, ground);

    // Two intersecting downtown streets with sidewalks and painted lane markings.
    box("north south road", 0, 0, 0, 18, 0.04, 180, ground);
    box("east west road", 0, 0.01, 0, 180, 0.04, 18, ground);
    for (const side of [-1, 1]) {
      box("NS sidewalk", side * 11, 0.04, 0, 4, 0.24, 180, sidewalk);
      box("EW sidewalk", 0, 0.04, side * 11, 180, 0.24, 4, sidewalk);
      box("NS curb", side * 8.9, 0.02, 0, 0.25, 0.28, 180, curb);
      box("EW curb", 0, 0.02, side * 8.9, 180, 0.28, 0.25, curb);
    }
    for (let z = -82; z <= 82; z += 8) box("center dash", 0, 0.06, z, 0.16, 0.025, 3.5, roadLine);
    for (let x = -82; x <= 82; x += 8) box("center dash", x, 0.06, 0, 3.5, 0.025, 0.16, roadLine);

    // A compact four-quadrant downtown block. Building footprints stay clear of roads.
    const blocks = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      blocks.push({ x: sx * 30, z: sz * 30 });
    }
    blocks.forEach((block, blockIndex) => {
      for (let i = 0; i < 5; i++) {
        const x = block.x + (random() - 0.5) * 22;
        const z = block.z + (random() - 0.5) * 22;
        const width = 8 + random() * 7;
        const depth = 8 + random() * 7;
        const height = 12 + random() * (blockIndex === 0 ? 42 : 27);
        const base = box("downtown building", x, 0.28, z, width, height, depth, buildingMats[Math.floor(random() * buildingMats.length)], true);
        base.material = buildingMats[Math.floor(random() * buildingMats.length)];
        // Simple dark window bands on street-facing sides.
        for (let y = 3; y < height - 1; y += 3.2) {
          for (let wx = -width / 2 + 1.2; wx < width / 2 - 0.5; wx += 2.2) {
            const pane = B.MeshBuilder.CreateBox("facade window", { width: 1.25, height: 1.35, depth: 0.07 }, scene);
            pane.position.set(x + wx, y, z - depth / 2 - 0.045);
            pane.material = random() > 0.22 ? windowMats[Math.floor(random() * windowMats.length)] : glass;
            pane.isPickable = false;
          }
        }
      }
    });

    // Street lamps, planted trees and small urban details.
    for (let i = -3; i <= 3; i++) {
      for (const side of [-1, 1]) {
        const z = i * 20;
        const x = side * 13.8;
        const pole = B.MeshBuilder.CreateCylinder("lamp post", { height: 5.5, diameter: 0.12 }, scene);
        pole.position.set(x, 2.75, z);
        pole.material = dark;
        const lamp = B.MeshBuilder.CreateSphere("lamp", { diameter: 0.42, segments: 8 }, scene);
        lamp.position.set(x, 5.55, z);
        lamp.material = warm;
      }
    }
    for (let i = 0; i < 12; i++) {
      const x = (random() - 0.5) * 130;
      const z = (random() - 0.5) * 130;
      if (Math.abs(x) < 15 || Math.abs(z) < 15) continue;
      const trunk = B.MeshBuilder.CreateCylinder("tree trunk", { height: 2.2, diameter: 0.35 }, scene);
      trunk.position.set(x, 1.2, z);
      trunk.material = dark;
      const crown = B.MeshBuilder.CreateSphere("tree crown", { diameter: 3.2, segments: 8 }, scene);
      crown.position.set(x, 3, z);
      crown.material = material("tree leaves " + i, "#435c4a");
    }
  }

  function makePlayer() {
    const bodyMat = material("player jacket", "#b86e3e", 0.8);
    const pantsMat = material("player pants", "#28333c", 0.9);
    const skinMat = material("player skin", "#c99570", 0.9);
    player = new B.TransformNode("player root", scene);
    player.position.set(0, 0.3, 0);

    const body = B.MeshBuilder.CreateCapsule("player body", { height: 1.45, radius: 0.38, tessellation: 8 }, scene);
    body.position.y = 1.02;
    body.material = bodyMat;
    body.parent = player;
    const head = B.MeshBuilder.CreateSphere("player head", { diameter: 0.52, segments: 10 }, scene);
    head.position.y = 2.02;
    head.material = skinMat;
    head.parent = player;
    const legs = B.MeshBuilder.CreateBox("player legs", { width: 0.62, height: 0.62, depth: 0.34 }, scene);
    legs.position.y = 0.35;
    legs.material = pantsMat;
    legs.parent = player;
    return player;
  }

  function collidesAt(x, z) {
    if (Math.abs(x) > 86 || Math.abs(z) > 86) return true;
    return obstacles.some(o => x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ);
  }

  function updatePlayer(dt) {
    let x = moveX;
    let y = moveY;
    if (keys.KeyW || keys.ArrowUp) y += 1;
    if (keys.KeyS || keys.ArrowDown) y -= 1;
    if (keys.KeyA || keys.ArrowLeft) x -= 1;
    if (keys.KeyD || keys.ArrowRight) x += 1;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    if (Math.abs(x) + Math.abs(y) < 0.02) return;

    const forwardX = -Math.sin(cameraYaw);
    const forwardZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);
    const speed = 6.2;
    const dx = (rightX * x + forwardX * y) * speed * dt;
    const dz = (rightZ * x + forwardZ * y) * speed * dt;
    const nextX = player.position.x + dx;
    const nextZ = player.position.z + dz;
    if (!collidesAt(nextX, player.position.z)) player.position.x = nextX;
    if (!collidesAt(player.position.x, nextZ)) player.position.z = nextZ;
    player.rotation.y = Math.atan2(dx, dz);
  }

  function updateCamera(dt) {
    const target = player.position.add(new B.Vector3(0, 1.45, 0));
    const horizontal = cameraDistance * Math.cos(cameraPitch);
    const desired = new B.Vector3(
      target.x + Math.sin(cameraYaw) * horizontal,
      target.y + 2 + Math.sin(cameraPitch) * cameraDistance,
      target.z + Math.cos(cameraYaw) * horizontal
    );
    const blend = 1 - Math.pow(0.001, dt);
    camera.position = B.Vector3.Lerp(camera.position, desired, blend);
    camera.setTarget(target);
  }

  function setStick(dx, dy) {
    const max = 38;
    const length = Math.hypot(dx, dy);
    const scale = length > max ? max / length : 1;
    const x = dx * scale;
    const y = dy * scale;
    stick.style.transform = "translate(" + x + "px," + y + "px)";
    moveX = x / max;
    moveY = -y / max;
  }

  function setupControls() {
    joystick.addEventListener("pointerdown", event => {
      event.preventDefault();
      joystickPointer = event.pointerId;
      joystick.setPointerCapture(event.pointerId);
      const rect = joystick.getBoundingClientRect();
      setStick(event.clientX - (rect.left + rect.width / 2), event.clientY - (rect.top + rect.height / 2));
    });
    joystick.addEventListener("pointermove", event => {
      if (event.pointerId !== joystickPointer) return;
      event.preventDefault();
      const rect = joystick.getBoundingClientRect();
      setStick(event.clientX - (rect.left + rect.width / 2), event.clientY - (rect.top + rect.height / 2));
    });
    const releaseStick = event => {
      if (event.pointerId !== joystickPointer) return;
      joystickPointer = null;
      setStick(0, 0);
    };
    joystick.addEventListener("pointerup", releaseStick);
    joystick.addEventListener("pointercancel", releaseStick);

    canvas.addEventListener("pointerdown", event => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      lookPointer = event.pointerId;
      lastLook = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
      if (event.pointerId !== lookPointer || !lastLook) return;
      const dx = event.clientX - lastLook.x;
      const dy = event.clientY - lastLook.y;
      lastLook = { x: event.clientX, y: event.clientY };
      cameraYaw -= dx * 0.006;
      cameraPitch = B.Scalar.Clamp(cameraPitch + dy * 0.004, -0.12, 0.72);
    });
    const releaseLook = event => {
      if (event.pointerId !== lookPointer) return;
      lookPointer = null;
      lastLook = null;
    };
    canvas.addEventListener("pointerup", releaseLook);
    canvas.addEventListener("pointercancel", releaseLook);

    window.addEventListener("keydown", event => { keys[event.code] = true; });
    window.addEventListener("keyup", event => { keys[event.code] = false; });
    window.addEventListener("blur", () => { Object.keys(keys).forEach(key => keys[key] = false); setStick(0, 0); });
    resetButton.addEventListener("click", () => { cameraYaw = Math.PI; cameraPitch = 0.28; cameraDistance = 8; });
  }

  async function boot() {
    try {
      engine = new B.Engine(canvas, true, {
        preserveDrawingBuffer: false,
        stencil: true,
        adaptToDeviceRatio: true,
        powerPreference: "high-performance"
      });
      engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));
      scene = new B.Scene(engine);
      scene.clearColor = new B.Color4(0.57, 0.68, 0.74, 1);
      scene.fogMode = B.Scene.FOGMODE_EXP2;
      scene.fogDensity = 0.0028;
      scene.fogColor = new B.Color3(0.57, 0.68, 0.74);

      const hemi = new B.HemisphericLight("sky light", new B.Vector3(0, 1, 0), scene);
      hemi.intensity = 0.88;
      const sun = new B.DirectionalLight("afternoon sun", new B.Vector3(-0.45, -1, 0.35), scene);
      sun.position = new B.Vector3(35, 70, -30);
      sun.intensity = 1.15;

      camera = new B.FreeCamera("follow camera", new B.Vector3(0, 5, 10), scene);
      camera.minZ = 0.1;
      camera.fov = 0.9;
      scene.activeCamera = camera;

      makeCity();
      makePlayer();
      setupControls();
      updateCamera(1 / 60);
      status.textContent = "DOWNTOWN · FREE ROAM";
      loading.classList.add("done");

      engine.runRenderLoop(() => {
        const now = performance.now();
        const dt = Math.min((now - lastFrame) / 1000, 0.05);
        lastFrame = now;
        updatePlayer(dt);
        updateCamera(dt);
        scene.render();
      });
      window.addEventListener("resize", () => engine.resize());
    } catch (error) {
      showError("The 3D world could not start: " + (error && error.message ? error.message : String(error)));
    }
  }

  let camera;
  boot();
})();
