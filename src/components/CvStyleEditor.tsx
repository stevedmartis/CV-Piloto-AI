import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../types';
import { THEME_PRESETS, DEFAULT_THEME_COLORS } from '../utils/themePresets';
import { Check, RotateCcw, Palette, HelpCircle, Type, Sliders, LayoutGrid, Sparkles, AlertTriangle, CheckCircle } from 'lucide-react';

interface CvStyleEditorProps {
  onThemeColorsChange: (colors: ThemeColors) => void;
  experiencesOnFirstPage: number;
  onExperiencesOnFirstPageChange: (count: number) => void;
  fontScale: 'small' | 'normal' | 'large';
  onFontScaleChange: (scale: 'small' | 'normal' | 'large') => void;
  spacingDensity: 'compact' | 'normal' | 'relaxed';
  onSpacingDensityChange: (density: 'compact' | 'normal' | 'relaxed') => void;
  layoutStatus?: {
    page1FillPercent: number;
    page1OverflowPx: number;
    page1HasSpaceForMore: boolean;
    experiencesCount: number;
    firstPageCount: number;
    pixelsLeft: number;
    suggestedChange: 'reduce' | 'increase' | 'none';
  } | null;
  autoDistribute?: boolean;
  onAutoDistributeChange?: (enabled: boolean) => void;
}

