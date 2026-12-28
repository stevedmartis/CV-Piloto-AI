import React, { useState, useRef } from 'react';
import {
  Upload,
  Linkedin,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Layers,
  Edit3,
  MessageSquare,
  FileJson,
  FileCode,
  X,
  Loader2,
  HelpCircle,
  LayoutTemplate,
  Check,
  RotateCcw,
  Plus,
  ChevronRight,
  ArrowLeft,
  Briefcase,
  Info,
  ShieldCheck,
  Target,
  ListChecks
} from 'lucide-react';
import { CVData } from '../types';
import { DEFAULT_CV } from '../defaultCv';
import { EMPTY_CV_DATA, ensureCvDataDefaults } from '../utils/cvHelper';

export type ImportDestinationMode = 'create_version' | 'save_master' | 'apply_current' | 'edit_manual' | 'open_assistant';

// ---------- Progreso real del parseo de CV (calibrado con tiempos medidos) ----------
// Guardamos cuánto tarda un intento de Gemini que SÍ tiene éxito (medido en el
// navegador). Así la curva del % usa el tiempo real de este usuario/dispositivo
// en vez de un valor fijo. Si aún no hay historial se usa 30 s (medido: 22-33 s).
const PARSE_ATTEMPT_TIMES_KEY = 'cv_pilot_parse_attempt_ms_v1';
const DEFAULT_PARSE_ATTEMPT_MS = 30000;

