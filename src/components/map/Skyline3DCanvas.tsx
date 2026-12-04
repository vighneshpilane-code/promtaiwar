"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { MapBuilding } from "@/components/map/CityMap2D";

interface Skyline3DCanvasProps {
  buildings: MapBuilding[];
  centerLat: number;
  centerLng: number;
}

const BUILDING_COLORS: Record<string, number> = {
  RESIDENTIAL: 0x38bdf8,
  COMMERCIAL: 0x00e5ff,
  MIXED_USE: 0x818cf8,
  CIVIC: 0x10b981,
  HERITAGE: 0xf59e0b,
  HEALTHCARE: 0xef4444,
};

export function Skyline3DCanvas({
  buildings,
  centerLat,
  centerLng,
}: Skyline3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState<MapBuilding | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglError("WebGL 3D context unavailable in this environment.");
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080c16);
    scene.fog = new THREE.FogExp2(0x080c16, 0.0085);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 400);
    let theta = 0.7;
    let phi = 0.85;
    let radius = 48;

    const updateCamera = () => {
      camera.position.x = radius * Math.sin(phi) * Math.cos(theta);
      camera.position.y = Math.max(8, radius * Math.cos(phi));
      camera.position.z = radius * Math.sin(phi) * Math.sin(theta);
      camera.lookAt(0, 3, 0);
    };
    updateCamera();

    // Lighting
    const ambient = new THREE.AmbientLight(0x94a3b8, 0.9);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.3);
    dirLight.position.set(30, 50, 25);
    scene.add(dirLight);
    const cyanLight = new THREE.PointLight(0x00e5ff, 1.8, 120);
    cyanLight.position.set(0, 24, 0);
    scene.add(cyanLight);

    // City grid floor
    const grid = new THREE.GridHelper(110, 36, 0x1e293b, 0x0f172a);
    scene.add(grid);

    // Procedural 3D Buildings
    const meshes: THREE.Mesh[] = [];
    const meshToBuilding = new Map<THREE.Object3D, MapBuilding>();

    for (const b of buildings) {
      const x = (b.lng - centerLng) * 320;
      const z = -(b.lat - centerLat) * 320;
      const h = Math.max(1.2, b.heightMeters / 4.2);
      const footprintSize = Math.max(1.3, Math.sqrt(b.floors) * 0.65);

      const geom = new THREE.BoxGeometry(footprintSize, h, footprintSize);
      const color = BUILDING_COLORS[b.category] || 0x38bdf8;
      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.35,
        metalness: 0.45,
        emissive: color,
        emissiveIntensity: 0.15,
      });

      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(x, h / 2, z);
      scene.add(mesh);
      meshes.push(mesh);
      meshToBuilding.set(mesh, b);

      // Subtle glowing wireframe outline
      const edges = new THREE.EdgesGeometry(geom);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.35 })
      );
      mesh.add(line);
    }

    // Pointer Orbit & Click Raycasting
    let dragging = false;
    let moved = false;
    let prevX = 0;
    let prevY = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      theta -= dx * 0.008;
      phi = Math.max(0.25, Math.min(1.42, phi - dy * 0.008));
      prevX = e.clientX;
      prevY = e.clientY;
      updateCamera();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragging && !moved) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(meshes, false);
        if (hits.length > 0) {
          const building = meshToBuilding.get(hits[0].object);
          if (building) setSelected(building);
        }
      }
      dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(16, Math.min(95, radius + e.deltaY * 0.03));
      updateCamera();
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (autoRotateRef.current && !dragging) {
        theta += 0.0028;
        updateCamera();
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      meshes.forEach((m) => {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      renderer.dispose();
    };
  }, [buildings, centerLat, centerLng]);

  if (webglError) {
    return (
      <div className="flex h-full items-center justify-center rounded-xl border border-city-border bg-city-card p-6 text-sm text-slate-300">
        {webglError}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-city-border bg-city-bg">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2 rounded-lg border border-city-border bg-city-card/90 px-3 py-1.5 text-xs backdrop-blur">
        <span className="font-semibold text-city-primary">
          Three.js Procedural 3D Skyline ({buildings.length} Structures)
        </span>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className="rounded border border-city-border bg-city-surface px-2 py-0.5 text-[11px] text-slate-200 hover:border-city-primary/50"
        >
          {autoRotate ? "Pause Orbit" : "Auto Orbit"}
        </button>
      </div>

      {selected && (
        <div className="absolute bottom-3 left-3 max-w-xs rounded-xl border border-city-primary/40 bg-city-card/95 p-3.5 text-xs shadow-xl backdrop-blur">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-semibold text-white">{selected.name}</div>
              <div className="text-[11px] text-city-primary">
                {selected.parcelCode} • {selected.category}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-slate-300">
            <span>Ward: {selected.ward.name}</span>
            <span>Height: {selected.heightMeters}m</span>
            <span>Floors: {selected.floors}</span>
            <span>Built: {selected.builtYear}</span>
          </div>
        </div>
      )}

      <div className="absolute bottom-3 right-3 rounded-lg border border-city-border bg-city-card/90 px-3 py-2 text-[11px] text-slate-300 backdrop-blur">
        Drag to orbit • Scroll to zoom • Click tower to inspect
      </div>
    </div>
  );
}
