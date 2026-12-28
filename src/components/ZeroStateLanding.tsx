import React from 'react';
import {
  Upload, Sparkles, FileText, LayoutTemplate, ArrowRight,
  CheckCircle2, Plus, Play
} from 'lucide-react';

interface ZeroStateLandingProps {
  onOpenImportModal: () => void;
  onCreateDemo: () => void;
}

export const ZeroStateLanding: React.FC<ZeroStateLandingProps> = ({
  onOpenImportModal,
  onCreateDemo
}) => {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col items-center justify-center font-sans relative selection:bg-sky-500 selection:text-white p-4 sm:p-6 overflow-hidden">
      {/* Premium glowing radial background effects */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-4xl h-96 bg-gradient-to-br from-sky-600/10 via-purple-600/5 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-sky-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Main Single Card Content */}
      <main className="max-w-xl w-full bg-zinc-950/80 border border-zinc-800/80 backdrop-blur-xl rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-2xl relative z-10 hover:border-zinc-700/80 transition-all duration-500">

        {/* Glowing top line */}
        <div className="absolute top-0 left-10 right-10 h-[1px] bg-gradient-to-r from-transparent via-[#38BDF8]/40 to-transparent" />

        {/* Logo and Tagline Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-[11px] font-semibold tracking-wide mb-4 shadow-sm animate-pulse">
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>Creador y Optimizador de CVs con IA</span>
          </div>

          <div className="flex justify-center items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-gradient-to-br from-sky-500 to-sky-700 rounded-2xl flex items-center justify-center font-black text-white italic shadow-lg shadow-sky-500/20 text-sm">
              CV
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              CVpiloto
            </h1>
          </div>
        </div>

        {/* Explanatory Steps Box */}
        <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-4 sm:p-5 space-y-3.5 mb-6">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider mb-5 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
            ¿Cómo funciona?
          </h2>

          <div className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-400 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
              1
            </div>
            <div>
              <p className="text-xs text-zinc-200 font-semibold leading-none">Carga tu currículum o perfil</p>
              <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                Sube tu currículum en PDF, LinkedIn o JSON. Extraemos tus datos reales de forma 100% privada.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-md bg-[#38BDF8]/10 border border-[#38BDF8]/25 text-[#38BDF8] flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
              2
            </div>
            <div>
              <p className="text-xs text-zinc-200 font-semibold leading-none">Elige tu modo de edición</p>
              <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                Edita conservando tu diseño original o transfiérelo automáticamente a nuestras plantillas ATS premium.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-md bg-purple-500/10 border border-purple-500/25 text-purple-400 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
              3
            </div>
            <div>
              <p className="text-xs text-zinc-200 font-semibold leading-none">Alinea con ofertas y exporta</p>
              <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                Usa el Asistente IA para optimizar palabras clave o preparar entrevistas, y exporta en PDF listo para imprimir.
              </p>
            </div>
          </div>
        </div>

        {/* Primary Action Button (Subir Currículum) */}
        <button
          onClick={onOpenImportModal}
          className="group w-full py-4 bg-[#0284C7] hover:bg-sky-600 border border-sky-400/20 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2.5 shadow-lg shadow-sky-500/10 hover:shadow-sky-500/20 transition-all duration-350 cursor-pointer mb-5"
          id="btn-upload-cv-start"
        >
          <Upload className="w-4 h-4 text-sky-100 group-hover:scale-110 transition-transform" />
          <span className="text-sm">Comenzar / Subir Currículum</span>
          <ArrowRight className="w-4 h-4 text-sky-200 group-hover:translate-x-1 transition-transform" />
        </button>

        {/* Secondary Alternative Pathways */}
        <div className="pt-4 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3.5">
          <span className="text-[11px] text-zinc-500 font-medium">Otras formas de iniciar:</span>

          <div className="flex items-center gap-3">
            <button
              onClick={onCreateDemo}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 hover:text-sky-200 border border-sky-500/20 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-sky-400" />
              <span>Ver perfil demo</span>
            </button>
          </div>
        </div>

      </main>

      {/* Subtle Footer */}
      <footer className="mt-8 text-center text-[10px] text-zinc-600 max-w-xs leading-relaxed pointer-events-none">
        <p>CVpiloto — Tus datos se procesan localmente y con total privacidad de forma segura.</p>
      </footer>
    </div>
  );
};
