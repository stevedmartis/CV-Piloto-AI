import React, { useState, useEffect, useRef } from 'react';
import { ChatMessage, CVData, ApiResponse } from '../types';
import { ensureCvDataDefaults } from '../utils/cvHelper';
import { Send, Sparkles, MessageSquare, MessageCircle, RefreshCw, AlertCircle, CornerUpLeft, Mic, MicOff, Sliders, AlertTriangle, CheckCircle, Upload, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface AiChatPanelProps {
  cvData: CVData;
  setCvData: React.Dispatch<React.SetStateAction<CVData>>;
  chatHistory: ChatMessage[];
  setChatHistory: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onLoadingChange?: (loading: boolean) => void;
  setPreviewMode?: (mode: 'adapted' | 'original' | 'compare') => void;
  experiencesOnFirstPage?: number;
  onExperiencesOnFirstPageChange?: (count: number) => void;
  fontScale?: 'small' | 'normal' | 'large';
  onFontScaleChange?: (scale: 'small' | 'normal' | 'large') => void;
  spacingDensity?: 'compact' | 'normal' | 'relaxed';
  onSpacingDensityChange?: (density: 'compact' | 'normal' | 'relaxed') => void;
  layoutStatus?: {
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
  } | null;
  onAutoDistributeChange?: (val: boolean) => void;
  onOpenImportModal?: () => void;
}

const PRESET_INSTRUCTIONS = [
  { label: "Tech Lead", text: "Adapta mi perfil para postular a una vacante de Tech Lead Sr. Destaca liderazgo técnico, gestión de equipos multidisciplinarios y toma de decisiones arquitectónicas." },
  { label: "Python & AWS", text: "Adapta mi CV enfocándote en una oferta laboral para Backend Python / Django con despliegue en AWS. Destaca Python y arquitectura en la nube." },
  { label: "Cloud & GCP", text: "Destaca fuertemente mi experiencia en Google Cloud Platform (GCP), arquitecturas orientadas a eventos con Pub/Sub y servicios Go (Golang) de alta concurrencia." },
  { label: "Traducir a Inglés", text: "Traduce todo mi currículum (título, perfil, habilidades, experiencias y educación) al inglés profesional, manteniendo un tono de redacción impecable." },
  { label: "AI Integrator", text: "Enfócate en mi rol de IA Integrator. Destaca la automatización de procesos mediante agentes inteligentes de IA, desarrollo asistido por LLMs y optimización de flujos de trabajo." }
];

const LOADING_STEPS = [
  "Analizando los requisitos clave de la oferta laboral...",
  "Buscando coincidencias estratégicas en tu experiencia profesional...",
  "Adaptando perfil profesional para superar filtros ATS...",
  "Estructurando logros clave con verbos de acción fuertes...",
  "Alineando habilidades técnicas recomendadas con la vacante...",
  "¡Casi listo! Finalizando la redacción profesional del CV..."
];

const getDynamicLoadingSteps = (text: string): string[] => {
  const lower = text.toLowerCase();
  const shortQuery = text.length > 40 ? text.slice(0, 37) + '...' : text;

  let baseSteps: string[] = [];

  if (lower.includes('inglés') || lower.includes('ingles') || lower.includes('translate') || lower.includes('traduc')) {
    baseSteps = [
      `Iniciando traducción al inglés para: "${shortQuery}"...`,
      "Analizando textos y términos técnicos para traducción profesional...",
      "Traduciendo perfil profesional e información de contacto...",
      "Alineando nomenclatura de cargos técnicos internacionales...",
      "Revisando gramática y modismos de reclutamiento angloparlante...",
      "¡Casi listo! Estructurando tu nuevo CV en inglés..."
    ];
  } else if (lower.includes('número') || lower.includes('numero') || lower.includes('teléfono') || lower.includes('telefono') || lower.includes('contacto') || lower.includes('email') || lower.includes('correo') || lower.includes('linkedin') || lower.includes('personal') || lower.includes('nombre') || lower.includes('celular') || lower.includes('móvil') || lower.includes('movil')) {
    baseSteps = [
      `Procesando cambio de datos personales: "${shortQuery}"...`,
      "Identificando secciones de contacto y cabecera de tu perfil...",
      "Actualizando números de teléfono o datos personales según indicación...",
      "Validando formatos numéricos y legibilidad para reclutadores...",
      "Verificando que la información personal se integre de forma limpia...",
      "¡Casi listo! Aplicando los nuevos datos de contacto..."
    ];
  } else if (lower.includes('tech lead') || lower.includes('lider') || lower.includes('liderazgo') || lower.includes('arquitect') || lower.includes('gestión') || lower.includes('gestion')) {
    baseSteps = [
      `Preparando adaptación de liderazgo: "${shortQuery}"...`,
      "Destacando experiencia coordinando equipos multidisciplinarios...",
      "Resaltando toma de decisiones de arquitectura y dirección técnica...",
      "Estructurando logros clave con impacto organizativo y metodologías ágiles...",
      "Alineando tu perfil completo para el exigente rol de Tech Lead...",
      "¡Listo! Generando un perfil de liderazgo impecable..."
    ];
  } else if (lower.includes('python') || lower.includes('django') || lower.includes('aws') || lower.includes('amazon')) {
    baseSteps = [
      `Enfocando perfil tecnológico en: "${shortQuery}"...`,
      "Filtrando competencias clave en desarrollo de software y cloud...",
      "Resaltando arquitecturas de nube y despliegues escalables...",
      "Alineando experiencias con integraciones técnicas clave...",
      "Estructurando habilidades de bases de datos y APIs optimizadas...",
      "¡Casi listo! Tu perfil técnico está por completarse..."
    ];
  } else if (lower.includes('gcp') || lower.includes('google cloud') || lower.includes('go') || lower.includes('golang') || lower.includes('pub/sub') || lower.includes('pubsub')) {
    baseSteps = [
      `Enfocando perfil tecnológico en: "${shortQuery}"...`,
      "Analizando experiencia detallada en plataformas Cloud y arquitecturas...",
      "Optimizando redacción de microservicios de alta concurrencia...",
      "Destacando arquitecturas robustas orientadas a eventos...",
      "Enfocando la escalabilidad del sistema con mejores prácticas...",
      "¡Casi listo! Finalizando adaptación técnica para tu postulación..."
    ];
  } else if (lower.includes('cuentanos') || lower.includes('cuéntanos') || lower.includes('cuentame') || lower.includes('cuéntame') || lower.includes('hablanos') || lower.includes('háblanos') || lower.includes('hablame') || lower.includes('háblame') || lower.includes('explica') || lower.includes('explícame') || lower.includes('describe') || lower.includes('caso concreto') || lower.includes('componentes') || lower.includes('diseñaste') || lower.includes('problema') || lower.includes('experiencias más relevantes') || lower.includes('experiencias mas relevantes') || lower.includes('como resolviste') || lower.includes('cómo resolviste') || lower.includes('logros') || lower.includes('responsabilidades')) {
    baseSteps = [
      `Preparando respuesta para la postulación/entrevista: "${shortQuery}"...`,
      "Extrayendo proyectos reales, responsabilidades y logros de tu currículum...",
      "Sintetizando la respuesta técnica en primera persona sin alterar el CV...",
      "Destacando impacto y resultados clave de manera ágil y directa...",
      "¡Casi listo! Entregando respuesta concisa y profesional lista para postular..."
    ];
  } else if (lower.includes('?') || lower.includes('¿') || lower.includes('cuanto') || lower.includes('cuánto') || lower.includes('experiencia en') || lower.includes('años') || lower.includes('tengo') || lower.includes('tienes') || lower.includes('sabes') || lower.includes('conoces') || lower.includes('nivel')) {
    baseSteps = [
      `Respondiendo consulta: "${shortQuery}"...`,
      "Consultando perfil y experiencia técnica de tu currículum...",
      "Sintetizando la respuesta de forma directa y ultra concisa...",
      "¡Casi listo! Entregando respuesta en menos de 20 caracteres..."
    ];
  } else if (lower.includes('formato') || lower.includes('estructura') || lower.includes('diseño') || lower.includes('diseno') || lower.includes('orden') || lower.includes('mueve') || lower.includes('organiz') || lower.includes('reorganiz') || lower.includes('estilo') || lower.includes('agrup') || lower.includes('distribu') || lower.includes('seccion') || lower.includes('sección')) {
    baseSteps = [
      `Ajustando formato y estructura del documento: "${shortQuery}"...`,
      "Analizando la organización de bloques, secciones y legibilidad...",
      "Reorganizando elementos y formateando contenidos según tus indicaciones...",
      "Asegurando la coherencia visual y el estándar profesional ATS...",
      "Optimizando la disposición espacial de la información...",
      "¡Casi listo! Aplicando el nuevo formato y estructura al CV..."
    ];
  } else if (lower.includes('ia') || lower.includes('ai') || lower.includes('integrator') || lower.includes('inteligencia') || lower.includes('llm') || lower.includes('agente')) {
    baseSteps = [
      `Potenciando tu enfoque de IA: "${shortQuery}"...`,
      "Destacando la automatización inteligente mediante LLMs y agentes...",
      "Estructurando la experiencia en integración de flujos asistidos por IA...",
      "Optimizando el perfil profesional para el rol vanguardista de IA...",
      "Resaltando eficiencia en desarrollo y optimización de flujos...",
      "¡Casi listo! Creando una versión sobresaliente..."
    ];
  } else {
    baseSteps = [
      `Procesando tu solicitud: "${shortQuery}"...`,
      "Analizando los requisitos clave y el contexto de tu instrucción...",
      "Buscando coincidencias estratégicas en tu experiencia profesional...",
      "Adaptando secciones del currículum para superar filtros ATS...",
      "Alineando habilidades y reescribiendo logros de forma profesional...",
      "¡Casi listo! El currículum adaptado está listo..."
    ];
  }

  return [
    "Perfeccionando redacción y optimizando términos técnicos con IA...",
    ...baseSteps
  ];
};

const playSuccessSound = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    const playNote = (frequency: number, startTime: number, duration: number, type: 'sine' | 'triangle' = 'sine', volume = 0.1) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, startTime);
      
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(volume, startTime + 0.04);
      gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      osc.start(startTime);
      osc.stop(startTime + duration);
    };
    
    const now = ctx.currentTime;
    // Elegant upward bell-like synth arpeggio for confirmation
    playNote(523.25, now, 0.4, 'sine', 0.08);       // C5
    playNote(659.25, now + 0.08, 0.4, 'sine', 0.08);  // E5
    playNote(783.99, now + 0.16, 0.5, 'sine', 0.1);   // G5
    playNote(1046.50, now + 0.24, 0.6, 'sine', 0.07); // C6
  } catch (e) {
    console.error('Failed to play success sound:', e);
  }
};

