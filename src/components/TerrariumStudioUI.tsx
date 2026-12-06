import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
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
      return <Trees className="w-4 h-4 shrink-0" />;
    case 'moss':
      return <Sprout className="w-4 h-4 shrink-0" />;
    case 'orchid':
      return <Flower2 className="w-4 h-4 shrink-0" />;
    case 'stone':
      return <Mountain className="w-4 h-4 shrink-0" />;
    case 'driftwood':
      return <Sparkles className="w-4 h-4 shrink-0" />;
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
  const [dockTab, setDockTab] = useState<DockTab>('arrange');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const timeFormatted = formatTimeOfDay(atmosphere.timeOfDay);
  const selectedEntry = selectedItem
    ? CATALOG.find((c) => c.category === selectedItem.category)
    : null;
  const activeCatalogEntry = CATALOG.find((c) => c.category === activeCategory)!;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar: Minimal Editorial Brand Title (Left) + Quick Actions (Right) */}
      <header className="flex items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-baseline gap-3 px-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#f2f4ef] whitespace-nowrap">
            MossGlobe
          </h1>
          <span className="hidden sm:inline text-xs text-[#a4b2a1] font-medium whitespace-nowrap">
            {itemCount} {itemCount === 1 ? 'element' : 'elements'}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute rainforest sound' : 'Play rainforest sound'}
            title={audioEnabled ? 'Mute Rain & Birds' : 'Rain & Birdsong Audio'}
            className="h-10 w-10 sm:w-auto sm:px-3 flex items-center justify-center gap-1.5 rounded-lg bg-[#101411]/90 border border-white/12 text-[#d7e0d4] hover:text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            {audioEnabled ? <Volume2 className="w-4 h-4 text-[#88be6b]" /> : <VolumeX className="w-4 h-4" />}
            <span className="hidden md:inline text-xs font-medium whitespace-nowrap">Sound</span>
          </button>

          <button
            type="button"
            onClick={onCaptureScreenshot}
            className="h-10 px-3.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#101411]/90 border border-white/12 text-[#f2f4ef] hover:border-[#88be6b]/60 hover:bg-[#182019] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-4 h-4 text-[#88be6b]" />
            <span className="text-xs font-medium">Screenshot</span>
          </button>

          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            aria-label={dockCollapsed ? 'Show Controls' : 'Hide Controls'}
            className="h-10 w-10 sm:w-auto sm:px-3 flex items-center justify-center gap-1.5 rounded-lg bg-[#101411]/90 border border-white/12 text-[#d7e0d4] hover:text-white hover:border-white/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span className="hidden md:inline text-xs font-medium">
              {dockCollapsed ? 'Show Dock' : 'Zen View'}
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
                className="h-10 px-4 rounded-lg border border-white/15 text-xs font-medium text-[#d7e0d4] hover:text-white hover:border-white/30 transition-colors cursor-pointer"
              >
                Close
              </button>
              <a
                href={screenshotUrl}
                download={`mossglobe-${Date.now()}.png`}
                className="h-10 px-4 inline-flex items-center gap-2 rounded-lg bg-[#6ba353] text-xs font-semibold text-[#0d120e] hover:bg-[#7ebb64] transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Dock + Attribution Tag */}
      <div className="flex flex-col items-center w-full">
        {/* Compact Touch Zoom + Collapse Handle Bar */}
        <div className="pointer-events-auto mb-2 flex items-center gap-1.5">
          {!dockCollapsed && (
            <div className="flex items-center gap-1 rounded-lg bg-[#101411]/90 border border-white/12 p-0.5 sm:hidden">
              <button
                type="button"
                onClick={() => onZoom(0.84)}
                aria-label="Zoom in"
                className="h-9 w-9 flex items-center justify-center rounded-md text-[#d7e0d4] hover:text-white active:bg-white/10"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onZoom(1.18)}
                aria-label="Zoom out"
                className="h-9 w-9 flex items-center justify-center rounded-md text-[#d7e0d4] hover:text-white active:bg-white/10"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="h-8 px-3 flex items-center gap-1.5 rounded-lg bg-[#101411]/90 border border-white/12 text-xs font-medium text-[#c5d1c2] hover:text-white hover:border-white/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-[#88be6b]" />
                <span>Open Studio Dock</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide Controls</span>
              </>
            )}
          </button>
        </div>

        {/* Main Dock Panel */}
        <div
          className={`pointer-events-auto w-full max-w-[780px] rounded-xl bg-[#101411]/92 border border-white/12 shadow-2xl transition-all duration-200 ${
            dockCollapsed
              ? 'translate-y-[120%] opacity-0 pointer-events-none h-0 overflow-hidden border-0'
              : 'translate-y-0 opacity-100 p-2.5 sm:p-3'
          }`}
        >
          {/* Dock Navigation Header Row */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg">
              {(
                [
                  { id: 'arrange', label: 'Arrange', icon: <Sprout className="w-3.5 h-3.5" /> },
                  { id: 'atmosphere', label: 'Atmosphere', icon: <Sun className="w-3.5 h-3.5" /> },
                  { id: 'studio', label: 'Vessel & Views', icon: <Layers className="w-3.5 h-3.5" /> },
                ] as { id: DockTab; label: string; icon: React.ReactNode }[]
              ).map((tab) => {
                const active = dockTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDockTab(tab.id)}
                    className={`h-9 px-3 flex items-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#6ba353] text-[#0c110d] font-semibold'
                        : 'text-[#b7c4b3] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-[#93a190] whitespace-nowrap">
              <span>Drag to orbit</span>
              <span aria-hidden="true">·</span>
              <span>{toolMode === 'place' ? 'Tap soil to plant' : 'Tap item to move'}</span>
            </div>
          </div>

          {/* Tab Content */}
          <div className="pt-2.5">
            {dockTab === 'arrange' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => onChangeToolMode('select')}
                    className={`h-10 px-3 flex items-center gap-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      toolMode === 'select'
                        ? 'bg-white/14 border-[#88be6b]/70 text-white'
                        : 'bg-white/4 border-white/10 text-[#b7c4b3] hover:text-white'
                    }`}
                  >
                    <MousePointer className="w-3.5 h-3.5" />
                    <span>Select</span>
                  </button>

                  <div className="h-5 w-px bg-white/12 shrink-0" />

                  {CATALOG.map((entry) => {
                    const isActive = toolMode === 'place' && activeCategory === entry.category;
                    return (
                      <button
                        key={entry.category}
                        type="button"
                        onClick={() => {
                          onChangeToolMode('place');
                          onSelectCatalog(entry.category, activeCategory === entry.category ? activeVariant : 0);
                        }}
                        className={`h-10 px-3 flex items-center gap-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[#6ba353]/20 border-[#88be6b] text-[#e7f7de]'
                            : 'bg-white/4 border-white/10 text-[#c4d0c0] hover:text-white hover:border-white/25'
                        }`}
                      >
                        {getCategoryIcon(entry.category)}
                        <span>{entry.label}</span>
                      </button>
                    );
                  })}
                </div>

                {toolMode === 'place' ? (
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-xs text-[#93a190] mr-1 whitespace-nowrap">Style:</span>
                      {activeCatalogEntry.variants.map((vName, idx) => (
                        <button
                          key={vName}
                          type="button"
                          onClick={() => onSelectCatalog(activeCategory, idx)}
                          className={`h-8 px-2.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            activeVariant === idx
                              ? 'bg-white/16 text-white border border-white/25'
                              : 'bg-white/4 text-[#a9b6a6] hover:text-white border border-transparent'
                          }`}
                        >
                          {vName}
                        </button>
                      ))}
                    </div>
                    <span className="text-xs text-[#88be6b] whitespace-nowrap">
                      Tap terrarium floor to place
                    </span>
                  </div>
                ) : selectedItem && selectedEntry ? (
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs text-[#e5eee2]">
                      {getCategoryIcon(selectedItem.category)}
                      <span className="font-medium whitespace-nowrap">
                        {selectedEntry.variants[selectedItem.variant]}
                      </span>
                      <span className="text-[#8a9787] hidden sm:inline whitespace-nowrap">
                        · Drag on floor to reposition
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRotateSelected(Math.PI / 6)}
                        title="Rotate 30°"
                        className="h-9 px-2.5 flex items-center gap-1 rounded-md bg-white/8 border border-white/10 text-xs text-[#e2ebe0] hover:bg-white/14 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Rotate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onScaleSelected(-0.1)}
                        aria-label="Scale down"
                        title="Smaller"
                        className="h-9 w-9 flex items-center justify-center rounded-md bg-white/8 border border-white/10 text-[#e2ebe0] hover:bg-white/14 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onScaleSelected(0.1)}
                        aria-label="Scale up"
                        title="Larger"
                        className="h-9 w-9 flex items-center justify-center rounded-md bg-white/8 border border-white/10 text-[#e2ebe0] hover:bg-white/14 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onCycleSelectedVariant}
                        title="Switch variant"
                        className="h-9 px-2.5 flex items-center gap-1 rounded-md bg-white/8 border border-white/10 text-xs text-[#e2ebe0] hover:bg-white/14 cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Variant</span>
                      </button>
                      <button
                        type="button"
                        onClick={onDeleteSelected}
                        aria-label="Remove item"
                        title="Remove"
                        className="h-9 w-9 flex items-center justify-center rounded-md bg-red-500/15 border border-red-400/25 text-red-200 hover:bg-red-500/25 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs text-[#9ca89a] h-8">
                    <span>Tap any fern, bloom, moss, stone, or driftwood in the glass to move or edit it.</span>
                  </div>
                )}
              </div>
            )}

            {dockTab === 'atmosphere' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 py-1">
                <label className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-[#d7e0d4] font-medium">
                      <Sun className="w-3.5 h-3.5 text-[#e4be73]" />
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

                <label className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-[#d7e0d4] font-medium">
                      <CloudFog className="w-3.5 h-3.5 text-[#a8cec0]" />
                      Forest Mist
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

                <label className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-[#d7e0d4] font-medium">
                      <CloudRain className="w-3.5 h-3.5 text-[#8cc2cf]" />
                      Rainforest Rain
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
            )}

            {dockTab === 'studio' && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[#93a190] mr-1 whitespace-nowrap">Vessel:</span>
                    {(
                      [
                        { id: 'cloche', label: 'Bell Cloche' },
                        { id: 'wardian', label: 'Wardian' },
                        { id: 'dish', label: 'Open Bowl' },
                      ] as { id: VesselStyle; label: string }[]
                    ).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => onChangeVesselStyle(v.id)}
                        className={`h-8 px-2.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          vesselStyle === v.id
                            ? 'bg-white/16 text-white border border-white/25'
                            : 'bg-white/5 text-[#aebbaa] hover:text-white border border-transparent'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[#93a190] mr-1 whitespace-nowrap">View:</span>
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
                        className="h-8 px-2.5 rounded-md bg-white/6 border border-white/10 text-xs font-medium text-[#d7e0d4] hover:text-white hover:bg-white/12 cursor-pointer whitespace-nowrap"
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-white/8">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    <span className="text-xs text-[#93a190] mr-1 whitespace-nowrap">Scenes:</span>
                    {TERRARIUM_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onApplyPreset(preset.id)}
                        className={`h-8 px-2.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
                    className="h-8 px-3 rounded-md bg-white/5 border border-white/10 text-xs font-medium text-[#d0b6b6] hover:text-white hover:bg-red-500/20 hover:border-red-400/30 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Clear Floor
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quiet Footer Tag + Framed Visit Counter */}
        <footer className="pointer-events-auto mt-2 flex flex-wrap items-center justify-center gap-2.5 text-center">
          <p className="text-[11px] tracking-wide text-[#a7b7a5]">
            Built by Anushka Nazareth with love
          </p>
          <button
            type="button"
            onClick={onRefreshVisits}
            title="Live site visits — tap to refresh"
            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#101411]/90 border border-white/15 hover:border-white/28 text-[11px] font-medium text-[#d4e0d2] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3 h-3 text-[#88be6b] shrink-0" />
            <span className="font-mono-tabular">
              {visitCount !== null
                ? `${visitCount.toLocaleString()} ${visitCount === 1 ? 'time' : 'times'} visited`
                : '1 time visited'}
            </span>
          </button>
        </footer>
      </div>
    </div>
  );
};
