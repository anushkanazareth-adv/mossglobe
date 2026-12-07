import React, { useState } from 'react';
import {
  Camera,
  CloudFog,
  CloudRain,
  Download,
  Eye,
  EyeOff,
  Flower2,
  Layers,
  Minus,
  MousePointer,
  Mountain,
  Plus,
  RefreshCw,
  RotateCw,
  Sparkles,
  Sprout,
  Sun,
  Trash2,
  Trees,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AtmosphereSettings,
  CameraPreset,
  CATALOG,
  ItemCategory,
  TerrariumItemData,
  ToolMode,
  VesselStyle,
} from '../types/terrarium';
import { TERRARIUM_PRESETS } from '../data/presets';

type DockTab = 'arrange' | 'atmosphere' | 'studio';

interface TerrariumStudioUIProps {
  toolMode: ToolMode;
  onChangeToolMode: (mode: ToolMode) => void;
  activeCategory: ItemCategory;
  activeVariant: number;
  onSelectCatalog: (category: ItemCategory, variant: number) => void;
  selectedItem: TerrariumItemData | null;
  onRotateSelected: (deltaRad: number) => void;
  onScaleSelected: (deltaScale: number) => void;
  onCycleSelectedVariant: () => void;
  onDeleteSelected: () => void;
  atmosphere: AtmosphereSettings;
  onChangeAtmosphere: (next: AtmosphereSettings) => void;
  vesselStyle: VesselStyle;
  onChangeVesselStyle: (style: VesselStyle) => void;
  activePresetId: string;
  onApplyPreset: (presetId: string) => void;
  onClearAll: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onZoom: (factor: number) => void;
  onCaptureScreenshot: () => void;
  screenshotUrl: string | null;
  onCloseScreenshot: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  itemCount: number;
  contextLost: boolean;
  visitCount: number | null;
  onRefreshVisits: () => void;
}

function formatTimeOfDay(hours: number): { clock: string; phase: string } {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  const hh = String(m === 60 ? h + 1 : h).padStart(2, '0');
  const mm = String(m === 60 ? 0 : m).padStart(2, '0');
  let phase = 'Midday';
  if (hours < 7.5) phase = 'Dawn';
  else if (hours < 11.5) phase = 'Morning';
  else if (hours < 15.0) phase = 'Noon';
  else if (hours < 18.2) phase = 'Golden Hour';
  else phase = 'Twilight';
  return { clock: `${hh}:${mm}`, phase };
}

function getCategoryIcon(category: ItemCategory) {
  switch (category) {
    case 'fern':
      return <Trees className="w-3.5 h-3.5 shrink-0" />;
    case 'moss':
      return <Sprout className="w-3.5 h-3.5 shrink-0" />;
    case 'orchid':
      return <Flower2 className="w-3.5 h-3.5 shrink-0" />;
    case 'stone':
      return <Mountain className="w-3.5 h-3.5 shrink-0" />;
    case 'driftwood':
      return <Sparkles className="w-3.5 h-3.5 shrink-0" />;
  }
}