export const AiChatPanel: React.FC<AiChatPanelProps> = ({ 
  cvData, 
  setCvData, 
  chatHistory, 
  setChatHistory, 
  onLoadingChange,
  setPreviewMode,
  experiencesOnFirstPage,
  onExperiencesOnFirstPageChange,
  fontScale,
  onFontScaleChange,
  spacingDensity,
  onSpacingDensityChange,
  layoutStatus,
  onAutoDistributeChange,
  onOpenImportModal
}) => {
  const [inputText, setInputText] = useState(() => {
    return localStorage.getItem('ai_chat_input_text') || '';
  });
  const [isLoading, setIsLoading] = useState(false);

  // Notify parent component about loading state changes
  useEffect(() => {
    if (onLoadingChange) {
      onLoadingChange(isLoading);
    }
  }, [isLoading, onLoadingChange]);
  const [currentLoadingSteps, setCurrentLoadingSteps] = useState<string[]>(LOADING_STEPS);
  const [loadingTextIndex, setLoadingTextIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [pendingTextToRestore, setPendingTextToRestore] = useState('');
  const [pendingIdToRemove, setPendingIdToRemove] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mobileTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mobileComposerOpen, setMobileComposerOpen] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSupported, setRecordingSupported] = useState(true);
  const [recordingPermissionError, setRecordingPermissionError] = useState(false);
  const recognitionRef = useRef<any>(null);
  const baseTextRef = useRef<string>('');

  // Check speech recognition support
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setRecordingSupported(false);
    }
  }, []);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const toggleRecording = () => {
    if (!recordingSupported) {
      alert('Tu navegador no soporta el reconocimiento de voz. Por favor usa Google Chrome, Microsoft Edge o Safari.');
      return;
    }

    setRecordingPermissionError(false);

    if (isRecording) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (err) {
          console.error('Error stopping speech recognition:', err);
        }
      }
      setIsRecording(false);
    } else {
      baseTextRef.current = inputText; // Save whatever was in the input box to prepend speech to it
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'es-CL';

      rec.onstart = () => {
        setIsRecording(true);
      };

      rec.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setRecordingPermissionError(true);
        }
        setIsRecording(false);
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      rec.onresult = (event: any) => {
        let sessionFinal = '';
        let sessionInterim = '';

        for (let i = 0; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            sessionFinal += transcript;
          } else {
            sessionInterim += transcript;
          }
        }

        const base = baseTextRef.current.trim();
        const speech = (sessionFinal + sessionInterim).trim();

        setInputText(base ? `${base} ${speech}` : speech);
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch (err) {
        console.error('Error starting speech recognition:', err);
        setIsRecording(false);
      }
    }
  };



  // Sync input text to localStorage to persist it across reloads
  useEffect(() => {
    localStorage.setItem('ai_chat_input_text', inputText);
  }, [inputText]);

  // Auto-resize textarea height as content changes
  useEffect(() => {
    [textareaRef.current, mobileTextareaRef.current].forEach(el => {
      if (el && el.offsetParent !== null) {
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
      }
    });
  }, [inputText, mobileComposerOpen]);

  // Auto-scroll message list container to bottom, preventing the overall browser page from scrolling down/hijacking focus
  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [chatHistory, isLoading]);

  // Cerrar la caja flotante móvil con Escape
  useEffect(() => {
    if (!mobileComposerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileComposerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileComposerOpen]);

  // Loading text rotation
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isLoading) {
      interval = setInterval(() => {
        setLoadingTextIndex((prev) => (prev + 1) % currentLoadingSteps.length);
      }, 2500);
    } else {
      setLoadingTextIndex(0);
    }
    return () => clearInterval(interval);
  }, [isLoading, currentLoadingSteps.length]);

  const handleEditClick = (msgId: string, text: string) => {
    if (isLoading) {
      setPendingTextToRestore(text);
      setPendingIdToRemove(msgId);
      setShowCancelModal(true);
    } else {
      setChatHistory((prev) => prev.filter((m) => m.id !== msgId));
      setInputText(text);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobileComposerOpen(true);
        setTimeout(() => mobileTextareaRef.current?.focus(), 120);
      }
    }
  };

  const handleCancelAndEdit = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setInputText(pendingTextToRestore);
    
    // Remove the last message from chat history (which was the pending/loading user message that is now cancelled)
    // AND remove the original message that we wanted to edit/resend
    setChatHistory((prev) => {
      let filtered = prev;
      if (filtered.length > 0) {
        filtered = filtered.slice(0, -1);
      }
      if (pendingIdToRemove) {
        filtered = filtered.filter((m) => m.id !== pendingIdToRemove);
      }
      return filtered;
    });

    setIsLoading(false);
    setShowCancelModal(false);
    setPendingTextToRestore('');
    setPendingIdToRemove('');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileComposerOpen(true);
    }
  };

  const sendInstruction = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    setMobileComposerOpen(false);
    setError(null);
    setCurrentLoadingSteps(getDynamicLoadingSteps(textToSend));
    setLoadingTextIndex(0);
    setIsLoading(true);
    setInputText('');

    const userMsgId = Date.now().toString();
    const newUserMessage: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatHistory((prev) => [...prev, newUserMessage]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      // 1. First, automatically refine and correct the user's text instruction using the AI (fixes spelling, names, technical terms)
      let finalMessageToProcess = textToSend;
      try {
        const refineRes = await fetch('/api/refine-speech', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          signal: controller.signal,
          body: JSON.stringify({ transcript: textToSend })
        });

        if (refineRes.ok) {
          const refineData = await refineRes.json();
          if (refineData && refineData.refinedText) {
            finalMessageToProcess = refineData.refinedText;
            
            // Silently and elegantly update the user's message in the chat history with the refined and polished version
            setChatHistory((prev) => 
              prev.map((msg) => 
                msg.id === userMsgId ? { ...msg, text: refineData.refinedText } : msg
              )
            );
          }
        }
      } catch (refineErr) {
        console.warn('Non-blocking error refining user instruction:', refineErr);
      }

      // 2. Call the CV tailoring/adaptation API with the refined and polished instruction
      const response = await fetch('/api/tailor-cv', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        signal: controller.signal,
        body: JSON.stringify({
          cvData,
          chatHistory: chatHistory,
          userMessage: finalMessageToProcess,
          layoutStatus,
          experiencesOnFirstPage,
          fontScale,
          spacingDensity
        })
      });

      if (!response.ok) {
        let errorMessage = 'Error de comunicación con el servidor.';
        try {
          const rawText = await response.text();
          if (rawText && (rawText.trim().startsWith('<!doctype') || rawText.trim().startsWith('<!DOCTYPE') || rawText.trim().startsWith('<html'))) {
            errorMessage = `Error del servidor (Código ${response.status}). El servidor devolvió una página HTML en lugar de JSON. Esto suele ocurrir cuando el servidor se está reiniciando.`;
          } else {
            try {
              const errData = JSON.parse(rawText);
              errorMessage = errData.error || errData.details || errorMessage;
            } catch (pErr) {
              errorMessage = rawText ? rawText.slice(0, 150) : `Error del servidor (Código ${response.status}).`;
            }
          }
        } catch (textErr) {
          errorMessage = `Error del servidor (Código ${response.status}).`;
        }
        throw new Error(errorMessage);
      }

      let result: ApiResponse;
      try {
        const rawText = await response.text();
        if (rawText.trim().startsWith('<!doctype') || rawText.trim().startsWith('<!DOCTYPE') || rawText.trim().startsWith('<html')) {
          throw new Error('El servidor devolvió una página HTML en lugar de un formato JSON válido. Esto suele ocurrir cuando el servidor se está reiniciando.');
        }
        result = JSON.parse(rawText);
      } catch (jsonErr: any) {
        throw new Error(jsonErr.message || 'La respuesta del servidor no tiene un formato JSON válido.');
      }

      // Update CV Data in real-time while ensuring photo is preserved
      const globalPhoto = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_photo') : null;
      const globalShowPhoto = typeof window !== 'undefined' ? (localStorage.getItem('cv_expert_global_show_photo') !== 'false') : false;
      const existingPhoto = cvData.personalInfo?.photo || globalPhoto || '';
      const existingShowPhoto = cvData.personalInfo?.showPhoto !== undefined 
        ? cvData.personalInfo.showPhoto 
        : (existingPhoto ? (globalShowPhoto !== false) : false);

      const resolvedCvData: CVData = {
        ...result.cvData,
        personalInfo: {
          ...result.cvData.personalInfo,
          photo: (result.cvData.personalInfo?.photo && result.cvData.personalInfo.photo.trim() !== '')
            ? result.cvData.personalInfo.photo
            : existingPhoto,
          showPhoto: result.cvData.personalInfo?.showPhoto !== undefined
            ? result.cvData.personalInfo.showPhoto
            : existingShowPhoto
        }
      };

      setCvData(ensureCvDataDefaults(resolvedCvData));

      // Re-enable auto-distribution for the newly adapted CV content
      if (onAutoDistributeChange) {
        onAutoDistributeChange(true);
      }

      // Automatically switch to 'adapted' preview mode so the user can immediately see the changes!
      if (setPreviewMode) {
        setPreviewMode('adapted');
      }

      // Check if user is asking to add or move experiences on the first page
      const lowerText = textToSend.toLowerCase();
      const isAskingForMoreOnFirstPage = (
        (lowerText.includes("primera pag") || lowerText.includes("página 1") || lowerText.includes("pagina 1") || lowerText.includes("primera página")) && 
        (lowerText.includes("añadir") || lowerText.includes("agrega") || lowerText.includes("poner") || lowerText.includes("mueve") || lowerText.includes("pasa") || lowerText.includes("sube") || lowerText.includes("incluye") || lowerText.includes("más") || lowerText.includes("mas") || lowerText.includes("otra") || lowerText.includes("experiencia") || lowerText.includes("expe"))
      );
      
      const isAskingForLessOnFirstPage = (
        (lowerText.includes("segunda pag") || lowerText.includes("página 2") || lowerText.includes("pagina 2") || lowerText.includes("segunda página")) && 
        (lowerText.includes("añadir") || lowerText.includes("agrega") || lowerText.includes("poner") || lowerText.includes("mueve") || lowerText.includes("pasa") || lowerText.includes("baja") || lowerText.includes("saca") || lowerText.includes("quita") || lowerText.includes("remueve") || lowerText.includes("menos") || lowerText.includes("experiencia") || lowerText.includes("expe"))
      );

      if (isAskingForMoreOnFirstPage && onExperiencesOnFirstPageChange && experiencesOnFirstPage !== undefined) {
        const totalExp = result.cvData?.experience?.length || cvData.experience?.length || 2;
        if (experiencesOnFirstPage < totalExp) {
          onExperiencesOnFirstPageChange(experiencesOnFirstPage + 1);
        }
      } else if (isAskingForLessOnFirstPage && onExperiencesOnFirstPageChange && experiencesOnFirstPage !== undefined) {
        if (experiencesOnFirstPage > 1) {
          onExperiencesOnFirstPageChange(experiencesOnFirstPage - 1);
        }
      }

      // Add assistant response to chat
      const assistantMsgId = (Date.now() + 1).toString();
      const newAssistantMessage: ChatMessage = {
        id: assistantMsgId,
        sender: 'assistant',
        text: result.message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setChatHistory((prev) => [...prev, newAssistantMessage]);

      // Play the beautiful custom success chime
      playSuccessSound();

    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.log('Fetch request aborted by user.');
        return;
      }
      console.error(err);
      setError(err.message || 'Hubo un error al procesar tu solicitud. Por favor intenta de nuevo.');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendInstruction(inputText);
  };

  const renderComposerBody = (isMobile: boolean) => (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes pulse-red-gradient {
          0% {
            transform: scale(1);
            box-shadow: 0 0 0 0 rgba(244, 63, 94, 0.6);
          }
          50% {
            transform: scale(1.1);
            box-shadow: 0 0 0 8px rgba(244, 63, 94, 0);
          }
          100% {
            transform: scale(1);
            box-shadow: 0 0 0 0 rgba(244, 63, 94, 0);
          }
        }
        .animate-pulse-red {
          animation: pulse-red-gradient 1.4s infinite ease-in-out;
        }
      `}} />

      {recordingPermissionError && (
        <div className="p-3 bg-rose-950/40 border border-rose-500/30 rounded-xl flex items-start gap-2.5 text-xs text-rose-300 animate-in fade-in duration-200">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5 animate-bounce" />
          <div className="flex-1">
            <div className="flex items-center justify-between mb-0.5">
              <span className="font-bold">Acceso al micrófono denegado</span>
              <button 
                type="button" 
                onClick={() => setRecordingPermissionError(false)} 
                className="text-zinc-400 hover:text-white font-semibold underline text-[10px] cursor-pointer"
              >
                Ocultar
              </button>
            </div>
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              El navegador bloqueó el micrófono. Escribe tu mensaje directamente en el recuadro inferior.
            </p>
          </div>
        </div>
      )}

      {/* Quick presets list */}
      <div className="flex flex-wrap items-center gap-1.5">
        {onOpenImportModal && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              if (isMobile) setMobileComposerOpen(false);
              onOpenImportModal();
            }}
            className="text-[10px] px-2.5 py-1 bg-sky-950/60 border border-sky-500/30 text-[#38BDF8] hover:bg-sky-900/60 hover:text-white rounded-full transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer flex items-center gap-1 font-semibold"
            title="Cargar un nuevo CV (PDF / LinkedIn / JSON) para que la IA lo adapte"
          >
            <Upload className="w-3 h-3" />
            <span>Cargar CV</span>
          </button>
        )}
        {PRESET_INSTRUCTIONS.map((preset, index) => (
          <button
            key={index}
            disabled={isLoading}
            onClick={() => sendInstruction(preset.text)}
            className="text-[10px] px-2.5 py-1 bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-sky-400 hover:bg-zinc-800/80 hover:border-zinc-700 rounded-full transition disabled:opacity-50 disabled:cursor-not-allowed shrink-0 cursor-pointer"
          >
            ⚡ {preset.label}
          </button>
        ))}
      </div>

      {/* Input form */}
      <form onSubmit={handleFormSubmit} className="relative flex items-end gap-1.5">
        <textarea
          ref={isMobile ? mobileTextareaRef : textareaRef}
          rows={1}
          disabled={isLoading}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendInstruction(inputText);
            }
          }}
          placeholder={
            isRecording 
              ? "🎙️ Grabando audio... Habla ahora y haz clic en Stop." 
              : "Pega la oferta de empleo o pide cambios específicos..."
          }
          className="flex-1 min-h-[38px] max-h-[120px] bg-zinc-950 text-xs text-zinc-100 placeholder-zinc-500 border border-zinc-800 rounded-xl pl-3 pr-18 py-2.5 focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500 resize-none transition leading-relaxed overflow-y-auto scrollbar-none"
        />
        
        {/* Microphone Recording Option */}
        <button
          type="button"
          disabled={isLoading}
          onClick={toggleRecording}
          title={
            isRecording 
              ? "Detener grabación y mantener texto" 
              : "Grabar audio para transcribir"
          }
          className={`absolute right-9 bottom-1.5 p-1.5 rounded-lg transition shrink-0 cursor-pointer ${
            isRecording
              ? 'bg-gradient-to-r from-red-500 to-rose-600 text-white animate-pulse-red'
              : 'bg-zinc-850 hover:bg-zinc-750 text-zinc-400 hover:text-white'
          }`}
        >
          {isRecording ? (
            <MicOff className="w-3.5 h-3.5 text-white" />
          ) : (
            <Mic className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="submit"
          disabled={isLoading || !inputText.trim() || isRecording}
          className="absolute right-1.5 bottom-1.5 p-1.5 bg-[#0284C7] hover:bg-sky-600 text-white rounded-lg transition disabled:opacity-40 disabled:hover:bg-[#0284C7] shrink-0 cursor-pointer shadow-sm shadow-sky-500/20"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </>
  );

  return (
    <div className="relative flex flex-col h-full bg-[#0c0c0e] rounded-xl border border-zinc-800/80 overflow-hidden shadow-xl text-zinc-100">
      
      {/* Modal de confirmación para cancelar proceso */}
      {showCancelModal && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#121214] border border-zinc-800 p-5 rounded-2xl max-w-sm w-full shadow-2xl flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex gap-3 items-start">
              <div className="bg-amber-500/10 p-2.5 rounded-xl text-amber-400 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-sm text-white">¿Cancelar proceso actual?</h4>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  Hay una solicitud de IA en curso. Si continúas, se cancelará la generación actual y se cargará el texto para que puedas editarlo.
                </p>
              </div>
            </div>
            
            <div className="flex justify-end gap-2 mt-2">
              <button
                type="button"
                onClick={() => {
                  setShowCancelModal(false);
                  setPendingTextToRestore('');
                  setPendingIdToRemove('');
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-zinc-400 hover:text-white bg-transparent hover:bg-zinc-800 rounded-lg transition cursor-pointer"
              >
                Seguir esperando
              </button>
              <button
                type="button"
                onClick={handleCancelAndEdit}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition cursor-pointer"
              >
                Sí, cancelar y editar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-[#121214] border-b border-zinc-800/80 p-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="bg-sky-500/10 p-2 rounded-lg text-sky-400 shrink-0 border border-sky-500/20">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">Consultor de Carreras IA</h3>
            <p className="text-[10px] text-emerald-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Experto Profesional Activo
            </p>
          </div>
        </div>
        
        <button 
          onClick={() => {
            if (window.confirm('¿Estás seguro de que deseas reiniciar la conversación? Tu currículum modificado se mantendrá, pero se limpiará el historial de chat.')) {
              setChatHistory([]);
            }
          }}
          title="Reiniciar conversación"
          className="p-1.5 hover:bg-zinc-800 rounded text-zinc-400 hover:text-white transition cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Monitor de Distribución/Capacidad de Página 1 - SÓLO SE MUESTRA SI ALCANZA 99% O MÁS O HAY DESBORDAMIENTO */}
      {layoutStatus && (layoutStatus.page1FillPercent >= 99 || layoutStatus.page1OverflowPx > 0 || (layoutStatus.sidebarOverflowPx !== undefined && layoutStatus.sidebarOverflowPx > 5)) && (
        <div className="bg-zinc-950/90 border-b border-zinc-800/80 p-3 flex flex-col gap-2 shrink-0 z-10 animate-in slide-in-from-top duration-300">
          <div className="flex items-center justify-between text-[11px] font-bold text-zinc-300">
            <span className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-sky-400" />
              Límite de Página 1 (A4):
            </span>
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/35 animate-pulse">
              {layoutStatus.page1FillPercent}% Lleno
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800 flex">
            <div 
              className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-amber-500 to-rose-500"
              style={{ width: `${Math.min(100, layoutStatus.page1FillPercent)}%` }}
            />
          </div>

          {/* Suggestions & Move Action */}
          <div className="text-[10px] leading-relaxed flex flex-col gap-1.5">
            {layoutStatus.sidebarOverflowPx !== undefined && layoutStatus.sidebarOverflowPx > 5 && (
              <div className="text-amber-400 font-medium flex items-center justify-between gap-2 border-b border-zinc-800/50 pb-1.5 mb-1">
                <span className="flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span>Columna lateral con exceso ({layoutStatus.sidebarOverflowPx}px).</span>
                </span>
                {fontScale !== 'small' && onFontScaleChange && (
                  <button 
                    onClick={() => onFontScaleChange('small')}
                    className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded text-[9px] font-bold transition shrink-0 cursor-pointer"
                  >
                    Letra Pequeña
                  </button>
                )}
              </div>
            )}

            <div className="text-rose-400 font-medium flex items-center justify-between gap-2">
              <span className="flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400 animate-pulse" />
                <span>
                  {layoutStatus.page1OverflowPx > 0 
                    ? `¡Exceso de contenido (${layoutStatus.page1OverflowPx}px)! Se cortará al imprimir.`
                    : 'Página 1 al 99% de capacidad máxima.'}
                </span>
              </span>
              {experiencesOnFirstPage !== undefined && onExperiencesOnFirstPageChange && experiencesOnFirstPage > 1 && (
                <button 
                  onClick={() => onExperiencesOnFirstPageChange(experiencesOnFirstPage - 1)}
                  className="px-2.5 py-1 bg-rose-950/80 hover:bg-rose-900 border border-rose-800 text-rose-200 rounded-lg text-[9px] font-bold transition shrink-0 shadow-sm cursor-pointer"
                >
                  Mover 1 exp. a Pág. 2
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 pb-24 lg:pb-52 flex flex-col gap-4">
        {chatHistory.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 my-auto gap-3">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mb-1">
              <MessageSquare className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold text-zinc-300">
              ¿Quieres adaptar tu CV a una postulación?
            </p>
            <p className="text-[11px] text-zinc-500 max-w-xs leading-relaxed">
              Pega la descripción de la vacante, indica el rol deseado o usa los presets rápidos del asistente para adaptar tus experiencias, perfil y herramientas.
            </p>
          </div>
        ) : (
          chatHistory.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[85%] ${
                msg.sender === 'user' ? 'self-end items-end' : 'self-start items-start'
              }`}
            >
              <div
                className={`p-3.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                  msg.sender === 'user'
                    ? 'bg-[#0284C7] text-white rounded-tr-none shadow-sky-500/10'
                    : 'bg-[#141417] text-zinc-200 border border-zinc-800/80 rounded-tl-none'
                }`}
              >
                {msg.sender === 'user' ? (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                ) : (
                  <div className="markdown-body space-y-2">
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2.5 mt-1 px-1">
                <span className="text-[9px] text-zinc-500">{msg.timestamp}</span>
                {msg.sender === 'user' && (
                  <button
                    type="button"
                    onClick={() => handleEditClick(msg.id, msg.text)}
                    className="flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 font-semibold transition cursor-pointer hover:underline"
                    title="Cargar texto de vuelta a la caja de texto para editar o reenviar"
                  >
                    <CornerUpLeft className="w-3 h-3 text-sky-400" />
                    <span>Editar / Reenviar</span>
                  </button>
                )}
              </div>
            </div>
          ))
        )}

        {/* Loading indicator */}
        {isLoading && (
          <div className="self-start flex flex-col items-start max-w-[85%]">
            <div className="bg-[#141417] text-zinc-200 border border-zinc-800/80 p-4 rounded-2xl rounded-tl-none flex items-center gap-3">
              <div className="relative shrink-0 w-5 h-5">
                <div className="w-5 h-5 border-2 border-sky-500/20 border-t-sky-400 rounded-full animate-spin"></div>
              </div>
              <p className="text-xs text-zinc-300 italic animate-pulse">
                {currentLoadingSteps[loadingTextIndex]}
              </p>
            </div>
          </div>
        )}

        {/* Error notification */}
        {error && (
          <div className="bg-red-950/40 border border-red-800/60 p-3 rounded-lg flex gap-2.5 items-start text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <p>{error}</p>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Desktop composer: anclado al fondo de la columna del asistente */}
      <div className="hidden lg:flex bg-[#121214]/95 backdrop-blur-md p-3.5 border-t border-zinc-800/80 flex-col gap-3 shrink-0 lg:absolute lg:bottom-0 lg:left-0 lg:right-0 z-30 shadow-[0_-8px_30px_rgba(0,0,0,0.7)]">
        {renderComposerBody(false)}
      </div>

      {/* Mobile: botón flotante circular clásico (solo icono) + caja flotante con "describir" y presets */}
      {mobileComposerOpen && (
        <>
          <div
            className="fixed inset-0 z-[82] lg:hidden"
            onClick={() => setMobileComposerOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Escribir al asistente IA"
            className="fixed left-3 right-3 bottom-[5.5rem] z-[84] lg:hidden bg-[#121214] border border-zinc-700/80 rounded-2xl shadow-2xl shadow-black/70 p-3 flex flex-col gap-3 max-h-[62dvh] overflow-y-auto animate-in fade-in slide-in-from-bottom-4 duration-200"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
              <div className="flex items-center gap-2 min-w-0">
                <MessageCircle className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">Describir cambios o pegar oferta</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileComposerOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer shrink-0"
                aria-label="Cerrar opciones del chat"
                title="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderComposerBody(true)}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => setMobileComposerOpen(prev => !prev)}
        aria-label={mobileComposerOpen ? 'Cerrar opciones del asistente' : 'Abrir chat para describir cambios'}
        title={mobileComposerOpen ? 'Cerrar chat' : 'Chat IA: describir cambios'}
        aria-expanded={mobileComposerOpen}
        className="fixed bottom-5 right-5 z-[86] lg:hidden h-14 w-14 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xl shadow-sky-500/30 border border-sky-400/40 flex items-center justify-center active:scale-95 transition cursor-pointer"
      >
        {mobileComposerOpen ? (
          <X className="w-6 h-6" />
        ) : (
          <MessageCircle className="w-6 h-6" />
        )}
        {isLoading && !mobileComposerOpen && (
          <span className="absolute top-0.5 right-0.5 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-sky-600 animate-pulse" />
        )}
      </button>

    </div>
  );
};