function getExpectedParseAttemptMs(): number {
  try {
    const raw = localStorage.getItem(PARSE_ATTEMPT_TIMES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    const vals = Array.isArray(arr) ? arr.filter((n): n is number => typeof n === 'number' && n >= 8000 && n <= 150000) : [];
    if (vals.length) {
      const sorted = [...vals].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      return Math.min(90000, Math.max(12000, median));
    }
  } catch { /* localStorage no disponible */ }
  return DEFAULT_PARSE_ATTEMPT_MS;
}

function recordParseAttemptMs(ms: number) {
  try {
    if (ms < 8000 || ms > 150000) return;
    const raw = localStorage.getItem(PARSE_ATTEMPT_TIMES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    const vals = Array.isArray(arr) ? arr.filter((n): n is number => typeof n === 'number') : [];
    vals.push(Math.round(ms));
    localStorage.setItem(PARSE_ATTEMPT_TIMES_KEY, JSON.stringify(vals.slice(-8)));
  } catch { /* noop */ }
}

// Curva ease-out: avanza rápido al principio y desacelera hasta `target` en t=E.
// Si el intento se alarga más allá de E, sigue avanzando muy despacio hacia `late`
// (nunca se queda congelado). `floor` son hitos reales informados por el servidor.
function attemptProgress(elapsedMs: number, base: number, target: number, late: number, expectedMs: number): number {
  const E = Math.max(5000, expectedMs);
  if (elapsedMs <= E) {
    const k = 2.0;
    const norm = (1 - Math.exp(-k * (elapsedMs / E))) / (1 - Math.exp(-k));
    return base + (target - base) * norm;
  }
  const extra = elapsedMs - E;
  const lateTau = E * 0.8;
  return target + (late - target) * (1 - Math.exp(-extra / lateTau));
}

interface ProfileImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProfileImported: (
    cvData: CVData,
    mode: ImportDestinationMode,
    summary?: any,
    targetTemplate?: 'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom',
    originalData?: CVData | null
  ) => void;
  currentMasterProfile?: CVData | null;
  onClearMasterProfile?: () => void;
  onRestoreSampleProfile?: () => void;
  isInsideActiveCv?: boolean;
  activeCvName?: string;
  initialPathway?: 'choose' | 'upload_as_is' | 'upload_and_transform' | 'json' | 'scratch';
}

export const ProfileImportModal: React.FC<ProfileImportModalProps> = ({
  isOpen,
  onClose,
  onProfileImported,
  currentMasterProfile,
  onClearMasterProfile,
  onRestoreSampleProfile,
  isInsideActiveCv = false,
  activeCvName,
  initialPathway = 'choose'
}) => {
  // Main Pathway State: 'choose' | 'upload_as_is' | 'upload_and_transform' | 'json' | 'scratch'
  const [activePathway, setActivePathway] = useState<'choose' | 'upload_as_is' | 'upload_and_transform' | 'json' | 'scratch'>(initialPathway);
  const [targetTemplate, setTargetTemplate] = useState<'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom'>('esteban');
  const [showTemplateSelection, setShowTemplateSelection] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [processingHint, setProcessingHint] = useState<string>('');
  const [elapsedSecs, setElapsedSecs] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // PDF state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  // Motor de progreso activo (para detener su temporizador al cerrar/cancelar).
  const engineRef = useRef<{ stop: () => void } | null>(null);

  React.useEffect(() => () => { engineRef.current?.stop?.(); }, []);

  // Result state
  const [extractedData, setExtractedData] = useState<CVData | null>(null);
  const [tempExtractedData, setTempExtractedData] = useState<CVData | null>(null);
  const [tempOriginalData, setTempOriginalData] = useState<CVData | null>(null);
  const [extractionSummary, setExtractionSummary] = useState<any>(null);
  const [showAtsInfo, setShowAtsInfo] = useState(false);

  const globalCandidateName = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_name') : null;
  const globalCandidateEmail = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_email') : null;
  const globalCandidateLocation = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_location') : null;
  const globalCandidatePhone = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_phone') : null;

  const candidateDisplayName = tempExtractedData?.personalInfo?.name || extractionSummary?.candidateName || globalCandidateName || currentMasterProfile?.personalInfo?.name || 'Tu Nombre';
  const candidateDisplayTitle = tempExtractedData?.personalInfo?.title || currentMasterProfile?.personalInfo?.title || 'Profesional';
  const candidateDisplayEmail = tempExtractedData?.personalInfo?.email || globalCandidateEmail || currentMasterProfile?.personalInfo?.email || 'correo@mail.com';
  const candidateDisplayPhone = tempExtractedData?.personalInfo?.phone || globalCandidatePhone || currentMasterProfile?.personalInfo?.phone || 'Teléfono';
  const candidateDisplayLocation = tempExtractedData?.personalInfo?.location || globalCandidateLocation || currentMasterProfile?.personalInfo?.location || 'Ciudad';
  const candidateDisplayTagline = tempExtractedData?.personalInfo?.tagline || currentMasterProfile?.personalInfo?.tagline || 'Especialista';

  React.useEffect(() => {
    if (isOpen) {
      setActivePathway(initialPathway || 'choose');
      setErrorMsg(null);
      setExtractedData(null);
      setIsProcessing(false);
      setUploadProgress(0);
      setProcessingStatus('');
      setProcessingHint('');
      setElapsedSecs(0);
      setShowTemplateSelection(false);
      setShowAtsInfo(false);

      // Check if there is a saved draft from previous silent parsing
      const savedDraft = localStorage.getItem('cv_pilot_draft_extracted');
      if (savedDraft) {
        try {
          const parsedDraft = JSON.parse(savedDraft);
          if (parsedDraft && parsedDraft.cvData) {
            setTempExtractedData(ensureCvDataDefaults(parsedDraft.cvData));
            setTempOriginalData(parsedDraft.originalData ? ensureCvDataDefaults(parsedDraft.originalData) : null);
          } else {
            setTempExtractedData(ensureCvDataDefaults(parsedDraft));
            setTempOriginalData(null);
          }
        } catch {
          setTempExtractedData(null);
          setTempOriginalData(null);
        }
      }
    }
  }, [isOpen, initialPathway]);

  const parsePdfSilently = async (file: File) => {
    setIsParsingPdf(true);
    try {
      const base64 = await fileToBase64(file);
      const response = await fetch('/api/parse-cv-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pdfBase64: base64 })
      });
      if (!response.ok) return;
      const data = await response.json();
      if (!data.cvData) return;

      const sanitizedCv = ensureCvDataDefaults(data.cvData);
      const originalSanitized = data.originalData ? ensureCvDataDefaults(data.originalData) : null;
      setTempExtractedData(sanitizedCv);
      setTempOriginalData(originalSanitized);
      localStorage.setItem('cv_pilot_draft_extracted', JSON.stringify({ cvData: sanitizedCv, originalData: originalSanitized }));
      const summary = data.extractionSummary || {
        candidateName: sanitizedCv.personalInfo?.name || 'Currículum',
        totalExperiences: sanitizedCv.experience?.length || 0,
        skillsCategories: sanitizedCv.skills?.length || 0,
        summaryNote: 'CV listo para adaptar a tu plantilla elegida.'
      };
      setExtractionSummary(summary);
    } catch (err) {
      console.warn('Error en parseo silencioso de PDF:', err);
    } finally {
      setIsParsingPdf(false);
    }
  };

  // Reset state when selectedFile changes
  React.useEffect(() => {
    if (selectedFile) {
      setShowTemplateSelection(false);
      setTempExtractedData(null);
      setTempOriginalData(null);
      setExtractionSummary(null);
      localStorage.removeItem('cv_pilot_draft_extracted');
    } else {
      setTempExtractedData(null);
      setTempOriginalData(null);
      setExtractionSummary(null);
      setUploadProgress(0);
      setProcessingStatus('');
      setProcessingHint('');
      setElapsedSecs(0);
    }
  }, [selectedFile]);

  if (!isOpen) return null;

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        setSelectedFile(file);
        setErrorMsg(null);
      } else if (file.name.endsWith('.json') || file.type === 'application/json') {
        handleJsonFile(file);
      } else {
        setErrorMsg('Por favor selecciona un archivo PDF (.pdf) o JSON (.json).');
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        setSelectedFile(file);
        setErrorMsg(null);
      } else {
        setErrorMsg('Por favor selecciona un archivo en formato PDF (.pdf).');
      }
    }
  };

  const handleJsonFile = (file: File) => {
    setIsProcessing(true);
    setUploadProgress(15);
    setProcessingStatus('Leyendo archivo JSON…');
    setProcessingHint('Validando el archivo importado');
    setElapsedSecs(0);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        let cvDataToImport: CVData | null = null;

        if (parsed.data && parsed.personalInfo === undefined) {
          cvDataToImport = parsed.data;
        } else if (parsed.personalInfo && parsed.experience) {
          cvDataToImport = parsed;
        }

        if (!cvDataToImport) {
          setIsProcessing(false);
          setUploadProgress(0);
          setProcessingStatus('');
          setProcessingHint('');
          setErrorMsg('El archivo JSON no contiene una estructura válida de currículum.');
          return;
        }

        const globalPhoto = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_photo') : null;
        const globalShowPhoto = typeof window !== 'undefined' ? (localStorage.getItem('cv_expert_global_show_photo') !== 'false') : false;

        const sanitized = ensureCvDataDefaults(cvDataToImport);
        if (!sanitized.personalInfo.photo && globalPhoto) {
          sanitized.personalInfo.photo = globalPhoto;
          sanitized.personalInfo.showPhoto = globalShowPhoto;
        }
        setUploadProgress(70);
        setProcessingStatus('Validando el currículum…');
        setProcessingHint('Comprobando experiencia, habilidades y formación');

        setTimeout(() => {
          setUploadProgress(100);
          setProcessingStatus('¡Listo! Abriendo tu CV…');
          setProcessingHint('');

          setTimeout(() => {
            const summary = {
              candidateName: sanitized.personalInfo?.name || file.name,
              totalExperiences: sanitized.experience?.length || 0,
              skillsCategories: sanitized.skills?.length || 0,
              summaryNote: `Importado directamente desde JSON (${file.name})`
            };
            setIsProcessing(false);
            setUploadProgress(0);
            setProcessingStatus('');
            setProcessingHint('');
            onProfileImported(sanitized, 'edit_manual', summary, 'custom');
            onClose();
          }, 350);
        }, 300);

      } catch (err: any) {
        setIsProcessing(false);
        setUploadProgress(0);
        setProcessingStatus('');
        setProcessingHint('');
        setErrorMsg('Error al leer el archivo JSON: ' + (err.message || 'formato inválido'));
      }
    };
    reader.readAsText(file);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result);
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    });
  };

  const handleExtractFromPdfBg = async (file: File) => {
    const desiredMode = activePathway === 'upload_as_is' ? 'as_is' : 'transform';

    // If silent background parsing has ALREADY finished, immediately import and close!
    if (tempExtractedData) {
      setIsProcessing(true);
      setUploadProgress(100);
      setProcessingStatus('¡Listo! Abriendo tu CV…');
      setProcessingHint('');
      setElapsedSecs(0);
      setTimeout(() => {
        setIsProcessing(false);
        setUploadProgress(0);
        setProcessingStatus('');
        setProcessingHint('');
        onProfileImported(
          tempExtractedData,
          desiredMode === 'as_is' ? 'edit_manual' : 'save_master',
          extractionSummary || { candidateName: tempExtractedData.personalInfo?.name || 'CV' },
          desiredMode === 'as_is' ? 'custom' : targetTemplate,
          desiredMode === 'as_is' ? null : tempOriginalData
        );
        onClose();
      }, 300);
      return;
    }

    setIsProcessing(true);
    setErrorMsg(null);
    setUploadProgress(4);
    setProcessingStatus('Leyendo tu PDF…');
    setProcessingHint('Preparando tu documento');
    setElapsedSecs(0);

    // ------------------------- Motor de progreso -------------------------
    // El servidor manda eventos reales por NDJSON. El % es una curva suave y
    // honesta: avanza por tiempo hasta ~85-90 % mientras la IA trabaja y solo
    // sube a 95 % / 100 % cuando el servidor confirma hitos reales. Un
    // reintento/cambio de modelo NO reinicia la barra ni muestra "intento N".
    const startedAt = Date.now();
    const expectedMs = getExpectedParseAttemptMs();
    let phase: 'reading' | 'ai' | 'post' = 'reading';
    let aiStartedAt = startedAt;
    let aiBase = 8;
    const aiTarget = 85;
    const aiLate = 90;
    let lastAttemptStartedAt = startedAt;

    const engine = {
      floor: 4,
      lastShown: 4,
      finished: false,
      label: 'Leyendo tu PDF…',
      hint: 'Preparando tu documento',
      slowHintShown: false,
      timer: null as number | null,
      stop: () => {
        if (engine.timer !== null) {
          clearInterval(engine.timer);
          engine.timer = null;
        }
        if (engineRef.current === engine) engineRef.current = null;
      },
    };
    engineRef.current = engine;

    const tick = () => {
      const now = Date.now();
      const elapsed = now - startedAt;
      let val = Math.max(engine.lastShown, engine.floor);
      if (phase === 'ai' && !engine.finished) {
        val = Math.max(
          val,
          attemptProgress(now - aiStartedAt, aiBase, aiTarget, aiLate, expectedMs)
        );
      }
      if (engine.finished) {
        val = 100;
      } else {
        // Nunca mostramos 98/99 % mientras seguimos esperando al servidor.
        val = Math.min(96, val);
      }
      const shown = Math.min(100, Math.max(engine.lastShown, Math.floor(val)));
      if (shown !== engine.lastShown) {
        engine.lastShown = shown;
        setUploadProgress(shown);
      }
      let hint = engine.hint;
      if (
        !engine.finished &&
        phase === 'ai' &&
        !engine.slowHintShown &&
        elapsed > Math.max(expectedMs * 1.6, 50000)
      ) {
        engine.slowHintShown = true;
        hint = 'El análisis está tardando un poco más de lo habitual…';
      }
      setProcessingStatus((prev) => (prev === engine.label ? prev : engine.label));
      setProcessingHint((prev) => (prev === hint ? prev : hint));
      const secs = Math.floor(elapsed / 1000);
      setElapsedSecs((prev) => (prev === secs ? prev : secs));
    };
    tick();
    engine.timer = window.setInterval(tick, 250);

    const handleEvent = (ev: any) => {
      if (!ev || typeof ev !== 'object') return;
      const now = Date.now();
      if (ev.type === 'stage') {
        if (ev.stage === 'received') {
          engine.label = 'PDF recibido';
          engine.hint = 'Preparando el análisis con IA…';
          engine.floor = Math.max(engine.floor, 6);
        } else if (ev.stage === 'preparing_prompt') {
          engine.label = 'Preparando el análisis con IA…';
          engine.hint = 'Configurando la extracción de tu perfil';
          engine.floor = Math.max(engine.floor, 8);
        } else if (ev.stage === 'postprocess') {
          phase = 'post';
          engine.label = 'Ordenando tu CV…';
          engine.hint = 'Validando la información extraída';
          engine.floor = Math.max(engine.floor, 95);
        }
        tick();
        return;
      }
      if (ev.type === 'model_attempt') {
        if (phase !== 'ai') {
          phase = 'ai';
          aiStartedAt = now;
          lastAttemptStartedAt = now;
          aiBase = Math.max(engine.lastShown, engine.floor, 8);
          engine.label = 'Analizando tu CV con IA…';
          engine.hint = 'Extrayendo experiencia y habilidades…';
        } else {
          // Cambio a un modelo de respaldo: misma barra y mensaje tranquilo,
          // sin exponer "intento 2" ni nombres de modelo al usuario.
          engine.hint = 'Ajustando el análisis para mayor precisión…';
        }
        tick();
        return;
      }
      if (ev.type === 'model_failed') {
        // Un fallo intermedio (timeout/503/cuota) no rompe la barra: el servidor
        // ya está pasando al siguiente modelo.
        engine.hint = 'Ajustando el análisis para mayor precisión…';
        tick();
        return;
      }
      if (ev.type === 'model_success') {
        phase = 'post';
        engine.floor = Math.max(engine.floor, 95);
        engine.label = 'Ordenando tu CV…';
        engine.hint = 'Validando la información extraída';
        tick();
      }
    };

    try {
      const base64 = await fileToBase64(file);

      const response = await fetch('/api/parse-cv-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pdfBase64: base64, stream: true }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `Error ${response.status} al procesar el documento.`);
      }

      let receivedData: any = null;
      let streamError = '';
      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('ndjson') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const handleLine = (line: string) => {
          const trimmed = line.trim();
          if (!trimmed) return;
          let ev: any;
          try { ev = JSON.parse(trimmed); } catch { return; }
          if (ev.type === 'result') {
            receivedData = ev.data;
            return;
          }
          if (ev.type === 'error') {
            streamError = ev.error || 'Error al procesar el documento.';
            return;
          }
          handleEvent(ev);
        };
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buffer.indexOf('\n')) >= 0) {
            handleLine(buffer.slice(0, nl));
            buffer = buffer.slice(nl + 1);
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) handleLine(buffer);
        if (streamError) throw new Error(streamError);
      } else {
        // Compatibilidad: respuesta JSON clásica (sin streaming).
        const data = await response.json();
        if (!data || (!data.cvData && data.error)) {
          throw new Error(data?.error || 'No se pudo estructurar la información del CV.');
        }
        receivedData = data;
      }

      if (!receivedData || !receivedData.cvData) {
        throw new Error('La conexión se cortó antes de terminar el análisis. Intenta de nuevo.');
      }

      // Calibración: el intento que terminó bien fija la duración esperada futura.
      recordParseAttemptMs(Date.now() - lastAttemptStartedAt);

      // 100%: animación de cierre y entrega del CV.
      engine.finished = true;
      engine.floor = 100;
      engine.label = '¡Listo! Abriendo tu CV…';
      engine.hint = '';
      engine.stop();
      setUploadProgress(100);
      setProcessingStatus('¡Listo! Abriendo tu CV…');
      setProcessingHint('');
      await new Promise((resolve) => setTimeout(resolve, 600));

      const globalPhoto = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_photo') : null;
      const globalShowPhoto = typeof window !== 'undefined' ? (localStorage.getItem('cv_expert_global_show_photo') !== 'false') : false;

      const sanitizedCv = ensureCvDataDefaults(receivedData.cvData);
      if (!sanitizedCv.personalInfo.photo && globalPhoto) {
        sanitizedCv.personalInfo.photo = globalPhoto;
        sanitizedCv.personalInfo.showPhoto = globalShowPhoto;
      }
      const sanitizedOriginal = receivedData.originalData
        ? ensureCvDataDefaults(receivedData.originalData)
        : null;
      setTempOriginalData(sanitizedOriginal);
      const summary = receivedData.extractionSummary || {
        candidateName: sanitizedCv.personalInfo?.name || 'Currículum',
        totalExperiences: sanitizedCv.experience?.length || 0,
        skillsCategories: sanitizedCv.skills?.length || 0,
        summaryNote: 'CV listo y optimizado.'
      };

      setIsProcessing(false);
      setUploadProgress(0);
      setProcessingStatus('');
      setProcessingHint('');
      setElapsedSecs(0);

      if (activePathway === 'upload_and_transform') {
        setTempExtractedData(sanitizedCv);
        setTempOriginalData(sanitizedOriginal);
        setExtractionSummary(summary);
        setShowTemplateSelection(true);
      } else {
        onProfileImported(
          sanitizedCv,
          'edit_manual',
          summary,
          'custom'
        );
        onClose();
      }
    } catch (err: any) {
      engine.stop();
      console.error('Error al extraer perfil de PDF:', err);
      setErrorMsg(err.message || 'Ocurrió un error al procesar el archivo. Verifica que sea un PDF legible.');
      setIsProcessing(false);
      setUploadProgress(0);
      setProcessingStatus('');
      setProcessingHint('');
      setElapsedSecs(0);
    }
  };

  const handleStartScratch = () => {
    if (window.confirm('¿Deseas iniciar con un currículum totalmente en blanco (sin datos precargados)? Podrás llenar tus datos a mano.')) {
      onProfileImported(EMPTY_CV_DATA, 'edit_manual', {
        candidateName: 'Currículum en Blanco',
        totalExperiences: 0,
        skillsCategories: 0,
        summaryNote: 'Se ha inicializado un perfil vacío.'
      }, targetTemplate);
      onClose();
    }
  };

  const handleRestoreExample = () => {
    if (window.confirm('¿Deseas cargar la plantilla de ejemplo de Esteban Martis?')) {
      onProfileImported(DEFAULT_CV, 'save_master', {
        candidateName: DEFAULT_CV.personalInfo.name,
        totalExperiences: DEFAULT_CV.experience.length,
        skillsCategories: DEFAULT_CV.skills.length,
        summaryNote: 'Plantilla de ejemplo restaurada con éxito.'
      }, targetTemplate);
      if (onRestoreSampleProfile) onRestoreSampleProfile();
      onClose();
    }
  };

  const handleFinish = (mode: ImportDestinationMode) => {
    if (!extractedData) return;
    const finalTemplate = activePathway === 'upload_as_is' ? 'custom' : targetTemplate;
    onProfileImported(
      extractedData,
      mode,
      extractionSummary,
      finalTemplate,
      activePathway === 'upload_as_is' ? null : tempOriginalData
    );
    onClose();
  };

  const handleClose = () => {
    if (isProcessing) {
      const confirmCancel = window.confirm('¿Estás seguro de que deseas cancelar el proceso de extracción en curso? Se perderá el progreso.');
      if (!confirmCancel) return;
      engineRef.current?.stop?.();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative bg-[#0c0c0e] border border-zinc-800 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-zinc-100">

        {/* Panel informativo ATS (carga y análisis) */}
        {showAtsInfo && (
          <div className="absolute inset-0 z-30 bg-[#0b0b0d] flex flex-col animate-in fade-in duration-150" role="dialog" aria-label="Cómo funciona la optimización ATS">
            <div className="px-4 sm:px-6 py-3.5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/60 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm sm:text-base leading-tight">Filtros ATS y optimización de tu CV</h3>
                  <p className="text-[11px] text-zinc-400">Qué revisa la IA, cómo mejora tu CV y cómo cuidamos tus datos</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAtsInfo(false)}
                className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition cursor-pointer shrink-0"
                aria-label="Cerrar información"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 text-zinc-300">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3.5">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold mb-1">
                  <Target className="w-4 h-4" />
                  <span>¿Qué es un filtro ATS?</span>
                </div>
                <p className="text-xs leading-relaxed text-zinc-300">
                  Un <strong>ATS (Applicant Tracking System)</strong> es el software que usan las empresas para recibir,
                  leer y ordenar currículums antes de que los vea un reclutador. No “entiende” diseños complejos: busca
                  texto seleccionable, secciones con títulos estándar, fechas claras, cargos reconocibles y palabras clave
                  de la oferta. Si tu CV está en columnas, tablas o imágenes, el ATS puede leerlo desordenado o descartarlo.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sky-400 text-xs font-bold">
                  <ListChecks className="w-4 h-4" />
                  <span>Qué revisa y corrige la optimización</span>
                </div>
                <ul className="space-y-1.5 text-xs leading-relaxed text-zinc-300 pl-1">
                  <li className="flex gap-2"><span className="text-sky-400 mt-0.5">•</span><span><strong className="text-zinc-100">Datos de contacto y titular:</strong> nombre, cargo objetivo, email, teléfono y ubicación en texto plano, sin que queden ocultos dentro de gráficos.</span></li>
                  <li className="flex gap-2"><span className="text-sky-400 mt-0.5">•</span><span><strong className="text-zinc-100">Perfil profesional:</strong> lo reescribimos como un resumen ejecutivo claro y orientado a logros, con tus tecnologías y años de experiencia.</span></li>
                  <li className="flex gap-2"><span className="text-sky-400 mt-0.5">•</span><span><strong className="text-zinc-100">Experiencia:</strong> conserva todos tus empleos, con cargo, empresa, periodo y viñetas con verbos de acción y resultados medibles; orden cronológico inverso.</span></li>
                  <li className="flex gap-2"><span className="text-sky-400 mt-0.5">•</span><span><strong className="text-zinc-100">Habilidades:</strong> las agrupa por categorías (lenguajes, frameworks, herramientas, metodologías) para que el ATS y el reclutador las encuentren rápido.</span></li>
                  <li className="flex gap-2"><span className="text-sky-400 mt-0.5">•</span><span><strong className="text-zinc-100">Formación y certificaciones:</strong> títulos, instituciones y fechas en un formato legible y consistente.</span></li>
                  <li className="flex gap-2"><span className="text-sky-400 mt-0.5">•</span><span><strong className="text-zinc-100">Plantillas compatibles:</strong> las plantillas de CV Piloto usan una sola columna lógica, encabezados estándar y texto real (no imágenes) para que el contenido sea extraíble.</span></li>
                </ul>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-purple-400 text-xs font-bold">
                  <Sparkles className="w-4 h-4" />
                  <span>Cómo funciona el análisis paso a paso</span>
                </div>
                <ol className="space-y-1.5 text-xs leading-relaxed text-zinc-300 pl-1">
                  <li><strong className="text-zinc-100">1. Lectura del PDF:</strong> extraemos el texto de tu documento directamente en el servidor.</li>
                  <li><strong className="text-zinc-100">2. Extracción con IA:</strong> Gemini estructura tus datos en dos capas: una <em>copia fiel</em> de tu CV original (lo que verás en “Antes”) y una <em>versión optimizada</em> (lo que verás en “Después”).</li>
                  <li><strong className="text-zinc-100">3. Verificación y plantilla:</strong> validamos que no falten empleos ni secciones y aplicamos la plantilla que elijas con su paleta original. Tú siempre puedes editarlo todo.</li>
                  <li><strong className="text-zinc-100">4. Tiempo y resiliencia:</strong> suele tardar entre 15 y 45 segundos. Si un modelo está saturado, se cambia automáticamente a otro sin perder tu progreso.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Privacidad y buenas prácticas</span>
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  Tu PDF se envía a la API de IA únicamente para analizarlo; no se publica ni se comparte con terceros
                  ni se usa para postular sin tu permiso. El CV resultante y el original quedan guardados solo en tu
                  navegador. Para mejores resultados sube un PDF con texto seleccionable (no una foto escaneada), con
                  todas tus experiencias y un email/teléfono visibles.
                </p>
              </div>
            </div>

            <div className="px-4 sm:px-6 py-3 border-t border-zinc-800/80 bg-zinc-950/60 shrink-0 flex justify-end">
              <button
                type="button"
                onClick={() => setShowAtsInfo(false)}
                className="px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/40">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors ${showTemplateSelection
              ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
              : 'bg-sky-500/10 border-sky-500/20 text-sky-400'
              }`}>
              {showTemplateSelection ? <LayoutTemplate className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-white text-base">
                {showTemplateSelection
                  ? 'Selecciona la Plantilla para tu CV'
                  : extractedData
                    ? 'Currículum Listo'
                    : 'Cargar o Subir Currículum'}
              </h3>
              <p className="text-xs text-zinc-400">
                {showTemplateSelection
                  ? 'Elige el formato profesional que mejor adapte tu perfil extraído'
                  : isInsideActiveCv
                    ? `Cargar datos a "${activeCvName || 'este currículum'}"`
                    : 'Elige cómo deseas comenzar tu documento'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!showTemplateSelection && (
              <button
                type="button"
                onClick={() => setShowAtsInfo(true)}
                className="p-1.5 text-sky-400 hover:text-sky-300 hover:bg-sky-500/10 rounded-lg transition cursor-pointer"
                title="¿Qué son los filtros ATS y cómo optimizamos tu CV?"
                aria-label="Información sobre filtros ATS y optimización"
              >
                <Info className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={handleClose}
              className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3 bg-rose-950/30 border border-rose-500/40 rounded-xl text-rose-300 text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* SCREEN 1: SUCCESS CONFIRMATION & ACTIONS */}
          {extractedData ? (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-2xl">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-400 shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-emerald-400">
                      {extractedData.personalInfo.name ? `¡Datos de ${extractedData.personalInfo.name} listos!` : '¡Currículum procesado con éxito!'}
                    </h4>
                    <p className="text-xs text-zinc-300 mt-0.5">
                      {extractionSummary?.summaryNote || 'Los datos y experiencias han sido estructurados correctamente.'}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-2">
                  <div className="bg-zinc-900/90 border border-zinc-800/80 p-2.5 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 block">Experiencias</span>
                    <span className="text-xs font-bold text-sky-400 block">{extractedData.experience?.length || 0} cargos laborales</span>
                  </div>
                  <div className="bg-zinc-900/90 border border-zinc-800/80 p-2.5 rounded-xl">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 block">Habilidades</span>
                    <span className="text-xs font-bold text-emerald-400 block">{extractedData.skills?.length || 0} categorías</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 block">
                  ¿Cómo deseas continuar?
                </label>

                <div className="grid grid-cols-1 gap-2.5">
                  {/* Action 1: Editar Directamente a mano */}
                  <button
                    onClick={() => handleFinish('edit_manual')}
                    className="p-3.5 bg-[#0284C7] hover:bg-sky-600 text-white rounded-xl font-semibold text-xs flex items-center justify-between shadow-lg shadow-sky-500/20 transition cursor-pointer text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-white/10 rounded-lg">
                        <Edit3 className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-sm block">Abrir y Editar Manualmente</span>
                        <span className="text-[11px] text-sky-100 font-normal">
                          {activePathway === 'upload_as_is'
                            ? 'Mantiene el diseño original del CV y abre el formulario para editar datos.'
                            : `Aplica la plantilla ${targetTemplate} y te lleva directo al editor.`}
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Action 2: Crear Nueva Versión en Dashboard */}
                  <button
                    onClick={() => handleFinish('create_version')}
                    className="p-3.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-700 hover:border-zinc-500 text-zinc-200 rounded-xl font-semibold text-xs flex items-center justify-between transition cursor-pointer text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-zinc-800 rounded-lg text-sky-400">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-sm text-white block">Crear Nueva Versión en el Dashboard</span>
                        <span className="text-[11px] text-zinc-400 font-normal">
                          Guarda una versión separada en tu historial para gestionarla luego.
                        </span>
                      </div>
                    </div>
                  </button>

                  {/* Action 3: Optimizar con Asistente IA */}
                  <button
                    onClick={() => handleFinish('open_assistant')}
                    className="p-3.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-700 hover:border-purple-500/40 text-zinc-200 rounded-xl font-semibold text-xs flex items-center justify-between transition cursor-pointer text-left group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-purple-500/10 rounded-lg text-purple-400">
                        <MessageSquare className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-sm text-white block">Optimizar con Asistente IA</span>
                        <span className="text-[11px] text-zinc-400 font-normal">
                          Abre el chat de IA para adaptar tu CV según ofertas laborales.
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="pt-2 flex justify-start">
                <button
                  onClick={() => {
                    setExtractedData(null);
                    setSelectedFile(null);
                    setActivePathway('upload_and_transform');
                  }}
                  className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Subir otro archivo</span>
                </button>
              </div>
            </div>
          ) : (
            /* SCREEN 3: SPECIFIC UPLOAD WORKFLOWS */
            <div className="space-y-4 animate-in fade-in duration-150">

              {/* Header Tab Switcher or Back Button */}
              {activePathway === 'json' || activePathway === 'scratch' ? (
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800/60">
                  <button
                    onClick={() => {
                      if (!isProcessing) {
                        setActivePathway('upload_and_transform');
                        setErrorMsg(null);
                      }
                    }}
                    disabled={isProcessing}
                    className="text-xs text-sky-400 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                  >
                    ← Volver a Cargar PDF
                  </button>
                  <span className="text-xs text-zinc-400 font-semibold">
                    {activePathway === 'json' ? 'Modo: Importar JSON' : 'Modo: Inicializar Perfil'}
                  </span>
                </div>
              ) : !showTemplateSelection ? (
                /* Tabs Switcher for PDF Upload Modes (Only in Step 1) */
                <div className="flex flex-col gap-3">
                  {!isProcessing && (
                    <div className="flex items-center justify-between p-1 rounded-xl bg-zinc-900/60 border border-zinc-800/80">
                      <button
                        onClick={() => {
                          setActivePathway('upload_and_transform');
                          setErrorMsg(null);
                        }}
                        className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${activePathway === 'upload_and_transform'
                          ? 'bg-[#0284C7] text-white shadow-md'
                          : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Optimizar con IA</span>
                      </button>
                      <button
                        onClick={() => {
                          setActivePathway('upload_as_is');
                          setErrorMsg(null);
                        }}
                        className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${activePathway === 'upload_as_is'
                          ? 'bg-sky-700/80 text-white shadow-md'
                          : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Editar Copia</span>
                      </button>
                    </div>
                  )}

                  <p className="text-[11px] text-zinc-400 text-center leading-normal">
                    {activePathway === 'upload_and_transform'
                      ? 'Recomendado: Extrae tus datos y los adapta automáticamente a una plantilla profesional ATS.'
                      : 'Conserva el contenido exacto de tu PDF para una edición directa y rápida.'}
                  </p>

                  <button
                    type="button"
                    onClick={() => setShowAtsInfo(true)}
                    className="mx-auto inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-400 hover:text-sky-300 hover:underline cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>¿Qué son los filtros ATS y cómo mejoramos tu CV?</span>
                  </button>
                </div>
              ) : null}

              {/* PDF DROPZONE (Step 1 Only) */}
              {!showTemplateSelection && (activePathway === 'upload_as_is' || activePathway === 'upload_and_transform') && (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => {
                      if (!isProcessing) {
                        e.preventDefault();
                        setIsDragging(true);
                      }
                    }}
                    onDragLeave={() => !isProcessing && setIsDragging(false)}
                    onDrop={(e) => {
                      if (!isProcessing) {
                        handleFileDrop(e);
                      }
                    }}
                    onClick={() => !isProcessing && fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all duration-200 ${isProcessing ? 'opacity-40 pointer-events-none' : 'cursor-pointer'
                      } ${isDragging
                        ? 'border-sky-500 bg-sky-500/10'
                        : selectedFile
                          ? 'border-emerald-500/50 bg-emerald-950/10'
                          : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/40 hover:bg-zinc-900/70'
                      }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                      disabled={isProcessing}
                    />

                    {selectedFile ? (
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white max-w-[280px] truncate">{selectedFile.name}</p>
                          <p className="text-[10px] text-zinc-400 mt-0.5">
                            {(selectedFile.size / 1024).toFixed(1)} KB • Haz clic para cambiar archivo
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center">
                          <Upload className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white">
                            Arrastra tu PDF aquí o haz clic para seleccionarlo
                          </p>
                          <p className="text-[10px] text-zinc-500 mt-0.5">
                            Soporta PDF de LinkedIn o cualquier CV tradicional en formato .pdf
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 2: TEMPLATE PICKER */}
              {activePathway === 'upload_and_transform' && showTemplateSelection && (
                <div className="space-y-3 animate-in fade-in slide-in-from-top-4 duration-300 flex flex-col min-h-0">

                  {/* Navigation Bar: back button + compact step indicator */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => setShowTemplateSelection(false)}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900/70 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 transition cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Cambiar archivo</span>
                    </button>
                    <span className="text-[10px] sm:text-[11px] font-semibold text-zinc-500 uppercase tracking-wider whitespace-nowrap">
                      Paso 2 de 2
                    </span>
                  </div>

                  {/* Compact summary banner */}
                  <div className="flex flex-col text-left gap-2 bg-gradient-to-r from-sky-950/40 via-zinc-900/90 to-purple-950/40 p-3 sm:p-4 rounded-xl border border-sky-500/25 shadow-md">
                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold text-white leading-snug">
                        ¡Listo, <span className="text-sky-400 font-extrabold">{candidateDisplayName}</span>!
                      </h3>
                      <p className="text-[11px] text-zinc-300 leading-snug mt-0.5">
                        Perfil optimizado con estándares <strong>ATS</strong>. Elige el diseño que prefieras.
                      </p>
                    </div>

                    {/* Extraction Summary Metrics */}
                    {tempExtractedData && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] text-zinc-300">
                        <span className="inline-flex items-center gap-1.5 bg-zinc-900/70 px-2 py-1 rounded-lg border border-zinc-800/70 whitespace-nowrap">
                          <Briefcase className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span><strong className="text-white font-bold">{tempExtractedData.experience?.length || 0}</strong> empleos</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 bg-zinc-900/70 px-2 py-1 rounded-lg border border-zinc-800/70 whitespace-nowrap">
                          <Layers className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                          <span><strong className="text-white font-bold">{tempExtractedData.skills?.length || 0}</strong> áreas técnicas</span>
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="grid grid-cols-2 gap-3 pb-1">
                      {[
                        { id: 'esteban', name: 'Corporativo Premium', desc: 'Encabezado con banner' },
                        { id: 'ejecutivo', name: 'Ejecutivo Sidebar', desc: 'Barra lateral (33/67)' },
                        { id: 'minimalista', name: 'Minimalista Suizo', desc: 'Líneas limpias y asimétricas' },
                        { id: 'fotografico', name: 'Fotográfico Moderno', desc: 'Con foto de perfil' }
                      ].map((tpl) => {
                        const isSelected = targetTemplate === tpl.id;
                        return (
                          <div
                            key={tpl.id}
                            onClick={() => !isProcessing && setTargetTemplate(tpl.id as any)}
                            className={`relative rounded-xl border p-2 flex flex-col justify-between transition-all duration-300 ${isProcessing ? 'opacity-40 pointer-events-none' : 'cursor-pointer'} ${isSelected
                              ? 'bg-sky-500/10 border-sky-500 ring-2 ring-sky-500/40 scale-[1.02]'
                              : 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-900/60'
                              }`}
                          >
                            {/* Visual A4 Document Miniature (Real User Data or Placeholders) */}
                            <>
                              {tpl.id === 'esteban' && (
                                <div
                                  className="w-full bg-white p-1.5 flex flex-col justify-between select-none rounded shadow-sm border border-slate-150 overflow-hidden text-left"
                                  style={{ aspectRatio: '1 / 1.414' }}
                                >
                                  <div className="flex flex-col h-full justify-between">
                                    <div>
                                      {/* Header banner matching Esteban (#0F172A) */}
                                      <div className="bg-[#0F172A] p-2 rounded-t-xs flex justify-between items-center shrink-0">
                                        <div className="flex flex-col gap-0.5 max-w-[65%] text-left">
                                          <div className="text-[7.5px] font-extrabold text-white leading-none truncate">
                                            {candidateDisplayName}
                                          </div>
                                          <div className="text-[4.5px] font-bold text-[#38BDF8] leading-none truncate mt-0.5">
                                            {candidateDisplayTitle}
                                          </div>
                                        </div>
                                        <div className="flex flex-col gap-0.5 items-end text-[3.5px] text-slate-300 leading-none max-w-[33%] truncate">
                                          <div>{candidateDisplayEmail}</div>
                                          <div>{candidateDisplayLocation.split(',')[0]}</div>
                                        </div>
                                      </div>

                                      {/* Tagline bar matching Esteban (#0284C7) */}
                                      <div className="bg-[#0284C7] px-2 py-0.5 w-full shrink-0 flex items-center justify-center">
                                        <div className="text-[3.5px] font-bold text-white text-center tracking-wide truncate max-w-full uppercase">
                                          {candidateDisplayTagline}
                                        </div>
                                      </div>

                                      {/* Body content with sky-blue headers and single-column layout */}
                                      <div className="px-2 py-1 space-y-1.5 overflow-hidden text-slate-800">
                                        {/* Profil Section */}
                                        <div className="space-y-0.5 text-left">
                                          <div className="text-[4.5px] font-extrabold text-[#0284C7] tracking-wider uppercase leading-none">Perfil Profesional</div>
                                          <div className="h-[0.5px] bg-[#0284C7]/20 w-full rounded-sm mt-0.5"></div>
                                          {/* Shimmer lines */}
                                          <div className="space-y-0.5 mt-1">
                                            <div className="h-1 bg-slate-200 rounded w-full"></div>
                                            <div className="h-1 bg-slate-200 rounded w-11/12"></div>
                                          </div>
                                        </div>

                                        {/* Skills Section */}
                                        <div className="space-y-0.5 text-left">
                                          <div className="text-[4.5px] font-extrabold text-[#0284C7] tracking-wider uppercase leading-none">Habilidades</div>
                                          <div className="h-[0.5px] bg-[#0284C7]/20 w-full rounded-sm mt-0.5"></div>
                                          <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5 mt-1">
                                            <div className="space-y-0.2">
                                              <div className="h-1 bg-slate-300 rounded w-4/5"></div>
                                              <div className="h-0.8 bg-slate-200 rounded w-1/2"></div>
                                            </div>
                                            <div className="space-y-0.2">
                                              <div className="h-1 bg-slate-300 rounded w-4/5"></div>
                                              <div className="h-0.8 bg-slate-200 rounded w-1/2"></div>
                                            </div>
                                          </div>
                                        </div>

                                        {/* Experience Section */}
                                        <div className="space-y-0.5 text-left">
                                          <div className="text-[4.5px] font-extrabold text-[#0284C7] tracking-wider uppercase leading-none">Experiencia Laboral</div>
                                          <div className="h-[0.5px] bg-[#0284C7]/20 w-full rounded-sm mt-0.5"></div>
                                          <div className="space-y-1 mt-1">
                                            <div className="space-y-0.5">
                                              <div className="flex justify-between items-center leading-none">
                                                <div className="h-1.2 bg-slate-350 rounded w-1/2"></div>
                                                <div className="h-1 bg-slate-250 rounded w-1/4"></div>
                                              </div>
                                              <div className="h-0.8 bg-slate-200 rounded w-1/3"></div>
                                              <div className="h-0.8 bg-slate-150 rounded w-full"></div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Footer indicator */}
                                    <div className="border-t border-slate-105 pt-0.5 flex justify-between items-center text-[3px] text-slate-400 px-2 pb-1">
                                      <div className="h-[0.3px] w-8 bg-slate-200 rounded-sm"></div>
                                      <span className="text-[3px]">Pág. 1 de 1</span>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {tpl.id === 'ejecutivo' && (
                                <div
                                  className="w-full bg-white p-1.5 flex flex-col justify-between select-none rounded shadow-sm border border-slate-150 overflow-hidden text-left"
                                  style={{ aspectRatio: '1 / 1.414' }}
                                >
                                  <div className="flex flex-col h-full justify-between">
                                    <div>
                                      {/* Header banner matching Ejecutivo (#0F1E2C) */}
                                      <div className="bg-[#0F1E2C] p-2 rounded-t-xs flex justify-between items-center shrink-0">
                                        <div className="flex flex-col gap-0.5 max-w-[65%] text-left">
                                          <div className="text-[7.5px] font-extrabold text-white leading-none truncate">
                                            {candidateDisplayName}
                                          </div>
                                          <div className="text-[4.5px] font-bold text-[#2DD4BF] leading-none truncate mt-0.5">
                                            {candidateDisplayTitle}
                                          </div>
                                        </div>
                                        <div className="flex flex-col gap-0.5 items-end text-[3.5px] text-slate-300 leading-none max-w-[33%] truncate">
                                          <div>{candidateDisplayEmail}</div>
                                          <div>{candidateDisplayLocation.split(',')[0]}</div>
                                        </div>
                                      </div>

                                      {/* Tagline bar matching Ejecutivo (#0D9488) */}
                                      <div className="bg-[#0D9488] px-2 py-0.5 w-full shrink-0 flex items-center justify-center">
                                        <div className="text-[3.5px] font-bold text-white text-center tracking-wide truncate max-w-full uppercase">
                                          {candidateDisplayTagline}
                                        </div>
                                      </div>

                                      {/* Body content with 2-column layout */}
                                      <div className="flex gap-2 mt-1.5 px-2">
                                        {/* Left Column (33%) */}
                                        <div className="w-[33%] border-r border-slate-100 pr-1 space-y-1.5">
                                          {/* Contacto */}
                                          <div className="space-y-0.5 text-left">
                                            <div className="text-[3.5px] font-extrabold text-[#0D9488] uppercase tracking-wider leading-none">Contacto</div>
                                            <div className="h-0.8 bg-slate-200 rounded w-full mt-0.5"></div>
                                            <div className="h-0.8 bg-slate-200 rounded w-4/5 mt-0.5"></div>
                                          </div>

                                          {/* Habilidades */}
                                          <div className="space-y-0.5 text-left pt-0.5">
                                            <div className="text-[3.5px] font-extrabold text-[#0D9488] uppercase tracking-wider leading-none">Habilidades</div>
                                            <div className="space-y-0.8 mt-1">
                                              <div className="h-1 bg-teal-50 rounded w-full"></div>
                                              <div className="h-1 bg-teal-50 rounded w-11/12"></div>
                                              <div className="h-1 bg-teal-50 rounded w-4/5"></div>
                                            </div>
                                          </div>
                                        </div>

                                        {/* Right Column (67%) */}
                                        <div className="flex-1 space-y-1.5 pl-0.5">
                                          {/* Profil Section */}
                                          <div className="space-y-0.5 text-left">
                                            <div className="text-[3.5px] font-extrabold text-[#0D9488] uppercase tracking-wider leading-none">Perfil</div>
                                            <div className="h-[0.3px] bg-[#0D9488]/20 w-full rounded-sm mt-0.2"></div>
                                            <div className="space-y-0.5 mt-1">
                                              <div className="h-1 bg-slate-200 rounded w-full"></div>
                                              <div className="h-1 bg-slate-200 rounded w-5/6"></div>
                                            </div>
                                          </div>

                                          {/* Experience Section */}
                                          <div className="space-y-0.5 text-left">
                                            <div className="text-[3.5px] font-extrabold text-[#0D9488] uppercase tracking-wider leading-none">Experiencia</div>
                                            <div className="h-[0.3px] bg-[#0D9488]/20 w-full rounded-sm mt-0.2"></div>
                                            <div className="space-y-0.8 mt-1">
                                              <div className="flex justify-between items-center leading-none">
                                                <div className="h-1 bg-slate-300 rounded w-1/2"></div>
                                                <div className="h-0.8 bg-slate-200 rounded w-1/5"></div>
                                              </div>
                                              <div className="h-0.8 bg-[#0D9488]/20 rounded w-1/3 mt-0.5"></div>
                                              <div className="h-0.8 bg-slate-150 rounded w-full mt-0.5"></div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Footer indicator */}
                                    <div className="border-t border-slate-105 pt-0.5 flex justify-between items-center text-[3px] text-slate-400 px-2 pb-1">
                                      <div className="h-[0.3px] w-8 bg-[#0D9488]/30 rounded-sm"></div>
                                      <span className="text-[3px]">Pág. 1 de 1</span>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {tpl.id === 'minimalista' && (
                                <div
                                  className="w-full bg-white p-1.5 flex flex-col justify-between select-none rounded shadow-sm border border-slate-150 overflow-hidden text-left"
                                  style={{ aspectRatio: '1 / 1.414' }}
                                >
                                  <div className="flex flex-col h-full justify-between">
                                    <div>
                                      {/* Minimalist Header (Transparent, clean text) */}
                                      <div className="border-b border-slate-200 pb-1 flex justify-between items-end shrink-0 px-2 mt-0.5">
                                        <div className="flex flex-col gap-0.5 text-left max-w-[65%]">
                                          <div className="text-[7.5px] font-extrabold text-slate-950 leading-none truncate">
                                            {candidateDisplayName}
                                          </div>
                                          <div className="text-[4.5px] font-bold text-slate-600 leading-none truncate mt-0.5">
                                            {candidateDisplayTitle}
                                          </div>
                                        </div>
                                        <div className="flex flex-col gap-0.5 items-end text-[3.5px] text-slate-500 leading-none max-w-[33%] truncate">
                                          <div>{candidateDisplayEmail}</div>
                                          <div>{candidateDisplayLocation.split(',')[0]}</div>
                                        </div>
                                      </div>

                                      {/* Tagline style (border left gray) */}
                                      <div className="border-l-2 border-slate-900 pl-1.5 bg-slate-50 py-0.5 mt-1.5 text-left mx-2">
                                        <div className="text-[3.5px] font-semibold text-slate-605 leading-none truncate">{candidateDisplayTagline}</div>
                                      </div>

                                      {/* Body content with asymmetrical side headings */}
                                      <div className="mt-2 space-y-2 text-slate-800 px-2">
                                        {/* Perfil Row */}
                                        <div className="flex gap-1.5">
                                          <div className="w-[8mm] shrink-0 text-left">
                                            <div className="text-[3.8px] font-extrabold text-slate-955 uppercase tracking-wider leading-none">Perfil</div>
                                          </div>
                                          <div className="flex-1 text-left space-y-0.5">
                                            <div className="h-1 bg-slate-200 rounded w-full"></div>
                                            <div className="h-1 bg-slate-200 rounded w-5/6"></div>
                                          </div>
                                        </div>

                                        {/* Habilidades Row */}
                                        <div className="flex gap-1.5">
                                          <div className="w-[8mm] shrink-0 text-left">
                                            <div className="text-[3.8px] font-extrabold text-slate-955 uppercase tracking-wider leading-none">Skills</div>
                                          </div>
                                          <div className="flex-1 grid grid-cols-2 gap-x-1.5 gap-y-0.5 text-left">
                                            <div className="space-y-0.2">
                                              <div className="h-1 bg-slate-300 rounded w-4/5"></div>
                                              <div className="h-0.8 bg-slate-200 rounded w-1/2"></div>
                                            </div>
                                            <div className="space-y-0.2">
                                              <div className="h-1 bg-slate-300 rounded w-4/5"></div>
                                              <div className="h-0.8 bg-slate-200 rounded w-1/2"></div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Footer indicator */}
                                    <div className="border-t border-slate-105 pt-0.5 flex justify-between items-center text-[3px] text-slate-400 px-2 pb-1">
                                      <div className="h-[0.3px] w-8 bg-slate-200 rounded-sm"></div>
                                      <span className="text-[3px]">Pág. 1 de 1</span>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {tpl.id === 'fotografico' && (
                                <div
                                  className="w-full bg-white p-1.5 flex flex-col justify-between select-none rounded shadow-sm border border-slate-150 overflow-hidden text-left"
                                  style={{ aspectRatio: '1 / 1.414' }}
                                >
                                  <div className="flex flex-col h-full justify-between">
                                    <div className="flex gap-1.5 h-[90%] overflow-hidden mt-0.5">
                                      {/* Left Column (33%) matching sidebar */}
                                      <div className="w-[33%] border-r border-slate-100 pr-1 flex flex-col items-center gap-1.5 shrink-0 px-1 pt-1 bg-slate-50/50">
                                        {/* Profile Photo Thumbnail with Name Initials */}
                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-fuchsia-600 to-indigo-700 flex items-center justify-center shadow-xs shrink-0 border border-fuchsia-100">
                                          <span className="text-[8px] font-black text-white leading-none">
                                            {candidateDisplayName.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase()}
                                          </span>
                                        </div>

                                        {/* Contacts Mini */}
                                        <div className="space-y-0.5 w-full text-left">
                                          <div className="h-[0.3px] w-full bg-fuchsia-100 rounded-sm my-0.2"></div>
                                          <div className="text-[2.2px] text-slate-655 truncate leading-none">{candidateDisplayEmail}</div>
                                          <div className="text-[2.2px] text-slate-655 truncate leading-none">{candidateDisplayPhone}</div>
                                          <div className="text-[2.2px] text-slate-655 truncate leading-none">{candidateDisplayLocation.split(',')[0]}</div>
                                        </div>

                                        {/* Skills Mini */}
                                        <div className="space-y-0.5 w-full pt-0.5 text-left">
                                          <div className="text-[3.5px] font-extrabold text-fuchsia-600 uppercase tracking-wider leading-none">Skills</div>
                                          <div className="space-y-0.8">
                                            <div className="h-1 bg-fuchsia-50 rounded w-full"></div>
                                            <div className="h-1 bg-fuchsia-50 rounded w-4/5"></div>
                                          </div>
                                        </div>
                                      </div>

                                      {/* Right Column (67%) matching main area */}
                                      <div className="flex-1 flex flex-col justify-between pl-0.5 pt-1">
                                        <div className="space-y-2">
                                          {/* Name and Title */}
                                          <div className="space-y-0.5 text-left">
                                            <div className="text-[7.5px] font-extrabold text-slate-950 leading-none truncate">
                                              {candidateDisplayName}
                                            </div>
                                            <div className="text-[4.5px] font-bold text-fuchsia-600 leading-none truncate mt-0.5">
                                              {candidateDisplayTitle}
                                            </div>
                                            <div className="h-[0.3px] bg-gradient-to-r from-fuchsia-500 to-indigo-500 w-full mt-0.5"></div>
                                          </div>

                                          {/* Profil Section */}
                                          <div className="space-y-0.5 text-left">
                                            <div className="text-[3.5px] font-extrabold text-fuchsia-600 uppercase tracking-wider leading-none">Perfil</div>
                                            <div className="space-y-0.5">
                                              <div className="h-1 bg-slate-200 rounded w-full"></div>
                                              <div className="h-1 bg-slate-200 rounded w-11/12"></div>
                                            </div>
                                          </div>

                                          {/* Experience Section */}
                                          <div className="space-y-0.5 text-left">
                                            <div className="text-[3.5px] font-extrabold text-fuchsia-600 uppercase tracking-wider leading-none">Experiencia</div>
                                            <div className="space-y-0.8">
                                              <div className="flex justify-between items-center leading-none">
                                                <div className="h-1 bg-slate-350 rounded w-1/2"></div>
                                                <div className="h-0.8 bg-slate-205 rounded w-1/5"></div>
                                              </div>
                                              <div className="h-0.8 bg-fuchsia-600/20 rounded w-1/3 mt-0.5"></div>
                                              <div className="h-0.8 bg-slate-150 rounded w-full mt-0.5"></div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Footer indicator */}
                                    <div className="border-t border-slate-105 pt-0.5 flex justify-between items-center text-[3px] text-slate-400 px-2 pb-1">
                                      <div className="h-[0.3px] w-8 bg-slate-200 rounded-sm"></div>
                                      <span className="text-[3px]">Pág. 1 de 1</span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </>

                            <div className="text-[10px] font-bold text-center mt-1 text-zinc-200 truncate">
                              {tpl.name}
                            </div>
                            <div className="text-[8px] text-center text-zinc-500 truncate mt-0.5 leading-none">
                              {tpl.desc}
                            </div>

                            {/* Selected checkmark indicator */}
                            {isSelected && (
                              <div className="absolute top-1.5 right-1.5 bg-sky-500 text-white p-0.5 rounded-full shadow border border-sky-400/50 z-10">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Secondary Alternatives in a subtle, clean bottom strip */}
              {activePathway !== 'json' && activePathway !== 'scratch' && !isProcessing && (
                <div className="pt-3.5 border-t border-zinc-800/85 flex items-center justify-between text-xs mt-2.5">
                  <span className="text-zinc-500 font-medium">Otras opciones:</span>
                  <div className="flex items-center gap-3.5">
                    <button
                      onClick={() => {
                        setActivePathway('json');
                        setErrorMsg(null);
                      }}
                      className="text-zinc-400 hover:text-white transition px-2 py-1 rounded hover:bg-zinc-900/60 flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileJson className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Cargar JSON directo</span>
                    </button>
                    <button
                      onClick={() => {
                        setActivePathway('scratch');
                        setErrorMsg(null);
                      }}
                      className="text-zinc-400 hover:text-white transition px-2 py-1 rounded hover:bg-zinc-900/60 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Crear en blanco / demo</span>
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* SCREEN 2: SIMPLE 2-OPTION ENTRY POINT */}
          {activePathway === 'choose' && (
            <div className="space-y-4">
              <p className="text-xs text-zinc-300">
                Selecciona una de las dos formas principales para cargar tu currículum:
              </p>

              <div className="grid grid-cols-1 gap-3">

                {/* Pathway Option A: Subir y Editar Copia (Sin cambiar diseño) */}
                <button
                  onClick={() => setActivePathway('upload_as_is')}
                  className="p-4 bg-zinc-900/90 hover:bg-zinc-850 border border-zinc-800 hover:border-sky-500/60 rounded-xl text-left transition flex items-start gap-3.5 group cursor-pointer"
                >
                  <div className="p-3 bg-sky-500/10 text-sky-400 rounded-xl border border-sky-500/20 group-hover:scale-105 transition shrink-0 mt-0.5">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-white group-hover:text-sky-300 transition">
                        1. Subir CV y Editar Copia
                      </h4>
                      <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-semibold">
                        Conserva Diseño Original
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      Sube tu CV en PDF o JSON y edítalo directamente en el formulario manteniendo la estructura y estilo original sin forzar plantillas ajenas.
                    </p>
                  </div>
                </button>

                {/* Pathway Option B: Subir y Optimizar con IA */}
                <button
                  onClick={() => setActivePathway('upload_and_transform')}
                  className="p-4 bg-zinc-900/90 hover:bg-zinc-850 border border-zinc-800 hover:border-purple-500/60 rounded-xl text-left transition flex items-start gap-3.5 group cursor-pointer"
                >
                  <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl border border-purple-500/20 group-hover:scale-105 transition shrink-0 mt-0.5">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-white group-hover:text-purple-300 transition">
                        2. Subir CV y Optimizar con IA
                      </h4>
                      <span className="text-[10px] bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded-full font-semibold">
                        Diseños Profesionales
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      Extrae la información de tu currículum básico y trasládala automáticamente a un diseño premium (Ejecutivo, Minimalista, Corporativo o Fotográfico).
                    </p>
                  </div>
                </button>

              </div>

              {/* Secondary Alternatives in a subtle, clean bottom strip */}
              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                <span className="text-zinc-500">Otras opciones:</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActivePathway('json')}
                    className="text-zinc-400 hover:text-white transition px-2 py-1 rounded hover:bg-zinc-800/60 flex items-center gap-1 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Cargar JSON directo</span>
                  </button>

                </div>
              </div>
            </div>
          )}

          {/* JSON DROPZONE */}
          {activePathway === 'json' && (
            <div className="space-y-3">
              <div
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                onClick={() => jsonFileInputRef.current?.click()}
                className="border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-200 border-zinc-800 hover:border-indigo-500/50 bg-zinc-900/30 hover:bg-zinc-900/60"
              >
                <input
                  ref={jsonFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleJsonFile(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />

                <div className="flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                    <FileJson className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">
                      Arrastra tu archivo JSON aquí o haz clic para examinar
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-0.5">
                      Carga instantánea directa sin llamadas al servidor ni IA
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SCRATCH / EMPTY OPTIONS */}
          {activePathway === 'scratch' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={handleStartScratch}
                  className="p-4 bg-zinc-900 hover:bg-zinc-850 border border-zinc-700 text-zinc-200 rounded-xl font-semibold text-xs flex flex-col items-start gap-1.5 transition cursor-pointer text-left"
                >
                  <span className="font-bold text-white text-sm">Iniciar en Blanco (Vacío)</span>
                  <span className="text-[11px] text-zinc-400 font-normal">
                    Formulario totalmente limpio listo para que llenes cada campo desde cero.
                  </span>
                </button>

                <button
                  onClick={handleRestoreExample}
                  className="p-4 bg-zinc-900 hover:bg-zinc-850 border border-zinc-700 text-sky-400 rounded-xl font-semibold text-xs flex flex-col items-start gap-1.5 transition cursor-pointer text-left"
                >
                  <span className="font-bold text-sky-400 text-sm">Cargar CV de Ejemplo</span>
                  <span className="text-[11px] text-zinc-400 font-normal">
                    Carga el perfil de ejemplo completo de Senior Full Stack Engineer.
                  </span>
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Sticky Action Footer (For Button & Progress bar, always visible when file is uploaded) */}
        {selectedFile && !extractedData && (activePathway === 'upload_as_is' || activePathway === 'upload_and_transform') && (
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-zinc-800/60 bg-zinc-950 shrink-0">
            {isProcessing ? (
              <div
                className="rounded-xl border border-sky-500/30 bg-zinc-900/70 px-4 py-3 shadow-lg shadow-sky-500/5"
                role="status"
                aria-live="polite"
              >
                {/* Fila 1: estado + % — alturas fijas para que nada salte */}
                <div className="flex items-center justify-between gap-3 h-6">
                  <div className="flex items-center gap-2 min-w-0">
                    <Loader2 className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
                    <span className="text-xs sm:text-sm font-semibold text-white truncate" title={processingStatus}>
                      {processingStatus || 'Procesando tu CV…'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-base sm:text-lg font-bold text-white tabular-nums leading-none">
                      {uploadProgress}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAtsInfo(true)}
                      className="p-0.5 text-sky-400 hover:text-sky-300 transition cursor-pointer"
                      title="¿Qué estamos haciendo con tu CV? Filtros ATS"
                      aria-label="Información sobre el análisis ATS en curso"
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Barra de progreso */}
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 via-teal-400 to-emerald-400 transition-[width] duration-500 ease-out"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>

                {/* Fila 2: pista + tiempo transcurrido, siempre en una sola línea */}
                <div className="mt-2 h-4 flex items-center justify-between gap-3 text-[11px] text-zinc-400">
                  <span className="truncate" title={processingHint}>
                    {processingHint || (uploadProgress >= 100 ? 'Abriendo tu editor…' : 'Procesando tu currículum…')}
                  </span>
                  <span className="tabular-nums shrink-0">{elapsedSecs} s</span>
                </div>
              </div>
            ) : (
              <button
                onClick={() => {
                  if (activePathway === 'upload_as_is') {
                    handleExtractFromPdfBg(selectedFile);
                  } else {
                    if (!showTemplateSelection) {
                      handleExtractFromPdfBg(selectedFile);
                    } else {
                      if (tempExtractedData) {
                        onProfileImported(
                          tempExtractedData,
                          'save_master',
                          extractionSummary || { candidateName: tempExtractedData.personalInfo?.name || 'CV' },
                          targetTemplate,
                          tempOriginalData
                        );
                        onClose();
                      }
                    }
                  }
                }}
                disabled={!selectedFile}
                className={`w-full py-4 rounded-xl font-bold text-xs shadow-lg transition cursor-pointer border ${showTemplateSelection
                  ? 'bg-white hover:bg-zinc-100 border-white text-zinc-950 font-black shadow-white/10'
                  : 'bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 border-sky-400/40 text-white font-black shadow-sky-500/25'
                  }`}
              >
                <div className="w-full flex items-center justify-center gap-2 text-sm">
                  {activePathway === 'upload_and_transform' && showTemplateSelection ? (
                    <>
                      <span>Aplicar Plantilla y Abrir Editor</span>
                      <ChevronRight className="w-4 h-4 text-zinc-950 stroke-[3]" />
                    </>
                  ) : activePathway === 'upload_and_transform' ? (
                    <>
                      <Sparkles className="w-4 h-4 text-white" />
                      <span>Optimizar CV con IA</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4 text-white" />
                      <span>Editar Copia</span>
                    </>
                  )}
                </div>
              </button>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 border-t border-zinc-800/80 bg-zinc-950/60 flex items-center justify-between text-xs text-zinc-500">
          <span>CVpiloto • Carga Flexible y Privada</span>
          <button
            onClick={handleClose}
            className="text-zinc-400 hover:text-white text-xs font-medium transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div >
  );
};
