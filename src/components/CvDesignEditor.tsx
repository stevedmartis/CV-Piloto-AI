import React from 'react';
import { ThemeColors } from '../types';
import { THEME_PRESETS, DEFAULT_THEME_COLORS } from '../utils/themePresets';
import {
  Palette,
  RotateCcw,
  Check,
  Type,
  Sliders,
  LayoutTemplate,
  FileText,
  Columns,
  Camera,
  Sparkles,
  SlidersHorizontal,
  Paintbrush,
  HelpCircle,
  LayoutGrid,
  AlertTriangle
} from 'lucide-react';

interface CvDesignEditorProps {
  activeTemplate: 'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom';
  onTemplateChange: (template: 'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom') => void;
  themeColors: ThemeColors;
  onThemeColorsChange: (colors: ThemeColors) => void;
  fontScale: 'small' | 'normal' | 'large';
  onFontScaleChange: (scale: 'small' | 'normal' | 'large') => void;
  spacingDensity: 'compact' | 'normal' | 'relaxed';
  onSpacingDensityChange: (density: 'compact' | 'normal' | 'relaxed') => void;
  experiencesOnFirstPage: number;
  onExperiencesOnFirstPageChange: (count: number) => void;
  autoDistribute?: boolean;
  onAutoDistributeChange?: (enabled: boolean) => void;
  layoutStatus?: {
    page1FillPercent: number;
    page1OverflowPx: number;
    page1HasSpaceForMore: boolean;
    experiencesCount: number;
    firstPageCount: number;
    pixelsLeft: number;
    suggestedChange: 'reduce' | 'increase' | 'none';
  } | null;
}

