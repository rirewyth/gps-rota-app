import * as THREE from "three";

function terrainHeight(x, z) {
  // Deep valley river trough along x ≈ 0, steep mountain ridges on left & right
  const valley = Math.pow(Math.abs(x) * 0.24, 1.55) * 1.45;
  const ridgeA = Math.sin(x * 0.55 + z * 0.35) * 0.65;
  const ridgeB = Math.cos(z * 0.65 - x * 0.25) * 0.48;
  const micro = Math.sin(x * 1.7) * Math.cos(z * 1.6) * 0.16;
  const peakBoost = x > 1.8 ? (x - 1.8) * 0.42 : 0;
  return valley + ridgeA + ridgeB + micro + peakBoost - 0.8;
}

export function initTerrain3D(canvasEl) {
  if (!canvasEl) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true });
  } catch {
    return null;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.1, 100);
  camera.position.set(0, 6.2, 8.6);
  camera.lookAt(0, 0.4, 0);

  // Terrain Geometry
  const segs = 56;
  const size = 12;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const baseHeights = new Float32Array(pos.count);

  const colValley = new THREE.Color("#1D242B");
  const colSlope = new THREE.Color("#36414C");
  const colPeak = new THREE.Color("#FF5500");

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);
    baseHeights[i] = y;

    const t = Math.max(0, Math.min(1, (y + 1.4) / 4.2));
    const c = t < 0.65
      ? colValley.clone().lerp(colSlope, t / 0.65)
      : colSlope.clone().lerp(colPeak, (t - 0.65) / 0.35);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    wireframe: true,
    transparent: true,
    opacity: 0.85
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  scene.add(terrainMesh);

  // Solid base mesh underneath wireframe for crisp depth
  const solidMat = new THREE.MeshBasicMaterial({
    color: "#111418",
    transparent: true,
    opacity: 0.92
  });
  const solidMesh = new THREE.Mesh(geo, solidMat);
  solidMesh.position.y = -0.04;
  scene.add(solidMesh);

  // Escape Route Path up to Safe Shelter Ridge
  const routePoints = [];
  for (let s = 0; s <= 24; s++) {
    const t = s / 24;
    const rx = -0.4 + t * 4.0;
    const rz = 2.6 - t * 4.4;
    const ry = terrainHeight(rx, rz) + 0.14;
    routePoints.push(new THREE.Vector3(rx, ry, rz));
  }
  const routeGeo = new THREE.BufferGeometry().setFromPoints(routePoints);
  const routeMat = new THREE.LineBasicMaterial({ color: "#FF5500", linewidth: 2 });
  const routeLine = new THREE.Line(routeGeo, routeMat);
  scene.add(routeLine);

  // Shelter Marker (Safe Ridge)
  const shelterPos = routePoints[routePoints.length - 1];
  const shelterGeo = new THREE.SphereGeometry(0.22, 16, 16);
  const shelterMat = new THREE.MeshBasicMaterial({ color: "#00E5B8" });
  const shelterMarker = new THREE.Mesh(shelterGeo, shelterMat);
  shelterMarker.position.copy(shelterPos).add(new THREE.Vector3(0, 0.2, 0));
  scene.add(shelterMarker);

  // User Beacon Marker
  const userPos = routePoints[2];
  const userGeo = new THREE.SphereGeometry(0.2, 16, 16);
  const userMat = new THREE.MeshBasicMaterial({ color: "#FF5500" });
  const userMarker = new THREE.Mesh(userGeo, userMat);
  userMarker.position.copy(userPos).add(new THREE.Vector3(0, 0.2, 0));
  scene.add(userMarker);

  // Dynamic Flood Water Plane
  const waterGeo = new THREE.PlaneGeometry(size, size, 24, 24);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshBasicMaterial({
    color: "#00B4D8",
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -1.25;
  scene.add(waterMesh);

  // Seismic Wave Ring (for Earthquake Mode)
  const waveGeo = new THREE.RingGeometry(0.3, 0.48, 48);
  waveGeo.rotateX(-Math.PI / 2);
  const waveMat = new THREE.MeshBasicMaterial({
    color: "#FF5500",
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const seismicRing = new THREE.Mesh(waveGeo, waveMat);
  seismicRing.position.copy(userPos).add(new THREE.Vector3(0, 0.25, 0));
  scene.add(seismicRing);

  // State
  let mode = "lost"; // "lost" | "flood" | "earthquake"
  let targetFloodY = -1.25;
  let quakePulse = 0;
  let targetRotY = -0.32;
  let targetRotX = 0.08;
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;

  function resize() {
    const parent = canvasEl.parentElement;
    if (!parent) return;
    const w = parent.clientWidth || 460;
    const h = 290;
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  canvasEl.addEventListener("pointerdown", (e) => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
  });
  window.addEventListener("pointerup", () => { isDragging = false; });
  window.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;
    targetRotY += dx * 0.008;
    targetRotX = Math.max(-0.25, Math.min(0.45, targetRotX + dy * 0.005));
  });

  function setMode(nextMode) {
    mode = nextMode;
    if (mode === "lost") {
      targetFloodY = -1.35;
      waterMat.opacity = 0.25;
      routeMat.color.set("#FF5500");
    } else if (mode === "flood") {
      targetFloodY = 0.45;
      waterMat.opacity = 0.52;
      waterMat.color.set("#00B4D8");
      routeMat.color.set("#00E5B8");
    } else if (mode === "earthquake") {
      targetFloodY = -1.35;
      waterMat.opacity = 0.15;
      quakePulse = 1.0;
      routeMat.color.set("#FF5500");
    }
  }

  function setFloodMeters(meters) {
    // 0m -> -1.35, 12m -> +1.15
    targetFloodY = -1.35 + (meters / 12) * 2.5;
    if (meters > 4) {
      waterMat.color.set("#FF5500");
      waterMat.opacity = 0.52;
    } else {
      waterMat.color.set("#00B4D8");
      waterMat.opacity = 0.42;
    }
  }

  let clock = 0;
  let rafId = 0;

  function animate() {
    rafId = requestAnimationFrame(animate);
    clock += 0.025;

    // Gentle auto rotation when not dragging
    if (!isDragging) {
      targetRotY += 0.0018;
    }
    scene.rotation.y += (targetRotY - scene.rotation.y) * 0.08;
    scene.rotation.x += (targetRotX - scene.rotation.x) * 0.08;

    // Smooth water level interpolation
    waterMesh.position.y += (targetFloodY - waterMesh.position.y) * 0.08;

    // Pulse beacons
    const s = 1 + Math.sin(clock * 2.2) * 0.18;
    userMarker.scale.setScalar(s);
    shelterMarker.scale.setScalar(1 + Math.cos(clock * 2.0) * 0.12);

    // Earthquake mode seismic wave & micro-tremor
    if (mode === "earthquake") {
      const waveCycle = (clock * 0.55) % 1;
      seismicRing.scale.setScalar(0.5 + waveCycle * 11);
      waveMat.opacity = (1 - waveCycle) * 0.85;
      if (quakePulse > 0.01) {
        terrainMesh.position.x = Math.sin(clock * 28) * 0.09 * quakePulse;
        terrainMesh.position.z = Math.cos(clock * 24) * 0.07 * quakePulse;
        quakePulse *= 0.97;
      } else {
        terrainMesh.position.set(0, 0, 0);
      }
    } else {
      waveMat.opacity = 0;
      terrainMesh.position.set(0, 0, 0);
    }

    renderer.render(scene, camera);
  }
  animate();

  return {
    setMode,
    setFloodMeters,
    resize,
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      renderer.dispose();
    }
  };
}
