import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { CVData, ThemeColors } from '../types';
import { DEFAULT_THEME_COLORS } from '../utils/themePresets';
import { Mail, Phone, MapPin, Linkedin, Briefcase } from 'lucide-react';

import { calculateDurationFromDateRange } from '../utils/cvHelper';

// Página lógica 210 × 279 mm (alto Letter, cabe sin partirse en A4 y Letter)
const PAGE_W = 794;
const PAGE_H = 1054;

const parsePeriod = (period: string) => {
  if (!period) return { dateRange: '', duration: '' };
  const openParenIndex = period.indexOf('(');
  if (openParenIndex !== -1) {
    const rawDuration = period.substring(openParenIndex).trim();
    const cleanDuration = rawDuration.replace(/^\(|\)$/g, '').trim();
    return {
      dateRange: period.substring(0, openParenIndex).trim(),
      duration: cleanDuration
    };
  }
  const autoDuration = calculateDurationFromDateRange(period);
  return { dateRange: period.trim(), duration: autoDuration };
};

export const getCombinedHeaderModality = (experiences?: any[], explicitModality?: string) => {
  const foundModalities = new Set<string>();

  if (Array.isArray(experiences)) {
    experiences.forEach(exp => {
      const mod = exp.modality || '';
      const roleStr = exp.role || '';
      if (/remoto/i.test(mod) || /remoto/i.test(roleStr)) foundModalities.add('Remoto');
      if (/híbrido|hibrido/i.test(mod) || /híbrido|hibrido/i.test(roleStr)) foundModalities.add('Híbrido');
      if (/presencial/i.test(mod) || /presencial/i.test(roleStr)) foundModalities.add('Presencial');
    });
  }

  if (explicitModality) {
    if (/remoto/i.test(explicitModality)) foundModalities.add('Remoto');
    if (/híbrido|hibrido/i.test(explicitModality)) foundModalities.add('Híbrido');
    if (/presencial/i.test(explicitModality)) foundModalities.add('Presencial');
  }

  if (foundModalities.size === 0) return explicitModality || '';

  const order = ['Remoto', 'Híbrido', 'Presencial'];
  const sorted = order.filter(m => foundModalities.has(m));
  return sorted.join(' / ');
};

export const getRoleWithModality = (role: string, modality?: string) => {
  if (!role) return '';
  if (!modality) return role;
  const modClean = modality.trim();
  if (!modClean) return role;
  if (role.toLowerCase().includes(modClean.toLowerCase())) return role;
  if (/\((remoto|híbrido|hibrido|presencial)\)/i.test(role)) return role;
  return `${role} (${modClean})`;
};

export const getLocationWithModality = (location: string, modality?: string) => {
  if (!location) return modality || '';
  if (!modality) return location;
  const modClean = modality.trim();
  if (!modClean) return location;
  if (location.toLowerCase().includes(modClean.toLowerCase())) return location;
  if (/\((remoto|híbrido|hibrido|presencial)\)/i.test(location)) return location;
  return `${location} (${modClean})`;
};

const getDensityStyles = (density: 'compact' | 'normal' | 'relaxed', template: string) => {
  const isEsteban = template === 'esteban';
  switch (density) {
    case 'compact':
      return {
        padding: isEsteban ? '0.9cm 1.1cm' : '0.8cm 1.0cm',
        pageGap: 'gap-3',
        sectionGap: 'gap-3',
        itemGap: 'gap-2',
        marginClass: 'mt-3 mb-0.5',
        skillsGap: 'gap-1',
      };
    case 'relaxed':
      return {
        padding: isEsteban ? '1.5cm 1.7cm' : '1.4cm 1.6cm',
        pageGap: 'gap-6.5',
        sectionGap: 'gap-6.5',
        itemGap: 'gap-5',
        marginClass: 'mt-6 mb-2',
        skillsGap: 'gap-2',
      };
    case 'normal':
    default:
      return {
        padding: isEsteban ? '1.25cm 1.45cm' : '1.15cm 1.35cm',
        pageGap: 'gap-5',
        sectionGap: 'gap-5',
        itemGap: 'gap-4',
        marginClass: 'mt-4.5 mb-1',
        skillsGap: 'gap-1.5',
      };
  }
};

const getFontStyles = (scale: 'small' | 'normal' | 'large') => {
  switch (scale) {
    case 'small':
      return {
        title: 'text-[20px]',
        subtitle: 'text-[9px]',
        sectionTitle: 'text-[9.5px]',
        body: 'text-[8px] leading-[11px]',
        bullets: 'text-[8px] leading-[11px]',
        bulletMarker: 'text-[8.5px]',
        roleTitle: 'text-[8.5px]',
        companyInfo: 'text-[8px]',
        meta: 'text-[7.1px]',
      };
    case 'large':
      return {
        title: 'text-[26px]',
        subtitle: 'text-[11.5px]',
        sectionTitle: 'text-[12px]',
        body: 'text-[10px] leading-[15px]',
        bullets: 'text-[10px] leading-[14.5px]',
        bulletMarker: 'text-[11px]',
        roleTitle: 'text-[11px]',
        companyInfo: 'text-[10px]',
        meta: 'text-[9px]',
      };
    case 'normal':
    default:
      return {
        title: 'text-[23px]',
        subtitle: 'text-[10px]',
        sectionTitle: 'text-[11px]',
        body: 'text-[9px] leading-[13px]',
        bullets: 'text-[9px] leading-[12.5px]',
        bulletMarker: 'text-[10px]',
        roleTitle: 'text-[10px]',
        companyInfo: 'text-[9px]',
        meta: 'text-[8px]',
      };
  }
};

interface CvPreviewProps {
  cvData: CVData;
  highlightSection?: string | null;
  captureId?: string;
  templateType?: 'esteban' | 'ejecutivo' | 'minimalista' | 'custom' | 'fotografico';
  themeColors?: ThemeColors;
  experiencesOnFirstPage?: number;
  fontScale?: 'small' | 'normal' | 'large';
  spacingDensity?: 'compact' | 'normal' | 'relaxed';
  onLayoutStatusChange?: (status: {
    page1FillPercent: number;
    page1OverflowPx: number;
    page1HasSpaceForMore: boolean;
    experiencesCount: number;
    firstPageCount: number;
    pixelsLeft: number;
    suggestedChange: 'reduce' | 'increase' | 'none';
    sidebarOverflowPx?: number;
    rightColOverflowPx?: number;
    fontScale?: 'small' | 'normal' | 'large';
    spacingDensity?: 'compact' | 'normal' | 'relaxed';
  }) => void;
}

