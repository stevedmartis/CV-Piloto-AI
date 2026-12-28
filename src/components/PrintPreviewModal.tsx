import React, { useState, useEffect } from 'react';
import {
  Printer,
  Download,
  ExternalLink,
  X,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  FileText,
  Info,
  ChevronRight
} from 'lucide-react';
import { CVData, ThemeColors } from '../types';
import { CvPreview } from './CvPreview';

interface PrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  cvData: CVData;
  templateType: 'esteban' | 'ejecutivo' | 'minimalista' | 'custom' | 'fotografico';
  themeColors?: ThemeColors;
  experiencesOnFirstPage?: number;
  fontScale?: 'small' | 'normal' | 'large';
  spacingDensity?: 'compact' | 'normal' | 'relaxed';
  docTitle: string;
  onPrint: () => void;
  onDownloadPdf: () => void;
  onOpenNewTab: () => void;
  isGeneratingPdf?: boolean;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  isOpen,
  onClose,
  cvData,
  templateType,
  themeColors,
  experiencesOnFirstPage = 2,
  fontScale = 'normal',
  spacingDensity = 'normal',
  docTitle,
  onPrint,
  onDownloadPdf,
  onOpenNewTab,
  isGeneratingPdf = false,
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(0.85);
  const [activeTab, setActiveTab] = useState<'all' | 'p1' | 'p2'>('all');
  const [isDesktopPreview, setIsDesktopPreview] = useState<boolean>(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
  );

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Only apply manual zoom on desktop; on mobile/tablet the preview auto-fits the viewport width
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = () => setIsDesktopPreview(mq.matches);
    handleChange();
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  if (!isOpen) return null;

  const handleZoomIn = () => setZoomLevel(prev => Math.min(1.4, prev + 0.1));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(0.5, prev - 0.1));
  const handleResetZoom = () => setZoomLevel(0.85);

  // Filtro de páginas por CSS con !important para vencer el display:flex inline
  // que CvPreview aplica a cada .scale-wrapper.
  const pageFilterClass = activeTab === 'p1' ? 'page-filter-p1' : activeTab === 'p2' ? 'page-filter-p2' : '';

  return (
    <div
      id="print-preview-modal"
      className="fixed inset-0 z-[100] flex flex-col bg-zinc-950/95 backdrop-blur-md animate-in fade-in duration-200"
    >
      {/* ─── MODAL HEADER ─── */}
      <header className="px-3 sm:px-6 py-2.5 sm:py-0 sm:h-16 bg-zinc-900/90 border-b border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 shrink-0 shadow-lg z-20">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 w-full sm:w-auto">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-md shadow-sky-500/20 shrink-0">
            <Printer className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                <span className="sm:hidden">Vista Previa PDF</span>
                <span className="hidden sm:inline">Vista Previa de Impresión &amp; Guardado PDF</span>
              </h2>
              <span className="hidden md:inline-flex shrink-0 text-[10px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20 px-2 py-0.5 rounded-full uppercase">
                1 página = 1 hoja · sin cortes
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-400 truncate flex items-center gap-1.5" title={docTitle}>
              <FileText className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <span className="text-zinc-200 font-medium truncate">{docTitle}</span>
            </p>
          </div>
          {/* Close Modal (mobile, stays on the title row) */}
          <button
            onClick={onClose}
            className="sm:hidden p-2 -mr-1 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition shrink-0"
            title="Cerrar vista previa"
            aria-label="Cerrar vista previa"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 w-full sm:w-auto shrink-0">
          {/* Zoom controls (desktop) */}
          <div className="hidden lg:flex items-center bg-zinc-800/80 border border-zinc-700/80 rounded-xl p-1 text-zinc-300">
            <button
              onClick={handleZoomOut}
              className="p-1.5 hover:text-white hover:bg-zinc-700 rounded-lg transition"
              title="Reducir Zoom"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={handleResetZoom}
              className="px-2 text-xs font-semibold hover:text-white transition"
              title="Ajustar Zoom"
            >
              {Math.round(zoomLevel * 100)}%
            </button>
            <button
              onClick={handleZoomIn}
              className="p-1.5 hover:text-white hover:bg-zinc-700 rounded-lg transition"
              title="Aumentar Zoom"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Page filter (All / P1 / P2) */}
          <div className="hidden sm:flex bg-zinc-800/80 border border-zinc-700/80 rounded-xl p-1 text-xs">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                activeTab === 'all' ? 'bg-zinc-700 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Todas
            </button>
            <button
              onClick={() => setActiveTab('p1')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                activeTab === 'p1' ? 'bg-zinc-700 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Pág. 1
            </button>
            <button
              onClick={() => setActiveTab('p2')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                activeTab === 'p2' ? 'bg-zinc-700 text-white shadow' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Pág. 2+
            </button>
          </div>

          {/* Direct PDF Download Button: único botón en móvil; secundario en escritorio */}
          <button
            onClick={onDownloadPdf}
            disabled={isGeneratingPdf}
            className={`${isDesktopPreview ? 'flex-none' : 'hidden'} flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-zinc-200 bg-zinc-800 hover:bg-zinc-700 hover:text-white border border-zinc-700 rounded-xl transition shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap`}
            title="Descargar archivo PDF directo"
          >
            <Download className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{isGeneratingPdf ? 'Generando...' : 'Descargar PDF'}</span>
          </button>

          {/* Botón principal: en móvil descarga directa sin diálogo de impresión (evita páginas blancas); en escritorio vectorial */}
          <button
            onClick={isDesktopPreview ? onOpenNewTab : onDownloadPdf}
            disabled={isGeneratingPdf}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 disabled:opacity-50 rounded-xl transition shadow-lg shadow-sky-500/20 cursor-pointer whitespace-nowrap"
            title={isDesktopPreview ? 'Abrir cuadro de diálogo del navegador para Guardar como PDF vectorial' : 'Descargar PDF directo con el diseño exacto de la app'}
          >
            {isDesktopPreview ? <Printer className="w-4 h-4 shrink-0" /> : <Download className="w-4 h-4 shrink-0" />}
            <span>{isGeneratingPdf ? 'Generando PDF...' : (isDesktopPreview ? 'Guardar como PDF' : 'Descargar PDF')}</span>
          </button>

          {/* Standalone Tab Button */}
          <button
            onClick={onOpenNewTab}
            className="hidden xl:flex items-center gap-1.5 p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 border border-zinc-800 rounded-xl transition"
            title="Abrir en pestaña independiente del navegador"
          >
            <ExternalLink className="w-4 h-4" />
          </button>

          {/* Close Modal (desktop) */}
          <button
            onClick={onClose}
            className="hidden sm:flex p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition ml-1"
            title="Cerrar vista previa (Esc)"
            aria-label="Cerrar vista previa"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* ─── INFO BANNER / PRINT ADVICE ─── */}
      <div className="bg-sky-950/40 border-b border-sky-800/30 px-3 sm:px-4 py-2 flex items-center justify-between gap-3 text-[11px] sm:text-xs text-sky-300">
        <div className="flex items-center gap-2 min-w-0">
          <Info className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="leading-snug sm:hidden">
            Se descarga el PDF directo con el diseño exacto de la app: <strong className="text-white">sin páginas blancas ni cortes</strong>.
          </span>
          <span className="hidden sm:inline truncate">
            <strong className="text-white">Para un guardado perfecto:</strong> Activa <strong>"Gráficos en segundo plano"</strong>. Con <strong>Márgenes: "Ninguno"</strong> aprovechas toda la hoja (en iOS cada página ya está adaptada para no partirse aunque el sistema ponga márgenes).
          </span>
        </div>
        <div className="hidden md:flex items-center gap-3 shrink-0 text-[11px] font-medium text-sky-400">
          <span className="flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> {isDesktopPreview ? 'Texto 100% Vectorial / ATS' : 'Diseño 1:1 con la app'}
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Márgenes exactos a 0mm
          </span>
        </div>
      </div>

      {/* ─── MAIN PREVIEW BODY ─── */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-8 flex flex-col items-center gap-8 relative">
        {activeTab !== 'all' && (
          <style>{`
            #print-preview-modal .page-filter-p1 .scale-wrapper:nth-of-type(n+2) { display: none !important; }
            #print-preview-modal .page-filter-p2 .scale-wrapper:first-of-type { display: none !important; }
          `}</style>
        )}
        <div
          className={`w-full flex flex-col items-center gap-10 origin-top ${isDesktopPreview ? 'transition-transform duration-200' : ''} ${pageFilterClass}`}
          style={isDesktopPreview ? { transform: `scale(${zoomLevel})` } : undefined}
        >
          <CvPreview
            cvData={cvData}
            highlightSection={null}
            captureId="print-modal-preview"
            templateType={templateType}
            themeColors={themeColors}
            experiencesOnFirstPage={experiencesOnFirstPage}
            fontScale={fontScale}
            spacingDensity={spacingDensity}
          />
        </div>
      </div>

      {/* ─── FOOTER BAR WITH FILE INFO ─── */}
      <footer className="h-11 sm:h-12 px-3 sm:px-6 bg-zinc-900/80 border-t border-zinc-800 flex items-center justify-between gap-3 text-[11px] sm:text-xs text-zinc-400 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-zinc-500 shrink-0">Documento:</span>
          <span className="font-semibold text-zinc-200 truncate">{docTitle}.pdf</span>
        </div>

        <button
          onClick={onOpenNewTab}
          className="hidden sm:flex items-center gap-1 text-sky-400 hover:text-sky-300 font-semibold cursor-pointer shrink-0"
        >
          <span>Abrir Diálogo Navegador (Pestaña)</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </footer>
    </div>
  );
};