export const TerrariumStudioUI: React.FC<TerrariumStudioUIProps> = ({
  toolMode,
  onChangeToolMode,
  activeCategory,
  activeVariant,
  onSelectCatalog,
  selectedItem,
  onRotateSelected,
  onScaleSelected,
  onCycleSelectedVariant,
  onDeleteSelected,
  atmosphere,
  onChangeAtmosphere,
  vesselStyle,
  onChangeVesselStyle,
  activePresetId,
  onApplyPreset,
  onClearAll,
  onCameraPreset,
  onZoom,
  onCaptureScreenshot,
  screenshotUrl,
  onCloseScreenshot,
  audioEnabled,
  onToggleAudio,
  itemCount,
  contextLost,
  visitCount,
  onRefreshVisits,
}) => {
  const [openTab, setOpenTab] = useState<DockTab | null>(null);
  const [zenView, setZenView] = useState(false);

  const timeFormatted = formatTimeOfDay(atmosphere.timeOfDay);
  const selectedEntry = selectedItem
    ? CATALOG.find((c) => c.category === selectedItem.category)
    : null;
  const activeCatalogEntry = CATALOG.find((c) => c.category === activeCategory)!;

  const toggleTab = (tab: DockTab) => {
    setOpenTab((prev) => (prev === tab ? null : tab));
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between px-3 py-2.5 sm:px-5 sm:py-3.5">
      {/* Slim Top Bar: Editorial Title (Left) + Compact Quick Actions (Right) */}
      <header className="flex items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-baseline gap-2.5">
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#f2f4ef] whitespace-nowrap">
            MossGlobe
          </h1>
          <span className="hidden sm:inline text-[11px] text-[#a4b2a1] font-medium whitespace-nowrap">
            {itemCount} {itemCount === 1 ? 'element' : 'elements'}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute rainforest sound' : 'Play rainforest sound'}
            title={audioEnabled ? 'Mute Rain & Birds' : 'Rain & Birdsong Audio'}
            className="h-8 w-8 sm:w-auto sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#0e130f]/80 border border-white/12 text-[#d7e0d4] hover:text-white hover:border-white/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            {audioEnabled ? <Volume2 className="w-3.5 h-3.5 text-[#88be6b]" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden md:inline text-xs font-medium">Sound</span>
          </button>

          <button
            type="button"
            onClick={onCaptureScreenshot}
            className="h-8 px-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#0e130f]/80 border border-white/12 text-[#f2f4ef] hover:border-[#88be6b]/60 hover:bg-[#171f18] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-[#88be6b]" />
            <span className="text-xs font-medium">Screenshot</span>
          </button>

          <button
            type="button"
            onClick={() => setZenView((v) => !v)}
            aria-label={zenView ? 'Show Studio HUD' : 'Zen View'}
            title={zenView ? 'Show Studio Controls' : 'Hide HUD'}
            className="h-8 w-8 sm:w-auto sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#0e130f]/80 border border-white/12 text-[#d7e0d4] hover:text-white hover:border-white/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            {zenView ? <Eye className="w-3.5 h-3.5 text-[#88be6b]" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden md:inline text-xs font-medium">
              {zenView ? 'Show UI' : 'Zen'}
            </span>
          </button>
        </div>
      </header>

      {/* WebGL Context Lost Banner */}
      {contextLost && (
        <div className="pointer-events-auto mx-auto my-auto max-w-sm rounded-xl bg-[#101411]/95 border border-white/15 px-5 py-4 text-center">
          <p className="text-sm font-medium text-[#f2f4ef]">Graphics context paused</p>
          <p className="mt-1 text-xs text-[#9ca89a]">Restoring your MossGlobe viewport.</p>
        </div>
      )}

      {/* Screenshot Export Preview Modal */}
      {screenshotUrl && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#121713] border border-white/15 p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/10">
              <h2 className="font-display text-xl font-semibold text-[#f2f4ef]">MossGlobe Snapshot</h2>
              <button
                type="button"
                onClick={onCloseScreenshot}
                aria-label="Close preview"
                className="h-9 w-9 flex items-center justify-center rounded-lg text-[#9ca89a] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 overflow-hidden rounded-lg border border-white/10 bg-[#0b0e0c]">
              <img
                src={screenshotUrl}
                alt="Exported MossGlobe 3D rainforest terrarium design"
                className="w-full h-auto max-h-[55vh] object-contain"
              />
            </div>
            <div className="mt-4 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCloseScreenshot}
                className="h-9 px-4 rounded-lg border border-white/15 text-xs font-medium text-[#d7e0d4] hover:text-white hover:border-white/30 transition-colors cursor-pointer"
              >
                Close
              </button>
              <a
                href={screenshotUrl}
                download={`mossglobe-${Date.now()}.png`}
                className="h-9 px-4 inline-flex items-center gap-2 rounded-lg bg-[#6ba353] text-xs font-semibold text-[#0d120e] hover:bg-[#7ebb64] transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Edge: Edge-Hugging Slim Controls + Separate Sticky Select Space + Footer */}
      {!zenView ? (
        <div className="flex flex-col items-center w-full gap-1.5">
          {/* Compact Contextual Drawer (only rendered when user opens a tab, keeps 90%+ scene open) */}
          {openTab !== null && (
            <div className="pointer-events-auto w-fit max-w-full rounded-xl bg-[#0e130f]/88 border border-white/14 px-2.5 py-2 shadow-2xl">
              {openTab === 'arrange' && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 overflow-x-auto">
                      {CATALOG.map((entry) => {
                        const isActive = toolMode === 'place' && activeCategory === entry.category;
                        return (
                          <button
                            key={entry.category}
                            type="button"
                            onClick={() => {
                              onChangeToolMode('place');
                              onSelectCatalog(
                                entry.category,
                                activeCategory === entry.category ? activeVariant : 0
                              );
                            }}
                            className={`h-8 px-2.5 flex items-center gap-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                              isActive
                                ? 'bg-[#6ba353]/22 border-[#88be6b] text-[#e7f7de]'
                                : 'bg-white/4 border-white/10 text-[#c4d0c0] hover:text-white hover:border-white/25'
                            }`}
                          >
                            {getCategoryIcon(entry.category)}
                            <span>{entry.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenTab(null)}
                      aria-label="Close Arrange tray"
                      className="h-7 w-7 shrink-0 flex items-center justify-center rounded-md text-[#9ca89a] hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1 overflow-x-auto">
                      <span className="text-[11px] text-[#93a190] mr-0.5 whitespace-nowrap">Style:</span>
                      {activeCatalogEntry.variants.map((vName, idx) => (
                        <button
                          key={vName}
                          type="button"
                          onClick={() => {
                            onChangeToolMode('place');
                            onSelectCatalog(activeCategory, idx);
                          }}
                          className={`h-7 px-2 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            toolMode === 'place' && activeVariant === idx
                              ? 'bg-white/18 text-white border border-white/25'
                              : 'bg-white/5 text-[#a9b6a6] hover:text-white border border-transparent'
                          }`}
                        >
                          {vName}
                        </button>
                      ))}
                    </div>
                    <span className="hidden sm:inline text-[11px] text-[#88be6b] whitespace-nowrap">
                      {toolMode === 'place' ? 'Tap floor to plant' : 'Pick a plant or stone'}
                    </span>
                  </div>
                </div>
              )}

              {openTab === 'atmosphere' && (
                <div className="flex items-start gap-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 min-w-[240px] sm:min-w-[500px] py-0.5">
                    <label className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1 text-[#d7e0d4] font-medium">
                          <Sun className="w-3 h-3 text-[#e4be73]" />
                          Sunlight
                        </span>
                        <span className="font-mono-tabular text-[#a4b2a1]">
                          {timeFormatted.clock} · {timeFormatted.phase}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5.5}
                        max={21.0}
                        step={0.1}
                        value={atmosphere.timeOfDay}
                        onChange={(e) =>
                          onChangeAtmosphere({ ...atmosphere, timeOfDay: parseFloat(e.target.value) })
                        }
                        className="studio-slider"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1 text-[#d7e0d4] font-medium">
                          <CloudFog className="w-3 h-3 text-[#a8cec0]" />
                          Mist
                        </span>
                        <span className="font-mono-tabular text-[#a4b2a1]">
                          {Math.round(atmosphere.mist * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={atmosphere.mist}
                        onChange={(e) =>
                          onChangeAtmosphere({ ...atmosphere, mist: parseFloat(e.target.value) })
                        }
                        className="studio-slider"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="flex items-center gap-1 text-[#d7e0d4] font-medium">
                          <CloudRain className="w-3 h-3 text-[#8cc2cf]" />
                          Rain
                        </span>
                        <span className="font-mono-tabular text-[#a4b2a1]">
                          {Math.round(atmosphere.rain * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.02}
                        value={atmosphere.rain}
                        onChange={(e) =>
                          onChangeAtmosphere({ ...atmosphere, rain: parseFloat(e.target.value) })
                        }
                        className="studio-slider"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenTab(null)}
                    aria-label="Close Atmosphere tray"
                    className="h-7 w-7 shrink-0 flex items-center justify-center rounded-md text-[#9ca89a] hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {openTab === 'studio' && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-[#93a190] mr-0.5 whitespace-nowrap">Vessel:</span>
                        {(
                          [
                            { id: 'dish', label: 'Open Bowl' },
                            { id: 'cloche', label: 'Bell Cloche' },
                            { id: 'wardian', label: 'Wardian' },
                          ] as { id: VesselStyle; label: string }[]
                        ).map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => onChangeVesselStyle(v.id)}
                            className={`h-7 px-2 rounded-md text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                              vesselStyle === v.id
                                ? 'bg-white/18 text-white border border-white/25'
                                : 'bg-white/5 text-[#aebbaa] hover:text-white border border-transparent'
                            }`}
                          >
                            {v.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-[#93a190] mr-0.5 whitespace-nowrap">View:</span>
                        {(
                          [
                            { id: 'hero', label: 'Studio' },
                            { id: 'macro', label: 'Macro' },
                            { id: 'canopy', label: 'Canopy' },
                          ] as { id: CameraPreset; label: string }[]
                        ).map((cam) => (
                          <button
                            key={cam.id}
                            type="button"
                            onClick={() => onCameraPreset(cam.id)}
                            className="h-7 px-2 rounded-md bg-white/6 border border-white/10 text-[11px] font-medium text-[#d7e0d4] hover:text-white hover:bg-white/12 cursor-pointer whitespace-nowrap"
                          >
                            {cam.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setOpenTab(null)}
                      aria-label="Close Vessel & Views tray"
                      className="h-7 w-7 shrink-0 flex items-center justify-center rounded-md text-[#9ca89a] hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-white/8">
                    <div className="flex items-center gap-1 overflow-x-auto">
                      <span className="text-[11px] text-[#93a190] mr-0.5 whitespace-nowrap">Scenes:</span>
                      {TERRARIUM_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onApplyPreset(preset.id)}
                          className={`h-7 px-2 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            activePresetId === preset.id
                              ? 'bg-[#6ba353]/25 border border-[#88be6b]/70 text-[#e7f7de]'
                              : 'bg-white/5 border border-white/10 text-[#b7c4b3] hover:text-white'
                          }`}
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={onClearAll}
                      className="h-7 px-2.5 rounded-md bg-white/5 border border-white/10 text-[11px] font-medium text-[#d0b6b6] hover:text-white hover:bg-red-500/20 hover:border-red-400/30 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Clear Floor
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Single Slim Bottom Row: Separate Sticky Select Space + Slim Controls Bar (+ Touch Zoom) */}
          <div className="pointer-events-auto max-w-full flex flex-wrap items-center justify-center gap-2">
            {/* Separate Always-Available Sticky Select & Item Transform Space */}
            <div className="w-fit max-w-full flex items-center gap-1.5 rounded-xl bg-[#0e130f]/85 border border-white/14 px-1.5 py-1 shadow-xl overflow-x-auto">
              <button
                type="button"
                onClick={() => onChangeToolMode('select')}
                className={`h-8 px-2.5 flex items-center gap-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  toolMode === 'select'
                    ? 'bg-[#6ba353] border-[#88be6b] text-[#0c110d] font-semibold'
                    : 'bg-white/6 border-white/12 text-[#d7e0d4] hover:text-white hover:border-white/25'
                }`}
              >
                <MousePointer className="w-3.5 h-3.5" />
                <span>Select</span>
              </button>

              {selectedItem && selectedEntry && (
                <>
                  <span className="hidden md:inline-flex items-center gap-1 pl-1 pr-0.5 text-[11px] text-[#dce7d9] font-medium whitespace-nowrap shrink-0">
                    {getCategoryIcon(selectedItem.category)}
                    <span>{selectedEntry.variants[selectedItem.variant]}</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => onRotateSelected(Math.PI / 6)}
                    title="Rotate 30°"
                    aria-label="Rotate item"
                    className="h-8 px-2 flex items-center gap-1 rounded-md bg-white/8 border border-white/10 text-[11px] text-[#e2ebe0] hover:bg-white/14 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">Rotate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onScaleSelected(-0.1)}
                    aria-label="Scale down"
                    title="Smaller"
                    className="h-8 w-8 flex items-center justify-center rounded-md bg-white/8 border border-white/10 text-[#e2ebe0] hover:bg-white/14 cursor-pointer shrink-0"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onScaleSelected(0.1)}
                    aria-label="Scale up"
                    title="Larger"
                    className="h-8 w-8 flex items-center justify-center rounded-md bg-white/8 border border-white/10 text-[#e2ebe0] hover:bg-white/14 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onCycleSelectedVariant}
                    title="Switch variant"
                    aria-label="Switch variant"
                    className="h-8 px-2 flex items-center gap-1 rounded-md bg-white/8 border border-white/10 text-[11px] text-[#e2ebe0] hover:bg-white/14 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">Variant</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteSelected}
                    aria-label="Remove item"
                    title="Remove"
                    className="h-8 w-8 flex items-center justify-center rounded-md bg-red-500/15 border border-red-400/25 text-red-200 hover:bg-red-500/25 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>

            {/* Slim Controls Bar (Separate Box, Opens Compact Floating Tray Above) */}
            <div className="w-fit max-w-full flex items-center gap-1 rounded-xl bg-[#0e130f]/85 border border-white/14 p-1 shadow-xl">
              {(
                [
                  { id: 'arrange', label: 'Arrange', icon: <Sprout className="w-3.5 h-3.5" /> },
                  { id: 'atmosphere', label: 'Atmosphere', icon: <Sun className="w-3.5 h-3.5" /> },
                  { id: 'studio', label: 'Vessel & Views', shortLabel: 'Vessel', icon: <Layers className="w-3.5 h-3.5" /> },
                ] as { id: DockTab; label: string; shortLabel?: string; icon: React.ReactNode }[]
              ).map((tab) => {
                const active = openTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => toggleTab(tab.id)}
                    aria-expanded={active}
                    className={`h-8 px-2.5 flex items-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#6ba353] text-[#0c110d] font-semibold'
                        : 'text-[#c2cfc0] hover:text-white hover:bg-white/8'
                    }`}
                  >
                    {tab.icon}
                    {tab.shortLabel ? (
                      <>
                        <span className="sm:hidden">{tab.shortLabel}</span>
                        <span className="hidden sm:inline">{tab.label}</span>
                      </>
                    ) : (
                      <span>{tab.label}</span>
                    )}
                  </button>
                );
              })}

              {/* Mobile Quick Zoom Controls inline inside slim bar */}
              <div className="flex items-center gap-0.5 pl-1 ml-0.5 border-l border-white/12 sm:hidden">
                <button
                  type="button"
                  onClick={() => onZoom(0.84)}
                  aria-label="Zoom in"
                  className="h-8 w-7 flex items-center justify-center rounded-md text-[#d7e0d4] hover:text-white active:bg-white/10"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoom(1.18)}
                  aria-label="Zoom out"
                  className="h-8 w-7 flex items-center justify-center rounded-md text-[#d7e0d4] hover:text-white active:bg-white/10"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Quiet Footer Tag + Framed Visit Counter */}
          <footer className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 text-center">
            <p className="text-[11px] tracking-wide text-[#a7b7a5]">
              Built by Anushka Nazareth with love
            </p>
            <button
              type="button"
              onClick={onRefreshVisits}
              title="Live site visits — tap to refresh"
              className="h-6 px-2.5 inline-flex items-center rounded-lg bg-[#0e130f]/85 border border-white/15 hover:border-white/28 text-[11px] font-medium text-[#d4e0d2] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="font-mono-tabular">
                {visitCount !== null
                  ? `${visitCount.toLocaleString()} ${visitCount === 1 ? 'time' : 'times'} visited`
                  : '1 time visited'}
              </span>
            </button>
          </footer>
        </div>
      ) : (
        <div className="flex justify-center w-full pb-1">
          <footer className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 text-center">
            <p className="text-[11px] tracking-wide text-[#a7b7a5]">
              Built by Anushka Nazareth with love
            </p>
            <button
              type="button"
              onClick={onRefreshVisits}
              title="Live site visits — tap to refresh"
              className="h-6 px-2.5 inline-flex items-center rounded-lg bg-[#0e130f]/85 border border-white/15 hover:border-white/28 text-[11px] font-medium text-[#d4e0d2] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="font-mono-tabular">
                {visitCount !== null
                  ? `${visitCount.toLocaleString()} ${visitCount === 1 ? 'time' : 'times'} visited`
                  : '1 time visited'}
              </span>
            </button>
          </footer>
        </div>
      )}
    </div>
  );
};
