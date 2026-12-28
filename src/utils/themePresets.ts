import { ThemeColors } from '../types';

export interface ThemePreset {
  id: string;
  name: string;
  colors: ThemeColors;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'azul-corporativo',
    name: 'Azul Marino (Estándar Corporativo)',
    colors: {
      primary: '#0F172A',
      secondary: '#0284C7',
      accent: '#38BDF8',
      textDark: '#0F172A',
      bgPage: '#FFFFFF'
    }
  },
  {
    id: 'verde-ejecutivo',
    name: 'Teal Ejecutivo (Moderno)',
    colors: {
      primary: '#0F1E2C',
      secondary: '#0D9488',
      accent: '#2DD4BF',
      textDark: '#0F1E2C',
      bgPage: '#FFFFFF'
    }
  },
  {
    id: 'orquidea-creativo',
    name: 'Orquídea Elegante (Fucsia)',
    colors: {
      primary: '#1E1B4B',
      secondary: '#BE185D',
      accent: '#EC4899',
      textDark: '#1E1B4B',
      bgPage: '#FFFFFF'
    }
  },
  {
    id: 'monocromo-classic',
    name: 'Monocromo (Clásico)',
    colors: {
      primary: '#000000',
      secondary: '#475569',
      accent: '#64748B',
      textDark: '#0F172A',
      bgPage: '#FFFFFF'
    }
  },
  {
    id: 'chocolate-arena',
    name: 'Chocolate & Arena (Warm)',
    colors: {
      primary: '#451A03',
      secondary: '#D97706',
      accent: '#F59E0B',
      textDark: '#451A03',
      bgPage: '#FFFBEB'
    }
  },
  {
    id: 'amatista-royal',
    name: 'Amatista Royal (Lujo)',
    colors: {
      primary: '#2E1065',
      secondary: '#7C3AED',
      accent: '#A78BFA',
      textDark: '#2E1065',
      bgPage: '#FFFFFF'
    }
  }
];

export const DEFAULT_THEME_COLORS: ThemeColors = THEME_PRESETS[0].colors;

const presetColors = (id: string): ThemeColors =>
  THEME_PRESETS.find((p) => p.id === id)?.colors || DEFAULT_THEME_COLORS;

// Paleta nativa de cada plantilla: la misma que muestran las miniaturas del selector.
// Así, al elegir "Ejecutivo Sidebar" el documento sale con su verde/teal (#0D9488)
// y no con el azul de la primera plantilla.
export type TemplateThemeKey = 'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom';

export const TEMPLATE_DEFAULT_THEMES: Record<TemplateThemeKey, ThemeColors> = {
  esteban: presetColors('azul-corporativo'),
  ejecutivo: presetColors('verde-ejecutivo'),
  minimalista: presetColors('monocromo-classic'),
  fotografico: presetColors('orquidea-creativo'),
  custom: presetColors('azul-corporativo'),
};

export function getTemplateDefaultTheme(templateType?: string): ThemeColors {
  const key = (templateType || 'esteban') as TemplateThemeKey;
  return { ...(TEMPLATE_DEFAULT_THEMES[key] || DEFAULT_THEME_COLORS) };
}