export const CvPreview = forwardRef<HTMLDivElement, CvPreviewProps>(({
  cvData,
  highlightSection,
  captureId = "cv-capture-area",
  templateType = "esteban",
  themeColors,
  experiencesOnFirstPage = 2,
  fontScale = 'normal',
  spacingDensity = 'normal',
  onLayoutStatusChange
}, ref) => {
  const { personalInfo, profile, skills, experience, education, certifications } = cvData;
  const headerModality = getCombinedHeaderModality(experience, personalInfo.modality);

  const isHighlighted = (section: string) => highlightSection === section;

  // Merge forwarded ref and local ref
  const localRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref) return;
    if (typeof ref === 'function') {
      ref(localRef.current);
    } else {
      (ref as React.MutableRefObject<HTMLDivElement | null>).current = localRef.current;
    }
  }, [ref]);

  // Measure container width and compute CSS transform scale factor
  const [containerWidth, setContainerWidth] = useState<number>(794);
  useEffect(() => {
    const updateWidth = () => {
      if (localRef.current) {
        setContainerWidth(localRef.current.clientWidth || 794);
      }
    };

    updateWidth();
    window.addEventListener('resize', updateWidth);

    // Check multiple times as the container settles
    const timer1 = setTimeout(updateWidth, 50);
    const timer2 = setTimeout(updateWidth, 200);
    const timer3 = setTimeout(updateWidth, 500);

    // Also use ResizeObserver on localRef.current to get immediate updates
    let resizeObserver: ResizeObserver | null = null;
    if (localRef.current && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        for (let entry of entries) {
          const width = entry.contentRect.width;
          if (width > 0) {
            setContainerWidth(width);
          }
        }
      });
      resizeObserver.observe(localRef.current);
    }

    return () => {
      window.removeEventListener('resize', updateWidth);
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
    };
  }, []);

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const padding = isMobile ? 32 : 64; // p-4 = 32px, sm:p-8 = 64px
  const availableWidth = Math.max(300, containerWidth - padding);
  const scaleFactor = Math.min(1, availableWidth / 794);

  const wrapperStyle = {
    width: '100%',
    height: `${PAGE_H * scaleFactor}px`,
    display: 'flex',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  };

  const pageStyle = {
    width: `${PAGE_W}px`,
    height: `${PAGE_H}px`,
    minHeight: `${PAGE_H}px`,
    maxHeight: `${PAGE_H}px`,
    transform: `scale(${scaleFactor})`,
    transformOrigin: 'top center',
    flexShrink: 0,
  };

  // Load colors dynamically: prop -> localStorage -> DEFAULT_THEME_COLORS
  const colors: ThemeColors = (() => {
    if (themeColors) return themeColors;
    try {
      const stored = localStorage.getItem('cv_custom_theme_colors');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_THEME_COLORS;
  })();

  // ─── Paginado automático real ───
  // Los empleos son bloques indivisibles: medimos la altura real renderizada
  // de cada página y reempaquetamos los bloques completos en tantas páginas
  // como hagan falta. Así nunca queda un título huérfano ni se corta contenido.
  const expSignature = JSON.stringify(experience ?? []);
  const buildInitialChunks = (): number[][] => {
    const total = experience?.length || 0;
    const requested = Math.max(0, Math.min(total, experiencesOnFirstPage));
    const chunks: number[][] = [];
    chunks.push(Array.from({ length: requested }, (_, i) => i));
    const rest = Array.from({ length: total - requested }, (_, i) => i + requested);
    if (rest.length > 0) chunks.push(rest);
    return chunks;
  };

  const [pageChunks, setPageChunks] = useState<number[][]>(buildInitialChunks);
  const pageChunksRef = useRef(pageChunks);
  pageChunksRef.current = pageChunks;
  const paginationKey = `${captureId}|${templateType}|${fontScale}|${spacingDensity}|${experiencesOnFirstPage}|${expSignature}`;
  const paginationKeyRef = useRef(paginationKey);
  const lastMoveKeyRef = useRef('');
  const movesCountRef = useRef(0);
  const noPullPagesRef = useRef<Set<number>>(new Set());

  // Reiniciar la distribución cuando cambia el contenido o la configuración
  useEffect(() => {
    if (paginationKeyRef.current === paginationKey) return;
    paginationKeyRef.current = paginationKey;
    lastMoveKeyRef.current = '';
    movesCountRef.current = 0;
    noPullPagesRef.current = new Set();
    setPageChunks(buildInitialChunks());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginationKey]);

  // Medición y reempaquetado tras cada render
  useEffect(() => {
    if (paginationKeyRef.current !== paginationKey) return;
    const root = localRef.current;
    if (!root) return;
    let cancelled = false;

    const runMeasure = () => {
      if (cancelled || !root.isConnected) return;
      try {
        const pageEls = (Array.from(root.querySelectorAll('[data-cv-page]')) as HTMLElement[])
          .sort((a, b) => Number(a.getAttribute('data-cv-page')) - Number(b.getAttribute('data-cv-page')));
        if (pageEls.length === 0) return;
        const firstRect = pageEls[0].getBoundingClientRect();
        if (firstRect.width <= 0 || firstRect.height <= 0) return; // oculto (print/display:none)

        const unscaledW = pageEls[0].offsetWidth || PAGE_W;
        const scale = firstRect.width / unscaledW;
        if (!scale || scale <= 0) return;

        const jobHeights: Record<number, number> = {};
        root.querySelectorAll('[data-cv-job]').forEach(el => {
          const hEl = el as HTMLElement;
          const idx = Number(hEl.getAttribute('data-cv-job'));
          if (!Number.isNaN(idx)) {
            const r = hEl.getBoundingClientRect();
            if (r.height > 0) jobHeights[idx] = r.height / scale;
          }
        });

        const chunks = pageChunksRef.current;
        const info = pageEls.map((pageEl, i) => {
          const rect = pageEl.getBoundingClientRect();
          const scalePage = rect.width / (pageEl.offsetWidth || PAGE_W) || 1;
          const cs = window.getComputedStyle(pageEl);
          const padBottom = parseFloat(cs.paddingBottom) || 0;
          const borderTop = parseFloat(cs.borderTopWidth) || 0;
          // Borde inferior del contenido interno de la hoja (sin paddings ni bordes)
          const innerBottom = borderTop + pageEl.clientHeight - padBottom;
          // Desborde real por scroll del contenedor
          const overflowScroll = Math.max(0, pageEl.scrollHeight - pageEl.clientHeight);

          const footerEl = pageEl.querySelector('[data-cv-footer]') as HTMLElement | null;
          const listEl = pageEl.querySelector(`[data-cv-list="${i}"]`) as HTMLElement | null;

          let listBottom = 0;
          let gap = 0;
          if (listEl) {
            const lRect = listEl.getBoundingClientRect();
            listBottom = (lRect.bottom - rect.top) / scalePage;
            const ls = window.getComputedStyle(listEl);
            gap = parseFloat(ls.rowGap || ls.gap || '0') || 0;
          }

          let maxJobBottom = 0;
          pageEl.querySelectorAll('[data-cv-job]').forEach(j => {
            const jr = j.getBoundingClientRect();
            if (jr.height > 0) {
              const b = (jr.bottom - rect.top) / scalePage;
              if (b > maxJobBottom) maxJobBottom = b;
            }
          });

          let limitTop = innerBottom;
          let footerBottomOverflow = 0;
          let overlapListFooter = 0;
          let footerBelowList = false;

          if (footerEl) {
            const fRect = footerEl.getBoundingClientRect();
            const lRect = listEl ? listEl.getBoundingClientRect() : null;
            const fTopRel = (fRect.top - rect.top) / scalePage;
            const fBotRel = (fRect.bottom - rect.top) / scalePage;
            footerBottomOverflow = Math.max(0, fBotRel - innerBottom);

            if (lRect) {
              const overlapW = Math.min(fRect.right, lRect.right) - Math.max(fRect.left, lRect.left);
              // Si el pie comparte la columna horizontal con la lista, la lista no puede invadirlo
              footerBelowList = overlapW > 0 && overlapW >= Math.min(fRect.width, lRect.width) * 0.4;
            }
            if (footerBelowList) {
              limitTop = Math.min(innerBottom, fTopRel);
              overlapListFooter = Math.max(0, maxJobBottom - (limitTop - 4));
            } else {
              overlapListFooter = Math.max(0, maxJobBottom - (innerBottom + 1));
            }
          } else {
            overlapListFooter = Math.max(0, maxJobBottom - (innerBottom + 1));
          }

          return {
            overflow: Math.max(overflowScroll, footerBottomOverflow, overlapListFooter),
            listBottom,
            limitTop: Math.max(40, limitTop - 6),
            gap,
          };
        });

        const tryMove = (nextChunks: number[][], tag: string): boolean => {
          if (movesCountRef.current >= 40) return false;
          const key = JSON.stringify(nextChunks);
          if (key === JSON.stringify(chunks)) return false;
          const guard = `${tag}|${key}`;
          if (lastMoveKeyRef.current === guard) return false;
          lastMoveKeyRef.current = guard;
          movesCountRef.current += 1;
          pageChunksRef.current = nextChunks;
          setPageChunks(nextChunks);
          return true;
        };

        // 1) Desborde en página 1 → el último empleo pasa a la continuación
        const p1 = info[0];
        if (p1 && p1.overflow > 2) {
          const c0 = chunks[0] || [];
          if (c0.length > 0) {
            const next = chunks.map(c => [...c]);
            const moved = next[0].pop()!;
            while (next.length < 2) next.push([]);
            next[1].unshift(moved);
            if (tryMove(next, 'p1-out')) return;
          }
        }

        // 2) Desborde en una página de continuación → su último empleo pasa a la siguiente
        for (let i = 1; i < info.length; i++) {
          const pg = info[i];
          const chunk = chunks[i] || [];
          if (pg.overflow > 2 && chunk.length > 1) {
            noPullPagesRef.current.add(i);
            const next = chunks.map(c => [...c]);
            const moved = next[i].pop()!;
            while (next.length <= i + 1) next.push([]);
            next[i + 1].unshift(moved);
            if (tryMove(next, `p${i}-out`)) return;
          }
        }

        // 3) Rellenar páginas de continuación con el primer empleo de la siguiente si cabe.
        // No vaciar la última página (allí van formación/certificaciones/firma en varias plantillas).
        for (let i = 1; i < chunks.length - 1; i++) {
          if (noPullPagesRef.current.has(i)) continue;
          const pg = info[i];
          if (!pg) continue;
          const nextChunk = chunks[i + 1] || [];
          if (nextChunk.length === 0) continue;
          const isNextLast = i + 1 === chunks.length - 1;
          if (isNextLast && nextChunk.length <= 1) continue;
          const jobIdx = nextChunk[0];
          const jh = jobHeights[jobIdx];
          if (!jh) continue;
          const currentLen = (chunks[i] || []).length;
          const needed = jh + (currentLen > 0 ? pg.gap : 0);
          const free = pg.limitTop - pg.listBottom;
          if (pg.overflow <= 2 && free > needed + 28) {
            const next = chunks.map(c => [...c]);
            if (!next[i]) next[i] = [];
            next[i].push(next[i + 1].shift()!);
            if (tryMove(next, `p${i}-in`)) return;
          }
        }

        // Estado para el panel de diseño
        if (onLayoutStatusChange) {
          const usedHeight = p1
            ? Math.min(PAGE_H, Math.max(0, p1.listBottom + Math.max(0, PAGE_H - p1.limitTop)))
            : 0;
          const fillPercent = Math.min(100, Math.round((usedHeight / PAGE_H) * 100));
          const freeSpace = p1 ? Math.max(0, Math.round(p1.limitTop - p1.listBottom)) : 0;
          const actualFirst = (chunks[0] || []).length;
          onLayoutStatusChange({
            page1FillPercent: fillPercent,
            page1OverflowPx: p1 ? Math.round(p1.overflow) : 0,
            page1HasSpaceForMore: false,
            experiencesCount: experience.length,
            firstPageCount: actualFirst,
            pixelsLeft: freeSpace,
            suggestedChange: 'none',
            sidebarOverflowPx: 0,
            rightColOverflowPx: p1 ? Math.round(p1.overflow) : 0,
            fontScale,
            spacingDensity,
          });
        }
      } catch (err) {
        console.warn('Error en paginado automático:', err);
      }
    };

    let measureTimer: number | null = null;
    const scheduleMeasure = (delay = 90) => {
      if (cancelled) return;
      if (measureTimer !== null) window.clearTimeout(measureTimer);
      measureTimer = window.setTimeout(runMeasure, delay);
    };

    scheduleMeasure(90);

    // Re-medir cuando cambia la visibilidad o tamaño real del contenedor (p. ej. pestaña
    // Documento oculta con display:none que pasa a visible) o la altura de los bloques.
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        if (cancelled) return;
        for (const e of entries) {
          const r = (e.target as HTMLElement).getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            scheduleMeasure(90);
            break;
          }
        }
      });
      ro.observe(root);
      root.querySelectorAll('[data-cv-job], [data-cv-list], [data-cv-footer]').forEach(el => ro!.observe(el));
    }

    // Re-medir cuando las fuentes web terminan de cargar (cambian saltos de línea y alturas)
    let fontsDone = false;
    const handleFontsLoaded = () => {
      if (cancelled) return;
      fontsDone = true;
      scheduleMeasure(120);
    };
    if (typeof document !== 'undefined' && (document as any).fonts) {
      const fset = (document as any).fonts;
      if (fset.ready && typeof fset.ready.then === 'function') fset.ready.then(handleFontsLoaded).catch(() => {});
      if (typeof fset.addEventListener === 'function') fset.addEventListener('loadingdone', handleFontsLoaded);
    }

    // Salvaguarda adicional: si una página visible presenta overflow persistente, reintenta medir.
    const fallbackInterval = window.setInterval(() => {
      if (cancelled) return;
      const firstPage = root.querySelector('[data-cv-page="0"]') as HTMLElement | null;
      if (firstPage) {
        const r = firstPage.getBoundingClientRect();
        if (r.width > 0 && firstPage.scrollHeight - firstPage.clientHeight > 2 && movesCountRef.current < 40) {
          scheduleMeasure(80);
        }
      }
    }, 1500);

    const handleBeforePrint = () => runMeasure();
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => {
      cancelled = true;
      if (measureTimer !== null) window.clearTimeout(measureTimer);
      window.clearInterval(fallbackInterval);
      ro?.disconnect();
      if (typeof document !== 'undefined' && (document as any).fonts) {
        const fset = (document as any).fonts;
        if (typeof fset.removeEventListener === 'function') fset.removeEventListener('loadingdone', handleFontsLoaded);
      }
      window.removeEventListener('beforeprint', handleBeforePrint);
    };
  }, [pageChunks, paginationKey, cvData, templateType, experiencesOnFirstPage, fontScale, spacingDensity, captureId]);

  // Distribución efectiva de páginas
  const contChunks = pageChunks.slice(1);
  const renderedContChunks: number[][] =
    templateType === 'custom'
      ? (contChunks.some(c => c.length > 0) ? contChunks : [])
      : (contChunks.length > 0 ? contChunks : [[]]);
  const totalPages = 1 + renderedContChunks.length;
  const hasContinuationPage = renderedContChunks.length > 0;
  const firstPageExperience = (pageChunks[0] || []).map(i => experience[i]).filter(Boolean);
  const jobsForChunk = (chunk: number[]) => (chunk || []).map(i => experience[i]).filter(Boolean);

  // ─── 1. TEMPLATE FOTOGRÁFICO ───
  if (templateType === 'fotografico') {
    const highlightStyle = (section: string) =>
      isHighlighted(section)
        ? { backgroundColor: colors.secondary + '1A', boxShadow: `0 0 0 2px ${colors.secondary}` }
        : {};

    return (
      <div ref={localRef} id={captureId} className="w-full flex flex-col items-center gap-8 bg-transparent p-4 sm:p-8 overflow-y-auto">

        {/* PÁGINA 1 FOTOGRÁFICA */}
        <div style={wrapperStyle} className="scale-wrapper">
          <div
            id={`${captureId}-p1`}
            data-cv-page={0}
            className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
            style={{
              ...pageStyle,
              padding: '1.2cm 1.4cm',
              fontFamily: 'Inter, system-ui, sans-serif',
              backgroundColor: colors.bgPage,
              color: colors.textDark
            }}
          >
            <div className="flex gap-5 flex-1">
              {/* Left Sidebar Column (33%) with elegant solid primary background container */}
              <div className="w-[33%] rounded-xl p-3.5 flex flex-col gap-6 transition-all duration-500 shadow-sm" style={{ backgroundColor: colors.primary }}>
                {/* Photo */}
                {personalInfo.showPhoto && personalInfo.photo && (
                  <div className="flex flex-col items-center">
                    <div className="w-24 h-24 rounded-full overflow-hidden border-2 shadow-sm" style={{ borderColor: 'rgba(255,255,255,0.2)' }}>
                      <img
                        src={personalInfo.photo}
                        alt={personalInfo.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                )}

                {/* Contact details */}
                <div style={highlightStyle('personalInfo')} className="transition-all duration-500 rounded p-1">
                  <h3 className="text-[10px] font-bold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: '#FFFFFF', borderBottomColor: 'rgba(255,255,255,0.2)' }}>Contacto</h3>
                  <div className="flex flex-col gap-2 text-[8.5px] leading-relaxed text-slate-100">
                    <div className="flex items-start gap-1.5">
                      <Mail className="w-3 h-3 shrink-0 mt-0.5" style={{ color: colors.accent }} />
                      <span className="break-all">{personalInfo.email}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <Phone className="w-3 h-3 shrink-0 mt-0.5" style={{ color: colors.accent }} />
                      <span>{personalInfo.phone}</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3 h-3 shrink-0 mt-0.5" style={{ color: colors.accent }} />
                      <span>{personalInfo.location}</span>
                    </div>
                    {headerModality && (
                      <div className="flex items-start gap-1.5">
                        <Briefcase className="w-3 h-3 shrink-0 mt-0.5" style={{ color: colors.accent }} />
                        <span>{headerModality}</span>
                      </div>
                    )}
                    <div className="flex items-start gap-1.5">
                      <Linkedin className="w-3 h-3 shrink-0 mt-0.5" style={{ color: colors.accent }} />
                      <span className="break-all">{personalInfo.linkedin}</span>
                    </div>
                  </div>
                </div>

                {/* Skills */}
                <div style={highlightStyle('skills')} className="transition-all duration-500 rounded p-1">
                  <h3 className="text-[10px] font-bold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: '#FFFFFF', borderBottomColor: 'rgba(255,255,255,0.2)' }}>Habilidades</h3>
                  <div className="flex flex-col gap-2.5">
                    {skills.map((skill, index) => (
                      <div key={index} className="flex flex-col">
                        <span className="text-[8.5px] font-bold leading-normal" style={{ color: colors.accent }}>{skill.category}</span>
                        <span className="text-[8px] leading-[11.5px] font-normal mt-0.5 opacity-90 text-slate-200">{skill.items}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Certifications e Idiomas (First Page slice) */}
                <div style={highlightStyle('certifications')} className="transition-all duration-500 rounded p-1">
                  <h3 className="text-[10px] font-bold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: '#FFFFFF', borderBottomColor: 'rgba(255,255,255,0.2)' }}>Idiomas / Certs</h3>
                  <div className="flex flex-col gap-1.5">
                    {certifications.slice(0, 3).map((cert, index) => (
                      <div key={index} className="text-[8px] leading-[11.5px] font-normal flex items-start gap-1 text-slate-200">
                        <span className="shrink-0 font-bold" style={{ color: colors.accent }}>•</span>
                        <span className="flex-1">{cert}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Main Column (67%) */}
              <div className="w-[67%] flex flex-col gap-5 justify-between">
                <div>
                  {/* Header Details */}
                  <div style={highlightStyle('personalInfo')} className="transition-all duration-500 rounded p-1.5 mb-1">
                    <h1 className="text-3xl font-extrabold tracking-tight leading-tight" style={{ color: colors.primary }}>
                      {personalInfo.name}
                    </h1>
                    <p className="text-xs font-bold mt-1 tracking-wide uppercase" style={{ color: colors.secondary }}>
                      {personalInfo.title}
                    </p>
                    <div className="h-[2px] w-24 mt-2" style={{ background: `linear-gradient(to right, ${colors.secondary}, ${colors.accent})` }}></div>
                    <p className="text-[8.5px] mt-2 font-medium italic leading-relaxed opacity-75" style={{ color: colors.textDark }}>
                      {personalInfo.tagline}
                    </p>
                  </div>

                  {/* Perfil */}
                  <div style={highlightStyle('profile')} className="transition-all duration-500 rounded p-1.5">
                    <h2 className="text-[10.5px] font-bold tracking-wider uppercase" style={{ color: colors.secondary }}>
                      Perfil Profesional
                    </h2>
                    <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary + '20' }}></div>
                    <p className="text-[9px] leading-[13.5px] font-normal text-justify" style={{ color: colors.textDark }}>
                      {profile}
                    </p>
                  </div>

                  {/* Experiencia (Page 1) */}
                  <div style={highlightStyle('experience')} className="transition-all duration-500 rounded p-1.5 mt-2">
                    <h2 className="text-[10.5px] font-bold tracking-wider uppercase" style={{ color: colors.secondary }}>
                      Experiencia Profesional
                    </h2>
                    <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '20' }}></div>
                    <div data-cv-list={0} className="flex flex-col gap-4">
                      {firstPageExperience.map((job, index) => (
                        <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                          {(() => {
                            const { dateRange, duration } = parsePeriod(job.period);
                            return (
                              <div className="flex flex-col text-left w-full pb-0.5">
                                <h3 className="text-[9.5px] font-bold leading-snug" style={{ color: colors.primary }}>
                                  {job.role}
                                </h3>
                                <div className="text-[8.5px] font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap" style={{ color: colors.textDark }}>
                                  <span>{dateRange}</span>
                                  {duration && (
                                    <span className="text-[7.5px] not-italic font-medium opacity-70">
                                      ({duration})
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                          <div className="text-[8.5px] font-bold leading-normal mt-0.5 text-left" style={{ color: colors.secondary }}>
                            {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                          </div>
                          <div className="mt-1 flex flex-col gap-1 text-left">
                            {job.bullets.map((bullet, bIndex) => (
                              <div key={bIndex} className="flex items-start text-[8.5px] leading-[12.5px] gap-1.5" style={{ color: colors.textDark }}>
                                <span className="text-[10px] leading-none mt-0.5 shrink-0" style={{ color: colors.accent }}>•</span>
                                <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div data-cv-footer className="mt-4 flex justify-between items-center text-[7.5px] border-t pt-2 shrink-0" style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
              <span>{personalInfo.name} · {personalInfo.title}</span>
              <span className="font-bold">Página 1 de {totalPages}</span>
            </div>
          </div>
        </div>

        {/* PÁGINAS DE CONTINUACIÓN FOTOGRÁFICA */}
        {renderedContChunks.map((chunk, cIdx) => {
          const pageNumber = cIdx + 2;
          const isLastCont = cIdx === renderedContChunks.length - 1;
          const contJobs = jobsForChunk(chunk);
          const listPageIdx = pageNumber - 1;
          return (
            <div key={pageNumber} style={wrapperStyle} className="scale-wrapper">
              <div
                id={`${captureId}-p${pageNumber}`}
                data-cv-page={listPageIdx}
                className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
                style={{
                  ...pageStyle,
                  padding: '1.2cm 1.4cm',
                  fontFamily: 'Inter, system-ui, sans-serif',
                  backgroundColor: colors.bgPage,
                  color: colors.textDark
                }}
              >
                <div className="flex-grow flex-1 flex flex-col justify-between">
                  {/* Mini-Header */}
                  <div className="border-b pb-1.5 mb-4 flex justify-between items-center text-[8px] font-medium uppercase tracking-wider shrink-0" style={{ borderBottomColor: colors.secondary + '2D', color: colors.textDark }}>
                    <span className="font-bold">{personalInfo.name}</span>
                    <span style={{ color: colors.secondary }}>{personalInfo.title}</span>
                  </div>

                  <div className="flex gap-5 flex-1">
                    {/* Left Column matching style (33%) */}
                    <div className="w-[33%] rounded-xl p-3.5 flex flex-col gap-6 transition-all duration-500 shadow-sm text-slate-100" style={{ backgroundColor: colors.primary }}>
                      {isLastCont && (
                        <>
                          {/* Formación Académica */}
                          <div style={highlightStyle('education')} className="transition-all duration-500 rounded p-1">
                            <h3 className="text-[10px] font-bold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: '#FFFFFF', borderBottomColor: 'rgba(255,255,255,0.2)' }}>Educación</h3>
                            <div className="text-[8px] leading-relaxed text-slate-200">
                              <p className="font-bold leading-normal" style={{ color: colors.accent }}>
                                {education.degree}
                              </p>
                              <p className="opacity-90 mt-0.5 leading-normal text-slate-200">
                                {education.institution}
                              </p>
                              <p className="opacity-70 italic mt-0.5 leading-normal text-slate-300">
                                {education.status} · {education.period}
                              </p>
                            </div>
                          </div>

                          {/* Resto de Certificaciones */}
                          {certifications.length > 3 && (
                            <div style={highlightStyle('certifications')} className="transition-all duration-500 rounded p-1">
                              <h3 className="text-[10px] font-bold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: '#FFFFFF', borderBottomColor: 'rgba(255,255,255,0.2)' }}>Más Certificaciones</h3>
                              <div className="flex flex-col gap-1.5">
                                {certifications.slice(3).map((cert, index) => (
                                  <div key={index} className="text-[8px] leading-[11.5px] font-normal flex items-start gap-1 text-slate-200">
                                    <span className="shrink-0" style={{ color: colors.accent }}>•</span>
                                    <span className="flex-1">{cert}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Right Column matching style (67%) */}
                    <div className="w-[67%] flex flex-col gap-5">
                      {contJobs.length > 0 && (
                        <div style={highlightStyle('experience')} className="transition-all duration-500 rounded p-1.5">
                          <h2 className="text-[10.5px] font-bold tracking-wider uppercase" style={{ color: colors.secondary }}>
                            Experiencia Profesional (Continuación)
                          </h2>
                          <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '20' }}></div>
                          <div data-cv-list={listPageIdx} className={`flex flex-col ${contJobs.length >= 4 ? 'gap-2.5' : 'gap-4'}`}>
                            {contJobs.map((job, index) => (
                              <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                                {(() => {
                                  const { dateRange, duration } = parsePeriod(job.period);
                                  return (
                                    <div className="flex flex-col text-left w-full pb-0.5">
                                      <h3 className="text-[9.5px] font-bold leading-snug" style={{ color: colors.primary }}>
                                        {job.role}
                                      </h3>
                                      <div className="text-[8.5px] font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap" style={{ color: colors.textDark }}>
                                        <span>{dateRange}</span>
                                        {duration && (
                                          <span className="text-[7.5px] not-italic font-medium opacity-70">
                                            ({duration})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })()}
                                <div className="text-[8.5px] font-bold leading-normal mt-0.5 text-left" style={{ color: colors.secondary }}>
                                  {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                                </div>
                                <div className="mt-1 flex flex-col gap-1 text-left">
                                  {job.bullets.map((bullet, bIndex) => (
                                    <div key={bIndex} className="flex items-start text-[8.5px] leading-[12.5px] gap-1.5" style={{ color: colors.textDark }}>
                                      <span className="text-[10px] leading-none mt-0.5 shrink-0" style={{ color: colors.accent }}>•</span>
                                      <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Firma en la última página */}
                  {isLastCont && (
                    <div data-cv-reserve className="mt-6 avoid-break flex flex-col items-center border-t pt-4 shrink-0" style={{ borderTopColor: colors.secondary + '20' }}>
                      <p className="text-[9.5px] font-extrabold leading-normal text-center" style={{ color: colors.primary }}>
                        {personalInfo.name}
                      </p>
                      <p className="text-[8.5px] font-bold leading-normal text-center mt-0.5 uppercase tracking-wide" style={{ color: colors.secondary }}>
                        {personalInfo.title}
                      </p>
                      <p className="text-[7.5px] leading-normal text-center mt-0.5 font-normal opacity-85" style={{ color: colors.textDark }}>
                        {personalInfo.email} &nbsp;·&nbsp; {personalInfo.phone} &nbsp;·&nbsp; {personalInfo.linkedin} &nbsp;·&nbsp; {personalInfo.location}{headerModality ? ` (${headerModality})` : ''}
                      </p>
                    </div>
                  )}
                </div>

                <div data-cv-footer className="mt-4 flex justify-between items-center text-[7.5px] border-t pt-2 shrink-0" style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                  <span>{personalInfo.name}</span>
                  <span className="font-bold">Página {pageNumber} de {totalPages}</span>
                </div>
              </div>
            </div>
          );
        })}

      </div>
    );
  }

  // ─── 2. TEMPLATE EJECUTIVO ───
  if (templateType === 'ejecutivo') {
    const highlightStyle = (section: string) =>
      isHighlighted(section)
        ? { backgroundColor: colors.secondary + '1A', boxShadow: `0 0 0 2px ${colors.secondary}` }
        : {};

    return (
      <div ref={localRef} id={captureId} className="w-full flex flex-col items-center gap-8 bg-transparent p-4 sm:p-8 overflow-y-auto">

        {/* PÁGINA 1 EJECUTIVO */}
        <div style={wrapperStyle} className="scale-wrapper">
          <div
            id={`${captureId}-p1`}
            data-cv-page={0}
            className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
            style={{
              ...pageStyle,
              padding: '1.2cm 1.4cm',
              fontFamily: 'Inter, system-ui, sans-serif',
              backgroundColor: colors.bgPage,
              color: colors.textDark
            }}
          >
            <div>
              {/* HEADER */}
              <div
                style={{ backgroundColor: colors.primary }}
                className={`text-white p-5 rounded flex flex-row justify-between items-center gap-4 transition-all duration-500 ${isHighlighted('personalInfo') ? 'ring-4 ring-offset-2' : ''}`}
              >
                <div className="flex-1 flex flex-row items-center gap-4">
                  {personalInfo.showPhoto && personalInfo.photo && (
                    <div className="w-16 h-16 rounded-full overflow-hidden border-2 shrink-0 shadow-md" style={{ borderColor: colors.accent + '80' }}>
                      <img
                        src={personalInfo.photo}
                        alt={personalInfo.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}
                  <div>
                    <h1 className="text-2xl sm:text-[24px] font-extrabold tracking-tight text-white leading-tight">
                      {personalInfo.name}
                    </h1>
                    <p className="text-[10.5px] font-bold tracking-wide mt-1 leading-normal uppercase" style={{ color: colors.accent }}>
                      {personalInfo.title}
                    </p>
                  </div>
                </div>

                <div className="text-[9px] text-slate-300 leading-normal font-normal flex flex-col items-start gap-1 shrink-0">
                  <div className="flex items-center gap-1.5 justify-start text-left">
                    <Mail className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                    <span className="whitespace-nowrap text-slate-200">{personalInfo.email}</span>
                  </div>
                  <div className="flex items-center gap-1.5 justify-start text-left">
                    <Phone className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                    <span className="whitespace-nowrap text-slate-200">{personalInfo.phone}</span>
                  </div>
                  <div className="flex items-center gap-1.5 justify-start text-left">
                    <MapPin className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                    <span className="whitespace-nowrap text-slate-200">{personalInfo.location}</span>
                  </div>
                  {headerModality && (
                    <div className="flex items-center gap-1.5 justify-start text-left">
                      <Briefcase className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                      <span className="whitespace-nowrap text-slate-200">{headerModality}</span>
                    </div>
                  )}
                  {personalInfo.linkedin && (
                    <div className="flex items-center gap-1.5 justify-start text-left">
                      <Linkedin className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                      <span className="whitespace-nowrap text-slate-200">{personalInfo.linkedin}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* TAGLINE BAR */}
              <div
                style={{ backgroundColor: colors.secondary }}
                className="text-white text-center py-1.5 px-3 rounded-b text-[9.5px] font-bold tracking-normal leading-normal transition-all duration-300 mt-1"
              >
                {personalInfo.tagline}
              </div>

              {/* Split Content (Page 1) with elegant solid primary background container for sidebar */}
              <div className="flex gap-5 mt-5">
                {/* Left Column (33%) with elegant solid primary background container */}
                <div className="w-[33%] rounded-xl p-3.5 flex flex-col gap-5 transition-all duration-500 shadow-sm text-slate-100" style={{ backgroundColor: colors.primary }}>
                  {/* Habilidades */}
                  <div style={highlightStyle('skills')} className="transition-all duration-500 rounded p-1">
                    <h3 className="text-[10px] font-extrabold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: '#FFFFFF', borderBottomColor: 'rgba(255,255,255,0.2)' }}>Habilidades</h3>
                    <div className="flex flex-col gap-2.5">
                      {skills.map((skill, index) => (
                        <div key={index} className="flex flex-col">
                          <span className="text-[8.5px] font-bold leading-normal" style={{ color: colors.accent }}>{skill.category}</span>
                          <span className="text-[8px] leading-[11.5px] font-normal mt-0.5 text-slate-200/90">{skill.items}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Educación */}
                  <div style={highlightStyle('education')} className="transition-all duration-500 rounded p-1">
                    <h3 className="text-[10px] font-extrabold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: '#FFFFFF', borderBottomColor: 'rgba(255,255,255,0.2)' }}>Educación</h3>
                    <div className="text-[8px] leading-relaxed text-slate-200">
                      <p className="font-bold leading-normal" style={{ color: colors.accent }}>
                        {education.degree}
                      </p>
                      <p className="opacity-90 mt-0.5 leading-normal text-slate-200">
                        {education.institution}
                      </p>
                      <p className="opacity-70 italic mt-0.5 leading-normal text-slate-300">
                        {education.status} · {education.period}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right Column (67%) */}
                <div className="w-[67%] flex flex-col gap-5">
                  {/* Perfil */}
                  <div style={highlightStyle('profile')} className="transition-all duration-500 rounded p-1.5">
                    <h2 className="text-[10.5px] font-extrabold tracking-wider uppercase" style={{ color: colors.secondary }}>
                      Perfil Profesional
                    </h2>
                    <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary + '20' }}></div>
                    <p className="text-[9px] leading-[13.5px] font-normal text-justify" style={{ color: colors.textDark }}>
                      {profile}
                    </p>
                  </div>

                  {/* Experiencia */}
                  <div style={highlightStyle('experience')} className="transition-all duration-500 rounded p-1.5">
                    <h2 className="text-[10.5px] font-extrabold tracking-wider uppercase" style={{ color: colors.secondary }}>
                      Experiencia Profesional
                    </h2>
                    <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '20' }}></div>
                    <div data-cv-list={0} className="flex flex-col gap-4">
                      {firstPageExperience.map((job, index) => (
                        <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                          {(() => {
                            const { dateRange, duration } = parsePeriod(job.period);
                            return (
                              <div className="flex flex-col text-left w-full pb-0.5">
                                <h3 className="text-[9.5px] font-bold leading-snug" style={{ color: colors.primary }}>
                                  {job.role}
                                </h3>
                                <div className="text-[8.5px] font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap" style={{ color: colors.textDark }}>
                                  <span>{dateRange}</span>
                                  {duration && (
                                    <span className="text-[7.5px] not-italic font-medium opacity-70">
                                      ({duration})
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                          <div className="text-[8.5px] font-bold leading-normal mt-0.5 text-left" style={{ color: colors.secondary }}>
                            {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                          </div>
                          <div className="mt-1 flex flex-col gap-1 text-left">
                            {job.bullets.map((bullet, bIndex) => (
                              <div key={bIndex} className="flex items-start text-[8.5px] leading-[12.5px] gap-1.5" style={{ color: colors.textDark }}>
                                <span className="text-[10px] leading-none mt-0.5 shrink-0" style={{ color: colors.accent }}>•</span>
                                <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div data-cv-footer className="mt-4 flex justify-between items-center text-[7.5px] border-t pt-2 shrink-0" style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
              <span>{personalInfo.name} · {personalInfo.title}</span>
              <span className="font-bold">Página 1 de {totalPages}</span>
            </div>
          </div>
        </div>

        {/* PÁGINAS DE CONTINUACIÓN EJECUTIVO */}
        {renderedContChunks.map((chunk, cIdx) => {
          const pageNumber = cIdx + 2;
          const isLastCont = cIdx === renderedContChunks.length - 1;
          const contJobs = jobsForChunk(chunk);
          const listPageIdx = pageNumber - 1;
          return (
            <div key={pageNumber} style={wrapperStyle} className="scale-wrapper">
              <div
                id={`${captureId}-p${pageNumber}`}
                data-cv-page={listPageIdx}
                className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
                style={{
                  ...pageStyle,
                  padding: '1.2cm 1.4cm',
                  fontFamily: 'Inter, system-ui, sans-serif',
                  backgroundColor: colors.bgPage,
                  color: colors.textDark
                }}
              >
                <div>
                  {/* Mini-Header */}
                  <div className="border-b pb-1.5 mb-4 flex justify-between items-center text-[8px] font-medium uppercase tracking-wider shrink-0" style={{ borderBottomColor: colors.secondary + '60', color: colors.textDark }}>
                    <span className="font-bold">{personalInfo.name}</span>
                    <span style={{ color: colors.secondary }}>{personalInfo.title}</span>
                  </div>

                  <div className="flex gap-5">
                    {/* Left Column (33%) */}
                    <div className="w-[33%] rounded-xl p-3.5 flex flex-col gap-5 transition-all duration-500 shadow-sm text-slate-100" style={{ backgroundColor: colors.primary }}>
                      {isLastCont && (
                        <div style={highlightStyle('certifications')} className="transition-all duration-500 rounded p-1">
                          <h3 className="text-[10px] font-extrabold tracking-wider uppercase border-b pb-1 mb-2" style={{ color: '#FFFFFF', borderBottomColor: 'rgba(255,255,255,0.2)' }}>Certificaciones</h3>
                          <div className="flex flex-col gap-1.5">
                            {certifications.map((cert, index) => (
                              <div key={index} className="text-[8px] leading-[11.5px] font-normal flex items-start gap-1 text-slate-200">
                                <span className="shrink-0" style={{ color: colors.accent }}>•</span>
                                <span className="flex-1">{cert}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Column (67%) */}
                    <div className="w-[67%] flex flex-col gap-5">
                      {contJobs.length > 0 && (
                        <div style={highlightStyle('experience')} className="transition-all duration-500 rounded p-1.5">
                          <h2 className="text-[10.5px] font-extrabold tracking-wider uppercase" style={{ color: colors.secondary }}>
                            Experiencia Profesional (Continuación)
                          </h2>
                          <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '20' }}></div>
                          <div data-cv-list={listPageIdx} className={`flex flex-col ${contJobs.length >= 4 ? 'gap-2.5' : 'gap-4'}`}>
                            {contJobs.map((job, index) => (
                              <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                                {(() => {
                                  const { dateRange, duration } = parsePeriod(job.period);
                                  return (
                                    <div className="flex flex-col text-left w-full pb-0.5">
                                      <h3 className="text-[9.5px] font-bold leading-snug" style={{ color: colors.primary }}>
                                        {job.role}
                                      </h3>
                                      <div className="text-[8.5px] font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap" style={{ color: colors.textDark }}>
                                        <span>{dateRange}</span>
                                        {duration && (
                                          <span className="text-[7.5px] not-italic font-medium opacity-70">
                                            ({duration})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })()}
                                <div className="text-[8.5px] font-bold leading-normal mt-0.5 text-left" style={{ color: colors.secondary }}>
                                  {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                                </div>
                                <div className="mt-1 flex flex-col gap-1 text-left">
                                  {job.bullets.map((bullet, bIndex) => (
                                    <div key={bIndex} className="flex items-start text-[8.5px] leading-[12.5px] gap-1.5" style={{ color: colors.textDark }}>
                                      <span className="text-[10px] leading-none mt-0.5 shrink-0" style={{ color: colors.accent }}>•</span>
                                      <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div data-cv-footer={isLastCont ? true : undefined}>
                  {isLastCont && (
                    <div className="mt-6 avoid-break flex flex-col items-center border-t pt-4" style={{ borderTopColor: colors.secondary + '20' }}>
                      <div className="h-[0.5px] w-48 mb-2" style={{ backgroundColor: colors.secondary + '66' }}></div>
                      <p className="text-[9.5px] font-extrabold leading-normal text-center" style={{ color: colors.primary }}>
                        {personalInfo.name}
                      </p>
                      <p className="text-[8.5px] font-bold leading-normal text-center mt-0.5 uppercase tracking-wide" style={{ color: colors.secondary }}>
                        {personalInfo.title}
                      </p>
                      <p className="text-[7.5px] leading-normal text-center mt-0.5 font-normal opacity-80" style={{ color: colors.textDark }}>
                        {personalInfo.email} &nbsp;·&nbsp; {personalInfo.phone} &nbsp;·&nbsp; {personalInfo.linkedin} &nbsp;·&nbsp; {personalInfo.location}{headerModality ? ` (${headerModality})` : ''}
                      </p>
                    </div>
                  )}

                  <div data-cv-footer={!isLastCont ? true : undefined} className="mt-4 flex justify-between items-center text-[7.5px] border-t pt-2 shrink-0" style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                    <span>{personalInfo.name}</span>
                    <span className="font-bold">Página {pageNumber} de {totalPages}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

      </div>
    );
  }

  // ─── 3. TEMPLATE MINIMALISTA ───
  if (templateType === 'minimalista') {
    const highlightStyle = (section: string) =>
      isHighlighted(section)
        ? { backgroundColor: colors.secondary + '10', boxShadow: `0 0 0 2px ${colors.secondary}` }
        : {};

    return (
      <div ref={localRef} id={captureId} className="w-full flex flex-col items-center gap-8 bg-transparent p-4 sm:p-8 overflow-y-auto">

        {/* PÁGINA 1 MINIMALISTA */}
        <div style={wrapperStyle} className="scale-wrapper">
          <div
            id={`${captureId}-p1`}
            data-cv-page={0}
            className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
            style={{
              ...pageStyle,
              padding: '1.2cm 1.4cm',
              fontFamily: 'Inter, system-ui, sans-serif',
              backgroundColor: colors.bgPage,
              color: colors.textDark
            }}
          >
            <div>
              {/* HEADER */}
              <div style={highlightStyle('personalInfo')} className="transition-all duration-500 rounded p-1">
                <div className="flex flex-row items-center gap-4">
                  {personalInfo.showPhoto && personalInfo.photo && (
                    <div className="w-16 h-16 rounded-full border overflow-hidden shrink-0 shadow-sm" style={{ borderColor: colors.secondary + '50' }}>
                      <img
                        src={personalInfo.photo}
                        alt={personalInfo.name}
                        className="w-full h-full object-cover filter contrast-[1.05]"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  )}
                  <div className="flex-1">
                    <h1 className="text-3xl font-black tracking-tight leading-none uppercase" style={{ color: colors.primary }}>
                      {personalInfo.name}
                    </h1>
                    <p className="text-[10px] font-bold tracking-widest mt-1 uppercase" style={{ color: colors.secondary }}>
                      {personalInfo.title}
                    </p>
                  </div>
                </div>

                <div className="text-[8.5px] font-medium flex flex-wrap gap-2.5 items-center mt-3 border-t pt-2.5 w-full" style={{ borderTopColor: colors.secondary + '30', color: colors.textDark }}>
                  <span>{personalInfo.email}</span>
                  <span style={{ color: colors.secondary + '50' }}>•</span>
                  <span>{personalInfo.phone}</span>
                  <span style={{ color: colors.secondary + '50' }}>•</span>
                  <span>{personalInfo.location}{headerModality ? ` (${headerModality})` : ''}</span>
                  <span style={{ color: colors.secondary + '50' }}>•</span>
                  <span>{personalInfo.linkedin}</span>
                </div>

                {/* Tagline */}
                <div className="border-l-2 pl-3.5 py-0.5 text-[9px] italic mt-3.5 leading-relaxed" style={{ borderLeftColor: colors.primary, color: colors.textDark }}>
                  {personalInfo.tagline}
                </div>
              </div>

              <div className="h-[1px] mt-5 mb-1" style={{ backgroundColor: colors.secondary + '2D' }}></div>

              {/* Asymmetrical Row: PERFIL */}
              <div style={highlightStyle('profile')} className="flex gap-6 mt-4 transition-all duration-500 rounded p-1">
                <div className="w-[3.2cm] shrink-0 font-extrabold text-[10px] uppercase tracking-wider mt-0.5" style={{ color: colors.primary }}>
                  Perfil
                </div>
                <div className="flex-1 text-[9px] leading-[13.5px] font-normal text-justify" style={{ color: colors.textDark }}>
                  {profile}
                </div>
              </div>

              <div className="h-[1px] mt-4 mb-1" style={{ backgroundColor: colors.secondary + '2D' }}></div>

              {/* Asymmetrical Row: HABILIDADES */}
              <div style={highlightStyle('skills')} className="flex gap-6 mt-4 transition-all duration-500 rounded p-1">
                <div className="w-[3.2cm] shrink-0 font-extrabold text-[10px] uppercase tracking-wider mt-0.5" style={{ color: colors.primary }}>
                  Habilidades
                </div>
                <div className="flex-1 flex flex-col gap-2">
                  {skills.map((skill, index) => (
                    <div key={index} className="flex items-start text-[9px] leading-[13.5px]">
                      <span className="w-[3.2cm] shrink-0 font-bold" style={{ color: colors.primary }}>{skill.category}:</span>
                      <span className="flex-1 font-normal opacity-90" style={{ color: colors.textDark }}>{skill.items}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="h-[1px] mt-4 mb-1" style={{ backgroundColor: colors.secondary + '2D' }}></div>

              {/* Asymmetrical Row: EXPERIENCIA */}
              <div style={highlightStyle('experience')} className="flex gap-6 mt-4 transition-all duration-500 rounded p-1">
                <div className="w-[3.2cm] shrink-0 font-extrabold text-[10px] uppercase tracking-wider mt-0.5" style={{ color: colors.primary }}>
                  Experiencia
                </div>
                <div data-cv-list={0} className="flex-1 flex flex-col gap-4">
                  {firstPageExperience.map((job, index) => (
                    <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                      {(() => {
                        const { dateRange, duration } = parsePeriod(job.period);
                        return (
                          <div className="flex flex-col text-left w-full pb-0.5">
                            <h3 className="text-[9.5px] font-bold leading-snug" style={{ color: colors.primary }}>
                              {job.role}
                            </h3>
                            <div className="text-[8.5px] font-semibold opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap" style={{ color: colors.textDark }}>
                              <span>{dateRange}</span>
                              {duration && (
                                <span className="text-[7.5px] font-medium opacity-70">
                                  ({duration})
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                      <div className="text-[8.5px] font-bold leading-normal mt-0.5 text-left" style={{ color: colors.secondary }}>
                        {job.company} · <span className="font-normal opacity-50" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                      </div>
                      <div className="mt-1 flex flex-col gap-1 text-left">
                        {job.bullets.map((bullet, bIndex) => (
                          <div key={bIndex} className="flex items-start text-[8.5px] leading-[12.5px] gap-1.5" style={{ color: colors.textDark }}>
                            <span className="text-[10px] leading-none mt-0.5 shrink-0" style={{ color: colors.accent }}>•</span>
                            <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div data-cv-footer className="mt-4 flex justify-between items-center text-[7.5px] border-t pt-2 shrink-0" style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
              <span>{personalInfo.name} · {personalInfo.title}</span>
              <span className="font-bold">Página 1 de {totalPages}</span>
            </div>
          </div>
        </div>

        {/* PÁGINAS DE CONTINUACIÓN MINIMALISTA */}
        {renderedContChunks.map((chunk, cIdx) => {
          const pageNumber = cIdx + 2;
          const isLastCont = cIdx === renderedContChunks.length - 1;
          const contJobs = jobsForChunk(chunk);
          const listPageIdx = pageNumber - 1;
          return (
            <div key={pageNumber} style={wrapperStyle} className="scale-wrapper">
              <div
                id={`${captureId}-p${pageNumber}`}
                data-cv-page={listPageIdx}
                className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
                style={{
                  ...pageStyle,
                  padding: '1.2cm 1.4cm',
                  fontFamily: 'Inter, system-ui, sans-serif',
                  backgroundColor: colors.bgPage,
                  color: colors.textDark
                }}
              >
                <div>
                  {/* Mini-Header */}
                  <div className="border-b pb-1.5 mb-4 flex justify-between items-center text-[8px] font-medium uppercase tracking-wider shrink-0" style={{ borderBottomColor: colors.secondary + '2D', color: colors.textDark }}>
                    <span className="font-bold">{personalInfo.name}</span>
                    <span style={{ color: colors.secondary }}>{personalInfo.title}</span>
                  </div>

                  {/* Experiencia continuación */}
                  {contJobs.length > 0 && (
                    <div style={highlightStyle('experience')} className="flex gap-6 transition-all duration-500 rounded p-1">
                      <div className="w-[3.2cm] shrink-0 font-extrabold text-[10px] uppercase tracking-wider mt-0.5" style={{ color: colors.primary }}>
                        Experiencia (Cont.)
                      </div>
                      <div data-cv-list={listPageIdx} className={`flex-1 flex flex-col ${contJobs.length >= 4 ? 'gap-2.5' : 'gap-4'}`}>
                        {contJobs.map((job, index) => (
                          <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                            {(() => {
                              const { dateRange, duration } = parsePeriod(job.period);
                              return (
                                <div className="flex flex-col text-left w-full pb-0.5">
                                  <h3 className="text-[9.5px] font-bold leading-snug" style={{ color: colors.primary }}>
                                    {job.role}
                                  </h3>
                                  <div className="text-[8.5px] font-semibold opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap" style={{ color: colors.textDark }}>
                                    <span>{dateRange}</span>
                                    {duration && (
                                      <span className="text-[7.5px] font-medium opacity-70">
                                        ({duration})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                            <div className="text-[8.5px] font-bold leading-normal mt-0.5 text-left" style={{ color: colors.secondary }}>
                              {job.company} · <span className="font-normal opacity-50" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                            </div>
                            <div className="mt-1 flex flex-col gap-1 text-left">
                              {job.bullets.map((bullet, bIndex) => (
                                <div key={bIndex} className="flex items-start text-[8.5px] leading-[12.5px] gap-1.5" style={{ color: colors.textDark }}>
                                  <span className="text-[10px] leading-none mt-0.5 shrink-0" style={{ color: colors.accent }}>•</span>
                                  <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isLastCont && (
                    <>
                      {contJobs.length > 0 && <div className="h-[1px] my-4" style={{ backgroundColor: colors.secondary + '2D' }}></div>}

                      {/* Educación */}
                      <div style={highlightStyle('education')} className="flex gap-6 transition-all duration-500 rounded p-1">
                        <div className="w-[3.2cm] shrink-0 font-extrabold text-[10px] uppercase tracking-wider mt-0.5" style={{ color: colors.primary }}>
                          Educación
                        </div>
                        <div className="flex-1 text-[9px] leading-relaxed" style={{ color: colors.textDark }}>
                          <p className="font-bold leading-normal" style={{ color: colors.primary }}>
                            {education.degree}
                          </p>
                          <p className="opacity-80 mt-0.5 leading-normal">
                            {education.institution}
                          </p>
                          <p className="opacity-60 italic mt-0.5 leading-normal">
                            {education.status} · {education.period}
                          </p>
                        </div>
                      </div>

                      <div className="h-[1px] my-4" style={{ backgroundColor: colors.secondary + '2D' }}></div>

                      {/* Certificaciones */}
                      <div style={highlightStyle('certifications')} className="flex gap-6 transition-all duration-500 rounded p-1">
                        <div className="w-[3.2cm] shrink-0 font-extrabold text-[10px] uppercase tracking-wider mt-0.5" style={{ color: colors.primary }}>
                          Certificaciones
                        </div>
                        <div className="flex-1 flex flex-col gap-1.5">
                          {certifications.map((cert, index) => (
                            <div key={index} className="text-[8.5px] leading-[11.5px] font-normal flex items-start gap-1" style={{ color: colors.textDark }}>
                              <span className="shrink-0" style={{ color: colors.accent }}>•</span>
                              <span className="flex-1">{cert}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div data-cv-footer={isLastCont ? true : undefined}>
                  {isLastCont && (
                    <div className="mt-6 avoid-break flex flex-col items-center border-t pt-4" style={{ borderTopColor: colors.secondary + '20' }}>
                      <div className="h-[0.5px] w-48 mb-2" style={{ backgroundColor: colors.primary + '50' }}></div>
                      <p className="text-[9.5px] font-extrabold leading-normal text-center" style={{ color: colors.primary }}>
                        {personalInfo.name}
                      </p>
                      <p className="text-[8px] leading-normal text-center mt-0.5 font-normal opacity-80" style={{ color: colors.textDark }}>
                        {personalInfo.email} &nbsp;·&nbsp; {personalInfo.phone} &nbsp;·&nbsp; {personalInfo.linkedin} &nbsp;·&nbsp; {personalInfo.location}
                      </p>
                    </div>
                  )}

                  <div data-cv-footer={!isLastCont ? true : undefined} className="mt-4 flex justify-between items-center text-[7.5px] border-t pt-2 shrink-0" style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                    <span>{personalInfo.name}</span>
                    <span className="font-bold">Página {pageNumber} de {totalPages}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

      </div>
    );
  }

  // ─── 4. TEMPLATE ESTEBAN / ESTÁNDAR / CUSTOM ───
  const standardHighlightStyle = (section: string) =>
    isHighlighted(section)
      ? { backgroundColor: colors.secondary + '1A', boxShadow: `0 0 0 2px ${colors.secondary}` }
      : {};

  const d = getDensityStyles(spacingDensity, templateType === 'custom' ? 'custom' : 'esteban');
  const f = getFontStyles(fontScale);

  // If templateType is custom (uploaded / original CV as-is), render clean layout respecting extracted designTraits
  if (templateType === 'custom') {
    const traits = cvData.designTraits;
    const customFontFamily = traits?.fontFamily === 'serif'
      ? 'Georgia, Cambria, "Times New Roman", serif'
      : traits?.fontFamily === 'mono'
        ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, monospace'
        : 'Inter, system-ui, -apple-system, sans-serif';

    const hasDividers = traits?.hasDividers !== false;
    const headerAlign = traits?.headerAlignment || 'split';
    const isSidebar = traits?.layoutType === 'sidebar_left' || traits?.layoutType === 'sidebar_right';
    const isSidebarRight = traits?.layoutType === 'sidebar_right';

    return (
      <div ref={localRef} id={captureId} className="w-full flex flex-col items-center gap-8 bg-transparent p-4 sm:p-8 overflow-y-auto">

        {/* PÁGINA 1 CUSTOM / ORIGINAL */}
        <div style={wrapperStyle} className="scale-wrapper">
          <div
            id={`${captureId}-p1`}
            data-cv-page={0}
            className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
            style={{
              ...pageStyle,
              padding: isSidebar ? 0 : d.padding,
              fontFamily: customFontFamily,
              backgroundColor: colors.bgPage,
              color: colors.textDark
            }}
          >
            {isSidebar ? (
              /* Layout de Barra Lateral para CV Subido con 2 columnas */
              <div className={`flex ${isSidebarRight ? 'flex-row-reverse' : 'flex-row'} h-full`}>
                {/* Sidebar Column */}
                <div
                  className="w-[33%] p-6 flex flex-col justify-between shrink-0"
                  style={{ backgroundColor: colors.primary + '0D', borderRight: isSidebarRight ? 'none' : `1px solid ${colors.secondary}25`, borderLeft: isSidebarRight ? `1px solid ${colors.secondary}25` : 'none' }}
                >
                  <div className="flex flex-col gap-6">
                    {/* Avatar & Basic Info */}
                    <div className="flex flex-col items-center text-center">
                      {personalInfo.showPhoto && personalInfo.photo && (
                        <div className="w-24 h-24 rounded-full overflow-hidden border-2 mb-3 shadow-md shrink-0" style={{ borderColor: colors.primary }}>
                          <img
                            src={personalInfo.photo}
                            alt={personalInfo.name}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      )}
                      <h2 className={`font-bold tracking-tight leading-tight text-center ${f.roleTitle}`} style={{ color: colors.primary }}>
                        {personalInfo.name}
                      </h2>
                      <p className={`font-semibold tracking-wide mt-1 uppercase text-center ${f.meta}`} style={{ color: colors.secondary }}>
                        {personalInfo.title}
                      </p>
                    </div>

                    {/* Contact Block */}
                    <div style={standardHighlightStyle('personalInfo')} className="flex flex-col gap-2 p-1 rounded">
                      <h3 className={`font-bold tracking-wide uppercase ${f.meta}`} style={{ color: colors.primary }}>
                        Contacto
                      </h3>
                      {hasDividers && <div className="h-[1px] w-full" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                      <div className={`flex flex-col gap-1.5 ${f.meta} opacity-90`}>
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3 h-3 shrink-0" style={{ color: colors.primary }} />
                          <span className="truncate">{personalInfo.email}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3 h-3 shrink-0" style={{ color: colors.primary }} />
                          <span className="truncate">{personalInfo.phone}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 shrink-0" style={{ color: colors.primary }} />
                          <span className="truncate">{personalInfo.location}</span>
                        </div>
                        {personalInfo.linkedin && (
                          <div className="flex items-center gap-1.5">
                            <Linkedin className="w-3 h-3 shrink-0" style={{ color: colors.primary }} />
                            <span className="truncate">{personalInfo.linkedin}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Skills Block */}
                    <div style={standardHighlightStyle('skills')} className="flex flex-col gap-2 p-1 rounded">
                      <h3 className={`font-bold tracking-wide uppercase ${f.meta}`} style={{ color: colors.primary }}>
                        Competencias
                      </h3>
                      {hasDividers && <div className="h-[1px] w-full" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                      <div className={`flex flex-col ${d.skillsGap}`}>
                        {skills.map((skill, index) => (
                          <div key={index} className={`flex flex-col ${f.meta}`}>
                            <span className="font-bold" style={{ color: colors.secondary }}>{skill.category}:</span>
                            <span className="opacity-90">{skill.items}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* If 1-page CV (no second page experiences), render Education and Certifications here at the bottom of Page 1 Sidebar */}
                    {!hasContinuationPage && (
                      <>
                        {/* Educación */}
                        <div style={standardHighlightStyle('education')} className="flex flex-col gap-2 p-1 rounded">
                          <h3 className={`font-bold tracking-wide uppercase ${f.meta}`} style={{ color: colors.primary }}>
                            Educación
                          </h3>
                          {hasDividers && <div className="h-[1px] w-full" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                          <div className={`${f.meta}`}>
                            <p className="font-bold" style={{ color: colors.primary }}>
                              {education.degree}
                            </p>
                            <p className="opacity-80 mt-0.5">
                              {education.institution}
                            </p>
                            <p className="opacity-70 text-[9px] mt-0.5">
                              {education.status} · {education.period}
                            </p>
                          </div>
                        </div>

                        {/* Certificaciones */}
                        <div style={standardHighlightStyle('certifications')} className="flex flex-col gap-2 p-1 rounded">
                          <h3 className={`font-bold tracking-wide uppercase ${f.meta}`} style={{ color: colors.primary }}>
                            Certificaciones & Idiomas
                          </h3>
                          {hasDividers && <div className="h-[1px] w-full" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                          <div className="flex flex-col gap-1.5">
                            {certifications.map((cert, index) => (
                              <div key={index} className={`flex items-start gap-1 ${f.meta} opacity-90`}>
                                <span style={{ color: colors.primary }}>•</span>
                                <span>{cert}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div data-cv-footer className={`flex justify-between items-center border-t pt-2 shrink-0 ${f.meta}`} style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                    <span>{personalInfo.name}</span>
                    <span className="font-bold">{hasContinuationPage ? `Pág. 1/${totalPages}` : "Pág. 1/1"}</span>
                  </div>
                </div>

                {/* Main Column */}
                <div className="flex-1 p-6 flex flex-col justify-between">
                  <div className={`flex flex-col ${d.sectionGap}`}>
                    {/* Perfil */}
                    <div style={standardHighlightStyle('profile')} className="p-1 rounded">
                      <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                        Perfil Profesional
                      </h2>
                      {hasDividers && <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                      <p className={`font-normal text-justify ${f.body}`} style={{ color: colors.textDark }}>
                        {profile}
                      </p>
                    </div>

                    {/* Experiencia Laboral */}
                    <div style={standardHighlightStyle('experience')} className="p-1 rounded">
                      <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                        Experiencia Laboral
                      </h2>
                      {hasDividers && <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                      <div data-cv-list={0} className={`flex flex-col ${d.itemGap}`}>
                        {firstPageExperience.map((job, index) => (
                          <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                            {(() => {
                              const { dateRange, duration } = parsePeriod(job.period);
                              return (
                                <div className="flex flex-col text-left w-full pb-0.5">
                                  <h3 className={`font-bold leading-snug ${f.roleTitle}`} style={{ color: colors.primary }}>
                                    {job.role}
                                  </h3>
                                  <div className={`font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap ${f.meta}`} style={{ color: colors.textDark }}>
                                    <span>{dateRange}</span>
                                    {duration && (
                                      <span className={`not-italic font-medium opacity-70 ${f.meta}`}>
                                        ({duration})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                            <div className={`font-bold leading-normal mt-0.5 text-left ${f.companyInfo}`} style={{ color: colors.secondary }}>
                              {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                            </div>
                            <div className="mt-1 flex flex-col gap-1 text-left">
                              {job.bullets.map((bullet, bIndex) => (
                                <div key={bIndex} className={`flex items-start gap-1.5 ${f.bullets}`} style={{ color: colors.textDark }}>
                                  <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.primary }}>•</span>
                                  <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Layout de Columna Única / Clásico / Minimalista */
              <div>
                {/* Header */}
                <div
                  style={{
                    borderBottomColor: hasDividers ? colors.secondary + '40' : 'transparent',
                    ...standardHighlightStyle('personalInfo')
                  }}
                  className={`border-b pb-4 mb-4 flex ${headerAlign === 'center'
                    ? 'flex-col items-center text-center gap-3'
                    : headerAlign === 'left'
                      ? 'flex-col items-start text-left gap-3'
                      : 'flex-row justify-between items-center gap-4'
                    } transition-all duration-500`}
                >
                  <div className={`flex-1 flex ${headerAlign === 'center' ? 'flex-col items-center text-center' : 'flex-row items-center'} gap-4`}>
                    {personalInfo.showPhoto && personalInfo.photo && (
                      <div className="w-16 h-16 rounded-full overflow-hidden border-2 shrink-0 shadow-md" style={{ borderColor: colors.primary + '80' }}>
                        <img
                          src={personalInfo.photo}
                          alt={personalInfo.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                    <div>
                      <h1 className={`font-bold tracking-tight leading-tight ${f.title}`} style={{ color: colors.primary }}>
                        {personalInfo.name}
                      </h1>
                      <p className={`font-semibold tracking-wide mt-1 uppercase ${f.subtitle}`} style={{ color: colors.secondary }}>
                        {personalInfo.title}
                      </p>
                      {personalInfo.tagline && (
                        <p className="text-[8.5px] italic text-zinc-500 mt-1">
                          {personalInfo.tagline}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className={`text-zinc-600 leading-normal font-normal flex ${headerAlign === 'center'
                    ? 'flex-row flex-wrap justify-center gap-3 text-center'
                    : 'flex-col items-start gap-1 text-left'
                    } shrink-0 ${f.meta}`}>
                    <div className={`flex items-center gap-1.5 ${headerAlign === 'center' ? 'justify-center' : 'justify-start text-left'}`}>
                      <Mail className="w-3 h-3 shrink-0" style={{ color: colors.primary, minWidth: '12px', minHeight: '12px' }} />
                      <span className="whitespace-nowrap">{personalInfo.email}</span>
                    </div>
                    <div className={`flex items-center gap-1.5 ${headerAlign === 'center' ? 'justify-center' : 'justify-start text-left'}`}>
                      <Phone className="w-3 h-3 shrink-0" style={{ color: colors.primary, minWidth: '12px', minHeight: '12px' }} />
                      <span className="whitespace-nowrap">{personalInfo.phone}</span>
                    </div>
                    <div className={`flex items-center gap-1.5 ${headerAlign === 'center' ? 'justify-center' : 'justify-start text-left'}`}>
                      <MapPin className="w-3 h-3 shrink-0" style={{ color: colors.primary, minWidth: '12px', minHeight: '12px' }} />
                      <span className="whitespace-nowrap">{personalInfo.location}</span>
                    </div>
                    {personalInfo.modality && (
                      <div className={`flex items-center gap-1.5 ${headerAlign === 'center' ? 'justify-center' : 'justify-start text-left'}`}>
                        <Briefcase className="w-3 h-3 shrink-0" style={{ color: colors.primary, minWidth: '12px', minHeight: '12px' }} />
                        <span className="whitespace-nowrap">{personalInfo.modality}</span>
                      </div>
                    )}
                    {personalInfo.linkedin && (
                      <div className={`flex items-center gap-1.5 ${headerAlign === 'center' ? 'justify-center' : 'justify-start text-left'}`}>
                        <Linkedin className="w-3 h-3 shrink-0" style={{ color: colors.primary, minWidth: '12px', minHeight: '12px' }} />
                        <span className="whitespace-nowrap">{personalInfo.linkedin}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className={`${d.marginClass} flex flex-col ${d.sectionGap}`}>
                  {/* Perfil Profesional */}
                  <div style={standardHighlightStyle('profile')} className="transition-all duration-500 p-1 rounded">
                    <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                      Perfil Profesional
                    </h2>
                    {hasDividers && <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                    <p className={`font-normal text-justify ${f.body}`} style={{ color: colors.textDark }}>
                      {profile}
                    </p>
                  </div>

                  {/* Habilidades Técnicas */}
                  <div style={standardHighlightStyle('skills')} className="transition-all duration-500 p-1 rounded">
                    <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                      Habilidades & Competencias
                    </h2>
                    {hasDividers && <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                    <div className={`flex flex-col ${d.skillsGap}`}>
                      {skills.map((skill, index) => (
                        <div key={index} className={`flex items-start ${f.body}`}>
                          <div className="w-[3.8cm] shrink-0 font-bold" style={{ color: colors.secondary }}>
                            {skill.category}:
                          </div>
                          <div className="flex-1 font-normal" style={{ color: colors.textDark }}>
                            {skill.items}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Experiencia Profesional (Primera Parte) */}
                  <div style={standardHighlightStyle('experience')} className="transition-all duration-500 p-1 rounded">
                    <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                      Experiencia Laboral
                    </h2>
                    {hasDividers && <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                    <div data-cv-list={0} className={`flex flex-col ${d.itemGap}`}>
                      {firstPageExperience.map((job, index) => (
                        <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                          {(() => {
                            const { dateRange, duration } = parsePeriod(job.period);
                            return (
                              <div className="flex flex-col text-left w-full pb-0.5">
                                <h3 className={`font-bold leading-snug ${f.roleTitle}`} style={{ color: colors.primary }}>
                                  {job.role}
                                </h3>
                                <div className={`font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap ${f.meta}`} style={{ color: colors.textDark }}>
                                  <span>{dateRange}</span>
                                  {duration && (
                                    <span className={`not-italic font-medium opacity-70 ${f.meta}`}>
                                      ({duration})
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                          <div className={`font-bold leading-normal mt-0.5 text-left ${f.companyInfo}`} style={{ color: colors.secondary }}>
                            {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                          </div>
                          <div className="mt-1 flex flex-col gap-1 text-left">
                            {job.bullets.map((bullet, bIndex) => (
                              <div key={bIndex} className={`flex items-start gap-1.5 ${f.bullets}`} style={{ color: colors.textDark }}>
                                <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.primary }}>•</span>
                                <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* If 1-page CV (no second page experiences), render Education and Certifications here at the bottom of Page 1 */}
                  {!hasContinuationPage && !isSidebar && (
                    <div className="flex flex-col gap-4 mt-2">
                      {/* Formación Académica */}
                      <div style={standardHighlightStyle('education')} className="transition-all duration-500 p-1 rounded text-left">
                        <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                          Educación
                        </h2>
                        {hasDividers && <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                        <div className={`${f.body}`}>
                          <p className="font-bold leading-normal" style={{ color: colors.primary }}>
                            {education.degree}
                          </p>
                          <p className="opacity-80 leading-normal" style={{ color: colors.textDark }}>
                            {education.institution} · {education.status} · {education.period}
                          </p>
                        </div>
                      </div>

                      {/* Certificaciones e Idiomas */}
                      <div style={standardHighlightStyle('certifications')} className="transition-all duration-500 p-1 rounded text-left">
                        <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                          Certificaciones & Idiomas
                        </h2>
                        {hasDividers && <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                        <div className="flex flex-col gap-1 text-left">
                          {certifications.map((cert, index) => (
                            <div key={index} className={`flex items-start gap-1.5 ${f.body}`} style={{ color: colors.textDark }}>
                              <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.primary }}>•</span>
                              <span className="flex-1">{cert}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {!isSidebar && (
              <div data-cv-footer className={`flex justify-between items-center border-t pt-2 shrink-0 ${f.meta}`} style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                <span>{personalInfo.name}</span>
                <span className="font-bold">{hasContinuationPage ? `Página 1 de ${totalPages}` : "Página 1 de 1"}</span>
              </div>
            )}
          </div>
        </div>

        {/* PÁGINAS 2+ CUSTOM / ORIGINAL */}
        {renderedContChunks.map((chunk, cIdx) => {
          const pageNumber = cIdx + 2;
          const isLastCont = cIdx === renderedContChunks.length - 1;
          const contJobs = jobsForChunk(chunk);
          const listPageIdx = pageNumber - 1;
          return (
            <div key={pageNumber} style={wrapperStyle} className="scale-wrapper">
              <div
                id={`${captureId}-p${pageNumber}`}
                data-cv-page={listPageIdx}
                className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
                style={{
                  ...pageStyle,
                  padding: isSidebar ? 0 : d.padding,
                  fontFamily: customFontFamily,
                  backgroundColor: colors.bgPage,
                  color: colors.textDark
                }}
              >
                {isSidebar ? (
                  /* Layout de Barra Lateral - Página de continuación */
                  <div className={`flex ${isSidebarRight ? 'flex-row-reverse' : 'flex-row'} h-full`}>
                    <div
                      className="w-[33%] p-6 flex flex-col justify-between shrink-0"
                      style={{ backgroundColor: colors.primary + '0D', borderRight: isSidebarRight ? 'none' : `1px solid ${colors.secondary}25`, borderLeft: isSidebarRight ? `1px solid ${colors.secondary}25` : 'none' }}
                    >
                      <div className="flex flex-col gap-6">
                        {isLastCont && (
                          <>
                            {/* Educación */}
                            <div style={standardHighlightStyle('education')} className="flex flex-col gap-2 p-1 rounded">
                              <h3 className={`font-bold tracking-wide uppercase ${f.meta}`} style={{ color: colors.primary }}>
                                Educación
                              </h3>
                              {hasDividers && <div className="h-[1px] w-full" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                              <div className={`${f.meta}`}>
                                <p className="font-bold" style={{ color: colors.primary }}>
                                  {education.degree}
                                </p>
                                <p className="opacity-80 mt-0.5">
                                  {education.institution}
                                </p>
                                <p className="opacity-70 text-[9px] mt-0.5">
                                  {education.status} · {education.period}
                                </p>
                              </div>
                            </div>

                            {/* Certificaciones */}
                            <div style={standardHighlightStyle('certifications')} className="flex flex-col gap-2 p-1 rounded">
                              <h3 className={`font-bold tracking-wide uppercase ${f.meta}`} style={{ color: colors.primary }}>
                                Certificaciones & Idiomas
                              </h3>
                              {hasDividers && <div className="h-[1px] w-full" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                              <div className="flex flex-col gap-1.5">
                                {certifications.map((cert, index) => (
                                  <div key={index} className={`flex items-start gap-1 ${f.meta} opacity-90`}>
                                    <span style={{ color: colors.primary }}>•</span>
                                    <span>{cert}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </>
                        )}
                      </div>

                      <div data-cv-footer className={`flex justify-between items-center border-t pt-2 shrink-0 ${f.meta}`} style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                        <span>{personalInfo.name}</span>
                        <span className="font-bold">Pág. {pageNumber}/{totalPages}</span>
                      </div>
                    </div>

                    {/* Main Column */}
                    <div className="flex-1 p-6 flex flex-col justify-between">
                      <div className={`flex flex-col ${d.sectionGap}`}>
                        {/* Mini header */}
                        <div className={`border-b pb-1.5 flex justify-between items-center font-medium uppercase tracking-wider shrink-0 ${f.meta}`} style={{ borderBottomColor: colors.secondary + '40', color: colors.textDark }}>
                          <span className="font-bold">{personalInfo.name}</span>
                          <span>{personalInfo.title}</span>
                        </div>

                        {/* Experiencia continuación */}
                        {contJobs.length > 0 && (
                          <div style={standardHighlightStyle('experience')} className="p-1 rounded">
                            <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                              Experiencia Laboral (Cont.)
                            </h2>
                            {hasDividers && <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                            <div data-cv-list={listPageIdx} className={`flex flex-col ${d.itemGap}`}>
                              {contJobs.map((job, index) => (
                                <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                                  {(() => {
                                    const { dateRange, duration } = parsePeriod(job.period);
                                    return (
                                      <div className="flex flex-col text-left w-full pb-0.5">
                                        <h3 className={`font-bold leading-snug ${f.roleTitle}`} style={{ color: colors.primary }}>
                                          {job.role}
                                        </h3>
                                        <div className={`font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap ${f.meta}`} style={{ color: colors.textDark }}>
                                          <span>{dateRange}</span>
                                          {duration && (
                                            <span className={`not-italic font-medium opacity-70 ${f.meta}`}>
                                              ({duration})
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })()}
                                  <div className={`font-bold leading-normal mt-0.5 text-left ${f.companyInfo}`} style={{ color: colors.secondary }}>
                                    {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                                  </div>
                                  <div className="mt-1 flex flex-col gap-1 text-left">
                                    {job.bullets.map((bullet, bIndex) => (
                                      <div key={bIndex} className={`flex items-start gap-1.5 ${f.bullets}`} style={{ color: colors.textDark }}>
                                        <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.primary }}>•</span>
                                        <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {isLastCont && (
                        <div data-cv-reserve className="mt-8 avoid-break flex flex-col items-center">
                          <div className="h-[0.5px] w-full mb-2" style={{ backgroundColor: colors.secondary + '40' }}></div>
                          <p className="text-[10px] font-bold leading-normal text-center" style={{ color: colors.primary }}>
                            {personalInfo.name}
                          </p>
                          <p className="text-[8px] leading-normal text-center mt-0.5 opacity-80" style={{ color: colors.textDark }}>
                            {personalInfo.email} &nbsp;·&nbsp; {personalInfo.phone} &nbsp;·&nbsp; {personalInfo.linkedin} &nbsp;·&nbsp; {personalInfo.location}{headerModality ? ` (${headerModality})` : ''}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Layout Columna Única - Página de continuación */
                  <div>
                    {/* Mini-Header */}
                    <div className={`border-b pb-1.5 mb-4 flex justify-between items-center font-medium uppercase tracking-wider shrink-0 ${f.meta}`} style={{ borderBottomColor: hasDividers ? colors.secondary + '40' : 'transparent', color: colors.textDark }}>
                      <span className="font-bold">{personalInfo.name}</span>
                      <span>{personalInfo.title}</span>
                    </div>

                    <div className={`flex flex-col ${d.sectionGap}`}>
                      {contJobs.length > 0 && (
                        <div style={standardHighlightStyle('experience')} className="transition-all duration-500 p-1 rounded">
                          <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                            Experiencia Laboral (Continuación)
                          </h2>
                          {hasDividers && <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                          <div data-cv-list={listPageIdx} className={`flex flex-col ${d.itemGap}`}>
                            {contJobs.map((job, index) => (
                              <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                                {(() => {
                                  const { dateRange, duration } = parsePeriod(job.period);
                                  return (
                                    <div className="flex flex-col text-left w-full pb-0.5">
                                      <h3 className={`font-bold leading-snug ${f.roleTitle}`} style={{ color: colors.primary }}>
                                        {job.role}
                                      </h3>
                                      <div className={`font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap ${f.meta}`} style={{ color: colors.textDark }}>
                                        <span>{dateRange}</span>
                                        {duration && (
                                          <span className={`not-italic font-medium opacity-70 ${f.meta}`}>
                                            ({duration})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })()}
                                <div className="text-[8.5px] font-bold leading-normal mt-0.5 text-left" style={{ color: colors.secondary }}>
                                  {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                                </div>
                                <div className="mt-1 flex flex-col gap-1 text-left">
                                  {job.bullets.map((bullet, bIndex) => (
                                    <div key={bIndex} className={`flex items-start gap-1.5 ${f.bullets}`} style={{ color: colors.textDark }}>
                                      <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.primary }}>•</span>
                                      <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {isLastCont && (
                        <>
                          {/* Formación Académica */}
                          <div style={standardHighlightStyle('education')} className="transition-all duration-500 p-1 rounded">
                            <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                              Educación
                            </h2>
                            {hasDividers && <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                            <div className={`${f.body}`}>
                              <p className="font-bold leading-normal" style={{ color: colors.primary }}>
                                {education.degree}
                              </p>
                              <p className="opacity-80 leading-normal" style={{ color: colors.textDark }}>
                                {education.institution} · {education.status} · {education.period}
                              </p>
                            </div>
                          </div>

                          {/* Certificaciones e Idiomas */}
                          <div style={standardHighlightStyle('certifications')} className="transition-all duration-500 p-1 rounded">
                            <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.primary }}>
                              Certificaciones e Idiomas
                            </h2>
                            {hasDividers && <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary + '40' }}></div>}
                            <div className="flex flex-col gap-1 text-left">
                              {certifications.map((cert, index) => (
                                <div key={index} className={`flex items-start gap-1.5 ${f.body}`} style={{ color: colors.textDark }}>
                                  <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.primary }}>•</span>
                                  <span className="flex-1">{cert}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {isLastCont ? (
                      <div data-cv-footer>
                        {/* Signature / Footer */}
                        <div className="mt-8 avoid-break flex flex-col items-center">
                          <div className="h-[0.5px] w-full mb-2" style={{ backgroundColor: colors.secondary + '40' }}></div>
                          <p className="text-[10px] font-bold leading-normal text-center" style={{ color: colors.primary }}>
                            {personalInfo.name}
                          </p>
                          <p className="text-[8px] leading-normal text-center mt-0.5 opacity-80" style={{ color: colors.textDark }}>
                            {personalInfo.email} &nbsp;·&nbsp; {personalInfo.phone} &nbsp;·&nbsp; {personalInfo.linkedin} &nbsp;·&nbsp; {personalInfo.location}{personalInfo.modality ? ` (${personalInfo.modality})` : ''}
                          </p>
                        </div>

                        <div className={`mt-6 flex justify-between items-center border-t pt-2 shrink-0 ${f.meta}`} style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                          <span>{personalInfo.name}</span>
                          <span className="font-bold">Página {pageNumber} de {totalPages}</span>
                        </div>
                      </div>
                    ) : (
                      <div data-cv-footer className={`mt-6 flex justify-between items-center border-t pt-2 shrink-0 ${f.meta}`} style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                        <span>{personalInfo.name}</span>
                        <span className="font-bold">Página {pageNumber} de {totalPages}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

      </div>
    );
  }

  return (
    <div ref={localRef} id={captureId} className="w-full flex flex-col items-center gap-8 bg-transparent p-4 sm:p-8 overflow-y-auto">

      {/* PÁGINA 1 */}
      <div style={wrapperStyle} className="scale-wrapper">
        <div
          id={`${captureId}-p1`}
          data-cv-page={0}
          className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
          style={{
            ...pageStyle,
            padding: d.padding,
            fontFamily: 'Inter, system-ui, sans-serif',
            backgroundColor: colors.bgPage,
            color: colors.textDark
          }}
        >
          <div>
            {/* HEADER */}
            <div
              style={{ backgroundColor: colors.primary }}
              className={`text-white p-6 rounded-t transition-all duration-500 flex flex-row justify-between items-center gap-4 ${isHighlighted('personalInfo') ? 'ring-4 ring-offset-2' : ''}`}
            >
              <div className="flex-1 flex flex-row items-center gap-4">
                {personalInfo.showPhoto && personalInfo.photo && (
                  <div className="w-16 h-16 rounded-full overflow-hidden border-2 shrink-0 shadow-md" style={{ borderColor: colors.accent + '80' }}>
                    <img
                      src={personalInfo.photo}
                      alt={personalInfo.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                )}
                <div>
                  <h1 className={`font-bold tracking-tight text-white leading-tight ${f.title}`}>
                    {personalInfo.name}
                  </h1>
                  <p className={`font-semibold tracking-wide mt-1 leading-normal uppercase ${f.subtitle}`} style={{ color: colors.accent }}>
                    {personalInfo.title}
                  </p>
                </div>
              </div>

              <div className={`text-slate-300 leading-normal font-normal flex flex-col items-start gap-1 shrink-0 ${f.meta}`}>
                <div className="flex items-center gap-1.5 justify-start text-left">
                  <Mail className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                  <span className="whitespace-nowrap text-slate-200">{personalInfo.email}</span>
                </div>
                <div className="flex items-center gap-1.5 justify-start text-left">
                  <Phone className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                  <span className="whitespace-nowrap text-slate-200">{personalInfo.phone}</span>
                </div>
                <div className="flex items-center gap-1.5 justify-start text-left">
                  <MapPin className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                  <span className="whitespace-nowrap text-slate-200">{personalInfo.location}</span>
                </div>
                {personalInfo.modality && (
                  <div className="flex items-center gap-1.5 justify-start text-left">
                    <Briefcase className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                    <span className="whitespace-nowrap text-slate-200">{personalInfo.modality}</span>
                  </div>
                )}
                {personalInfo.linkedin && (
                  <div className="flex items-center gap-1.5 justify-start text-left">
                    <Linkedin className="w-3 h-3 shrink-0" style={{ color: colors.accent, minWidth: '12px', minHeight: '12px' }} />
                    <span className="whitespace-nowrap text-slate-200">{personalInfo.linkedin}</span>
                  </div>
                )}
              </div>
            </div>

            {/* TAGLINE BAR */}
            <div
              style={{ backgroundColor: colors.secondary }}
              className={`text-white text-center py-1.5 px-3 rounded-b font-bold tracking-normal leading-normal transition-all duration-300 mt-1.5 ${f.subtitle}`}
            >
              {personalInfo.tagline}
            </div>

            <div className={`${d.marginClass} flex flex-col ${d.sectionGap}`}>
              {/* Perfil Profesional */}
              <div style={standardHighlightStyle('profile')} className="transition-all duration-500 p-1.5 rounded">
                <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.secondary }}>
                  Perfil Profesional
                </h2>
                <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary }}></div>
                <p className={`font-normal text-justify ${f.body}`} style={{ color: colors.textDark }}>
                  {profile}
                </p>
              </div>

              {/* Habilidades Técnicas */}
              <div style={standardHighlightStyle('skills')} className="transition-all duration-500 p-1.5 rounded">
                <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.secondary }}>
                  Habilidades Técnicas
                </h2>
                <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary }}></div>
                <div className={`flex flex-col ${d.skillsGap}`}>
                  {skills.map((skill, index) => (
                    <div key={index} className={`flex items-start ${f.body}`}>
                      <div className="w-[3.8cm] shrink-0 font-bold" style={{ color: colors.primary }}>
                        {skill.category}:
                      </div>
                      <div className="flex-1 font-normal" style={{ color: colors.textDark }}>
                        {skill.items}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Experiencia Profesional (Primera Parte) */}
              <div style={standardHighlightStyle('experience')} className="transition-all duration-500 p-1.5 rounded">
                <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.secondary }}>
                  Experiencia Profesional
                </h2>
                <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary }}></div>
                <div data-cv-list={0} className={`flex flex-col ${d.itemGap}`}>
                  {firstPageExperience.map((job, index) => (
                    <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                      {(() => {
                        const { dateRange, duration } = parsePeriod(job.period);
                        return (
                          <div className="flex flex-col text-left w-full pb-0.5">
                            <h3 className={`font-bold leading-snug ${f.roleTitle}`} style={{ color: colors.primary }}>
                              {job.role}
                            </h3>
                            <div className={`font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap ${f.meta}`} style={{ color: colors.textDark }}>
                              <span>{dateRange}</span>
                              {duration && (
                                <span className={`not-italic font-medium opacity-70 ${f.meta}`}>
                                  ({duration})
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                      <div className={`font-bold leading-normal mt-0.5 text-left ${f.companyInfo}`} style={{ color: colors.secondary }}>
                        {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                      </div>
                      <div className="mt-1 flex flex-col gap-1 text-left">
                        {job.bullets.map((bullet, bIndex) => (
                          <div key={bIndex} className={`flex items-start gap-1.5 ${f.bullets}`} style={{ color: colors.textDark }}>
                            <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.secondary }}>•</span>
                            <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div data-cv-footer className={`flex justify-between items-center border-t pt-2 shrink-0 ${f.meta}`} style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
            <span>{personalInfo.name}</span>
            <span className="font-bold">Página 1 de {totalPages}</span>
          </div>
        </div>
      </div>

      {/* PÁGINAS DE CONTINUACIÓN */}
      {renderedContChunks.map((chunk, cIdx) => {
        const pageNumber = cIdx + 2;
        const isLastCont = cIdx === renderedContChunks.length - 1;
        const contJobs = jobsForChunk(chunk);
        const listPageIdx = pageNumber - 1;
        return (
          <div key={pageNumber} style={wrapperStyle} className="scale-wrapper">
            <div
              id={`${captureId}-p${pageNumber}`}
              data-cv-page={listPageIdx}
              className="cv-page-print shadow-xl border border-slate-200 transition-all duration-300 relative flex flex-col justify-between"
              style={{
                ...pageStyle,
                padding: d.padding,
                fontFamily: 'Inter, system-ui, sans-serif',
                backgroundColor: colors.bgPage,
                color: colors.textDark
              }}
            >
              <div>
                {/* Mini-Header */}
                <div className={`border-b pb-1.5 mb-4 flex justify-between items-center font-medium uppercase tracking-wider shrink-0 ${f.meta}`} style={{ borderBottomColor: colors.secondary + '60', color: colors.textDark }}>
                  <span className="font-bold">{personalInfo.name}</span>
                  <span>{personalInfo.title}</span>
                </div>

                <div className={`flex flex-col ${d.sectionGap}`}>
                  {/* Experiencia continuación */}
                  {contJobs.length > 0 && (
                    <div style={standardHighlightStyle('experience')} className="transition-all duration-500 p-1.5 rounded">
                      <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.secondary }}>
                        Experiencia Profesional (Continuación)
                      </h2>
                      <div className="h-[1px] w-full mt-1 mb-2.5" style={{ backgroundColor: colors.secondary }}></div>
                      <div data-cv-list={listPageIdx} className={`flex flex-col ${d.itemGap}`}>
                        {contJobs.map((job, index) => (
                          <div key={index} data-cv-job={experience.indexOf(job)} className="avoid-break flex flex-col">
                            {(() => {
                              const { dateRange, duration } = parsePeriod(job.period);
                              return (
                                <div className="flex flex-col text-left w-full pb-0.5">
                                  <h3 className={`font-bold leading-snug ${f.roleTitle}`} style={{ color: colors.primary }}>
                                    {job.role}
                                  </h3>
                                  <div className={`font-semibold italic opacity-85 mt-0.5 flex items-center gap-1.5 flex-wrap ${f.meta}`} style={{ color: colors.textDark }}>
                                    <span>{dateRange}</span>
                                    {duration && (
                                      <span className={`not-italic font-medium opacity-70 ${f.meta}`}>
                                        ({duration})
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()}
                            <div className={`font-bold leading-normal mt-0.5 text-left ${f.companyInfo}`} style={{ color: colors.secondary }}>
                              {job.company} · <span className="font-normal opacity-70" style={{ color: colors.textDark }}>{getLocationWithModality(job.location, job.modality)}</span>
                            </div>
                            <div className="mt-1 flex flex-col gap-1 text-left">
                              {job.bullets.map((bullet, bIndex) => (
                                <div key={bIndex} className={`flex items-start gap-1.5 ${f.bullets}`} style={{ color: colors.textDark }}>
                                  <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.secondary }}>•</span>
                                  <span className="flex-1" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isLastCont && (
                    <>
                      {/* Formación Académica */}
                      <div style={standardHighlightStyle('education')} className="transition-all duration-500 p-1.5 rounded">
                        <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.secondary }}>
                          Formación Académica
                        </h2>
                        <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary }}></div>
                        <div className={`${f.body}`}>
                          <p className="font-bold leading-normal" style={{ color: colors.primary }}>
                            {education.degree}
                          </p>
                          <p className="opacity-80 leading-normal" style={{ color: colors.textDark }}>
                            {education.institution} · {education.status} · {education.period}
                          </p>
                        </div>
                      </div>

                      {/* Certificaciones e Idiomas */}
                      <div style={standardHighlightStyle('certifications')} className="transition-all duration-500 p-1.5 rounded">
                        <h2 className={`font-bold tracking-wide uppercase leading-normal ${f.sectionTitle}`} style={{ color: colors.secondary }}>
                          Certificaciones e Idiomas
                        </h2>
                        <div className="h-[1px] w-full mt-1 mb-2" style={{ backgroundColor: colors.secondary }}></div>
                        <div className="flex flex-col gap-1 text-left">
                          {certifications.map((cert, index) => (
                            <div key={index} className={`flex items-start gap-1.5 ${f.body}`} style={{ color: colors.textDark }}>
                              <span className={`leading-none shrink-0 mt-0.5 ${f.bulletMarker}`} style={{ color: colors.secondary }}>•</span>
                              <span className="flex-1">{cert}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div data-cv-footer>
                {isLastCont && (
                  <div className="mt-8 avoid-break flex flex-col items-center">
                    <div className="h-[0.5px] w-full mb-2" style={{ backgroundColor: colors.secondary + '4D' }}></div>
                    <p className="text-[10px] font-bold leading-normal text-center" style={{ color: colors.primary }}>
                      {personalInfo.name}
                    </p>
                    <p className="text-[8.5px] font-bold leading-normal text-center mt-0.5 uppercase" style={{ color: colors.secondary }}>
                      {personalInfo.title}
                    </p>
                    <p className="text-[8px] leading-normal text-center mt-0.5 opacity-80" style={{ color: colors.textDark }}>
                      {personalInfo.email} &nbsp;·&nbsp; {personalInfo.phone} &nbsp;·&nbsp; {personalInfo.linkedin} &nbsp;·&nbsp; {personalInfo.location}{personalInfo.modality ? ` (${personalInfo.modality})` : ''}
                    </p>
                  </div>
                )}

                <div className={`mt-6 flex justify-between items-center border-t pt-2 shrink-0 ${f.meta}`} style={{ borderTopColor: colors.secondary + '20', color: colors.secondary + '80' }}>
                  <span>{personalInfo.name}</span>
                  <span className="font-bold">Página {pageNumber} de {totalPages}</span>
                </div>
              </div>
            </div>
          </div>
        );
      })}

    </div>
  );
});

CvPreview.displayName = 'CvPreview';
