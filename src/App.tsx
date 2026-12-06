import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TerrariumStudioUI } from './components/TerrariumStudioUI';
import { TERRARIUM_PRESETS } from './data/presets';
import { TerrariumEngine } from './three/TerrariumEngine';
import {
  AtmosphereSettings,
  CameraPreset,
  ItemCategory,
  TerrariumItemData,
  ToolMode,
  VesselStyle,
} from './types/terrarium';
import { AmbientRainAudio } from './utils/ambientAudio';

let nextIdCounter = 1;
function makeItemId() {
  return `item-${Date.now()}-${nextIdCounter++}`;
}

function buildPresetItems(presetId: string): TerrariumItemData[] {
  const preset = TERRARIUM_PRESETS.find((p) => p.id === presetId) ?? TERRARIUM_PRESETS[0];
  return preset.items.map((item) => ({
    ...item,
    id: makeItemId(),
  }));
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TerrariumEngine | null>(null);
  const audioRef = useRef<AmbientRainAudio | null>(null);

  const initialPreset = TERRARIUM_PRESETS[0];
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [vesselStyle, setVesselStyle] = useState<VesselStyle>(initialPreset.vessel);
  const [atmosphere, setAtmosphere] = useState<AtmosphereSettings>(initialPreset.atmosphere);
  const [items, setItems] = useState<TerrariumItemData[]>(() => buildPresetItems(initialPreset.id));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [activeCategory, setActiveCategory] = useState<ItemCategory>('fern');
  const [activeVariant, setActiveVariant] = useState<number>(0);
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [visitCount, setVisitCount] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('mossglobe_visits');
      return saved ? parseInt(saved, 10) || null : null;
    } catch {
      return null;
    }
  });
  const hasCountedVisitRef = useRef(false);

  // Refs for stable WebGL event callbacks without tearing down canvas
  const placeConfigRef = useRef({ activeCategory, activeVariant });
  placeConfigRef.current = { activeCategory, activeVariant };

  const handleSelectItem = useCallback((id: string | null) => {
    setSelectedId(id);
  }, []);

  const handlePlaceAt = useCallback((x: number, z: number) => {
    const { activeCategory: cat, activeVariant: varIdx } = placeConfigRef.current;
    const newItem: TerrariumItemData = {
      id: makeItemId(),
      category: cat,
      variant: varIdx,
      x,
      z,
      rotation: Math.random() * Math.PI * 2,
      scale: 0.95 + Math.random() * 0.18,
      seed: Math.floor(Math.random() * 9000) + 100,
    };
    setItems((prev) => [...prev, newItem]);
    setSelectedId(newItem.id);
    setActivePresetId('');
  }, []);

  const handleMoveItem = useCallback((id: string, x: number, z: number) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, x, z } : it)));
    setActivePresetId('');
  }, []);

  // Initialize Three.js engine once in isolated mount container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new TerrariumEngine(container, {
      onSelectItem: handleSelectItem,
      onPlaceAt: handlePlaceAt,
      onMoveItem: handleMoveItem,
      onContextLost: setContextLost,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [handleSelectItem, handlePlaceAt, handleMoveItem]);

  // Sync React state -> Three.js engine seamlessly
  useEffect(() => {
    engineRef.current?.syncItems(items);
  }, [items]);

  useEffect(() => {
    engineRef.current?.setSelectedId(selectedId);
  }, [selectedId]);

  useEffect(() => {
    engineRef.current?.setToolMode(toolMode, activeCategory);
  }, [toolMode, activeCategory]);

  useEffect(() => {
    engineRef.current?.setVesselStyle(vesselStyle);
  }, [vesselStyle]);

  useEffect(() => {
    engineRef.current?.setAtmosphere(atmosphere);
    audioRef.current?.updateRain(atmosphere.rain);
  }, [atmosphere]);

  // Increment shared live visit counter once per site open & keep synced live
  const refreshVisits = useCallback(async () => {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch('https://abacus.jasoncameron.dev/get/mossglobe-anushka-nazareth/visits', {
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      if (!res.ok) return;
      const data = (await res.json()) as { value?: number };
      if (typeof data.value === 'number' && Number.isFinite(data.value)) {
        const nextVal = data.value;
        setVisitCount(nextVal);
        try {
          localStorage.setItem('mossglobe_visits', String(nextVal));
        } catch {
          // ignore storage quota errors
        }
      }
    } catch {
      // ignore transient network errors during live poll
    }
  }, []);

  useEffect(() => {
    if (hasCountedVisitRef.current) return;
    hasCountedVisitRef.current = true;

    let cancelled = false;
    const recordVisit = async () => {
      try {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 4500);
        const res = await fetch('https://abacus.jasoncameron.dev/hit/mossglobe-anushka-nazareth/visits', {
          signal: controller.signal,
        });
        window.clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { value?: number };
        if (!cancelled && typeof data.value === 'number' && Number.isFinite(data.value)) {
          const nextVal = data.value;
          setVisitCount(nextVal);
          try {
            localStorage.setItem('mossglobe_visits', String(nextVal));
          } catch {
            // ignore storage errors
          }
          return;
        }
      } catch {
        // Fallback to local monotonic counter if offline or blocked
      }

      if (!cancelled) {
        setVisitCount((prev) => {
          const nextVal = (prev ?? 0) + 1;
          try {
            localStorage.setItem('mossglobe_visits', String(nextVal));
          } catch {
            // ignore storage errors
          }
          return nextVal;
        });
      }
    };

    recordVisit();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshVisits();
      }
    }, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [refreshVisits]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId]
  );

  const handleSelectCatalog = useCallback((category: ItemCategory, variant: number) => {
    setActiveCategory(category);
    setActiveVariant(variant);
  }, []);

  const handleRotateSelected = useCallback(
    (deltaRad: number) => {
      if (!selectedId) return;
      setItems((prev) =>
        prev.map((it) => (it.id === selectedId ? { ...it, rotation: it.rotation + deltaRad } : it))
      );
    },
    [selectedId]
  );

  const handleScaleSelected = useCallback(
    (deltaScale: number) => {
      if (!selectedId) return;
      setItems((prev) =>
        prev.map((it) =>
          it.id === selectedId
            ? { ...it, scale: Math.min(1.65, Math.max(0.55, it.scale + deltaScale)) }
            : it
        )
      );
    },
    [selectedId]
  );

  const handleCycleSelectedVariant = useCallback(() => {
    if (!selectedId) return;
    setItems((prev) =>
      prev.map((it) => (it.id === selectedId ? { ...it, variant: (it.variant + 1) % 3 } : it))
    );
  }, [selectedId]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedId) return;
    setItems((prev) => prev.filter((it) => it.id !== selectedId));
    setSelectedId(null);
    setActivePresetId('');
  }, [selectedId]);

  const handleApplyPreset = useCallback((presetId: string) => {
    const preset = TERRARIUM_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setVesselStyle(preset.vessel);
    setAtmosphere(preset.atmosphere);
    setItems(buildPresetItems(preset.id));
    setSelectedId(null);
    setToolMode('select');
  }, []);

  const handleClearAll = useCallback(() => {
    setItems([]);
    setSelectedId(null);
    setActivePresetId('');
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleZoom = useCallback((factor: number) => {
    engineRef.current?.zoomBy(factor);
  }, []);

  const handleCaptureScreenshot = useCallback(() => {
    if (!engineRef.current) return;
    const dataUrl = engineRef.current.captureScreenshot();
    setScreenshotUrl(dataUrl);
  }, []);

  const handleToggleAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new AmbientRainAudio();
    }
    const next = audioRef.current.toggle(atmosphere.rain);
    setAudioEnabled(next);
  }, [atmosphere.rain]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0f1310]">
      {/* Dedicated WebGL Mount Container (never re-rendered with UI) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Interactive 3D Glass Terrarium Viewport"
      />

      {/* Semantic DOM HUD Overlay */}
      <TerrariumStudioUI
        toolMode={toolMode}
        onChangeToolMode={setToolMode}
        activeCategory={activeCategory}
        activeVariant={activeVariant}
        onSelectCatalog={handleSelectCatalog}
        selectedItem={selectedItem}
        onRotateSelected={handleRotateSelected}
        onScaleSelected={handleScaleSelected}
        onCycleSelectedVariant={handleCycleSelectedVariant}
        onDeleteSelected={handleDeleteSelected}
        atmosphere={atmosphere}
        onChangeAtmosphere={setAtmosphere}
        vesselStyle={vesselStyle}
        onChangeVesselStyle={setVesselStyle}
        activePresetId={activePresetId}
        onApplyPreset={handleApplyPreset}
        onClearAll={handleClearAll}
        onCameraPreset={handleCameraPreset}
        onZoom={handleZoom}
        onCaptureScreenshot={handleCaptureScreenshot}
        screenshotUrl={screenshotUrl}
        onCloseScreenshot={() => setScreenshotUrl(null)}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        itemCount={items.length}
        contextLost={contextLost}
        visitCount={visitCount}
        onRefreshVisits={refreshVisits}
      />
    </main>
  );
}