export function CvStyleEditor({ 
  onThemeColorsChange,
  experiencesOnFirstPage,
  onExperiencesOnFirstPageChange,
  fontScale,
  onFontScaleChange,
  spacingDensity,
  onSpacingDensityChange,
  layoutStatus,
  autoDistribute = true,
  onAutoDistributeChange
}: CvStyleEditorProps) {
  const [activeColors, setActiveColors] = useState<ThemeColors>(() => {
    try {
      const stored = localStorage.getItem('cv_custom_theme_colors');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_THEME_COLORS;
  });

  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => {
    // Try to match current colors with a preset
    const currentStored = localStorage.getItem('cv_custom_theme_colors');
    if (!currentStored) return 'azul-esteban';
    
    try {
      const parsed = JSON.parse(currentStored);
      const matched = THEME_PRESETS.find(
        preset => 
          preset.colors.primary === parsed.primary && 
          preset.colors.secondary === parsed.secondary && 
          preset.colors.accent === parsed.accent
      );
      return matched ? matched.id : 'custom';
    } catch {
      return 'custom';
    }
  });

  // Save and trigger update whenever activeColors change
  const handleColorsUpdate = (newColors: ThemeColors, presetId: string = 'custom') => {
    setActiveColors(newColors);
    setSelectedPresetId(presetId);
    localStorage.setItem('cv_custom_theme_colors', JSON.stringify(newColors));
    onThemeColorsChange(newColors);
  };

  const handleColorFieldChange = (field: keyof ThemeColors, value: string) => {
    const updated = {
      ...activeColors,
      [field]: value
    };
    handleColorsUpdate(updated, 'custom');
  };

  const applyPreset = (presetId: string, colors: ThemeColors) => {
    handleColorsUpdate(colors, presetId);
  };

  const resetToDefault = () => {
    handleColorsUpdate(DEFAULT_THEME_COLORS, 'azul-esteban');
  };

  return (
    <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-6 h-full text-zinc-100">
      
      {/* Intro Header */}
      <div className="flex items-center gap-3 bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-800/80">
        <div className="p-2 bg-sky-500/10 rounded-lg text-sky-400 border border-sky-500/20">
          <Palette className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-white">Paleta de Colores Compartida</h3>
          <p className="text-xs text-zinc-400 mt-0.5 leading-normal">
            Personaliza el estilo de tu CV. El diseño de colores elegido se aplicará de manera uniforme a <strong>todos</strong> los formatos y plantillas.
          </p>
        </div>
      </div>

      {/* Preset Palettes Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Presets de Diseñador</span>
          <button 
            onClick={resetToDefault}
            className="text-[11px] font-semibold text-zinc-400 hover:text-sky-400 transition flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer Estándar
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {THEME_PRESETS.map((preset) => {
            const isSelected = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => applyPreset(preset.id, preset.colors)}
                className={`relative p-3 rounded-xl border transition-all text-left flex items-center justify-between group cursor-pointer ${
                  isSelected
                    ? 'bg-zinc-800/90 border-sky-500 ring-2 ring-sky-500/20'
                    : 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex flex-col gap-1">
                  <span className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-zinc-300 group-hover:text-zinc-100'}`}>
                    {preset.name}
                  </span>
                  {/* Colors Preview Dots */}
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="w-3 h-3 rounded-full border border-zinc-700 shadow-sm shrink-0" style={{ backgroundColor: preset.colors.primary }} title="Primario" />
                    <span className="w-3 h-3 rounded-full border border-zinc-700 shadow-sm shrink-0" style={{ backgroundColor: preset.colors.secondary }} title="Secundario" />
                    <span className="w-3 h-3 rounded-full border border-zinc-700 shadow-sm shrink-0" style={{ backgroundColor: preset.colors.accent }} title="Acento" />
                    <span className="w-3 h-3 rounded-full border border-zinc-700 shadow-sm shrink-0" style={{ backgroundColor: preset.colors.bgPage }} title="Fondo" />
                  </div>
                </div>

                {isSelected && (
                  <div className="bg-[#0284C7] text-white rounded-full p-0.5 shadow-sm shadow-sky-500/20">
                    <Check className="w-3 h-3" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Picker Section */}
      <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 flex flex-col gap-4">
        <div className="border-b border-zinc-800 pb-2 flex items-center justify-between">
          <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Editor Avanzado de Tonos</span>
          <span className="text-[10px] bg-zinc-800 px-2 py-0.5 rounded text-zinc-400 font-mono">
            {selectedPresetId === 'custom' ? 'Manual (Personalizado)' : 'Basado en Preset'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Primary Color Picker */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
              <span>Color Primario</span>
              <span className="text-[10px] font-mono text-zinc-500 uppercase">{activeColors.primary}</span>
            </label>
            <div className="flex items-center gap-2.5 bg-zinc-950 p-2 rounded-lg border border-zinc-800">
              <input
                type="color"
                value={activeColors.primary}
                onChange={(e) => handleColorFieldChange('primary', e.target.value)}
                className="w-8 h-8 rounded border-0 cursor-pointer bg-transparent shrink-0"
              />
              <span className="text-xs text-zinc-400 leading-tight">Fondo de encabezado principal, títulos de relevancia.</span>
            </div>
          </div>

          {/* Secondary Color Picker */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
              <span>Color Secundario</span>
              <span className="text-[10px] font-mono text-zinc-500 uppercase">{activeColors.secondary}</span>
            </label>
            <div className="flex items-center gap-2.5 bg-zinc-950 p-2 rounded-lg border border-zinc-800">
              <input
                type="color"
                value={activeColors.secondary}
                onChange={(e) => handleColorFieldChange('secondary', e.target.value)}
                className="w-8 h-8 rounded border-0 cursor-pointer bg-transparent shrink-0"
              />
              <span className="text-xs text-zinc-400 leading-tight">Títulos de secciones, separadores, barras de lema.</span>
            </div>
          </div>

          {/* Accent Color Picker */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
              <span>Color de Acento</span>
              <span className="text-[10px] font-mono text-zinc-500 uppercase">{activeColors.accent}</span>
            </label>
            <div className="flex items-center gap-2.5 bg-zinc-950 p-2 rounded-lg border border-zinc-800">
              <input
                type="color"
                value={activeColors.accent}
                onChange={(e) => handleColorFieldChange('accent', e.target.value)}
                className="w-8 h-8 rounded border-0 cursor-pointer bg-transparent shrink-0"
              />
              <span className="text-xs text-zinc-400 leading-tight">Iconos, viñetas de experiencia, subtítulos del encabezado.</span>
            </div>
          </div>

          {/* BG Page Color Picker */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
              <span>Fondo de Página</span>
              <span className="text-[10px] font-mono text-zinc-500 uppercase">{activeColors.bgPage}</span>
            </label>
            <div className="flex items-center gap-2.5 bg-zinc-950 p-2 rounded-lg border border-zinc-800">
              <input
                type="color"
                value={activeColors.bgPage}
                onChange={(e) => handleColorFieldChange('bgPage', e.target.value)}
                className="w-8 h-8 rounded border-0 cursor-pointer bg-transparent shrink-0"
              />
              <span className="text-xs text-zinc-400 leading-tight">Fondo del papel del CV (blanco o tonos hueso/crema).</span>
            </div>
          </div>

          {/* Text Dark Color Picker */}
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
              <span>Color de Texto</span>
              <span className="text-[10px] font-mono text-zinc-500 uppercase">{activeColors.textDark}</span>
            </label>
            <div className="flex items-center gap-2.5 bg-zinc-950 p-2 rounded-lg border border-zinc-800">
              <input
                type="color"
                value={activeColors.textDark}
                onChange={(e) => handleColorFieldChange('textDark', e.target.value)}
                className="w-8 h-8 rounded border-0 cursor-pointer bg-transparent shrink-0"
              />
              <span className="text-xs text-zinc-400 leading-tight">Tono de la tipografía principal del contenido (se recomienda oscuro para alto contraste).</span>
            </div>
          </div>
        </div>
      </div>

      {/* ─── CONTROLES DE DISTRIBUCIÓN Y DENSIDAD ─── */}
      <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 flex flex-col gap-5">
        <div className="border-b border-zinc-800 pb-2 flex items-center justify-between">
          <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Distribución y Densidad del Documento</span>
          <span className="text-[10px] bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded text-sky-400 font-bold">
            Páginas Inteligentes
          </span>
        </div>

        {/* Dynamic Capacity Monitor & Advisor - Only shown if page 1 is >= 99% or overflowing */}
        {layoutStatus && (layoutStatus.page1FillPercent >= 99 || layoutStatus.page1OverflowPx > 5) && (
          <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
              <span className="flex items-center gap-1.5 text-zinc-300">
                <Sliders className="w-3.5 h-3.5 text-sky-400" />
                Límite de Página 1:
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/35 animate-pulse">
                {layoutStatus.page1FillPercent}% Utilizado
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800 flex">
              <div 
                className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-amber-500 to-rose-500"
                style={{ width: `${Math.min(100, layoutStatus.page1FillPercent)}%` }}
              />
            </div>

            {/* Smart Suggestions & Actions */}
            <div className="text-[11px] leading-relaxed mt-0.5">
              <div className="text-rose-400 font-medium flex flex-col gap-2 p-2.5 rounded-lg bg-rose-500/5 border border-rose-500/10">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                  <span>
                    <strong>¡Atención!</strong> La Página 1 está al <strong>{layoutStatus.page1FillPercent}%</strong>{layoutStatus.page1OverflowPx > 0 ? ` con ${layoutStatus.page1OverflowPx}px de exceso` : ''}. Mueve una experiencia a la Página 2 para garantizar un formato óptimo.
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-rose-500/10 mt-0.5">
                  {experiencesOnFirstPage > 1 && (
                    <button 
                      onClick={() => onExperiencesOnFirstPageChange(experiencesOnFirstPage - 1)}
                      className="px-2.5 py-1 bg-rose-950/80 hover:bg-rose-900 border border-rose-800 text-rose-200 rounded text-[9px] font-bold transition flex items-center gap-1 shadow-sm cursor-pointer"
                    >
                      Mover 1 exp. a Pág. 2
                    </button>
                  )}
                  {fontScale !== 'small' && (
                    <button 
                      onClick={() => onFontScaleChange('small')}
                      className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded text-[9px] font-bold transition shadow-sm cursor-pointer"
                    >
                      Letra Pequeña
                    </button>
                  )}
                  {spacingDensity !== 'compact' && (
                    <button 
                      onClick={() => onSpacingDensityChange('compact')}
                      className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded text-[9px] font-bold transition shadow-sm cursor-pointer"
                    >
                      Espaciado Compacto
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 1. Experiencias en Página 1 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5 text-sky-400" />
              Experiencias en Página 1
            </label>
            {onAutoDistributeChange && (
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoDistribute}
                  onChange={(e) => onAutoDistributeChange(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-zinc-700 bg-zinc-900 text-sky-500 focus:ring-sky-500/50 focus:ring-offset-0 focus:ring-1"
                />
                <span className="text-[10px] font-bold text-sky-400">Smart/Auto</span>
              </label>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-zinc-400">Distribución actual:</span>
            <span className="text-[11px] font-bold text-sky-400">
              {experiencesOnFirstPage} {experiencesOnFirstPage === 1 ? 'experiencia' : 'experiencias'}
              {autoDistribute && ' (Auto)'}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5 bg-zinc-950 p-1 rounded-lg border border-zinc-800">
            {[1, 2, 3, 4].map((count) => (
              <button
                key={count}
                disabled={autoDistribute}
                onClick={() => onExperiencesOnFirstPageChange(count)}
                className={`py-1.5 text-xs font-bold rounded-md transition cursor-pointer ${
                  experiencesOnFirstPage === count
                    ? 'bg-[#0284C7] text-white shadow-sm disabled:bg-[#0284C7]/70'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 disabled:text-zinc-600 disabled:hover:bg-transparent'
                }`}
                title={autoDistribute ? "Desactiva 'Smart/Auto' para ajustar manualmente" : undefined}
              >
                {count}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-zinc-400 leading-normal">
            {autoDistribute 
              ? "La distribución inteligente calcula automáticamente el número óptimo de experiencias para llenar la Página 1 sin desbordarse."
              : "Ajusta cuántas experiencias se muestran en la primera página antes de pasar a la segunda."}
          </p>
        </div>

        {/* 2. Tamaño del Texto */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5 text-sky-400" />
              Tamaño de Letra (Escala)
            </span>
            <span className="text-[11px] font-bold text-sky-400">
              {fontScale === 'small' ? 'Pequeño' : fontScale === 'large' ? 'Grande' : 'Normal'}
            </span>
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-zinc-950 p-1 rounded-lg border border-zinc-800">
            {(['small', 'normal', 'large'] as const).map((scale) => (
              <button
                key={scale}
                onClick={() => onFontScaleChange(scale)}
                className={`py-1.5 text-xs font-bold rounded-md transition capitalize cursor-pointer ${
                  fontScale === scale
                    ? 'bg-[#0284C7] text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                }`}
              >
                {scale === 'small' ? 'Pequeño' : scale === 'large' ? 'Grande' : 'Normal'}
              </button>
            ))}
          </div>
        </div>

        {/* 3. Espaciado y Densidad */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-semibold text-zinc-300 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-sky-400" />
              Densidad del Espaciado
            </span>
            <span className="text-[11px] font-bold text-sky-400">
              {spacingDensity === 'compact' ? 'Compacto' : spacingDensity === 'relaxed' ? 'Holgado' : 'Normal'}
            </span>
          </label>
          <div className="grid grid-cols-3 gap-1.5 bg-zinc-950 p-1 rounded-lg border border-zinc-800">
            {(['compact', 'normal', 'relaxed'] as const).map((density) => (
              <button
                key={density}
                onClick={() => onSpacingDensityChange(density)}
                className={`py-1.5 text-xs font-bold rounded-md transition capitalize cursor-pointer ${
                  spacingDensity === density
                    ? 'bg-[#0284C7] text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                }`}
              >
                {density === 'compact' ? 'Compacto' : density === 'relaxed' ? 'Holgado' : 'Normal'}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-zinc-400 leading-normal">
            Cambia los márgenes del papel y el espacio entre las secciones para que todo quepa perfectamente en exactamente 2 páginas.
          </p>
        </div>
      </div>

      {/* Info Notice */}
      <div className="text-[11px] text-zinc-500 leading-relaxed flex items-start gap-1.5 p-1 mt-auto">
        <HelpCircle className="w-4 h-4 text-zinc-600 shrink-0 mt-0.5" />
        <span>
          Cualquier cambio manual se guarda automáticamente en tu navegador. Tus archivos descargados como PDF o impresos respetarán con total fidelidad el esquema cromático definido aquí.
        </span>
      </div>

    </div>
  );
}