export const CvDesignEditor: React.FC<CvDesignEditorProps> = ({
  activeTemplate,
  onTemplateChange,
  themeColors,
  onThemeColorsChange,
  fontScale,
  onFontScaleChange,
  spacingDensity,
  onSpacingDensityChange,
  experiencesOnFirstPage,
  onExperiencesOnFirstPageChange,
  autoDistribute = true,
  onAutoDistributeChange,
  layoutStatus
}) => {
  const templatesList = [
    { id: 'esteban', name: 'Corporativo Premium', icon: FileText, desc: '1 columna estructurada con banner moderno' },
    { id: 'ejecutivo', name: 'Ejecutivo Sidebar', icon: Columns, desc: 'Barra lateral oscura de alto impacto (33/67)' },
    { id: 'minimalista', name: 'Minimalista Suizo', icon: LayoutTemplate, desc: 'Encabezado limpio y tipografía suiza' },
    { id: 'fotografico', name: 'Fotográfico Moderno', icon: Camera, desc: 'Destacado con foto y barra lateral moderna' },
    { id: 'custom', name: 'Exacto / Original Subido', icon: Sparkles, desc: 'Respeta formato original y diseño detectado' }
  ] as const;

  const handleColorFieldChange = (field: keyof ThemeColors, value: string) => {
    const updated = {
      ...themeColors,
      [field]: value
    };
    onThemeColorsChange(updated);
    localStorage.setItem('cv_custom_theme_colors', JSON.stringify(updated));
  };

  const applyPreset = (colors: ThemeColors) => {
    onThemeColorsChange(colors);
    localStorage.setItem('cv_custom_theme_colors', JSON.stringify(colors));
  };

  const resetToDefault = () => {
    applyPreset(DEFAULT_THEME_COLORS);
  };

  return (
    <div className="flex flex-col gap-6 h-full overflow-y-auto pr-2 pb-20 lg:pb-8 text-zinc-100">

      {/* ─── 1. SELECTOR DE PLANTILLAS ─── */}
      <section className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-sky-500/30 transition">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-md font-bold text-white">Plantilla de Currículum</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Elige la estructura visual y distribución de columnas para tu CV.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold bg-sky-500/10 text-sky-400 px-2.5 py-1 rounded-full border border-sky-500/20 uppercase tracking-wider">
            {templatesList.find(t => t.id === activeTemplate)?.name || 'Personalizado'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {templatesList.map((tpl) => {
            const isSelected = activeTemplate === tpl.id;
            const Icon = tpl.icon;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onTemplateChange(tpl.id as any)}
                className={`p-3 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between gap-1.5 cursor-pointer relative overflow-hidden ${isSelected
                    ? 'bg-sky-950/40 border-sky-500 text-white shadow-md shadow-sky-500/10 ring-1 ring-sky-500/30'
                    : 'bg-zinc-950/60 border-zinc-800 text-zinc-300 hover:bg-zinc-850 hover:text-white hover:border-zinc-700'
                  }`}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <div className={`p-1.5 rounded-lg ${isSelected ? 'bg-sky-500 text-white' : 'bg-zinc-800 text-zinc-400'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-white leading-tight">{tpl.name}</span>
                  </div>
                  {isSelected && (
                    <div className="w-4 h-4 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-sm">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <p className="text-[10px] text-zinc-400 leading-tight mt-0.5">
                  {tpl.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── 2. PALETA DE COLORES COMPARTIDA ─── */}
      <section className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-sky-500/30 transition">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-md font-bold text-white">Paleta Cromática</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Personaliza los tonos principales y secundarios aplicados a todo el documento.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetToDefault}
            className="text-[11px] font-semibold text-zinc-400 hover:text-sky-400 flex items-center gap-1.5 transition cursor-pointer"
            title="Restablecer paleta azul predeterminada"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restablecer</span>
          </button>
        </div>

        {/* Presets Grid */}
        <div className="mb-4">
          <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 block mb-2">
            Combinaciones Recomendadas
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {THEME_PRESETS.map((preset) => {
              const isCurrent =
                preset.colors.primary === themeColors.primary &&
                preset.colors.secondary === themeColors.secondary;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.colors)}
                  className={`p-2.5 rounded-lg text-left transition cursor-pointer flex items-center justify-between border ${isCurrent
                      ? 'bg-sky-950/50 border-sky-500 text-white font-bold ring-1 ring-sky-500/30'
                      : 'bg-zinc-950/60 hover:bg-zinc-850 border-zinc-800 text-zinc-300 hover:text-white'
                    }`}
                >
                  <span className="text-[11px] truncate mr-1.5">{preset.name.split('(')[0].trim()}</span>
                  <div className="flex items-center -space-x-1 shrink-0">
                    <span className="w-3 h-3 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: preset.colors.primary }} />
                    <span className="w-3 h-3 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: preset.colors.secondary }} />
                    <span className="w-3 h-3 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: preset.colors.accent }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selectores de Color Manuales */}
        <div className="bg-zinc-950/80 p-4 rounded-xl border border-zinc-800 space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 block">
            Ajuste Fino de Colores
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Primario */}
            <div className="flex items-center justify-between bg-zinc-900/90 px-3 py-2 rounded-lg border border-zinc-800">
              <div>
                <span className="text-xs text-zinc-200 font-semibold block">Color Primario</span>
                <span className="text-[10px] text-zinc-500">Títulos y encabezados</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={themeColors.primary}
                  onChange={(e) => handleColorFieldChange('primary', e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                />
                <span className="text-xs text-zinc-400 font-mono">{themeColors.primary}</span>
              </div>
            </div>

            {/* Secundario */}
            <div className="flex items-center justify-between bg-zinc-900/90 px-3 py-2 rounded-lg border border-zinc-800">
              <div>
                <span className="text-xs text-zinc-200 font-semibold block">Color Secundario</span>
                <span className="text-[10px] text-zinc-500">Subtítulos y divisores</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={themeColors.secondary}
                  onChange={(e) => handleColorFieldChange('secondary', e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                />
                <span className="text-xs text-zinc-400 font-mono">{themeColors.secondary}</span>
              </div>
            </div>

            {/* Acento */}
            <div className="flex items-center justify-between bg-zinc-900/90 px-3 py-2 rounded-lg border border-zinc-800">
              <div>
                <span className="text-xs text-zinc-200 font-semibold block">Color de Acento</span>
                <span className="text-[10px] text-zinc-500">Iconos y viñetas</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={themeColors.accent}
                  onChange={(e) => handleColorFieldChange('accent', e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                />
                <span className="text-xs text-zinc-400 font-mono">{themeColors.accent}</span>
              </div>
            </div>

            {/* Texto */}
            <div className="flex items-center justify-between bg-zinc-900/90 px-3 py-2 rounded-lg border border-zinc-800">
              <div>
                <span className="text-xs text-zinc-200 font-semibold block">Color del Texto</span>
                <span className="text-[10px] text-zinc-500">Párrafos y cuerpo</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={themeColors.textDark}
                  onChange={(e) => handleColorFieldChange('textDark', e.target.value)}
                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                />
                <span className="text-xs text-zinc-400 font-mono">{themeColors.textDark}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 3. TIPOGRAFÍA Y ESPACIADO ─── */}
      <section className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-sky-500/30 transition space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Type className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <h3 className="text-md font-bold text-white">Tamaño de Texto y Espaciado</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Controla la escala tipográfica y los márgenes verticales de cada bloque para una lectura óptima.
            </p>
          </div>
        </div>

        {/* 1. Tamaño de Tipografía */}
        <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-xs font-bold text-zinc-200 block">Tamaño de Tipografía</span>
                <span className="text-[10px] text-zinc-500">Escala uniforme para títulos, cargos y viñetas</span>
              </div>
            </div>
            <span className="text-[11px] font-mono font-bold text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-0.5 rounded-full shrink-0">
              {fontScale === 'small' ? '10 pt · Pequeño' : fontScale === 'large' ? '12 pt · Grande' : '11 pt · Normal'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {[
              { id: 'small', title: 'Pequeño', pts: '10 pt', desc: 'Máximo contenido y densidad' },
              { id: 'normal', title: 'Normal', pts: '11 pt', desc: 'Estándar equilibrado ATS', badge: 'Recomendado' },
              { id: 'large', title: 'Grande', pts: '12 pt', desc: 'Mayor legibilidad y lectura ágil' },
            ].map((item) => {
              const isSelected = fontScale === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onFontScaleChange(item.id as any)}
                  className={`relative p-3 rounded-xl text-left transition-all duration-150 cursor-pointer flex flex-col justify-between border ${isSelected
                      ? 'bg-sky-950/40 border-sky-500 text-white ring-1 ring-sky-500/30 shadow-md shadow-sky-500/10'
                      : 'bg-zinc-900/70 hover:bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700'
                    }`}
                >
                  {item.badge && (
                    <span className={`absolute -top-2 right-2 text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${isSelected ? 'bg-sky-500 text-white border-sky-400' : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}>
                      {item.badge}
                    </span>
                  )}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-bold ${isSelected ? 'text-sky-300' : 'text-zinc-200'}`}>
                        {item.title}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400 bg-zinc-950/80 px-1.5 py-0.5 rounded border border-zinc-800">
                        {item.pts}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-400 leading-tight">
                      {item.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Espaciado entre Secciones */}
        <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center">
                <Sliders className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-xs font-bold text-zinc-200 block">Espaciado entre Secciones</span>
                <span className="text-[10px] text-zinc-500">Margen y separación vertical de bloques</span>
              </div>
            </div>
            <span className="text-[11px] font-mono font-bold text-sky-400 bg-sky-500/10 border border-sky-500/20 px-2.5 py-0.5 rounded-full shrink-0">
              {spacingDensity === 'compact' ? 'Compacto' : spacingDensity === 'relaxed' ? 'Amplio' : 'Normal'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {[
              { id: 'compact', title: 'Compacto', desc: 'Márgenes reducidos para más datos', visual: 'tight' },
              { id: 'normal', title: 'Normal', desc: 'Espacio balanceado y natural', badge: 'Recomendado', visual: 'medium' },
              { id: 'relaxed', title: 'Amplio', desc: 'Mayor aire visual y respiro', visual: 'loose' },
            ].map((item) => {
              const isSelected = spacingDensity === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSpacingDensityChange(item.id as any)}
                  className={`relative p-3 rounded-xl text-left transition-all duration-150 cursor-pointer flex flex-col justify-between border ${isSelected
                      ? 'bg-sky-950/40 border-sky-500 text-white ring-1 ring-sky-500/30 shadow-md shadow-sky-500/10'
                      : 'bg-zinc-900/70 hover:bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700'
                    }`}
                >
                  {item.badge && (
                    <span className={`absolute -top-2 right-2 text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${isSelected ? 'bg-sky-500 text-white border-sky-400' : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                      }`}>
                      {item.badge}
                    </span>
                  )}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-bold ${isSelected ? 'text-sky-300' : 'text-zinc-200'}`}>
                        {item.title}
                      </span>
                      {/* Visual spacing indicator lines */}
                      <div className="flex flex-col gap-0.5 w-4 items-end">
                        <div className="w-full h-0.5 bg-zinc-600 rounded"></div>
                        <div className={`w-3 h-0.5 rounded ${item.visual === 'tight' ? 'bg-sky-400/80 my-0' : item.visual === 'medium' ? 'bg-sky-400/80 my-0.5' : 'bg-sky-400/80 my-1'}`}></div>
                        <div className="w-full h-0.5 bg-zinc-600 rounded"></div>
                      </div>
                    </div>
                    <p className="text-[10px] text-zinc-400 leading-tight">
                      {item.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── 4. DISTRIBUCIÓN DE PÁGINAS ─── */}
      <section className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-sky-500/30 transition">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-md font-bold text-white">Distribución de Páginas</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Ajuste automático de experiencias por página: nunca se cortan títulos ni viñetas.
              </p>
            </div>
          </div>
          {onAutoDistributeChange && (
            <label className="flex items-center gap-1.5 cursor-pointer select-none bg-sky-500/10 px-2.5 py-1 rounded-lg border border-sky-500/20">
              <input
                type="checkbox"
                checked={autoDistribute}
                onChange={(e) => onAutoDistributeChange(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-zinc-700 bg-zinc-900 text-sky-500 focus:ring-sky-500/50"
              />
              <span className="text-xs font-bold text-sky-400">Smart/Auto</span>
            </label>
          )}
        </div>

        {/* Dynamic Capacity Monitor if page 1 is near full */}
        {layoutStatus && (layoutStatus.page1FillPercent >= 95 || layoutStatus.page1OverflowPx > 0) && (
          <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl mb-4 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
              <span>Capacidad de Página 1:</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/35">
                {layoutStatus.page1FillPercent}% Lleno {layoutStatus.page1OverflowPx > 0 ? `(+${layoutStatus.page1OverflowPx}px exceso)` : ''}
              </span>
            </div>
            <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
              <div
                className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-amber-500 to-rose-500"
                style={{ width: `${Math.min(100, layoutStatus.page1FillPercent)}%` }}
              />
            </div>
          </div>
        )}

        <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-300">Experiencias mostradas en Página 1:</span>
            <span className="text-xs font-bold text-sky-400 font-mono">
              {layoutStatus && layoutStatus.firstPageCount !== experiencesOnFirstPage
                ? `${layoutStatus.firstPageCount} en Página 1 (objetivo ${experiencesOnFirstPage})`
                : `${experiencesOnFirstPage} ${experiencesOnFirstPage === 1 ? 'experiencia' : 'experiencias'}`}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((count) => (
              <button
                key={count}
                disabled={autoDistribute}
                onClick={() => onExperiencesOnFirstPageChange(count)}
                className={`py-2 text-xs font-bold rounded-lg transition cursor-pointer ${experiencesOnFirstPage === count
                    ? 'bg-[#0284C7] text-white shadow-sm disabled:bg-[#0284C7]/70'
                    : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 disabled:text-zinc-600 disabled:hover:bg-zinc-900'
                  }`}
              >
                {count} {count === 1 ? 'Exp' : 'Exps'}
              </button>
            ))}
          </div>

          <p className="text-[10px] text-zinc-500 leading-normal mt-1">
            {autoDistribute
              ? "Modo Automático activo: calcula el balance perfecto de elementos para llenar la Página 1 de forma óptima."
              : "Ajuste manual: desactiva Smart/Auto para fijar exactamente cuántas experiencias renderizar en la primera carátula."}
          </p>
        </div>
      </section>

      {/* Info footer */}
      <div className="text-[11px] text-zinc-500 leading-relaxed flex items-start gap-1.5 px-1 mt-auto">
        <HelpCircle className="w-4 h-4 text-zinc-600 shrink-0 mt-0.5" />
        <span>
          Todos los ajustes de diseño se aplican en tiempo real al visor previo y se conservan de forma permanente al exportar en PDF.
        </span>
      </div>

    </div>
  );
};
