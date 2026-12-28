import React from 'react';
import { 
  LayoutTemplate, 
  Palette, 
  Sparkles, 
  Columns, 
  FileText, 
  Camera, 
  SlidersHorizontal,
  ChevronDown,
  RotateCcw
} from 'lucide-react';
import { ThemeColors } from '../types';
import { THEME_PRESETS, DEFAULT_THEME_COLORS } from '../utils/themePresets';

export interface TemplateStyleBarProps {
  activeTemplate: 'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom';
  onTemplateChange: (template: 'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom') => void;
  themeColors?: ThemeColors;
  onThemeColorsChange: (colors: ThemeColors) => void;
  fontScale: 'small' | 'normal' | 'large';
  onFontScaleChange: (scale: 'small' | 'normal' | 'large') => void;
  spacingDensity: 'compact' | 'normal' | 'relaxed';
  onSpacingDensityChange: (density: 'compact' | 'normal' | 'relaxed') => void;
}

export const TemplateStyleBar: React.FC<TemplateStyleBarProps> = ({
  activeTemplate,
  onTemplateChange,
  themeColors = DEFAULT_THEME_COLORS,
  onThemeColorsChange,
  fontScale,
  onFontScaleChange,
  spacingDensity,
  onSpacingDensityChange
}) => {
  const [showColorPopover, setShowColorPopover] = React.useState(false);
  const [showDensityPopover, setShowDensityPopover] = React.useState(false);

  const popoverRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setShowColorPopover(false);
        setShowDensityPopover(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const templates = [
    { id: 'esteban', name: 'Corporativo Premium', icon: FileText, desc: 'Header elegante con banner moderno' },
    { id: 'ejecutivo', name: 'Ejecutivo Sidebar', icon: Columns, desc: 'Barra lateral oscura (33/67)' },
    { id: 'minimalista', name: 'Minimalista Suizo', icon: LayoutTemplate, desc: 'Encabezado limpio y tipografía suiza' },
    { id: 'fotografico', name: 'Fotográfico Moderno', icon: Camera, desc: 'Destacado con foto y barra lateral' },
    { id: 'custom', name: 'Original / Subido', icon: Sparkles, desc: 'Diseño original sin alteración' }
  ] as const;

  return (
    <div 
      ref={popoverRef}
      className="bg-zinc-950/95 border-t border-zinc-800/90 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 z-20 backdrop-blur-md shrink-0 select-none shadow-xl"
    >
      {/* Left: Template Switcher Carousel / Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 max-w-full scrollbar-none">
        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mr-1 shrink-0 flex items-center gap-1">
          <LayoutTemplate className="w-3.5 h-3.5 text-sky-400" />
          <span className="hidden sm:inline">Plantilla:</span>
        </span>

        {templates.map((tpl) => {
          const isSelected = activeTemplate === tpl.id;
          const Icon = tpl.icon;
          return (
            <button
              key={tpl.id}
              onClick={() => onTemplateChange(tpl.id as any)}
              title={tpl.desc}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                isSelected
                  ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20 font-bold'
                  : 'bg-zinc-900/90 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800/80'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-zinc-400'}`} />
              <span>{tpl.name}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Quick Palette & Format Controls */}
      <div className="flex items-center gap-2 relative shrink-0">
        
        {/* Quick Color Palette Picker Popover */}
        <div className="relative">
          <button
            onClick={() => {
              setShowColorPopover(!showColorPopover);
              setShowDensityPopover(false);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              showColorPopover 
                ? 'bg-zinc-800 border-sky-500 text-white' 
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-850'
            }`}
            title="Cambiar paleta de colores del diseño"
          >
            <div className="flex items-center -space-x-1">
              <span className="w-2.5 h-2.5 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: themeColors.primary }} />
              <span className="w-2.5 h-2.5 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: themeColors.secondary }} />
              <span className="w-2.5 h-2.5 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: themeColors.accent }} />
            </div>
            <span className="hidden md:inline text-xs">Color</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          {showColorPopover && (
            <div className="absolute bottom-full right-0 mb-2 w-64 bg-[#121215] border border-zinc-800 rounded-xl p-3 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-zinc-800">
                <span className="text-[11px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-sky-400" />
                  Paletas de Color
                </span>
                <button
                  onClick={() => {
                    onThemeColorsChange(DEFAULT_THEME_COLORS);
                    localStorage.setItem('cv_custom_theme_colors', JSON.stringify(DEFAULT_THEME_COLORS));
                  }}
                  className="text-[10px] text-zinc-400 hover:text-sky-400 flex items-center gap-1 transition"
                  title="Restablecer azul clásico"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
                {THEME_PRESETS.map((preset) => {
                  const isCurrent = 
                    preset.colors.primary === themeColors.primary &&
                    preset.colors.secondary === themeColors.secondary;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => {
                        onThemeColorsChange(preset.colors);
                        localStorage.setItem('cv_custom_theme_colors', JSON.stringify(preset.colors));
                        setShowColorPopover(false);
                      }}
                      className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-xs transition cursor-pointer ${
                        isCurrent
                          ? 'bg-sky-950/60 border border-sky-500/40 text-white font-bold'
                          : 'bg-zinc-900/60 hover:bg-zinc-850 text-zinc-300 hover:text-white border border-transparent'
                      }`}
                    >
                      <span className="truncate">{preset.name}</span>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <span className="w-2.5 h-2.5 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: preset.colors.primary }} />
                        <span className="w-2.5 h-2.5 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: preset.colors.secondary }} />
                        <span className="w-2.5 h-2.5 rounded-full border border-zinc-700 shadow-sm" style={{ backgroundColor: preset.colors.accent }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Font & Spacing Density Switcher */}
        <div className="relative">
          <button
            onClick={() => {
              setShowDensityPopover(!showDensityPopover);
              setShowColorPopover(false);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              showDensityPopover
                ? 'bg-zinc-800 border-sky-500 text-white'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-850'
            }`}
            title="Ajustar densidad de espaciado y tamaño de fuente"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden md:inline text-xs">Formato</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>

          {showDensityPopover && (
            <div className="absolute bottom-full right-0 mb-2 w-56 bg-[#121215] border border-zinc-800 rounded-xl p-3 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="mb-3">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1.5">
                  Tamaño de Texto
                </span>
                <div className="flex bg-zinc-900 p-1 rounded-lg border border-zinc-800">
                  {(['small', 'normal', 'large'] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => onFontScaleChange(s)}
                      className={`flex-1 py-1 text-[11px] font-semibold rounded capitalize transition ${
                        fontScale === s
                          ? 'bg-sky-500 text-white shadow-sm font-bold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {s === 'small' ? 'Pequeño' : s === 'normal' ? 'Normal' : 'Grande'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-1.5">
                  Espaciado entre Secciones
                </span>
                <div className="flex bg-zinc-900 p-1 rounded-lg border border-zinc-800">
                  {(['compact', 'normal', 'relaxed'] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => onSpacingDensityChange(d)}
                      className={`flex-1 py-1 text-[11px] font-semibold rounded capitalize transition ${
                        spacingDensity === d
                          ? 'bg-sky-500 text-white shadow-sm font-bold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {d === 'compact' ? 'Compacto' : d === 'normal' ? 'Normal' : 'Amplio'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
