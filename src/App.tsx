import React, { useState, useRef, useEffect, useMemo } from 'react';
import { DEFAULT_CV } from './defaultCv';
import { ensureCvDataDefaults, EMPTY_CV_DATA, applyMasterProfileToTemplate } from './utils/cvHelper';
import { CVData, ChatMessage, CVVersion, ThemeColors } from './types';
import { CvPreview } from './components/CvPreview';
import { CvFormEditor } from './components/CvFormEditor';
import { AiChatPanel } from './components/AiChatPanel';
import { CvStyleEditor } from './components/CvStyleEditor';
import { CvDesignEditor } from './components/CvDesignEditor';
import { ProfileImportModal } from './components/ProfileImportModal';
import { ZeroStateLanding } from './components/ZeroStateLanding';
import { TemplateStyleBar } from './components/TemplateStyleBar';
import { PrintPreviewModal } from './components/PrintPreviewModal';
import { DEFAULT_THEME_COLORS, getTemplateDefaultTheme } from './utils/themePresets';
import {
  Download, Printer, RotateCcw, Sparkles, Code, CheckCircle, FileText, Menu, History,
  GitCompare, MessageCircle, Lock, Plus, Trash2, Copy, ArrowLeft, Upload, Edit3, Save, FileJson,
  Check, Calendar, MessageSquare, Award, ChevronRight, LayoutTemplate, X, Palette, Info, AlertTriangle,
  Linkedin, FileCheck, RefreshCw, Search, Filter, Tag, Layers, Cpu, Briefcase, SlidersHorizontal, CheckSquare,
  ChevronDown, CheckCircle2
} from 'lucide-react';
import { EJECUTIVO_CV, MINIMALISTA_CV, FOTOGRAFICO_CV } from './templates';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const cloneCvData = (data: CVData): CVData => JSON.parse(JSON.stringify(data));

// Datos base de plantilla (solo se usan cuando no hay un CV cargado que sirva de original).
const getTemplateBaseData = (templateType?: CVVersion['templateType']): CVData => {
  if (templateType === 'ejecutivo') return EJECUTIVO_CV;
  if (templateType === 'minimalista') return MINIMALISTA_CV;
  if (templateType === 'fotografico') return FOTOGRAFICO_CV;
  return DEFAULT_CV;
};

// Extract top unique skills from CV for quick card preview
const extractTopSkills = (skills?: CVData['skills'], limit: number = 3): string[] => {
  if (!skills || !Array.isArray(skills)) return [];
  const list: string[] = [];
  skills.forEach(cat => {
    if (cat.items) {
      cat.items.split(/[,•;|\/]/).forEach(item => {
        const clean = item.trim();
        if (clean && !list.includes(clean) && clean.length <= 22) {
          list.push(clean);
        }
      });
    }
  });
  return list.slice(0, limit);
};

// Comprehensive search matching across all fields, stack, roles, bullets, education, certs, chat
const getVersionSearchMatch = (v: CVVersion, query: string): {
  matched: boolean;
  matchedAreas: string[];
  highlightSnippet?: string;
  matchedSkills: string[];
} => {
  if (!query || !query.trim()) {
    return { matched: true, matchedAreas: [], matchedSkills: [] };
  }

  const q = query.toLowerCase().trim();
  const matchedAreas: string[] = [];
  const matchedSkills: string[] = [];
  let highlightSnippet = '';

  // 1. Version name & ID
  if (v.name.toLowerCase().includes(q) || v.id.toLowerCase().includes(q)) {
    matchedAreas.push('Nombre');
  }

  // 2. Personal Info (name, title, tagline, location, modality, linkedin)
  const pi = v.data?.personalInfo;
  if (pi) {
    if (pi.title?.toLowerCase().includes(q)) {
      matchedAreas.push('Título Profesional');
      if (!highlightSnippet) highlightSnippet = `Título: "${pi.title}"`;
    }
    if (pi.name?.toLowerCase().includes(q)) {
      matchedAreas.push('Candidato');
    }
    if (pi.tagline?.toLowerCase().includes(q)) {
      matchedAreas.push('Tagline');
      if (!highlightSnippet) highlightSnippet = `Tagline: "${pi.tagline}"`;
    }
    if (pi.location?.toLowerCase().includes(q) || pi.modality?.toLowerCase().includes(q)) {
      matchedAreas.push('Ubicación/Modalidad');
    }
  }

  // 3. Profile summary
  if (v.data?.profile?.toLowerCase().includes(q)) {
    matchedAreas.push('Resumen');
    if (!highlightSnippet) {
      const idx = v.data.profile.toLowerCase().indexOf(q);
      const start = Math.max(0, idx - 20);
      const end = Math.min(v.data.profile.length, idx + q.length + 35);
      highlightSnippet = `Resumen: "...${v.data.profile.substring(start, end)}..."`;
    }
  }

  // 4. Skills & Technologies (Categories & items)
  if (v.data?.skills && Array.isArray(v.data.skills)) {
    v.data.skills.forEach(s => {
      if (s.category?.toLowerCase().includes(q)) {
        matchedSkills.push(s.category);
      }
      if (s.items?.toLowerCase().includes(q)) {
        const items = s.items.split(/[,•;|\/]/).map(i => i.trim());
        const matchingItems = items.filter(i => i.toLowerCase().includes(q));
        if (matchingItems.length > 0) {
          matchedSkills.push(...matchingItems);
        } else {
          matchedSkills.push(s.items);
        }
      }
    });
    if (matchedSkills.length > 0) {
      matchedAreas.push('Stack/Tecnologías');
      if (!highlightSnippet) {
        highlightSnippet = `Stack: ${matchedSkills.slice(0, 3).join(', ')}`;
      }
    }
  }

  // 5. Work Experience (Role, Company, Location, Period, Bullets)
  if (v.data?.experience && Array.isArray(v.data.experience)) {
    const matchedExps: string[] = [];
    v.data.experience.forEach(exp => {
      let expMatched = false;
      if (exp.role?.toLowerCase().includes(q)) {
        matchedExps.push(`Cargo: ${exp.role}`);
        expMatched = true;
      }
      if (exp.company?.toLowerCase().includes(q)) {
        matchedExps.push(`Empresa: ${exp.company}`);
        expMatched = true;
      }
      if (exp.bullets && Array.isArray(exp.bullets)) {
        exp.bullets.forEach(b => {
          if (b.toLowerCase().includes(q)) {
            expMatched = true;
            if (!highlightSnippet) {
              const idx = b.toLowerCase().indexOf(q);
              const start = Math.max(0, idx - 20);
              const end = Math.min(b.length, idx + q.length + 35);
              highlightSnippet = `Logro en ${exp.company || 'exp'}: "...${b.substring(start, end)}..."`;
            }
          }
        });
      }
      if (expMatched && !matchedAreas.includes('Experiencia')) {
        matchedAreas.push('Experiencia');
      }
    });
    if (matchedExps.length > 0 && !highlightSnippet) {
      highlightSnippet = matchedExps.slice(0, 2).join(' • ');
    }
  }

  // 6. Education
  if (v.data?.education) {
    const edu = v.data.education;
    if (
      edu.degree?.toLowerCase().includes(q) ||
      edu.institution?.toLowerCase().includes(q) ||
      edu.status?.toLowerCase().includes(q)
    ) {
      matchedAreas.push('Educación');
      if (!highlightSnippet) {
        highlightSnippet = `Educación: ${edu.degree || edu.institution}`;
      }
    }
  }

  // 7. Certifications
  if (v.data?.certifications && Array.isArray(v.data.certifications)) {
    const matchedCerts = v.data.certifications.filter(c => c.toLowerCase().includes(q));
    if (matchedCerts.length > 0) {
      matchedAreas.push('Certificaciones');
      if (!highlightSnippet) {
        highlightSnippet = `Certificación: ${matchedCerts[0]}`;
      }
    }
  }

  // 8. Template Type
  if (v.templateType?.toLowerCase().includes(q)) {
    matchedAreas.push('Plantilla');
  }

  // 9. Chat History
  if (v.chatHistory && Array.isArray(v.chatHistory)) {
    const matchedMsg = v.chatHistory.find(m => m.text?.toLowerCase().includes(q));
    if (matchedMsg) {
      matchedAreas.push('Chat IA');
      if (!highlightSnippet) {
        const idx = matchedMsg.text.toLowerCase().indexOf(q);
        const start = Math.max(0, idx - 15);
        const end = Math.min(matchedMsg.text.length, idx + q.length + 30);
        highlightSnippet = `Chat: "...${matchedMsg.text.substring(start, end)}..."`;
      }
    }
  }

  return {
    matched: matchedAreas.length > 0,
    matchedAreas,
    highlightSnippet,
    matchedSkills: Array.from(new Set(matchedSkills))
  };
};

// Página lógica 210 × 279 mm (ancho A4, alto Letter). Cada hoja lógica cabe
// sin partirse tanto en hojas A4 como Letter (incluida impresión desde iOS).
const PAGE_W = 794;
const PAGE_H = 1054;
// Hoja física de impresión vectorial: cabe completa dentro del área imprimible real
// de Chrome/Safari en iOS en papel Letter (área útil ~203.2 × 251 mm por los márgenes
// del sistema de iOS, que ignora @page margin:0). La página lógica (210 × 279 mm) se
// escala con CSS `zoom` (que reduce también la caja de layout, a diferencia de
// `transform: scale`) de modo que 1 página lógica = exactamente 1 hoja física en
// Chrome de escritorio (Blink) y en Chrome iOS (WebKit), sin páginas en blanco extra.
const PRINT_SHEET_W_MM = 202;
const PRINT_SHEET_H_MM = 250;
const PRINT_ZOOM = 0.893;

export default function App() {
  // Master candidate base profile loaded from LinkedIn / PDF / manual input
  const [masterProfile, setMasterProfile] = useState<CVData | null>(() => {
    try {
      const saved = localStorage.getItem('cv_expert_master_profile');
      if (saved) {
        return ensureCvDataDefaults(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Error loading master profile:', e);
    }
    return null;
  });

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isPrintPreviewModalOpen, setIsPrintPreviewModalOpen] = useState(false);
  // Panel flotante / dock del Asistente IA: abierto por defecto en escritorio, cerrado en móvil.
  const [isAssistantOpen, setIsAssistantOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth >= 1024
  );
  const [chatAutoFocus, setChatAutoFocus] = useState(false);
  const [committedSessionVersionId, setCommittedSessionVersionId] = useState<string | null>(null);
  const draftBaseSnapshotRef = useRef<CVData | null>(null);

  useEffect(() => {
    if (!isAssistantOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImportModalOpen && !isPrintPreviewModalOpen) {
        setIsAssistantOpen(false);
        setChatAutoFocus(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAssistantOpen, isImportModalOpen, isPrintPreviewModalOpen]);

  const [importModalPathway, setImportModalPathway] = useState<'choose' | 'upload_as_is' | 'upload_and_transform' | 'json' | 'scratch'>('upload_and_transform');
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);

  // Preferred export action state with localStorage persistence (2 unified options: vector_tab vs direct_download)
  const [preferredExportAction, setPreferredExportAction] = useState<'vector_tab' | 'direct_download'>(() => {
    try {
      const saved = localStorage.getItem('cv_expert_preferred_export');
      if (saved === 'vector_tab' || saved === 'new_tab' || saved === 'modal_guide') {
        return 'vector_tab';
      }
      if (saved === 'direct_download') {
        return 'direct_download';
      }
    } catch (e) {
      console.error(e);
    }
    return 'vector_tab';
  });

  // Load versions from localStorage
  const [versions, setVersions] = useState<CVVersion[]>(() => {
    try {
      const savedVersions = localStorage.getItem('cv_expert_versions');
      const globalPhoto = localStorage.getItem('cv_expert_global_photo');
      const globalShowPhoto = localStorage.getItem('cv_expert_global_show_photo') !== 'false';

      let list: CVVersion[] = [];
      if (savedVersions) {
        list = JSON.parse(savedVersions);
      } else {
        // Zero state for new users
        list = [];
      }

      // Filter out any blank versions to eliminate empty cards
      list = list.filter(v => {
        const data = v.data;
        const isBlank = (!data.personalInfo?.name || data.personalInfo.name.trim() === '' || v.name.includes('en Blanco') || v.name.includes('Blank') || v.name.includes('en blanco')) &&
          (!data.experience || data.experience.length === 0) &&
          (!data.skills || data.skills.length === 0);
        return !isBlank;
      });

      // Ensure every loaded version has fully safe compliant CVData structure
      list = list.map(v => ({
        ...v,
        data: ensureCvDataDefaults(v.data)
      }));

      // Inject global contact details into all loaded versions if present to ensure sync
      const globalName = localStorage.getItem('cv_expert_global_name');
      const globalEmail = localStorage.getItem('cv_expert_global_email');
      const globalPhone = localStorage.getItem('cv_expert_global_phone');
      const globalLocation = localStorage.getItem('cv_expert_global_location');
      const globalLinkedin = localStorage.getItem('cv_expert_global_linkedin');

      list = list.map(v => {
        if (v.data && v.data.personalInfo) {
          return {
            ...v,
            data: {
              ...v.data,
              personalInfo: {
                ...v.data.personalInfo,
                name: globalName || v.data.personalInfo.name,
                email: globalEmail || v.data.personalInfo.email,
                phone: globalPhone || v.data.personalInfo.phone,
                location: globalLocation || v.data.personalInfo.location,
                linkedin: globalLinkedin || v.data.personalInfo.linkedin,
                photo: globalPhoto || v.data.personalInfo.photo,
                showPhoto: globalShowPhoto
              }
            }
          };
        }
        return v;
      });

      list = list.filter(v => !v.isDraft);
      localStorage.setItem('cv_expert_versions', JSON.stringify(list));
      return list;
    } catch (e) {
      return [];
    }
  });

  const [activeVersionId, setActiveVersionId] = useState<string | null>(() => {
    // If no master profile has been uploaded yet, always force welcome view on reload
    const masterProfileSaved = localStorage.getItem('cv_expert_master_profile');
    if (!masterProfileSaved) {
      return null;
    }

    const savedActiveId = localStorage.getItem('cv_expert_active_version_id');
    if (savedActiveId) {
      try {
        const savedVersions = localStorage.getItem('cv_expert_versions');
        if (savedVersions) {
          const parsed = JSON.parse(savedVersions);
          const filteredList = parsed.filter((v: any) => {
            const data = v.data;
            const isBlank = (!data.personalInfo?.name || data.personalInfo.name.trim() === '' || v.name.includes('en Blanco') || v.name.includes('Blank') || v.name.includes('en blanco')) &&
              (!data.experience || data.experience.length === 0) &&
              (!data.skills || data.skills.length === 0);
            return !isBlank && !v.isDraft;
          });
          if (filteredList.some((v: any) => v.id === savedActiveId)) {
            return savedActiveId;
          }
        }
      } catch (e) {
        // Safe fallback
      }
    }
    return null;
  });

  useEffect(() => {
    if (!activeVersionId) setIsAssistantOpen(false);
  }, [activeVersionId]);

  // Local state for the current editing context
  const [cvData, setCvData] = useState<CVData>(DEFAULT_CV);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);

  // UI state for Version Management
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createModalStep, setCreateModalStep] = useState<'selection' | 'templates' | 'upload'>(() => {
    const lastMethod = localStorage.getItem('cv_last_creation_method');
    if (lastMethod === 'template') return 'templates';
    if (lastMethod === 'upload') return 'upload';
    return 'selection';
  });
  const [newCvName, setNewCvName] = useState('');
  const [editingCvId, setEditingCvId] = useState<string | null>(null);
  const [editingCvName, setEditingCvName] = useState<string>('');
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [selectedTemplate, setSelectedTemplate] = useState<'esteban' | 'ejecutivo' | 'minimalista' | 'upload' | 'fotografico'>(() => {
    const lastTemplate = localStorage.getItem('cv_last_selected_template');
    if (lastTemplate && ['esteban', 'ejecutivo', 'minimalista', 'upload', 'fotografico'].includes(lastTemplate)) {
      return lastTemplate as any;
    }
    return 'esteban';
  });

  const [useLastEditedAsBase, setUseLastEditedAsBase] = useState<boolean>(() => {
    const saved = localStorage.getItem('cv_expert_use_last_edited_as_base');
    return saved !== null ? saved === 'true' : true;
  });

  useEffect(() => {
    localStorage.setItem('cv_expert_use_last_edited_as_base', useLastEditedAsBase.toString());
  }, [useLastEditedAsBase]);

  const lastEditedEsteban = useMemo(() => {
    return versions
      .filter(v => v.templateType === 'esteban')
      .sort((a, b) => {
        const timeA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
        const timeB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
        return timeB - timeA;
      })[0];
  }, [versions]);

  const lastEditedEjecutivo = useMemo(() => {
    return versions
      .filter(v => v.templateType === 'ejecutivo')
      .sort((a, b) => {
        const timeA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
        const timeB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
        return timeB - timeA;
      })[0];
  }, [versions]);

  const lastEditedMinimalista = useMemo(() => {
    return versions
      .filter(v => v.templateType === 'minimalista')
      .sort((a, b) => {
        const timeA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
        const timeB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
        return timeB - timeA;
      })[0];
  }, [versions]);

  const lastEditedFotografico = useMemo(() => {
    return versions
      .filter(v => v.templateType === 'fotografico')
      .sort((a, b) => {
        const timeA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
        const timeB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
        return timeB - timeA;
      })[0];
  }, [versions]);

  const handleOpenCreateModal = () => {
    const lastMethod = localStorage.getItem('cv_last_creation_method');
    const lastTemplate = localStorage.getItem('cv_last_selected_template');

    if (lastMethod === 'template') {
      setCreateModalStep('templates');
      if (lastTemplate && ['esteban', 'ejecutivo', 'minimalista', 'upload', 'fotografico'].includes(lastTemplate)) {
        setSelectedTemplate(lastTemplate as any);
      }
    } else if (lastMethod === 'upload') {
      setCreateModalStep('upload');
    } else {
      setCreateModalStep('selection');
    }
    setIsCreateModalOpen(true);
  };
  // Export Logs & Diagnostics
  const [exportLogs, setExportLogs] = useState<Array<{ time: string; text: string; type: 'info' | 'success' | 'warn' | 'error' }>>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportToast, setExportToast] = useState<{ message: string; type: 'info' | 'success' | 'warn' | 'error' } | null>(null);
  const [showLogsPanel, setShowLogsPanel] = useState<boolean>(false);

  const logExport = (text: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const time = new Date().toLocaleTimeString();
    console.log(`[CV Export][${type.toUpperCase()}] ${text}`);
    setExportLogs(prev => [...prev.slice(-30), { time, text, type }]);
    setExportToast({ message: text, type });
    setTimeout(() => {
      setExportToast(prev => prev?.message === text ? null : prev);
    }, 4500);
  };

  const getCaptureContainer = (): { element: HTMLElement; id: string } | null => {
    const possibleIds = [
      previewMode === 'original' ? 'cv-capture-area-original' : null,
      previewMode === 'compare' ? 'cv-capture-area-adapted' : null,
      'cv-capture-area',
      'cv-capture-area-adapted',
      'cv-capture-area-original'
    ].filter(Boolean) as string[];

    for (const id of possibleIds) {
      const el = document.getElementById(id);
      if (el && el.innerHTML.trim().length > 50) {
        return { element: el, id };
      }
    }

    const pages = document.querySelectorAll('.cv-page-print');
    if (pages.length > 0 && pages[0].parentElement) {
      const parent = pages[0].closest('.overflow-y-auto') || pages[0].parentElement;
      return { element: parent as HTMLElement, id: parent.id || 'cv-page-container' };
    }

    return null;
  };

  const [highlightSection, setHighlightSection] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'document' | 'editor' | 'design'>('document');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [themeColors, setThemeColors] = useState<ThemeColors>(() => {
    try {
      const stored = localStorage.getItem('cv_custom_theme_colors');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_THEME_COLORS;
  });

  const applyThemePalette = (palette: ThemeColors) => {
    setThemeColors(palette);
    try {
      localStorage.setItem('cv_custom_theme_colors', JSON.stringify(palette));
    } catch { /* localStorage no disponible */ }
  };

  const [experiencesOnFirstPage, setExperiencesOnFirstPage] = useState<number>(() => {
    const saved = localStorage.getItem('cv_experiences_on_first_page');
    return saved ? parseInt(saved, 10) : 2;
  });
  const [fontScale, setFontScale] = useState<'small' | 'normal' | 'large'>(() => {
    const saved = localStorage.getItem('cv_font_scale');
    return (saved as any) || 'normal';
  });
  const [spacingDensity, setSpacingDensity] = useState<'compact' | 'normal' | 'relaxed'>(() => {
    const saved = localStorage.getItem('cv_spacing_density');
    return (saved as any) || 'normal';
  });
  const [autoDistribute, setAutoDistribute] = useState<boolean>(() => {
    const saved = localStorage.getItem('cv_auto_distribute');
    return saved !== null ? saved === 'true' : true;
  });

  // Persist layout distribution and scale settings
  useEffect(() => {
    localStorage.setItem('cv_experiences_on_first_page', experiencesOnFirstPage.toString());
  }, [experiencesOnFirstPage]);

  useEffect(() => {
    localStorage.setItem('cv_font_scale', fontScale);
  }, [fontScale]);

  useEffect(() => {
    localStorage.setItem('cv_spacing_density', spacingDensity);
  }, [spacingDensity]);

  useEffect(() => {
    localStorage.setItem('cv_auto_distribute', autoDistribute.toString());
  }, [autoDistribute]);

  // Synchronize candidate personalInfo edits to global candidate storage so all future generated CVs inherit the updated data
  useEffect(() => {
    if (cvData?.personalInfo) {
      const p = cvData.personalInfo;
      if (p.name) localStorage.setItem('cv_expert_global_name', p.name);
      if (p.email) localStorage.setItem('cv_expert_global_email', p.email);
      if (p.phone) localStorage.setItem('cv_expert_global_phone', p.phone);
      if (p.location) localStorage.setItem('cv_expert_global_location', p.location);
      if (p.linkedin) localStorage.setItem('cv_expert_global_linkedin', p.linkedin);
      if (p.photo) localStorage.setItem('cv_expert_global_photo', p.photo);
      localStorage.setItem('cv_expert_global_show_photo', p.showPhoto !== false ? 'true' : 'false');
    }
  }, [cvData?.personalInfo]);

  const handleExperiencesOnFirstPageChange = (count: number) => {
    setAutoDistribute(false);
    setExperiencesOnFirstPage(count);
  };

  const handleFontScaleChange = (scale: 'small' | 'normal' | 'large') => {
    setAutoDistribute(false);
    setFontScale(scale);
  };

  const handleSpacingDensityChange = (density: 'compact' | 'normal' | 'relaxed') => {
    setAutoDistribute(false);
    setSpacingDensity(density);
  };

  const [previewMode, setPreviewMode] = useState<'adapted' | 'original' | 'compare'>('adapted');
  const [layoutStatus, setLayoutStatus] = useState<{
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
  } | null>(null);

  const triedCountsRef = useRef<Record<string, Record<string, 'overflow' | 'fits'>>>({});

  // Smart dynamic auto-distribution to maximize content on Page 1 without overflow
  useEffect(() => {
    if (!autoDistribute || !layoutStatus) return;

    // Critical protection against stale layout measurements
    if (
      layoutStatus.firstPageCount !== experiencesOnFirstPage ||
      (layoutStatus.fontScale !== undefined && layoutStatus.fontScale !== fontScale) ||
      (layoutStatus.spacingDensity !== undefined && layoutStatus.spacingDensity !== spacingDensity)
    ) {
      return;
    }

    const getTighterConfig = (font: 'small' | 'normal' | 'large', spacing: 'compact' | 'normal' | 'relaxed') => {
      if (spacing === 'relaxed') return { fontScale: font, spacingDensity: 'normal' as const };
      if (font === 'large') return { fontScale: 'normal' as const, spacingDensity: spacing };
      if (spacing === 'normal') return { fontScale: font, spacingDensity: 'compact' as const };
      if (font === 'normal') return { fontScale: 'small' as const, spacingDensity: spacing };
      return null; // Already at smallest: small + compact
    };

    const getLooserConfig = (font: 'small' | 'normal' | 'large', spacing: 'compact' | 'normal' | 'relaxed') => {
      if (font === 'small') return { fontScale: 'normal' as const, spacingDensity: spacing };
      if (spacing === 'compact') return { fontScale: font, spacingDensity: 'normal' as const };
      if (font === 'normal') return { fontScale: 'large' as const, spacingDensity: spacing };
      if (spacing === 'normal') return { fontScale: font, spacingDensity: 'relaxed' as const };
      return null; // Already at largest: large + relaxed
    };

    const currentTemplateType = versions.find(v => v.id === activeVersionId)?.templateType || 'esteban';
    const expKey = cvData.experience?.map(e => e.role + '-' + (e.bullets?.join('').length || 0)).join('-') || '';
    const key = `${currentTemplateType}-${expKey}`;

    if (!triedCountsRef.current[key]) {
      triedCountsRef.current[key] = {};
    }

    const tried = triedCountsRef.current[key];
    const configStr = `${experiencesOnFirstPage}-${fontScale}-${spacingDensity}`;

    // Check if there is any overflow (either page 1 or sidebar)
    const isOverflow = (layoutStatus.page1OverflowPx > 5) || (layoutStatus.sidebarOverflowPx !== undefined && layoutStatus.sidebarOverflowPx > 5);

    if (isOverflow) {
      tried[configStr] = 'overflow';

      // Try to tighten layout to fit the current number of experiences
      const tighter = getTighterConfig(fontScale, spacingDensity);
      if (tighter) {
        const nextConfigStr = `${experiencesOnFirstPage}-${tighter.fontScale}-${tighter.spacingDensity}`;
        if (tried[nextConfigStr] !== 'overflow') {
          setFontScale(tighter.fontScale);
          setSpacingDensity(tighter.spacingDensity);
          return;
        }
      }

      // If we cannot tighten further, or all tighter configs also overflow,
      // we must reduce the number of experiences on first page
      if (experiencesOnFirstPage > 1) {
        const nextCount = experiencesOnFirstPage - 1;
        const nextConfigStr = `${nextCount}-${fontScale}-${spacingDensity}`;
        if (tried[nextConfigStr] !== 'overflow') {
          setExperiencesOnFirstPage(nextCount);
          return;
        }
      }
    } else {
      // Configuration fits!
      tried[configStr] = 'fits';

      // 1. If we can fit MORE experiences on Page 1, let's try to increase count first!
      if (experiencesOnFirstPage < layoutStatus.experiencesCount) {
        const nextCount = experiencesOnFirstPage + 1;
        const nextConfigStr = `${nextCount}-${fontScale}-${spacingDensity}`;
        if (tried[nextConfigStr] !== 'overflow') {
          setExperiencesOnFirstPage(nextCount);
          return;
        }

        // If the next count with current style was marked as overflow, maybe we can tighten the style to fit it!
        const tighter = getTighterConfig(fontScale, spacingDensity);
        if (tighter) {
          const tighterConfigStr = `${nextCount}-${tighter.fontScale}-${tighter.spacingDensity}`;
          if (tried[tighterConfigStr] !== 'overflow') {
            setExperiencesOnFirstPage(nextCount);
            setFontScale(tighter.fontScale);
            setSpacingDensity(tighter.spacingDensity);
            return;
          }
        }
      } else {
        // 2. If we already have ALL experiences on Page 1, but we still have significant extra space,
        // let's try to make the layout looser to fill Page 1 beautifully down to the bottom footer!
        if (layoutStatus.page1HasSpaceForMore || layoutStatus.pixelsLeft > 110) {
          const looser = getLooserConfig(fontScale, spacingDensity);
          if (looser) {
            const looserConfigStr = `${experiencesOnFirstPage}-${looser.fontScale}-${looser.spacingDensity}`;
            // Only try if we haven't already found it overflows
            if (tried[looserConfigStr] !== 'overflow') {
              setFontScale(looser.fontScale);
              setSpacingDensity(looser.spacingDensity);
              return;
            }
          }
        }
      }
    }
  }, [layoutStatus, autoDistribute, activeVersionId, versions, fontScale, spacingDensity, cvData.experience, experiencesOnFirstPage]);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const cvRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // "Antes (Original)" = snapshot del CV que se cargó para esta versión.
  // Si es una versión antigua sin snapshot, usamos el perfil base cargado por el
  // usuario (mismo nombre) antes de caer en la plantilla de ejemplo.
  const getOriginalVersionData = (version?: CVVersion | null): CVData => {
    if (!version) return DEFAULT_CV;
    if (version.originalData) {
      return ensureCvDataDefaults(cloneCvData(version.originalData));
    }
    if (
      masterProfile?.personalInfo?.name &&
      version.data?.personalInfo?.name &&
      version.data.personalInfo.name.trim().toLowerCase() === masterProfile.personalInfo.name.trim().toLowerCase()
    ) {
      return ensureCvDataDefaults(cloneCvData(masterProfile));
    }
    return getTemplateBaseData(version.templateType);
  };

  const getBaseTemplateData = (): CVData => {
    if (!activeVersionId) return DEFAULT_CV;
    return getOriginalVersionData(versions.find(v => v.id === activeVersionId));
  };

  const activeVersionForPreview = versions.find(v => v.id === activeVersionId);
  const hasChanges =
    JSON.stringify(cvData) !== JSON.stringify(getBaseTemplateData()) ||
    !!activeVersionForPreview?.adaptedFromOriginal;

  // Search & Filter state for CV versions panel
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTemplateFilter, setSelectedTemplateFilter] = useState<'all' | 'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom'>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Dynamic top skills across all versions for fast 1-click filter pills
  const topGlobalSkills = useMemo(() => {
    const counts: Record<string, number> = {};
    versions.forEach(v => {
      v.data?.skills?.forEach(cat => {
        if (cat.items) {
          cat.items.split(/[,•;|\/]/).forEach(item => {
            const clean = item.trim();
            if (clean && clean.length >= 2 && clean.length <= 25) {
              counts[clean] = (counts[clean] || 0) + 1;
            }
          });
        }
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tech]) => tech);
  }, [versions]);

  // Sort versions by lastModified (most recently updated/generated first)
  const sortedVersions = useMemo(() => {
    return [...versions].sort((a, b) => {
      const timeA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
      const timeB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
      return timeB - timeA;
    });
  }, [versions]);

  // Memoized search and filtering
  const { filteredVersions, isSearchActive, totalMatchesCount } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let processed = sortedVersions.filter(v => !v.isDraft).map(v => {
      const matchInfo = getVersionSearchMatch(v, q);
      return {
        version: v,
        ...matchInfo
      };
    });

    if (selectedTemplateFilter !== 'all') {
      processed = processed.filter(item => item.version.templateType === selectedTemplateFilter);
    }

    if (q) {
      processed = processed.filter(item => item.matched);
    }

    return {
      filteredVersions: processed,
      isSearchActive: Boolean(q || selectedTemplateFilter !== 'all'),
      totalMatchesCount: processed.length
    };
  }, [sortedVersions, searchQuery, selectedTemplateFilter]);

  // Sync state to localStorage when versions change
  useEffect(() => {
    localStorage.setItem('cv_expert_versions', JSON.stringify(versions));
  }, [versions]);

  // Sync activeVersionId to localStorage when it changes
  useEffect(() => {
    if (activeVersionId) {
      localStorage.setItem('cv_expert_active_version_id', activeVersionId);
    } else {
      localStorage.removeItem('cv_expert_active_version_id');
    }
  }, [activeVersionId]);

  // Sync creation modal preferences to localStorage
  useEffect(() => {
    if (selectedTemplate && selectedTemplate !== 'upload') {
      localStorage.setItem('cv_last_selected_template', selectedTemplate);
    }
  }, [selectedTemplate]);

  useEffect(() => {
    if (createModalStep === 'templates') {
      localStorage.setItem('cv_last_creation_method', 'template');
    } else if (createModalStep === 'upload') {
      localStorage.setItem('cv_last_creation_method', 'upload');
    } else if (createModalStep === 'selection') {
      if (isCreateModalOpen) {
        localStorage.removeItem('cv_last_creation_method');
      }
    }
  }, [createModalStep, isCreateModalOpen]);

  const skipLoadForVersionIdRef = useRef<string | null>(null);

  // Load active version data into editing context when selection changes
  useEffect(() => {
    if (skipLoadForVersionIdRef.current === activeVersionId) {
      skipLoadForVersionIdRef.current = null;
      return;
    }
    if (activeVersionId) {
      const active = versions.find(v => v.id === activeVersionId);
      if (active) {
        let loadedData = ensureCvDataDefaults(active.data);

        // Apply global photo if it is present in localStorage
        const globalPhoto = localStorage.getItem('cv_expert_global_photo');
        if (globalPhoto) {
          const globalShowPhoto = localStorage.getItem('cv_expert_global_show_photo') !== 'false';
          loadedData = {
            ...loadedData,
            personalInfo: {
              ...loadedData.personalInfo,
              photo: globalPhoto,
              showPhoto: globalShowPhoto
            }
          };
        }

        setCvData(loadedData);
        setChatHistory(active.chatHistory);
        // Cada plantilla usa su paleta nativa (salvo que la versión tenga una propia).
        const activeTheme: ThemeColors = {
          ...getTemplateDefaultTheme(active.templateType),
          ...(active.themeColors || {})
        };
        applyThemePalette(activeTheme);
        // Reset preview mode to original or adapted based on modification status
        const isModified =
          JSON.stringify(loadedData) !== JSON.stringify(getOriginalVersionData(active)) ||
          !!active.adaptedFromOriginal;
        setPreviewMode(isModified ? 'adapted' : 'original');
      }
    }
  }, [activeVersionId]);

  // Save edits of cvData back into the active version
  useEffect(() => {
    if (!activeVersionId) return;
    setVersions(prev => prev.map(v => {
      if (v.id === activeVersionId) {
        return {
          ...v,
          data: cvData,
          lastModified: new Date().toISOString()
        };
      }
      return v;
    }));
  }, [cvData]);

  // Sync core personal info (name, email, phone, location, linkedin, photo) to global localStorage and all other versions
  useEffect(() => {
    if (!cvData?.personalInfo) return;

    const { name, email, phone, location, linkedin, photo, showPhoto } = cvData.personalInfo;

    const prevName = localStorage.getItem('cv_expert_global_name') || '';
    const prevEmail = localStorage.getItem('cv_expert_global_email') || '';
    const prevPhone = localStorage.getItem('cv_expert_global_phone') || '';
    const prevLocation = localStorage.getItem('cv_expert_global_location') || '';
    const prevLinkedin = localStorage.getItem('cv_expert_global_linkedin') || '';
    const prevPhoto = localStorage.getItem('cv_expert_global_photo') || '';
    const prevShowPhoto = localStorage.getItem('cv_expert_global_show_photo') !== 'false';

    const hasChanged =
      (name !== undefined && name !== prevName) ||
      (email !== undefined && email !== prevEmail) ||
      (phone !== undefined && phone !== prevPhone) ||
      (location !== undefined && location !== prevLocation) ||
      (linkedin !== undefined && linkedin !== prevLinkedin) ||
      (photo !== undefined && photo !== prevPhoto) ||
      (showPhoto !== undefined && showPhoto !== prevShowPhoto);

    if (hasChanged) {
      if (name !== undefined) localStorage.setItem('cv_expert_global_name', name);
      if (email !== undefined) localStorage.setItem('cv_expert_global_email', email);
      if (phone !== undefined) localStorage.setItem('cv_expert_global_phone', phone);
      if (location !== undefined) localStorage.setItem('cv_expert_global_location', location);
      if (linkedin !== undefined) localStorage.setItem('cv_expert_global_linkedin', linkedin);
      if (photo !== undefined) localStorage.setItem('cv_expert_global_photo', photo);
      if (showPhoto !== undefined) localStorage.setItem('cv_expert_global_show_photo', showPhoto ? 'true' : 'false');

      setVersions(prev => prev.map(v => {
        if (v.id === activeVersionId) return v; // Skip active version to avoid overwriting ongoing changes
        if (v.data?.personalInfo) {
          return {
            ...v,
            data: {
              ...v.data,
              personalInfo: {
                ...v.data.personalInfo,
                name: name !== undefined ? name : v.data.personalInfo.name,
                email: email !== undefined ? email : v.data.personalInfo.email,
                phone: phone !== undefined ? phone : v.data.personalInfo.phone,
                location: location !== undefined ? location : v.data.personalInfo.location,
                linkedin: linkedin !== undefined ? linkedin : v.data.personalInfo.linkedin,
                photo: photo !== undefined ? photo : v.data.personalInfo.photo,
                showPhoto: showPhoto !== undefined ? showPhoto : v.data.personalInfo.showPhoto
              }
            }
          };
        }
        return v;
      }));
    }
  }, [
    cvData?.personalInfo?.name,
    cvData?.personalInfo?.email,
    cvData?.personalInfo?.phone,
    cvData?.personalInfo?.location,
    cvData?.personalInfo?.linkedin,
    cvData?.personalInfo?.photo,
    cvData?.personalInfo?.showPhoto,
    activeVersionId
  ]);

  // Automatically update the default CV name based on the selected template in the modal
  useEffect(() => {
    if (isCreateModalOpen) {
      const candidateName = cvData.personalInfo?.name?.trim();
      const firstName = candidateName ? candidateName.split(' ')[0] : '';
      const prefix = firstName ? `CV ${firstName}` : 'CV';

      if (selectedTemplate === 'esteban') {
        setNewCvName(`${prefix} - ${DEFAULT_CV.personalInfo.title}`);
      } else if (selectedTemplate === 'ejecutivo') {
        setNewCvName(`${prefix} - ${EJECUTIVO_CV.personalInfo.title}`);
      } else if (selectedTemplate === 'minimalista') {
        setNewCvName(`${prefix} - ${MINIMALISTA_CV.personalInfo.title}`);
      } else if (selectedTemplate === 'fotografico') {
        setNewCvName(`${prefix} - ${FOTOGRAFICO_CV.personalInfo.title}`);
      } else if (selectedTemplate === 'upload') {
        setNewCvName(`${prefix} - Importado`);
      }
    }
  }, [selectedTemplate, isCreateModalOpen, cvData]);

  // Save edits of chatHistory back into the active version
  useEffect(() => {
    if (!activeVersionId) return;
    setVersions(prev => prev.map(v => {
      if (v.id === activeVersionId) {
        return {
          ...v,
          chatHistory: chatHistory,
          lastModified: new Date().toISOString()
        };
      }
      return v;
    }));
  }, [chatHistory]);

  // Sync preview mode based on change status
  useEffect(() => {
    if (!hasChanges) {
      setPreviewMode('original');
    } else {
      setPreviewMode((prev) => (prev === 'original' ? 'adapted' : prev));
    }
  }, [hasChanges]);

  // Download PDF client-side using html2canvas & jspdf
  const handleDownloadPdf = async () => {
    // Helper to convert OKLCH and OKLAB to RGB/RGBA strings on the fly for html2canvas compatibility
    const convertOklchToRgb = (colorStr: string): string => {
      if (!colorStr || typeof colorStr !== 'string') return colorStr;

      let result = colorStr;

      // 1. Convert OKLCH to RGB
      if (result.includes('oklch')) {
        // Match oklch(...) supporting one level of nested parentheses (e.g. var(...))
        result = result.replace(/oklch\(((?:[^()]+|\([^()]*\))*)\)/gi, (match, content) => {
          try {
            if (content.includes('from var')) {
              // Heuristics for Tailwind v4 relative colors
              if (content.includes('sky') || content.includes('blue')) {
                return 'rgb(2, 132, 199)'; // sky-600
              }
              if (content.includes('slate') || content.includes('gray') || content.includes('zinc') || content.includes('neutral')) {
                return 'rgb(71, 85, 105)'; // slate-600
              }
              return 'rgb(100, 116, 139)';
            }

            // Replace commas and slashes with spaces to easily split
            const normalized = content.replace(/[,/]/g, ' ').trim();
            const parts = normalized.split(/\s+/);
            if (parts.length < 3) {
              return 'rgb(100, 116, 139)'; // Safe fallback
            }

            // Parse L (Lightness)
            const L_raw = parts[0];
            let L = parseFloat(L_raw);
            if (L_raw.endsWith('%')) {
              L = parseFloat(L_raw) / 100;
            } else if (L > 1) {
              L = L / 100;
            }
            L = Math.max(0, Math.min(1, L));

            // Parse C (Chroma)
            const C_raw = parts[1];
            let C = parseFloat(C_raw);
            if (C_raw.endsWith('%')) {
              C = (parseFloat(C_raw) / 100) * 0.4;
            }
            C = Math.max(0, C);

            // Parse H (Hue)
            const H_raw = parts[2];
            let H = parseFloat(H_raw);
            if (H_raw.endsWith('deg')) {
              H = parseFloat(H_raw);
            } else if (H_raw.endsWith('rad')) {
              H = parseFloat(H_raw) * (180 / Math.PI);
            } else if (H_raw.endsWith('grad')) {
              H = parseFloat(H_raw) * 0.9;
            } else if (H_raw.endsWith('turn')) {
              H = parseFloat(H_raw) * 360;
            }
            if (isNaN(H)) H = 0;

            // Parse A (Alpha)
            let A = 1;
            if (parts.length >= 4) {
              const A_raw = parts[3];
              A = parseFloat(A_raw);
              if (A_raw.endsWith('%')) {
                A = parseFloat(A_raw) / 100;
              }
            }
            if (isNaN(A)) A = 1;
            A = Math.max(0, Math.min(1, A));

            // Convert OKLCH to OKLAB
            const hRad = (H * Math.PI) / 180;
            const lab_a = C * Math.cos(hRad);
            const lab_b = C * Math.sin(hRad);

            // Convert OKLAB to LMS
            const l_lms = L + 0.3963377774 * lab_a + 0.2158037573 * lab_b;
            const m_lms = L - 0.1055613458 * lab_a - 0.0638541728 * lab_b;
            const s_lms = L - 0.0894841775 * lab_a - 1.2914855480 * lab_b;

            // Cube LMS channels
            const l3 = l_lms * l_lms * l_lms;
            const m3 = m_lms * m_lms * m_lms;
            const s3 = s_lms * s_lms * s_lms;

            // LMS to Linear sRGB
            const rLinear = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
            const gLinear = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
            const bLinear = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

            // Linear sRGB to Standard sRGB
            const toSrgb = (c: number) => {
              if (c <= 0.0031308) {
                return 12.92 * c;
              } else {
                return 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
              }
            };

            const outR = Math.max(0, Math.min(255, Math.round(toSrgb(rLinear) * 255)));
            const outG = Math.max(0, Math.min(255, Math.round(toSrgb(gLinear) * 255)));
            const outB = Math.max(0, Math.min(255, Math.round(toSrgb(bLinear) * 255)));

            if (A === 1) {
              return `rgb(${outR}, ${outG}, ${outB})`;
            } else {
              return `rgba(${outR}, ${outG}, ${outB}, ${A})`;
            }
          } catch (e) {
            return 'rgb(100, 116, 139)';
          }
        });
      }

      // 2. Convert OKLAB to RGB
      if (result.includes('oklab')) {
        // Match oklab(...) supporting one level of nested parentheses (e.g. var(...))
        result = result.replace(/oklab\(((?:[^()]+|\([^()]*\))*)\)/gi, (match, content) => {
          try {
            if (content.includes('from var')) {
              // Heuristics for Tailwind v4 relative colors
              if (content.includes('sky') || content.includes('blue')) {
                return 'rgb(2, 132, 199)'; // sky-600
              }
              if (content.includes('slate') || content.includes('gray') || content.includes('zinc') || content.includes('neutral')) {
                return 'rgb(71, 85, 105)'; // slate-600
              }
              return 'rgb(100, 116, 139)';
            }

            const normalized = content.replace(/[,/]/g, ' ').trim();
            const parts = normalized.split(/\s+/);
            if (parts.length < 3) {
              return 'rgb(100, 116, 139)';
            }

            // Parse L (Lightness)
            const L_raw = parts[0];
            let L = parseFloat(L_raw);
            if (L_raw.endsWith('%')) {
              L = parseFloat(L_raw) / 100;
            } else if (L > 1) {
              L = L / 100;
            }
            L = Math.max(0, Math.min(1, L));

            // Parse a
            const a_raw = parts[1];
            let lab_a = parseFloat(a_raw);
            if (a_raw.endsWith('%')) {
              lab_a = (parseFloat(a_raw) / 100) * 0.4;
            }

            // Parse b
            const b_raw = parts[2];
            let lab_b = parseFloat(b_raw);
            if (b_raw.endsWith('%')) {
              lab_b = (parseFloat(b_raw) / 100) * 0.4;
            }

            // Parse A (Alpha)
            let A = 1;
            if (parts.length >= 4) {
              const A_raw = parts[3];
              A = parseFloat(A_raw);
              if (A_raw.endsWith('%')) {
                A = parseFloat(A_raw) / 100;
              }
            }
            if (isNaN(A)) A = 1;
            A = Math.max(0, Math.min(1, A));

            // Convert OKLAB to LMS
            const l_lms = L + 0.3963377774 * lab_a + 0.2158037573 * lab_b;
            const m_lms = L - 0.1055613458 * lab_a - 0.0638541728 * lab_b;
            const s_lms = L - 0.0894841775 * lab_a - 1.2914855480 * lab_b;

            // Cube LMS channels
            const l3 = l_lms * l_lms * l_lms;
            const m3 = m_lms * m_lms * m_lms;
            const s3 = s_lms * s_lms * s_lms;

            // LMS to Linear sRGB
            const rLinear = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
            const gLinear = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
            const bLinear = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

            // Linear sRGB to Standard sRGB
            const toSrgb = (c: number) => {
              if (c <= 0.0031308) {
                return 12.92 * c;
              } else {
                return 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
              }
            };

            const outR = Math.max(0, Math.min(255, Math.round(toSrgb(rLinear) * 255)));
            const outG = Math.max(0, Math.min(255, Math.round(toSrgb(gLinear) * 255)));
            const outB = Math.max(0, Math.min(255, Math.round(toSrgb(bLinear) * 255)));

            if (A === 1) {
              return `rgb(${outR}, ${outG}, ${outB})`;
            } else {
              return `rgba(${outR}, ${outG}, ${outB}, ${A})`;
            }
          } catch (e) {
            return 'rgb(100, 116, 139)';
          }
        });
      }

      return result;
    };

    // html2canvas necesita las páginas visibles en el viewport: si el usuario está en
    // Formulario o Diseño, abrimos la pestaña Documento antes de capturar.
    if (activeTab !== 'document') {
      setActiveTab('document');
      // Esperar a que el observador de redimensionamiento termine de reempaquetar páginas
      await new Promise((resolve) => setTimeout(resolve, 1400));
    } else {
      // Pequeña espera extra por si acabó de cambiar una fuente o contenido
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    const captureResult = getCaptureContainer();
    if (!captureResult) {
      logExport('No se encontró el elemento visual del currículum para exportar.', 'error');
      alert('No se pudo encontrar la vista del currículum para exportar.');
      return;
    }

    const elementId = captureResult.id;
    const element = captureResult.element;

    setIsGeneratingPdf(true);
    logExport(`Iniciando generación de PDF (Contenedor: #${elementId})...`, 'info');

    const originalGetComputedStyle = window.getComputedStyle;

    try {
      // Small pause to let any transition finish and pagination settle
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Hook getComputedStyle to sanitize colors computed dynamically by the browser
      const wrapStyle = (style: CSSStyleDeclaration) => {
        return new Proxy(style, {
          get(target: any, prop: string | symbol) {
            const val = Reflect.get(target, prop);
            if (typeof val === 'string') {
              if (val.includes('oklch') || val.includes('oklab')) {
                return convertOklchToRgb(val);
              }
            }
            if (typeof val === 'function') {
              return val.bind(target);
            }
            return val;
          }
        });
      };

      window.getComputedStyle = function (elt, pseudoElt) {
        const style = originalGetComputedStyle(elt, pseudoElt);
        return wrapStyle(style) as any;
      };

      // 1. Gather all active stylesheets in the parent document and convert oklch colors to rgb on the fly.
      let combinedCss = '';
      for (let i = 0; i < document.styleSheets.length; i++) {
        try {
          const sheet = document.styleSheets[i];
          const rules = sheet.cssRules || sheet.rules;
          if (rules) {
            for (let j = 0; j < rules.length; j++) {
              combinedCss += rules[j].cssText + '\n';
            }
          }
        } catch (e) {
          console.warn('No se pudo leer reglas de hoja de estilos:', e);
        }
      }

      const safeCss = convertOklchToRgb(combinedCss);

      // Find pages by id or by class inside container
      const pageElements = Array.from(element.querySelectorAll('.cv-page-print')) as HTMLElement[];

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [210, 279]
      });

      const capturePage = async (pageElement: HTMLElement, isFirst: boolean, pageNum: number) => {
        logExport(`Renderizando página ${pageNum} en alta resolución...`, 'info');
        const canvas = await html2canvas(pageElement, {
          scale: 2.5, // High resolution scaling
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff',
          windowWidth: PAGE_W,  // Ancho lógico de página
          windowHeight: PAGE_H, // Alto lógico de página (279 mm)
          onclone: (clonedDoc) => {
            const clonedElement = clonedDoc.getElementById(pageElement.id) || clonedDoc.querySelector(`[id="${pageElement.id}"]`) || clonedDoc.querySelector('.cv-page-print');

            if (clonedDoc.defaultView) {
              const origGetComputedStyle = clonedDoc.defaultView.getComputedStyle;
              clonedDoc.defaultView.getComputedStyle = function (elt: any, pseudoElt?: any) {
                const style = origGetComputedStyle(elt, pseudoElt);
                return wrapStyle(style) as any;
              };
            }

            // A. Remove all existing styles and links from the cloned document (except Google Fonts)
            const stylesAndLinks = Array.from(clonedDoc.querySelectorAll('style, link[rel="stylesheet"]'));
            stylesAndLinks.forEach(tag => {
              if (tag.tagName === 'LINK' && (tag.getAttribute('href') || '').includes('fonts.googleapis.com')) {
                return;
              }
              tag.parentNode?.removeChild(tag);
            });

            // B. Inject our sanitized and safe CSS
            const styleTag = clonedDoc.createElement('style');
            styleTag.textContent = safeCss;
            clonedDoc.head.appendChild(styleTag);

            // B2. Sanitize all inline styles in the cloned document
            clonedDoc.querySelectorAll('*').forEach((el: any) => {
              const styleAttr = el.getAttribute('style');
              if (styleAttr && (styleAttr.includes('oklch') || styleAttr.includes('oklab'))) {
                el.setAttribute('style', convertOklchToRgb(styleAttr));
              }
              if (el.style) {
                el.style.textDecoration = 'none';
                el.style.textDecorationLine = 'none';
                if (el.tagName === 'A' || el.tagName === 'SPAN' || el.tagName === 'P') el.style.borderBottom = 'none';
              }
            });

            // C. Force standard A4 sizing and eliminate all unwanted transforms, borders, shadows & margins
            clonedDoc.querySelectorAll('.scale-wrapper').forEach((w: any) => {
              w.style.setProperty('transform', 'none', 'important');
              w.style.setProperty('width', `${PAGE_W}px`, 'important');
              w.style.setProperty('min-width', `${PAGE_W}px`, 'important');
              w.style.setProperty('max-width', `${PAGE_W}px`, 'important');
              w.style.setProperty('height', `${PAGE_H}px`, 'important');
              w.style.setProperty('min-height', `${PAGE_H}px`, 'important');
              w.style.setProperty('max-height', `${PAGE_H}px`, 'important');
              w.style.setProperty('margin', '0', 'important');
              w.style.setProperty('padding', '0', 'important');
              w.style.setProperty('overflow', 'visible', 'important');
            });

            clonedDoc.querySelectorAll('.cv-page-print').forEach((p: any) => {
              p.style.setProperty('transform', 'none', 'important');
              p.style.setProperty('transform-origin', 'top left', 'important');
              p.style.setProperty('width', `${PAGE_W}px`, 'important');
              p.style.setProperty('min-width', `${PAGE_W}px`, 'important');
              p.style.setProperty('max-width', `${PAGE_W}px`, 'important');
              p.style.setProperty('height', `${PAGE_H}px`, 'important');
              p.style.setProperty('min-height', `${PAGE_H}px`, 'important');
              p.style.setProperty('max-height', `${PAGE_H}px`, 'important');
              p.style.setProperty('margin', '0', 'important');
              p.style.setProperty('box-shadow', 'none', 'important');
              p.style.setProperty('border', 'none', 'important');
              p.style.setProperty('box-sizing', 'border-box', 'important');
            });

            if (clonedElement) {
              (clonedElement as HTMLElement).style.setProperty('width', `${PAGE_W}px`, 'important');
              (clonedElement as HTMLElement).style.setProperty('min-width', `${PAGE_W}px`, 'important');
              (clonedElement as HTMLElement).style.setProperty('max-width', `${PAGE_W}px`, 'important');
              (clonedElement as HTMLElement).style.setProperty('height', `${PAGE_H}px`, 'important');
              (clonedElement as HTMLElement).style.setProperty('min-height', `${PAGE_H}px`, 'important');
              (clonedElement as HTMLElement).style.setProperty('max-height', `${PAGE_H}px`, 'important');
              (clonedElement as HTMLElement).style.setProperty('margin', '0', 'important');
              (clonedElement as HTMLElement).style.setProperty('box-shadow', 'none', 'important');
              (clonedElement as HTMLElement).style.setProperty('border', 'none', 'important');
              (clonedElement as HTMLElement).style.setProperty('box-sizing', 'border-box', 'important');
            }
          }
        });

        const imgData = canvas.toDataURL('image/png');
        if (!isFirst) {
          pdf.addPage();
        }
        pdf.addImage(imgData, 'PNG', 0, 0, 210, 279, undefined, 'FAST');
      };

      const exportPages = pageElements.length > 0 ? pageElements : [element];
      for (let i = 0; i < exportPages.length; i++) {
        await capturePage(exportPages[i], i === 0, i + 1);
      }

      const activeVersion = versions.find(v => v.id === activeVersionId);
      const rawBaseName = (activeVersion?.name || `${cvData.personalInfo?.name || 'Mi Currículum'} - ${cvData.personalInfo?.title || 'CV'}`).trim();
      const safeFileName = rawBaseName.replace(/[/\\?%*:|"<>]/g, '-').replace(/\s+/g, ' ');
      const fileName = `${safeFileName}.pdf`;
      logExport(`Guardando archivo "${fileName}" en disco...`, 'info');
      pdf.save(fileName);
      logExport(`✓ ¡PDF generado y descargado con éxito!`, 'success');
    } catch (error: any) {
      logExport(`Error al generar PDF: ${error?.message || error}`, 'error');
      console.error('Error al generar PDF:', error);
      alert('Ocurrió un error al generar el archivo PDF descargable.');
    } finally {
      window.getComputedStyle = originalGetComputedStyle;
      setIsGeneratingPdf(false);
    }
  };

  // Escape text inserted into generated printable HTML documents
  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Collect app styles for exported documents. Production builds ship CSS as an
  // external <link href="/assets/...css">; inside blob: popups or about:blank
  // iframes those relative URLs cannot be resolved, so CSS must be inlined.
  const buildInlinedHeadContent = async (): Promise<string> => {
    const nodes = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')) as HTMLElement[];
    const parts: string[] = [];
    for (const el of nodes) {
      if (el.tagName === 'STYLE') {
        parts.push(el.outerHTML);
      } else if (el.tagName === 'LINK') {
        const link = el as HTMLLinkElement;
        const rawHref = link.getAttribute('href') || link.href;
        let absHref = rawHref;
        try {
          absHref = new URL(rawHref, window.location.href).href;
        } catch { /* keep raw href */ }
        try {
          const res = await fetch(absHref);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const css = await res.text();
          const mediaAttr = link.media ? ` media="${escapeHtml(link.media)}"` : '';
          parts.push(`<style data-href="${escapeHtml(absHref)}"${mediaAttr}>${css.replace(/<\/style/gi, '<\\/style')}</style>`);
        } catch (err) {
          console.warn('No se pudo incrustar hoja de estilos, usando enlace absoluto:', absHref, err);
          parts.push(`<link rel="stylesheet" href="${escapeHtml(absHref)}">`);
        }
      }
    }
    return parts.join('\n');
  };

  // Construye un HTML vectorial de impresión robusto tanto para Blink (escritorio) como
  // para WebKit (Chrome/Safari en iOS). Reglas clave:
  //  - Ningún estilo inline de escala en las páginas exportadas (ni transform ni height de pantalla).
  //  - `zoom` en la página lógica dentro de una hoja fija de 202 × 250 mm que cabe en el área
  //    imprimible de iOS incluso cuando ignora @page (evita páginas desbordadas o en blanco).
  //  - La vista previa en pantalla del popup escala solo con variable CSS --screen-zoom.
  // En iOS/iPadOS/Android y móviles (<1024 px) el diálogo de impresión del navegador usa
  // WebKit, que ignora @page y fragmenta las hojas creando páginas blancas intercaladas.
  // En esos dispositivos generamos el PDF directo con jsPDF (1 página lógica = 1 hoja PDF).
  const isMobilePdfDevice = (): boolean => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isIpadDesktopUA = /Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
    return window.innerWidth < 1024 || /iPhone|iPad|iPod|Android/i.test(ua) || isIpadDesktopUA;
  };

  const buildVectorPrintHtml = (
    headContent: string,
    docTitle: string,
    forNewTab: boolean
  ): string | null => {
    const captureResult = getCaptureContainer();
    if (!captureResult) return null;

    const safeTitle = escapeHtml(docTitle.trim());
    const pageNodes = Array.from(captureResult.element.querySelectorAll('.cv-page-print')) as HTMLElement[];
    const cleanPagesHtml = pageNodes.length > 0
      ? pageNodes.map((node) => {
        const clone = node.cloneNode(true) as HTMLElement;
        clone.style.transform = 'none';
        clone.style.transformOrigin = 'top left';
        clone.style.transition = 'none';
        clone.style.animation = 'none';
        clone.style.width = `${PAGE_W}px`;
        clone.style.minWidth = `${PAGE_W}px`;
        clone.style.maxWidth = `${PAGE_W}px`;
        clone.style.height = `${PAGE_H}px`;
        clone.style.minHeight = `${PAGE_H}px`;
        clone.style.maxHeight = `${PAGE_H}px`;
        clone.style.margin = '0';
        clone.style.boxSizing = 'border-box';
        clone.style.boxShadow = 'none';
        clone.style.border = 'none';
        clone.querySelectorAll('.no-print').forEach((np: any) => np.remove());
        return `<div class="cv-sheet">${clone.outerHTML}</div>`;
      }).join('\n')
      : `<div class="cv-sheet">${captureResult.element.innerHTML}</div>`;

    const sharedCss = `
              @page {
                size: ${PRINT_SHEET_W_MM}mm ${PRINT_SHEET_H_MM}mm;
                margin: 0mm !important;
              }
              *, *::before, *::after {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                box-sizing: border-box !important;
              }
              .cv-sheet {
                position: relative;
              }
              .cv-sheet > .cv-page-print {
                transform: none !important;
                transition: none !important;
                animation: none !important;
              }
              @media screen {
                .cv-sheet {
                  width: auto !important;
                  height: auto !important;
                  overflow: visible !important;
                }
                .cv-sheet > .cv-page-print {
                  zoom: var(--screen-zoom, 0.85) !important;
                  width: ${PAGE_W}px !important;
                  height: ${PAGE_H}px !important;
                  min-height: ${PAGE_H}px !important;
                  max-height: ${PAGE_H}px !important;
                  box-shadow: 0 10px 30px rgba(0,0,0,0.45) !important;
                  border: none !important;
                }
              }
              @media print {
                @page {
                  size: ${PRINT_SHEET_W_MM}mm ${PRINT_SHEET_H_MM}mm;
                  margin: 0mm !important;
                }
                html, body {
                  background: #ffffff !important;
                  width: auto !important;
                  height: auto !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  overflow: visible !important;
                }
                .print-banner { display: none !important; }
                .screen-wrap {
                  display: block !important;
                  padding: 0 !important;
                  margin: 0 !important;
                }
                .cv-sheet {
                  display: flex !important;
                  justify-content: center !important;
                  align-items: flex-start !important;
                  width: ${PRINT_SHEET_W_MM}mm !important;
                  height: ${PRINT_SHEET_H_MM}mm !important;
                  min-height: ${PRINT_SHEET_H_MM}mm !important;
                  max-height: ${PRINT_SHEET_H_MM}mm !important;
                  margin: 0 auto !important;
                  padding: 0 !important;
                  overflow: hidden !important;
                  background: #ffffff !important;
                  page-break-after: always !important;
                  break-after: page !important;
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                }
                .cv-sheet:last-child {
                  page-break-after: auto !important;
                  break-after: auto !important;
                }
                .cv-sheet > .cv-page-print {
                  flex: 0 0 auto !important;
                  zoom: ${PRINT_ZOOM} !important;
                  width: ${PAGE_W}px !important;
                  height: ${PAGE_H}px !important;
                  min-height: ${PAGE_H}px !important;
                  max-height: ${PAGE_H}px !important;
                  margin: 0 !important;
                  transform: none !important;
                  box-shadow: none !important;
                  border: none !important;
                  overflow: hidden !important;
                  page-break-inside: avoid !important;
                  break-inside: avoid !important;
                  page-break-after: avoid !important;
                  break-after: avoid !important;
                }
              }
    `;

    const fontsLink = `<link rel="preconnect" href="https://fonts.googleapis.com">
              <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
              <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">`;

    if (!forNewTab) {
      return `
        <!DOCTYPE html>
        <html lang="es">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title>${safeTitle}</title>
            ${fontsLink}
            ${headContent}
            <style>
              html, body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
              .screen-wrap { display: block !important; padding: 0 !important; margin: 0 !important; }
              ${sharedCss}
            </style>
          </head>
          <body>
            <div class="screen-wrap">${cleanPagesHtml}</div>
          </body>
        </html>
      `;
    }

    return `
      <!DOCTYPE html>
      <html lang="es">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>${safeTitle}</title>
          ${fontsLink}
          ${headContent}
          <style>
            html, body { margin: 0; padding: 0; }
            body { background-color: #18181b; color: #f4f4f5; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
            .print-banner {
              position: sticky;
              top: 0;
              z-index: 9999;
              background: #09090b;
              color: white;
              padding: 10px 16px;
              display: flex;
              align-items: center;
              justify-content: space-between;
              gap: 12px;
              border-bottom: 1px solid #27272a;
              box-shadow: 0 4px 20px rgba(0,0,0,0.5);
            }
            .print-banner-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
            .print-title { font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .print-tip { font-size: 11px; color: #a1a1aa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .print-tip strong { color: #e4e4e7; font-weight: 600; }
            .btn-print-now {
              flex: 0 0 auto;
              background: #0284c7;
              color: white;
              font-weight: 700;
              padding: 8px 14px;
              border-radius: 8px;
              border: none;
              cursor: pointer;
              font-size: 12px;
              box-shadow: 0 4px 12px rgba(2,132,199,0.3);
              white-space: nowrap;
            }
            .screen-wrap { display: flex; flex-direction: column; align-items: center; gap: 20px; padding: 18px 12px 48px 12px; }
            @media (max-width: 640px) {
              .print-banner { flex-direction: column; align-items: stretch; padding: 8px 12px; gap: 8px; }
              .btn-print-now { width: 100%; padding: 9px 12px; }
            }
            ${sharedCss}
          </style>
        </head>
        <body>
          <div class="print-banner">
            <div class="print-banner-info">
              <span class="print-title">📄 ${safeTitle}</span>
              <span class="print-tip">Recomendado: Tamaño <strong>A4 o Carta</strong>, Márgenes <strong>Ninguno</strong> y <strong>Gráficos de fondo</strong> activados (si tu navegador usa papel Carta con márgenes, cada hoja ya está adaptada para no partirse).</span>
            </div>
            <button class="btn-print-now" onclick="window.print()">🖨️ Guardar como PDF / Imprimir</button>
          </div>
          <div class="screen-wrap">${cleanPagesHtml}</div>
          <script>
            (function () {
              var PAGE_W = ${PAGE_W};
              function updateScreenZoom() {
                var vw = document.documentElement.clientWidth || window.innerWidth || 800;
                var avail = vw < 840 ? (vw - 24) : 794;
                var z = Math.max(0.3, Math.min(0.89, avail / PAGE_W));
                document.documentElement.style.setProperty('--screen-zoom', z.toFixed(4));
              }
              updateScreenZoom();
              window.addEventListener('resize', updateScreenZoom);
              function triggerPrint() {
                try {
                  window.focus();
                  window.print();
                } catch (e) {
                  console.error(e);
                }
              }
              var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
              Promise.race([ready, new Promise(function (resolve) { setTimeout(resolve, 2500); })])
                .then(function () { setTimeout(triggerPrint, 200); });
            })();
          </script>
        </body>
      </html>
    `;
  };

  // Open clean printable document in new tab (bypasses iframe restrictions)
  const handleOpenInNewTab = async (customHtml?: string, title?: string) => {
    if (!customHtml && isMobilePdfDevice()) {
      logExport('Generando PDF directo adaptado a móvil (sin páginas extra ni cortes)...', 'info');
      await handleDownloadPdf();
      return;
    }
    logExport('Abriendo CV en nueva pestaña para guardar como PDF...', 'info');
    // Open the tab synchronously inside the user gesture so mobile browsers don't block it
    const exportWindow = window.open('', '_blank');
    try {
      const activeVersion = versions.find(v => v.id === activeVersionId);
      const rawTitle = title || activeVersion?.name || `${cvData.personalInfo?.name || 'Mi Currículum'} - ${cvData.personalInfo?.title || 'CV'}`;
      const docTitle = rawTitle.trim();

      let htmlToOpen = customHtml;
      if (!htmlToOpen) {
        const captureResult = getCaptureContainer();
        if (!captureResult) {
          exportWindow?.close();
          logExport('No se encontró el elemento visual del CV.', 'error');
          alert('No se pudo encontrar el currículum para abrir.');
          return;
        }
        const headContent = await buildInlinedHeadContent();
        htmlToOpen = buildVectorPrintHtml(headContent, docTitle, true) || '';
        if (!htmlToOpen) {
          exportWindow?.close();
          logExport('No se pudo preparar el documento de impresión.', 'error');
          return;
        }
      }

      const blob = new Blob([htmlToOpen], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      if (exportWindow) {
        exportWindow.location.replace(url);
        logExport('✓ Pestaña de impresión abierta exitosamente.', 'success');
      } else {
        logExport('Aviso: Ventana bloqueada por el navegador. Descargando enlace directo...', 'warn');
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      }
    } catch (err: any) {
      try { exportWindow?.close(); } catch { /* ignore */ }
      logExport(`Error abriendo pestaña: ${err?.message || err}`, 'error');
    }
  };

  // Trigger browser print dialog with isolated iframe & exact styled vector pages
  const handlePrint = async () => {
    logExport('Iniciando diálogo de guardado/impresión...', 'info');
    setIsExporting(true);

    try {
      const captureResult = getCaptureContainer();
      if (!captureResult) {
        logExport('No se encontró contenedor visual. Ejecutando impresión estándar...', 'warn');
        window.focus();
        window.print();
        setIsExporting(false);
        return;
      }

      const headContent = await buildInlinedHeadContent();
      const activeVersion = versions.find(v => v.id === activeVersionId);
      const docTitle = (activeVersion?.name || `${cvData.personalInfo?.name || 'Mi Currículum'} - ${cvData.personalInfo?.title || 'CV'}`).trim();
      const printHtml = buildVectorPrintHtml(headContent, docTitle, false);
      if (!printHtml) throw new Error('No se pudo compilar el documento vectorial.');

      const printIframe = document.createElement('iframe');
      printIframe.setAttribute('title', 'Print Frame');
      printIframe.style.position = 'fixed';
      printIframe.style.right = '0';
      printIframe.style.bottom = '0';
      printIframe.style.width = '0';
      printIframe.style.height = '0';
      printIframe.style.border = '0';
      printIframe.style.opacity = '0';
      printIframe.style.pointerEvents = 'none';
      document.body.appendChild(printIframe);

      const frameDoc = printIframe.contentWindow?.document;
      if (!frameDoc) {
        logExport('Iframe no accesible por sandbox. Abriendo en nueva pestaña...', 'warn');
        handleOpenInNewTab();
        setIsExporting(false);
        return;
      }

      frameDoc.open();
      frameDoc.write(printHtml);
      frameDoc.close();

      setTimeout(() => {
        try {
          logExport('Invocando print() del navegador...', 'info');
          printIframe.contentWindow?.focus();
          printIframe.contentWindow?.print();
          logExport('✓ Diálogo de impresión invocado correctamente.', 'success');
        } catch (e: any) {
          logExport(`Aviso: Iframe bloqueó print (${e?.message || e}). Usando pestaña nueva...`, 'warn');
          handleOpenInNewTab();
        } finally {
          setTimeout(() => {
            if (document.body.contains(printIframe)) {
              document.body.removeChild(printIframe);
            }
            setIsExporting(false);
          }, 3500);
        }
      }, 600);
    } catch (err: any) {
      logExport(`Error al abrir diálogo: ${err?.message || err}`, 'error');
      console.error('Error triggering print:', err);
      window.focus();
      window.print();
      setIsExporting(false);
    }
  };

  // Select and persist preferred export action (2 options: vector_tab vs direct_download)
  const handleSelectExportOption = (option: 'vector_tab' | 'direct_download', executeNow = true) => {
    setPreferredExportAction(option);
    try {
      localStorage.setItem('cv_expert_preferred_export', option);
    } catch (e) {
      console.error(e);
    }
    setIsExportMenuOpen(false);

    if (executeNow) {
      if (option === 'vector_tab') {
        handleOpenInNewTab();
      } else if (option === 'direct_download') {
        handleDownloadPdf();
      }
    }
  };

  // Main export button click according to chosen preference
  const handleMainExportClick = () => {
    if (preferredExportAction === 'vector_tab') {
      handleOpenInNewTab();
    } else if (preferredExportAction === 'direct_download') {
      handleDownloadPdf();
    }
  };

  // Restore the selected CV version to its default template base
  const handleResetToDefault = () => {
    if (!activeVersionId) return;
    if (window.confirm('¿Estás seguro de que deseas restaurar los datos originales de esta versión? Se perderán las modificaciones actuales.')) {
      const active = versions.find(v => v.id === activeVersionId);
      const baseData = cloneCvData(getOriginalVersionData(active));
      setCvData(baseData);
      setPreviewMode('original');
      setVersions(prev => prev.map(v => v.id === activeVersionId ? { ...v, adaptedFromOriginal: false, lastModified: new Date().toISOString() } : v));
      setChatHistory([]);
      setHighlightSection(null);
    }
  };

  // Helper to format date cleanly
  const formatLastModified = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return 'Fecha desconocida';
      return d.toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return 'Hace poco';
    }
  };

  // Duplicate a CV version
  const handleDuplicateVersion = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const source = versions.find(v => v.id === id);
    if (!source) return;

    const duplicated: CVVersion = {
      ...source,
      id: `cv-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: `${source.name} (Copia)`,
      isBase: false,
      isDraft: false,
      lastModified: new Date().toISOString(),
      data: cloneCvData(source.data),
      originalData: source.originalData ? cloneCvData(source.originalData) : undefined,
      themeColors: source.themeColors ? { ...source.themeColors } : undefined,
      chatHistory: JSON.parse(JSON.stringify(source.chatHistory))
    };

    setVersions(prev => [...prev, duplicated]);
  };

  // Export CV version as backup JSON
  const handleExportVersionJson = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = versions.find(v => v.id === id);
    if (!target) return;

    const jsonStr = JSON.stringify(target, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${target.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-backup.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Delete a CV version
  const handleDeleteVersion = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = versions.find(v => v.id === id);
    if (!target) return;

    if (window.confirm(`¿Estás seguro de que deseas eliminar la versión "${target.name}"? Se perderán todos sus cambios y chat.`)) {
      const updated = versions.filter(v => v.id !== id);
      setVersions(updated);
      if (updated.length === 0) {
        setMasterProfile(null);
        localStorage.removeItem('cv_expert_master_profile');
      }
      if (activeVersionId === id) {
        setActiveVersionId(null);
      }
    }
  };

  // Rename a CV version
  const handleRenameVersion = (id: string, newName: string) => {
    if (!newName.trim()) return;
    setVersions(prev => prev.map(v => {
      if (v.id === id) {
        return {
          ...v,
          name: newName.trim(),
          lastModified: new Date().toISOString()
        };
      }
      return v;
    }));
    setEditingCvId(null);
  };

  // Devuelve la versión base mejorada de referencia para crear nuevas versiones por oferta:
  // 1) la marcada isBase; 2) la primera versión generada tras subir el CV; 3) la más reciente.
  const getPreferredBaseVersion = (list: CVVersion[]): CVVersion | undefined => {
    const nonDrafts = list.filter(v => !v.isDraft);
    if (nonDrafts.length === 0) return undefined;
    const flagged = nonDrafts.find(v => v.isBase);
    if (flagged) return flagged;
    if (masterProfile?.personalInfo?.name) return nonDrafts[0];
    return nonDrafts.slice().sort((a, b) => {
      const tA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
      const tB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
      return tB - tA;
    })[0];
  };

  // Flujo principal "Crear nueva versión": abre el editor con el documento de la versión base
  // y el Asistente IA abierto y enfocado para pegar la oferta. No toca la versión base:
  // trabaja sobre un borrador independiente que se registra en el panel cuando la IA aplica cambios.
  const handleStartNewVersionWithAi = () => {
    const nonDrafts = versions.filter(v => !v.isDraft);
    const baseVersion = getPreferredBaseVersion(nonDrafts);
    const baseData = baseVersion
      ? ensureCvDataDefaults(cloneCvData(baseVersion.data))
      : (masterProfile ? ensureCvDataDefaults(cloneCvData(masterProfile)) : cloneCvData(DEFAULT_CV));

    const tplType: CVVersion['templateType'] = baseVersion?.templateType || 'ejecutivo';
    const palette: ThemeColors = baseVersion?.themeColors
      ? { ...baseVersion.themeColors }
      : getTemplateDefaultTheme(tplType);

    const draftId = `cv-${Date.now()}`;
    draftBaseSnapshotRef.current = cloneCvData(baseData);

    const draftVersion: CVVersion = {
      id: draftId,
      name: 'Nueva versión · borrador IA',
      lastModified: new Date().toISOString(),
      data: cloneCvData(baseData),
      originalData: baseVersion?.originalData ? cloneCvData(baseVersion.originalData) : cloneCvData(baseData),
      adaptedFromOriginal: baseVersion?.adaptedFromOriginal || false,
      themeColors: palette,
      chatHistory: [],
      templateType: tplType,
      isBase: false,
      isDraft: true
    };

    applyThemePalette(palette);
    setVersions(prev => [...prev.filter(v => !v.isDraft), draftVersion]);
    setActiveVersionId(draftId);
    setCvData(cloneCvData(baseData));
    setChatHistory([]);
    setCommittedSessionVersionId(null);
    setActiveTab('document');
    setPreviewMode('adapted');
    setIsCreateModalOpen(false);
    setIsAssistantOpen(true);
    setChatAutoFocus(true);
  };

  // Volver al dashboard descartando borradores que nunca recibieron cambios de la IA
  const handleGoToDashboard = () => {
    const baseSnap = draftBaseSnapshotRef.current;
    let changed = false;
    const cleaned: CVVersion[] = [];
    for (const v of versions) {
      if (!v.isDraft) {
        cleaned.push(v);
        continue;
      }
      changed = true;
      const unchanged = baseSnap && JSON.stringify(v.data) === JSON.stringify(baseSnap);
      if (unchanged && (!v.chatHistory || v.chatHistory.length === 0)) {
        continue; // Borrador sin uso: se descarta
      }
      // Borrador con cambios manuales o chat: se conserva como versión normal en el panel
      cleaned.push({
        ...v,
        isDraft: false,
        name: v.name.includes('borrador') ? `CV adaptado · ${v.data.personalInfo?.title || 'Versión'}` : v.name
      });
    }
    if (changed) {
      setVersions(cleaned);
    }
    draftBaseSnapshotRef.current = null;
    setActiveVersionId(null);
    setIsAssistantOpen(false);
    setChatAutoFocus(false);
    setCommittedSessionVersionId(null);
  };

  const handleCloseAssistant = () => {
    setIsAssistantOpen(false);
    setChatAutoFocus(false);
  };

  const handleSetBaseVersion = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setVersions(prev => prev.map(v => ({ ...v, isBase: v.id === id ? true : false })));
    logExport('Versión base actualizada. Las nuevas adaptaciones partirán de esta.', 'success');
  };

  // Se ejecuta justo antes de aplicar al documento los cambios devueltos por la IA:
  // - En un borrador de "Crear nueva versión": lo confirma como nueva versión registrada (1 por oferta).
  // - Si el usuario está sobre la versión base: crea una versión derivada para no modificar la base.
  // - En otras versiones existentes: mantiene la iteración sobre esa versión.
  const handleBeforeApplyAiCv = (nextCvData: CVData, _instruction: string) => {
    const active = versions.find(v => v.id === activeVersionId);

    const buildTailoredName = (): string => {
      const rawTitle = (nextCvData.personalInfo?.title || 'Adaptación IA').replace(/\s+/g, ' ').trim();
      const shortTitle = rawTitle.length > 46 ? `${rawTitle.slice(0, 45).trim()}…` : rawTitle;
      const firstName = (nextCvData.personalInfo?.name || '').trim().split(' ')[0];
      return `${firstName ? `CV ${firstName}` : 'CV'} · ${shortTitle}`;
    };

    if (active && active.isDraft) {
      let newName = buildTailoredName();
      if (versions.some(v => v.id !== active.id && v.name === newName)) {
        newName = `${newName} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      }
      setVersions(prev => prev.map(v => v.id === active.id ? {
        ...v,
        name: newName,
        isDraft: false,
        data: nextCvData,
        lastModified: new Date().toISOString()
      } : v));
      draftBaseSnapshotRef.current = null;
      setCommittedSessionVersionId(active.id);
      setPreviewMode('adapted');
      setActiveTab('document');
      logExport('Nueva versión creada y registrada en tu panel de versiones.', 'success');
      return;
    }

    if (active && active.isBase) {
      const newId = `cv-${Date.now()}`;
      const newVersion: CVVersion = {
        id: newId,
        name: buildTailoredName(),
        lastModified: new Date().toISOString(),
        data: nextCvData,
        originalData: cloneCvData(active.data),
        adaptedFromOriginal: false,
        themeColors: active.themeColors ? { ...active.themeColors } : { ...themeColors },
        chatHistory: [...chatHistory],
        templateType: active.templateType,
        isBase: false,
        isDraft: false
      };
      skipLoadForVersionIdRef.current = newId;
      setVersions(prev => [...prev.filter(v => !v.isDraft), newVersion]);
      setActiveVersionId(newId);
      setCommittedSessionVersionId(newId);
      setPreviewMode('adapted');
      setActiveTab('document');
      logExport('Se creó una nueva versión desde tu CV base (la versión base no se modificó).', 'success');
    }
  };

  // Create a brand new CV from a template, blank canvas, or file import
  const handleCreateNewVersion = (
    name: string,
    templateType: 'esteban' | 'ejecutivo' | 'minimalista' | 'upload' | 'fotografico' | 'blank' | 'custom',
    fileData?: CVData,
    originalSnapshot?: CVData,
    adaptedFromOriginal?: boolean
  ) => {
    let initialData: CVData;

    if ((templateType === 'upload' || templateType === 'custom') && fileData) {
      initialData = JSON.parse(JSON.stringify(fileData));
    } else if (templateType === 'blank') {
      // Start from scratch with clean empty template
      initialData = JSON.parse(JSON.stringify(EMPTY_CV_DATA));
    } else {
      // Determine base design template
      let templateBase: CVData = DEFAULT_CV;
      if (templateType === 'ejecutivo') {
        templateBase = EJECUTIVO_CV;
      } else if (templateType === 'minimalista') {
        templateBase = MINIMALISTA_CV;
      } else if (templateType === 'fotografico') {
        templateBase = FOTOGRAFICO_CV;
      }

      // If user provided direct fileData (from PDF extraction) or has a masterProfile saved:
      const candidateProfile = fileData || masterProfile;
      if (candidateProfile && candidateProfile.personalInfo?.name) {
        // Merge user's authentic data into the chosen visual template!
        initialData = applyMasterProfileToTemplate(templateBase, candidateProfile);
      } else {
        let baseSource: CVData | null = null;
        if (useLastEditedAsBase) {
          const sameTypeVersions = versions
            .filter(v => v.templateType === templateType)
            .sort((a, b) => {
              const timeA = a.lastModified ? new Date(a.lastModified).getTime() : 0;
              const timeB = b.lastModified ? new Date(b.lastModified).getTime() : 0;
              return timeB - timeA;
            });

          if (sameTypeVersions.length > 0) {
            baseSource = sameTypeVersions[0].data;
          }
        }

        if (baseSource) {
          initialData = JSON.parse(JSON.stringify(baseSource));
        } else {
          initialData = JSON.parse(JSON.stringify(templateBase));
        }
      }
    }

    // Inject global personal info if available
    const globalName = localStorage.getItem('cv_expert_global_name');
    const globalEmail = localStorage.getItem('cv_expert_global_email');
    const globalPhone = localStorage.getItem('cv_expert_global_phone');
    const globalLocation = localStorage.getItem('cv_expert_global_location');
    const globalLinkedin = localStorage.getItem('cv_expert_global_linkedin');
    const globalPhoto = localStorage.getItem('cv_expert_global_photo');
    const globalShowPhoto = localStorage.getItem('cv_expert_global_show_photo') !== 'false';

    if (initialData.personalInfo && templateType !== 'blank') {
      initialData.personalInfo = {
        ...initialData.personalInfo,
        name: globalName || initialData.personalInfo.name,
        email: globalEmail || initialData.personalInfo.email,
        phone: globalPhone || initialData.personalInfo.phone,
        location: globalLocation || initialData.personalInfo.location,
        linkedin: globalLinkedin || initialData.personalInfo.linkedin,
        photo: globalPhoto || initialData.personalInfo.photo,
        showPhoto: globalShowPhoto
      };
    }

    const newId = `cv-${Date.now()}`;
    const storedTemplate: CVVersion['templateType'] =
      templateType === 'upload' || templateType === 'blank' || templateType === 'custom'
        ? 'custom'
        : templateType;
    const templatePalette = getTemplateDefaultTheme(storedTemplate);
    const safeData = ensureCvDataDefaults(initialData);
    const defaultTitle = templateType === 'blank'
      ? 'Currículum en Blanco'
      : `Currículum - ${templateType === 'esteban' ? 'Corporativo Premium' : templateType === 'ejecutivo' ? 'Ejecutivo' : templateType === 'minimalista' ? 'Minimalista' : templateType === 'fotografico' ? 'Fotográfico' : 'Personalizado'}`;

    const newVersion: CVVersion = {
      id: newId,
      name: name.trim() || defaultTitle,
      lastModified: new Date().toISOString(),
      data: safeData,
      originalData: cloneCvData(originalSnapshot || safeData),
      adaptedFromOriginal: Boolean(adaptedFromOriginal),
      themeColors: templatePalette,
      chatHistory: [],
      templateType: storedTemplate
    };

    // La plantilla elegida define a la vez estructura y paleta nativa.
    applyThemePalette(templatePalette);
    setVersions(prev => [...prev, newVersion]);
    setActiveVersionId(newId);
    setIsCreateModalOpen(false);
    setNewCvName('');
  };

  // Handler for ProfileImportModal results
  const handleProfileImported = (
    importedCv: CVData,
    mode: 'create_version' | 'save_master' | 'apply_current' | 'edit_manual' | 'open_assistant',
    summary?: any,
    targetTemplate?: 'esteban' | 'ejecutivo' | 'minimalista' | 'fotografico' | 'custom',
    sourceOriginalData?: CVData | null
  ) => {
    const sanitized = ensureCvDataDefaults(importedCv);
    const chosenTemplate = targetTemplate || 'esteban';
    // Snapshot "Antes (Original)": si el parseo entrega la extracción fiel del
    // documento subido, la guardamos como original real (pre-optimización).
    // Si no (JSON, blanco, copia sin transformar), el original es el mismo dato.
    const originalSnapshot = sourceOriginalData
      ? ensureCvDataDefaults(cloneCvData(sourceOriginalData))
      : cloneCvData(sanitized);
    const wasAdaptedFromUpload = Boolean(sourceOriginalData);

    // Preserve existing photo if imported CV does not provide one
    const existingPhoto = localStorage.getItem('cv_expert_global_photo') || masterProfile?.personalInfo?.photo || cvData?.personalInfo?.photo || '';
    const existingShowPhoto = localStorage.getItem('cv_expert_global_show_photo') !== 'false';
    if ((!sanitized.personalInfo.photo || sanitized.personalInfo.photo.trim() === '') && existingPhoto) {
      sanitized.personalInfo.photo = existingPhoto;
      if (sanitized.personalInfo.showPhoto === undefined) {
        sanitized.personalInfo.showPhoto = existingShowPhoto;
      }
    }

    // La plantilla seleccionada en el paso anterior manda: estructura + paleta nativa.
    const chosenPalette = getTemplateDefaultTheme(chosenTemplate);
    applyThemePalette(chosenPalette);

    // Save as candidate master profile
    setMasterProfile(sanitized);
    localStorage.setItem('cv_expert_master_profile', JSON.stringify(sanitized));

    // Synchronize global personal contact fields
    if (sanitized.personalInfo) {
      if (sanitized.personalInfo.name) localStorage.setItem('cv_expert_global_name', sanitized.personalInfo.name);
      if (sanitized.personalInfo.email) localStorage.setItem('cv_expert_global_email', sanitized.personalInfo.email);
      if (sanitized.personalInfo.phone) localStorage.setItem('cv_expert_global_phone', sanitized.personalInfo.phone);
      if (sanitized.personalInfo.location) localStorage.setItem('cv_expert_global_location', sanitized.personalInfo.location);
      if (sanitized.personalInfo.linkedin) localStorage.setItem('cv_expert_global_linkedin', sanitized.personalInfo.linkedin);
      if (sanitized.personalInfo.photo) localStorage.setItem('cv_expert_global_photo', sanitized.personalInfo.photo);
      localStorage.setItem('cv_expert_global_show_photo', sanitized.personalInfo.showPhoto ? 'true' : 'false');
    }

    // Always synchronize personal info across existing versions so candidate name/contact info never reverts to defaults
    setVersions(prev => prev.map(v => {
      const isTarget = (mode === 'apply_current' || mode === 'edit_manual' || mode === 'open_assistant') && v.id === activeVersionId;
      if (isTarget) {
        return {
          ...v,
          data: sanitized,
          originalData: cloneCvData(originalSnapshot),
          adaptedFromOriginal: wasAdaptedFromUpload,
          templateType: chosenTemplate,
          themeColors: chosenPalette,
          lastModified: new Date().toISOString()
        };
      }
      return {
        ...v,
        data: {
          ...v.data,
          personalInfo: {
            ...v.data.personalInfo,
            name: sanitized.personalInfo.name || v.data.personalInfo.name,
            email: sanitized.personalInfo.email || v.data.personalInfo.email,
            phone: sanitized.personalInfo.phone || v.data.personalInfo.phone,
            location: sanitized.personalInfo.location || v.data.personalInfo.location,
            linkedin: sanitized.personalInfo.linkedin || v.data.personalInfo.linkedin,
            photo: sanitized.personalInfo.photo || v.data.personalInfo.photo,
            showPhoto: sanitized.personalInfo.showPhoto !== undefined ? sanitized.personalInfo.showPhoto : v.data.personalInfo.showPhoto
          }
        }
      };
    }));

    if (mode === 'save_master' || mode === 'edit_manual' || mode === 'apply_current') {
      const candidateFirstName = sanitized.personalInfo?.name?.trim()?.split(' ')[0];
      const candName = candidateFirstName ? `CV ${candidateFirstName}` : 'Currículum Optimizado';

      // El paginado de experiencias es automático en CvPreview (mide bloques
      // reales y evita títulos huérfanos); no forzamos conteos manuales aquí.
      if (activeVersionId) {
        setVersions(prev => prev.map(v => v.id === activeVersionId ? {
          ...v,
          name: v.name.includes('Nuevo') || v.name.includes('Esteban') ? candName : v.name,
          data: sanitized,
          originalData: cloneCvData(originalSnapshot),
          adaptedFromOriginal: wasAdaptedFromUpload,
          templateType: chosenTemplate,
          themeColors: chosenPalette,
          lastModified: new Date().toISOString()
        } : v));
        setCvData(sanitized);
        setPreviewMode(wasAdaptedFromUpload ? 'adapted' : 'original');
        setActiveTab('document');
      } else {
        const newId = `cv-${Date.now()}`;
        const newVersion: CVVersion = {
          id: newId,
          name: candName,
          lastModified: new Date().toISOString(),
          data: sanitized,
          originalData: cloneCvData(originalSnapshot),
          adaptedFromOriginal: wasAdaptedFromUpload,
          themeColors: chosenPalette,
          chatHistory: [],
          templateType: chosenTemplate
        };
        setVersions(prev => [...prev, newVersion]);
        setActiveVersionId(newId);
        setCvData(sanitized);
        setPreviewMode(wasAdaptedFromUpload ? 'adapted' : 'original');
        setActiveTab('document');
      }
    } else if (mode === 'open_assistant') {
      if (activeVersionId) {
        setCvData(sanitized);
        setPreviewMode(wasAdaptedFromUpload ? 'adapted' : 'original');
        setActiveTab('document');
        setIsAssistantOpen(true);
      } else {
        const candName = sanitized.personalInfo.name ? `CV ${sanitized.personalInfo.name}` : 'Currículum Base';
        const newId = `cv-${Date.now()}`;
        const newVersion: CVVersion = {
          id: newId,
          name: candName,
          lastModified: new Date().toISOString(),
          data: sanitized,
          originalData: cloneCvData(originalSnapshot),
          adaptedFromOriginal: wasAdaptedFromUpload,
          themeColors: chosenPalette,
          chatHistory: [],
          templateType: chosenTemplate
        };
        setVersions(prev => [...prev, newVersion]);
        setActiveVersionId(newId);
        setCvData(sanitized);
        setPreviewMode(wasAdaptedFromUpload ? 'adapted' : 'original');
        setActiveTab('document');
        setIsAssistantOpen(true);
      }
    } else if (mode === 'create_version') {
      const candName = sanitized.personalInfo.name ? `CV ${sanitized.personalInfo.name}` : 'Nuevo Currículum Base';
      handleCreateNewVersion(candName, chosenTemplate, sanitized, wasAdaptedFromUpload ? originalSnapshot : undefined, wasAdaptedFromUpload);
    }

    // Marcar la primera versión optimizada tras subir el CV como versión base (si aún no hay una).
    if (mode === 'save_master') {
      setVersions(prev => {
        if (prev.some(v => v.isBase && !v.isDraft)) return prev;
        const nonDrafts = prev.filter(v => !v.isDraft);
        if (nonDrafts.length === 0) return prev;
        const targetId = activeVersionId && nonDrafts.some(v => v.id === activeVersionId)
          ? activeVersionId
          : nonDrafts[nonDrafts.length - 1].id;
        return prev.map(v => ({ ...v, isBase: v.id === targetId }));
      });
    }
  };

  const handleClearMasterProfile = () => {
    if (window.confirm('¿Deseas limpiar el perfil base guardado? Podrás cargar un nuevo PDF o empezar de cero.')) {
      setMasterProfile(null);
      localStorage.removeItem('cv_expert_master_profile');
    }
  };

  const handleRestoreSampleProfile = () => {
    setMasterProfile(DEFAULT_CV);
    localStorage.setItem('cv_expert_master_profile', JSON.stringify(DEFAULT_CV));
  };

  const handleClearCurrentCvToBlank = () => {
    if (window.confirm('¿Deseas limpiar todos los campos del currículum actual para comenzar de cero sin datos?')) {
      setCvData(EMPTY_CV_DATA);
      if (activeVersionId) {
        setVersions(prev => prev.map(v => v.id === activeVersionId ? { ...v, data: EMPTY_CV_DATA, lastModified: new Date().toISOString() } : v));
      }
    }
  };

  // Handle JSON file upload
  const handleJsonFileUpload = (file: File) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        let cvDataToImport: CVData | null = null;
        let importedName = file.name.replace(/\.[^/.]+$/, "");
        let importedChatHistory: ChatMessage[] = [];

        if (parsed.data && parsed.personalInfo === undefined) {
          cvDataToImport = parsed.data;
          if (parsed.name) importedName = parsed.name;
          if (parsed.chatHistory) importedChatHistory = parsed.chatHistory;
        } else if (parsed.personalInfo && parsed.experience) {
          cvDataToImport = parsed;
        }

        if (!cvDataToImport) {
          alert('El archivo JSON no tiene un formato válido de Currículum.');
          return;
        }

        const newId = `cv-${Date.now()}`;
        const importedSanitized = ensureCvDataDefaults(cvDataToImport);
        const customPalette = getTemplateDefaultTheme('custom');
        const newVersion: CVVersion = {
          id: newId,
          name: `Importado: ${importedName}`,
          lastModified: new Date().toISOString(),
          data: importedSanitized,
          originalData: cloneCvData(importedSanitized),
          themeColors: customPalette,
          chatHistory: importedChatHistory,
          templateType: 'custom'
        };

        applyThemePalette(customPalette);
        setVersions(prev => [...prev, newVersion]);
        setActiveVersionId(newId);
        setIsCreateModalOpen(false);
        alert('¡Currículum importado con éxito!');
      } catch (err) {
        alert('Error al leer el archivo JSON. Asegúrate de que sea un archivo JSON válido.');
      }
    };
    reader.readAsText(file);
  };

  const handleOpenUploadAsIs = () => {
    setImportModalPathway('upload_as_is');
    setIsImportModalOpen(true);
  };

  const handleOpenUploadAndTransform = () => {
    setImportModalPathway('upload_and_transform');
    setIsImportModalOpen(true);
  };

  const handleOpenJsonImport = () => {
    setImportModalPathway('json');
    setIsImportModalOpen(true);
  };

  const handleCreateBlankCv = () => {
    const newId = `cv-${Date.now()}`;
    const blankPalette = getTemplateDefaultTheme('esteban');
    const newVersion: CVVersion = {
      id: newId,
      name: 'Nuevo Currículum en Blanco',
      lastModified: new Date().toISOString(),
      data: cloneCvData(EMPTY_CV_DATA),
      originalData: cloneCvData(EMPTY_CV_DATA),
      themeColors: blankPalette,
      chatHistory: [],
      templateType: 'esteban'
    };
    applyThemePalette(blankPalette);
    setMasterProfile(EMPTY_CV_DATA);
    localStorage.setItem('cv_expert_master_profile', JSON.stringify(EMPTY_CV_DATA));
    setVersions(prev => [...prev, newVersion]);
    setActiveVersionId(newId);
    setCvData(EMPTY_CV_DATA);
    setActiveTab('document');
  };

  const handleCreateDemoCv = () => {
    const newId = `cv-demo-${Date.now()}`;
    const demoPalette = getTemplateDefaultTheme('esteban');
    const newVersion: CVVersion = {
      id: newId,
      name: 'Versión Demo (Alex Morales - Full Stack)',
      lastModified: new Date().toISOString(),
      data: cloneCvData(DEFAULT_CV),
      originalData: cloneCvData(DEFAULT_CV),
      themeColors: demoPalette,
      chatHistory: [],
      templateType: 'esteban'
    };
    applyThemePalette(demoPalette);
    setMasterProfile(DEFAULT_CV);
    localStorage.setItem('cv_expert_master_profile', JSON.stringify(DEFAULT_CV));
    setVersions(prev => [...prev, newVersion]);
    setActiveVersionId(newId);
    setCvData(DEFAULT_CV);
    setActiveTab('document');
  };

  if (activeVersionId === null) {
    if (versions.length === 0 || !masterProfile) {
      return (
        <>
          <ZeroStateLanding
            onOpenImportModal={() => {
              setImportModalPathway('upload_and_transform');
              setIsImportModalOpen(true);
            }}
            onCreateDemo={handleCreateDemoCv}
          />

          {/* ─── MODAL CARGAR PERFIL (LINKEDIN / PDF) ─── */}
          <ProfileImportModal
            isOpen={isImportModalOpen}
            onClose={() => setIsImportModalOpen(false)}
            onProfileImported={handleProfileImported}
            currentMasterProfile={masterProfile}
            onClearMasterProfile={handleClearMasterProfile}
            onRestoreSampleProfile={handleRestoreSampleProfile}
            isInsideActiveCv={false}
            initialPathway={importModalPathway}
          />
        </>
      );
    }

    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col font-sans relative">
        {/* Ambient background decoration */}
        <div className="absolute top-0 left-0 right-0 h-96 bg-gradient-to-b from-sky-950/20 to-transparent pointer-events-none" />

        {/* ─── HEADER ─── */}
        <header className="bg-[#09090b]/80 backdrop-blur-md border-b border-zinc-800/80 py-4 px-4 sm:px-6 sticky top-0 z-50 shadow-sm no-print">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-[#0284C7] rounded-lg flex items-center justify-center font-bold text-white italic shrink-0 shadow-lg shadow-sky-500/20">
                CV
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold tracking-tight text-white">
                    CVpiloto
                  </span>
                  <span className="bg-sky-500/10 text-[#38BDF8] text-[10px] font-bold px-2 py-0.5 rounded-full border border-sky-500/20">
                    Panel de Versiones
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Gestiona y adapta versiones de tu currículum con Inteligencia Artificial optimizadas para filtros ATS y ofertas laborales
                </p>
              </div>
            </div>

            {/* Header Action Buttons */}
            <div className="flex items-center flex-nowrap gap-2 w-full md:w-auto justify-start md:justify-end">
              <button
                onClick={() => {
                  setImportModalPathway('upload_and_transform');
                  setIsImportModalOpen(true);
                }}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2.5 text-[11px] sm:text-xs font-semibold text-zinc-100 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-sky-500/30 hover:border-sky-500/60 rounded-xl transition shadow-sm cursor-pointer whitespace-nowrap"
                title="Sube tu CV en PDF, LinkedIn o archivo JSON para crear una nueva versión, editarlo manualmente o usar el Asistente IA"
              >
                <Upload className="w-4 h-4 text-[#38BDF8]" />
                <span>Subir / Cargar CV</span>
              </button>

              <button
                onClick={handleStartNewVersionWithAi}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-2.5 sm:px-5 py-2.5 text-[11px] sm:text-xs font-semibold text-white bg-[#0284C7] hover:bg-sky-600 rounded-xl shadow-lg shadow-sky-500/20 hover:shadow-sky-500/35 transition duration-200 shrink-0 cursor-pointer whitespace-nowrap"
                title="Partir de tu CV base y adaptarlo a una oferta con el Asistente IA"
              >
                <Sparkles className="w-4 h-4" />
                <span>Crear nueva versión</span>
              </button>

              <button
                onClick={handleOpenCreateModal}
                className="flex items-center justify-center gap-2 px-2.5 sm:px-3.5 py-2.5 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 rounded-xl border border-zinc-700/80 transition shrink-0 cursor-pointer"
                title="Crear un currículum eligiendo plantilla o desde cero"
                aria-label="Desde plantilla o en blanco"
              >
                <LayoutTemplate className="w-4 h-4 text-zinc-400" />
                <span className="hidden sm:inline">Desde plantilla</span>
              </button>
            </div>
          </div>
        </header>

        {/* ─── MAIN PANEL / MANTENEDOR ─── */}
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 md:p-8 z-10">

          {/* Hero principal: Crear nueva versión directo con Asistente IA (primera card visible al entrar) */}
          <div
            id="create-version-hero-card"
            onClick={handleStartNewVersionWithAi}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleStartNewVersionWithAi(); } }}
            className="mb-6 p-5 sm:p-7 rounded-2xl border border-sky-500/50 bg-gradient-to-br from-sky-950/55 via-zinc-900/75 to-blue-950/35 hover:border-sky-400/80 transition-all duration-300 cursor-pointer shadow-xl shadow-sky-500/10 hover:shadow-sky-500/20 relative overflow-hidden group"
          >
            <div className="absolute -top-16 -right-12 w-64 h-64 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/30 shrink-0 group-hover:scale-105 transition-transform duration-300">
                  <Sparkles className="w-7 h-7 sm:w-8 sm:h-8" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Crear nueva versión</h2>
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-sky-500/15 text-sky-300 border border-sky-500/30 px-2 py-0.5 rounded-full">
                      Con Asistente IA
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-300 mt-1.5 leading-relaxed max-w-2xl">
                    Parte de tu <strong className="text-white">CV base mejorado</strong> y pega la oferta laboral directamente. La IA adapta el documento frente a ti y la nueva versión queda registrada en tu panel sin tocar la base.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleStartNewVersionWithAi(); }}
                  className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 shadow-lg shadow-sky-500/30 transition cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Abrir chat con mi CV base</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleOpenCreateModal(); }}
                  className="px-3.5 py-3 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-700/80 transition cursor-pointer whitespace-nowrap"
                  title="Crear desde cero eligiendo plantilla o en blanco"
                >
                  Desde plantilla o en blanco
                </button>
              </div>
            </div>
          </div>

          {/* Master Profile Status Banner */}
          <div className="mb-6 p-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
            <div className="flex items-start sm:items-center gap-3 min-w-0 w-full sm:w-auto">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 text-[#38BDF8] flex items-center justify-center shrink-0">
                <FileCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                  <span className="text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-wider whitespace-nowrap">Perfil Base Activo</span>
                  {masterProfile?.personalInfo?.name ? (
                    <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-medium whitespace-nowrap shrink-0">
                      {masterProfile.experience?.length || 0} exp cargadas
                    </span>
                  ) : (
                    <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full font-medium whitespace-nowrap shrink-0">
                      Modo Ejemplo
                    </span>
                  )}
                </div>
                <p
                  className="text-sm sm:text-base font-bold text-white mt-1 leading-snug break-words"
                  title={masterProfile?.personalInfo?.name || 'Plantilla de Ejemplo'}
                >
                  {masterProfile?.personalInfo?.name ? masterProfile.personalInfo.name : 'Plantilla de Ejemplo'}
                </p>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  {masterProfile?.personalInfo?.name
                    ? 'Tus datos reales se sincronizan automáticamente con todas las plantillas seleccionadas.'
                    : 'Puedes cargar tu PDF de LinkedIn para reemplazar los datos de ejemplo por tu experiencia real.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0 pt-3 sm:pt-0 border-t border-zinc-800/70 sm:border-t-0">
              <button
                onClick={() => {
                  setImportModalPathway('upload_and_transform');
                  setIsImportModalOpen(true);
                }}
                className="flex-1 sm:flex-none justify-center px-3 py-2 sm:py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
                <span>{masterProfile?.personalInfo?.name ? 'Actualizar Perfil' : 'Cargar mi Perfil'}</span>
              </button>

              {masterProfile?.personalInfo?.name ? (
                <button
                  onClick={handleClearMasterProfile}
                  className="p-2 sm:px-3 sm:py-1.5 text-zinc-400 hover:text-rose-400 hover:bg-rose-950/20 rounded-lg text-xs font-semibold transition shrink-0"
                  title="Limpiar perfil base"
                  aria-label="Limpiar perfil base"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => handleCreateNewVersion('Currículum en Blanco', 'blank')}
                  className="px-3 py-2 sm:py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Empezar de Cero</span>
                </button>
              )}
            </div>
          </div>

          {/* Stats compactos de versiones guardadas */}
          <div className="mb-6 flex items-center justify-between gap-3 px-4 py-3 bg-zinc-900/40 rounded-xl border border-zinc-800/70">
            <span className="text-xs font-semibold text-zinc-300">Tus versiones guardadas</span>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-zinc-400 whitespace-nowrap"><strong className="text-[#38BDF8] text-sm">{versions.filter(v => !v.isDraft).length}</strong> versiones</span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-400 whitespace-nowrap"><strong className="text-emerald-400 text-sm">{versions.reduce((acc, v) => acc + (v.chatHistory?.length || 0), 0)}</strong> mensajes IA</span>
            </div>
          </div>

          {/* ─── SEARCH & FILTER BAR ─── */}
          <div className="mb-8 p-5 bg-zinc-900/60 rounded-2xl border border-zinc-800 backdrop-blur flex flex-col gap-3.5 shadow-sm">

            {/* Top row: Search input & template selector */}
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">

              {/* Main Search Input */}
              <div className="relative flex-1 group">
                <Search className="w-4 h-4 text-zinc-400 group-focus-within:text-[#38BDF8] absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por tecnología, stack (ej. React, AWS, Python), empresa, cargo, palabra clave o concepto..."
                  className="w-full bg-zinc-950/80 border border-zinc-700/80 hover:border-zinc-600 focus:border-[#38BDF8] rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 transition shadow-inner"
                />
                {searchQuery && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-md transition cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Template Category Filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none shrink-0">
                <span className="text-[11px] font-semibold text-zinc-400 px-1 hidden lg:inline">Plantilla:</span>
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'esteban', label: 'Clásico' },
                  { id: 'ejecutivo', label: 'Ejecutivo' },
                  { id: 'minimalista', label: 'Minimal' },
                  { id: 'fotografico', label: 'Foto' },
                  { id: 'custom', label: 'Custom' },
                ].map((tpl) => {
                  const isActive = selectedTemplateFilter === tpl.id;
                  const count = tpl.id === 'all'
                    ? versions.length
                    : versions.filter(v => v.templateType === tpl.id).length;

                  if (tpl.id !== 'all' && count === 0) return null;

                  return (
                    <button
                      key={tpl.id}
                      onClick={() => setSelectedTemplateFilter(tpl.id as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 border ${isActive
                        ? 'bg-[#0284C7] text-white border-sky-400 shadow-sm shadow-sky-500/20'
                        : 'bg-zinc-950/60 text-zinc-400 hover:text-zinc-200 border-zinc-800 hover:border-zinc-700'
                        }`}
                    >
                      <span>{tpl.label}</span>
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-sky-900/60 text-white' : 'bg-zinc-800 text-zinc-400'
                        }`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

            </div>

            {/* Quick Tech / Stack suggestions row */}
            {topGlobalSkills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-zinc-800/60">
                <div className="flex items-center gap-1 text-[11px] font-medium text-zinc-400 mr-1.5">
                  <Tag className="w-3 h-3 text-[#38BDF8]" />
                  <span>Filtros rápidos de Stack:</span>
                </div>
                {topGlobalSkills.map((tech) => {
                  const isTechActive = searchQuery.toLowerCase().trim() === tech.toLowerCase().trim();
                  return (
                    <button
                      key={tech}
                      onClick={() => {
                        if (isTechActive) {
                          setSearchQuery('');
                        } else {
                          setSearchQuery(tech);
                        }
                      }}
                      className={`text-[11px] px-2.5 py-1 rounded-lg font-mono transition cursor-pointer border flex items-center gap-1 ${isTechActive
                        ? 'bg-[#0284C7] text-white border-sky-400 font-bold shadow-sm shadow-sky-500/30'
                        : 'bg-zinc-950/50 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border-zinc-800 hover:border-zinc-700'
                        }`}
                    >
                      <span>{tech}</span>
                      {isTechActive && <X className="w-3 h-3 ml-0.5" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Search results summary bar */}
            {isSearchActive && (
              <div className="flex items-center justify-between gap-3 pt-2 text-xs border-t border-zinc-800/60">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-zinc-400">
                    Mostrando <strong className="text-white font-bold">{totalMatchesCount}</strong> de <strong className="text-zinc-300">{versions.length}</strong> currículums
                  </span>
                  {searchQuery && (
                    <span className="px-2 py-0.5 rounded-md bg-sky-950/60 border border-sky-500/30 text-[#38BDF8] text-[11px] flex items-center gap-1">
                      Filtro: <strong className="font-semibold text-white font-mono">"{searchQuery}"</strong>
                    </span>
                  )}
                </div>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedTemplateFilter('all');
                  }}
                  className="text-[11px] text-zinc-400 hover:text-sky-400 font-medium underline underline-offset-2 transition cursor-pointer"
                >
                  Restablecer todos los filtros
                </button>
              </div>
            )}

          </div>

          {/* CV GRID */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">

            {/* Empty State when Search filters yield 0 results */}
            {filteredVersions.length === 0 && (
              <div className="col-span-1 md:col-span-2 lg:col-span-3 xl:col-span-3 p-8 rounded-2xl border border-zinc-800/90 bg-zinc-900/30 flex flex-col items-center justify-center text-center">
                <div className="w-14 h-14 rounded-2xl bg-zinc-800/60 border border-zinc-700/60 flex items-center justify-center text-zinc-400 mb-4">
                  <Search className="w-6 h-6 text-sky-400" />
                </div>
                <h3 className="text-base font-bold text-zinc-200">
                  No se encontraron currículums que coincidan
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 max-w-md leading-relaxed">
                  No hay ninguna versión guardada que contenga <strong className="text-sky-400 font-semibold">"{searchQuery}"</strong> en sus habilidades, experiencias, empresas, cargos, resumen o notas.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 mt-5">
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedTemplateFilter('all');
                    }}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 hover:text-white rounded-xl transition cursor-pointer"
                  >
                    Restablecer búsqueda
                  </button>
                  <button
                    onClick={() => handleCreateNewVersion(`CV - ${searchQuery}`, 'esteban')}
                    className="px-4 py-2 bg-[#0284C7] hover:bg-sky-600 text-xs font-semibold text-white rounded-xl shadow-md shadow-sky-500/20 transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Crear versión para "{searchQuery}"</span>
                  </button>
                </div>
              </div>
            )}

            {/* List of Filtered Versions */}
            {filteredVersions.map(({ version: v, matchedAreas, highlightSnippet }) => {
              const isEditingName = editingCvId === v.id;

              // Count details for stats
              const workCount = v.data.experience?.length || 0;
              const skillCount = v.data.skills?.length || 0;
              const chatCount = v.chatHistory?.length || 0;
              const topSkills = extractTopSkills(v.data.skills, 3);

              return (
                <div
                  key={v.id}
                  onClick={() => { setActiveTab('document'); setActiveVersionId(v.id); }}
                  className="bg-zinc-900/40 hover:bg-zinc-900/80 border border-zinc-800/80 hover:border-sky-500/40 rounded-2xl p-5 flex flex-col justify-between min-h-[260px] cursor-pointer hover:shadow-xl hover:shadow-sky-500/5 hover:-translate-y-1 transition-all duration-300 group"
                >
                  <div>
                    {/* Badge & Template Type Indicator */}
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[9px] font-bold tracking-wider px-2 py-0.5 rounded-full uppercase border ${v.templateType === 'esteban'
                          ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                          : v.templateType === 'ejecutivo'
                            ? 'bg-teal-500/10 text-teal-400 border-teal-500/20'
                            : v.templateType === 'minimalista'
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              : v.templateType === 'fotografico'
                                ? 'bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/20'
                                : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                          }`}>
                          {v.templateType === 'esteban' ? 'Corporativo Premium' : v.templateType === 'ejecutivo' ? 'Diseño Ejecutivo' : v.templateType === 'minimalista' ? 'Diseño Minimal' : v.templateType === 'fotografico' ? 'Diseño con Foto' : 'Importado Custom'}
                        </span>
                        {v.isBase && (
                          <span className="text-[9px] font-bold tracking-wider px-2 py-0.5 rounded-full uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                            CV Base
                          </span>
                        )}
                      </div>

                      <span className="text-[10px] text-zinc-500 font-mono">
                        ID: {v.id.substring(0, 8)}
                      </span>
                    </div>

                    {/* Version Name */}
                    {isEditingName ? (
                      <div
                        className="flex items-center gap-1.5 mt-1 z-20"
                        onClick={(e) => e.stopPropagation()} // stop parent click
                      >
                        <input
                          type="text"
                          value={editingCvName}
                          onChange={(e) => setEditingCvName(e.target.value)}
                          className="flex-1 bg-zinc-950 text-xs text-white border border-zinc-700 rounded-lg px-2 py-1 focus:outline-none focus:border-sky-500 font-medium"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameVersion(v.id, editingCvName);
                            if (e.key === 'Escape') setEditingCvId(null);
                          }}
                        />
                        <button
                          onClick={() => handleRenameVersion(v.id, editingCvName)}
                          className="p-1 text-emerald-400 hover:text-emerald-300 hover:bg-zinc-800 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditingCvId(null)}
                          className="p-1 text-rose-400 hover:text-rose-300 hover:bg-zinc-800 rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-1.5 mt-1">
                        <h3 className="font-bold text-white text-sm tracking-tight leading-tight group-hover:text-[#38BDF8] transition-colors duration-200 line-clamp-2">
                          {v.name}
                        </h3>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingCvId(v.id);
                            setEditingCvName(v.name);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-zinc-500 hover:text-white hover:bg-zinc-800 rounded transition shrink-0"
                          title="Renombrar versión"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Subtitle / Personal info inside the CV */}
                    <p className="text-xs text-zinc-400 font-medium mt-1.5 truncate">
                      {v.data.personalInfo?.title || 'Sin Título Profesional'}
                    </p>

                    {/* Search match highlight pill */}
                    {searchQuery.trim() && matchedAreas.length > 0 && (
                      <div className="mt-2.5 p-2 rounded-xl bg-sky-950/40 border border-sky-500/30 text-[11px] flex flex-col gap-1">
                        <div className="flex items-center gap-1 text-[10px] font-bold text-sky-400 uppercase tracking-wider">
                          <Sparkles className="w-3 h-3 text-[#38BDF8]" />
                          <span>Coincide en: {matchedAreas.slice(0, 2).join(', ')}</span>
                        </div>
                        {highlightSnippet && (
                          <p className="text-[10px] text-zinc-300 line-clamp-1 italic font-mono">
                            {highlightSnippet}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Top technologies preview */}
                    {topSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2.5">
                        {topSkills.map((tech, idx) => {
                          const isMatched = searchQuery && tech.toLowerCase().includes(searchQuery.toLowerCase().trim());
                          return (
                            <span
                              key={idx}
                              className={`text-[10px] px-1.5 py-0.5 rounded font-mono border ${isMatched
                                ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 font-bold'
                                : 'bg-zinc-950/80 text-zinc-400 border-zinc-800'
                                }`}
                            >
                              {tech}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-zinc-800/80 text-zinc-500">
                      <div className="flex flex-col">
                        <span className="text-[9px] uppercase tracking-wider font-semibold text-zinc-500">Exp</span>
                        <span className="text-xs text-zinc-300 font-medium mt-0.5">{workCount} {workCount === 1 ? 'cargo' : 'cargos'}</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[9px] uppercase tracking-wider font-semibold text-zinc-500">Habilidades</span>
                        <span className="text-xs text-zinc-300 font-medium mt-0.5">{skillCount} cat.</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[9px] uppercase tracking-wider font-semibold text-zinc-500">Chat IA</span>
                        <span className={`text-xs font-medium mt-0.5 flex items-center gap-0.5 ${chatCount > 0 ? 'text-sky-400' : 'text-zinc-500'}`}>
                          <MessageSquare className="w-3 h-3 shrink-0" />
                          <span>{chatCount}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer metadata & operations */}
                  <div className="mt-5 pt-3.5 border-t border-zinc-800/80 flex items-center justify-between gap-3 text-zinc-500 text-[11px]">

                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                      <span className="truncate" title="Última modificación">
                        {formatLastModified(v.lastModified)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {/* Set / view Base */}
                      <button
                        onClick={(e) => handleSetBaseVersion(v.id, e)}
                        className={`p-1.5 rounded-lg transition ${v.isBase
                          ? 'text-emerald-400 bg-emerald-500/10'
                          : 'text-zinc-400 hover:text-emerald-300 hover:bg-zinc-800'
                          }`}
                        title={v.isBase ? 'Versión base actual para nuevas adaptaciones' : 'Usar como versión base para futuras versiones'}
                        aria-label={v.isBase ? 'Versión base actual' : 'Marcar como versión base'}
                      >
                        <Award className="w-3.5 h-3.5" />
                      </button>

                      {/* Duplicate */}
                      <button
                        onClick={(e) => handleDuplicateVersion(v.id, e)}
                        className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
                        title="Duplicar esta versión"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      {/* Export JSON backup */}
                      <button
                        onClick={(e) => handleExportVersionJson(v.id, e)}
                        className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
                        title="Exportar archivo JSON"
                      >
                        <FileJson className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete */}
                      <button
                        onClick={(e) => handleDeleteVersion(v.id, e)}
                        className="p-1.5 text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                        title="Eliminar versión"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  </div>
                </div>
              );
            })}

          </div>
        </main>

        {/* ─── MODAL CREACIÓN ─── */}
        {isCreateModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-[100] no-print">

            <div
              className="bg-[#1E293B] border border-slate-800 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >

              {/* Modal Header */}
              <div className="border-b border-slate-800 p-5 flex justify-between items-center bg-slate-900/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 bg-sky-600/10 border border-sky-500/20 text-[#38BDF8] rounded-lg flex items-center justify-center">
                    <LayoutTemplate className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base">Crear Nueva Adaptación</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Elige un punto de partida para tu nuevo currículum</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsCreateModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-5">

                {/* 1. Version Name Input (Always visible to keep context) */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Nombre descriptivo de la versión
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. CV Alex Morales - Senior Frontend React Developer"
                    value={newCvName}
                    onChange={(e) => setNewCvName(e.target.value)}
                    className="w-full bg-slate-900 text-white border border-slate-850 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                    required
                  />
                </div>

                {createModalStep === 'selection' && (
                  <div className="space-y-3">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Elige cómo deseas comenzar
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                      {/* Option 1: Elegir con Plantilla */}
                      <div
                        onClick={() => {
                          setCreateModalStep('templates');
                          const lastTemplate = localStorage.getItem('cv_last_selected_template') || 'esteban';
                          setSelectedTemplate(lastTemplate as any);
                          localStorage.setItem('cv_last_creation_method', 'template');
                        }}
                        className="p-5 rounded-xl border border-slate-800 bg-slate-900/30 hover:bg-slate-900/60 hover:border-sky-500/50 transition-all duration-200 cursor-pointer flex flex-col justify-between group relative overflow-hidden"
                      >
                        <div className="flex flex-col gap-3">
                          <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 text-[#38BDF8] flex items-center justify-center group-hover:bg-[#0284C7] group-hover:text-white transition-all duration-200">
                            <LayoutTemplate className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-white text-sm group-hover:text-sky-400 transition-colors duration-150">Elegir con Plantilla</h4>
                              {masterProfile?.personalInfo?.name && (
                                <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.2 rounded font-semibold">
                                  Con tu perfil
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                              Explora diseños profesionales (Base, Ejecutivo, Minimalista o Foto). Aplicará automáticamente tus datos de perfil base.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] font-bold text-sky-400 mt-4">
                          <span>Explorar Plantillas</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      </div>

                      {/* Option 2: Cargar PDF de LinkedIn (Transform) */}
                      <div
                        onClick={() => {
                          setIsCreateModalOpen(false);
                          setImportModalPathway('upload_and_transform');
                          setIsImportModalOpen(true);
                        }}
                        className="p-5 rounded-xl border border-slate-800 bg-slate-900/30 hover:bg-slate-900/60 hover:border-purple-500/50 transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                      >
                        <div className="flex flex-col gap-3">
                          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center group-hover:bg-[#8B5CF6] group-hover:text-white transition-all duration-200">
                            <Sparkles className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-bold text-white text-sm group-hover:text-purple-400 transition-colors duration-150">Cargar con IA a Plantilla</h4>
                              <span className="text-[9px] bg-purple-500/10 text-purple-400 border border-purple-500/20 px-1.5 py-0.2 rounded font-semibold">IA</span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                              Sube tu CV en PDF o LinkedIn. Extraemos tus datos reales y los adaptamos automáticamente a un diseño premium.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] font-bold text-purple-400 mt-4">
                          <span>Transformar con IA</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      </div>

                      {/* Option 3: Subir CV y Editar Tal Cual */}
                      <div
                        onClick={() => {
                          setIsCreateModalOpen(false);
                          setImportModalPathway('upload_as_is');
                          setIsImportModalOpen(true);
                        }}
                        className="p-5 rounded-xl border border-slate-800 bg-slate-900/30 hover:bg-slate-900/60 hover:border-emerald-500/50 transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                      >
                        <div className="flex flex-col gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center group-hover:bg-[#10B981] group-hover:text-white transition-all duration-200">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-bold text-white text-sm group-hover:text-emerald-400 transition-colors duration-150">Editar CV Tal Cual</h4>
                              <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.2 rounded font-semibold">Original</span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                              Sube tu CV y edítalo directamente en el formulario manteniendo su diseño y estructura visual de origen.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-400 mt-4">
                          <span>Editar en formato original</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      </div>

                      {/* Option 4: Cargar Respaldo JSON */}
                      <div
                        onClick={() => {
                          setCreateModalStep('upload');
                          setSelectedTemplate('upload');
                          localStorage.setItem('cv_last_creation_method', 'upload');
                        }}
                        className="p-5 rounded-xl border border-slate-800 bg-slate-900/30 hover:bg-slate-900/60 hover:border-indigo-500/50 transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                      >
                        <div className="flex flex-col gap-3">
                          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center group-hover:bg-indigo-500 group-hover:text-white transition-all duration-200">
                            <Upload className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="font-bold text-white text-sm group-hover:text-indigo-400 transition-colors duration-150">Importar Archivo JSON</h4>
                            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                              Restaura un archivo de respaldo .json exportado previamente para recuperar tu currículum e historial.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] font-bold text-indigo-400 mt-4">
                          <span>Subir Respaldo</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </div>
                      </div>

                    </div>
                  </div>
                )}

                {createModalStep === 'templates' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => setCreateModalStep('selection')}
                        className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition"
                      >
                        <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
                        <span>Volver</span>
                      </button>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Paso 2: Seleccionar Plantilla
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                        Selecciona un diseño de la Galería
                      </label>
                      <div className="flex items-center gap-2 bg-slate-900/60 border border-slate-800 px-3 py-1.5 rounded-xl cursor-pointer hover:bg-slate-900 transition shrink-0">
                        <input
                          type="checkbox"
                          id="useLastEditedAsBase"
                          checked={useLastEditedAsBase}
                          onChange={(e) => setUseLastEditedAsBase(e.target.checked)}
                          className="w-4 h-4 rounded text-sky-500 focus:ring-sky-500 bg-slate-950 border-slate-800 cursor-pointer"
                        />
                        <label htmlFor="useLastEditedAsBase" className="text-[11px] font-bold text-slate-300 cursor-pointer select-none">
                          Usar última edición guardada de cada plantilla
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Template A: Esteban Base (Clásica) */}
                      <div
                        onClick={() => setSelectedTemplate('esteban')}
                        className={`relative rounded-xl border cursor-pointer overflow-hidden p-2.5 transition-all duration-300 ${selectedTemplate === 'esteban'
                          ? 'bg-sky-500/10 border-sky-500 shadow-xl shadow-sky-500/20 ring-2 ring-sky-500/40 scale-[1.02]'
                          : 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60 hover:shadow-lg hover:scale-[1.01]'
                          }`}
                      >
                        {/* Last Edited indicator badge */}
                        {lastEditedEsteban && useLastEditedAsBase && (
                          <div className="absolute top-3 left-3 bg-emerald-500/95 text-white font-extrabold text-[8px] px-2 py-0.5 rounded shadow border border-emerald-400/50 uppercase tracking-wider flex items-center gap-1 z-10 animate-pulse">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            <span>Carga última edición ({formatLastModified(lastEditedEsteban.lastModified).split(',')[0]})</span>
                          </div>
                        )}
                        {/* A4 Document Miniature */}
                        <div
                          className="w-full bg-white p-2.5 flex flex-col justify-between select-none rounded shadow-md border border-slate-100 overflow-hidden"
                          style={{ aspectRatio: '1 / 1.414' }}
                        >
                          <div>
                            {/* Header banner matching Esteban (#0F172A) */}
                            <div className="bg-[#0F172A] p-1.5 rounded-t-sm flex justify-between items-center shrink-0">
                              <div className="flex flex-col gap-0.5 max-w-[65%] text-left">
                                <div className="text-[5px] font-extrabold text-white leading-none truncate">
                                  {cvData.personalInfo.name}
                                </div>
                                <div className="text-[2.8px] font-bold text-[#38BDF8] leading-none truncate mt-0.5">
                                  {cvData.personalInfo.title}
                                </div>
                              </div>
                              <div className="flex flex-col gap-0.5 items-end text-[1.8px] text-slate-300 leading-none max-w-[33%] truncate">
                                <div>{cvData.personalInfo.email}</div>
                                <div>{cvData.personalInfo.location?.split(',')[0]}</div>
                              </div>
                            </div>

                            {/* Tagline bar matching Esteban (#0284C7) */}
                            <div className="bg-[#0284C7] px-1.5 py-0.5 w-full shrink-0 flex items-center justify-center">
                              <div className="text-[2px] font-bold text-white text-center tracking-wide truncate max-w-full uppercase">
                                {cvData.personalInfo.tagline}
                              </div>
                            </div>

                            {/* Body content with sky-blue headers and single-column layout */}
                            <div className="px-1.5 py-1 space-y-1 overflow-hidden text-slate-800">
                              {/* Profil Section */}
                              <div className="space-y-0.5 text-left">
                                <div className="text-[3px] font-extrabold text-[#0284C7] tracking-wider uppercase">Perfil Profesional</div>
                                <div className="h-[0.5px] bg-[#0284C7]/20 w-full rounded-sm"></div>
                                <div className="text-[2px] text-slate-600 leading-[1.1] line-clamp-2 overflow-hidden text-justify">
                                  {cvData.profile}
                                </div>
                              </div>

                              {/* Skills Section */}
                              <div className="space-y-0.5 text-left">
                                <div className="text-[3px] font-extrabold text-[#0284C7] tracking-wider uppercase">Habilidades Destacadas</div>
                                <div className="h-[0.5px] bg-[#0284C7]/20 w-full rounded-sm"></div>
                                <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5">
                                  {cvData.skills.slice(0, 4).map((skill, i) => (
                                    <div key={i} className="leading-none">
                                      <span className="text-[2px] font-bold text-slate-800 block truncate">{skill.category}</span>
                                      <span className="text-[1.8px] text-slate-500 block truncate">{skill.items}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Experience Section */}
                              <div className="space-y-0.5 text-left">
                                <div className="text-[3px] font-extrabold text-[#0284C7] tracking-wider uppercase">Experiencia Laboral</div>
                                <div className="h-[0.5px] bg-[#0284C7]/20 w-full rounded-sm"></div>
                                <div className="space-y-1">
                                  {cvData.experience.map((exp, i) => (
                                    <div key={i} className="space-y-0.5">
                                      <div className="flex justify-between items-center leading-none">
                                        <span className="text-[2px] font-extrabold text-slate-800 truncate max-w-[70%]">{exp.role}</span>
                                        <span className="text-[1.6px] text-slate-400 shrink-0">{exp.period?.split('(')[0]}</span>
                                      </div>
                                      <div className="text-[1.6px] font-semibold text-[#0284C7] leading-none truncate">{exp.company}</div>
                                      <div className="space-y-[0.3px] pl-0.5">
                                        {exp.bullets?.map((bullet, bIndex) => (
                                          <div key={bIndex} className="flex items-start gap-0.5">
                                            <span className="text-[1.6px] text-[#0284C7] leading-none shrink-0">•</span>
                                            <span className="text-[1.6px] text-slate-500 leading-tight line-clamp-1 truncate w-full" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              {/* Old Experience Section Removed */}
                              <div className="hidden">
                                <div className="h-[0.5px] bg-[#0284C7]/20 w-full rounded-sm"></div>

                                {/* Job 1 */}
                                <div className="space-y-0.5">
                                  <div className="flex justify-between items-center">
                                    <div className="h-[1.5px] w-20 bg-slate-800 rounded-sm"></div>
                                    <div className="h-[1px] w-6 bg-slate-400 rounded-sm"></div>
                                  </div>
                                  <div className="h-[1px] w-24 bg-[#0284C7]/60 rounded-sm"></div>
                                  <div className="flex items-start gap-1 pl-1">
                                    <span className="text-[2px] text-[#0284C7] leading-none">•</span>
                                    <div className="h-[1px] w-full bg-slate-200 rounded-sm mt-0.5"></div>
                                  </div>
                                  <div className="flex items-start gap-1 pl-1">
                                    <span className="text-[2px] text-[#0284C7] leading-none">•</span>
                                    <div className="h-[1px] w-11/12 bg-slate-200 rounded-sm mt-0.5"></div>
                                  </div>
                                </div>

                                {/* Job 2 */}
                                <div className="space-y-0.5 pt-0.5">
                                  <div className="flex justify-between items-center">
                                    <div className="h-[1.5px] w-16 bg-slate-800 rounded-sm"></div>
                                    <div className="h-[1px] w-6 bg-slate-400 rounded-sm"></div>
                                  </div>
                                  <div className="h-[1px] w-20 bg-[#0284C7]/60 rounded-sm"></div>
                                  <div className="flex items-start gap-1 pl-1">
                                    <span className="text-[2px] text-[#0284C7] leading-none">•</span>
                                    <div className="h-[1px] w-full bg-slate-200 rounded-sm mt-0.5"></div>
                                  </div>
                                </div>
                              </div>

                              {/* Education Section */}
                              <div className="space-y-0.5 text-left pt-0.5">
                                <div className="text-[3px] font-extrabold text-[#0284C7] tracking-wider uppercase">Educación</div>
                                <div className="h-[0.5px] bg-[#0284C7]/20 w-full rounded-sm"></div>
                                <div className="flex justify-between items-start leading-none">
                                  <div className="max-w-[75%]">
                                    <span className="text-[2.2px] font-bold text-slate-800 block truncate">{cvData.education?.degree}</span>
                                    <span className="text-[1.8px] text-slate-500 block truncate">{cvData.education?.institution}</span>
                                  </div>
                                  <span className="text-[1.8px] text-slate-400 shrink-0">{cvData.education?.period}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Footer */}
                          <div className="border-t border-slate-100 pt-1 flex justify-between items-center shrink-0">
                            <div className="h-[0.5px] w-12 bg-slate-300 rounded-sm"></div>
                            <span className="text-[3px] text-slate-400 font-bold uppercase tracking-wider">Pág. 1 de 2</span>
                          </div>
                        </div>

                        {/* Title Floating Badge */}
                        <div className="absolute bottom-3 left-3 bg-slate-900/90 text-white font-extrabold text-[8px] px-2 py-0.5 rounded shadow border border-slate-700/50 uppercase backdrop-blur-sm tracking-wider flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full bg-sky-400"></span>
                          <span>Clásico Corporativo</span>
                        </div>

                        {/* Checkmark indicator */}
                        {selectedTemplate === 'esteban' && (
                          <div className="absolute top-3 right-3 bg-sky-500 text-white p-0.5 rounded-full shadow border border-sky-400/50">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>

                      {/* Template B: Ejecutivo TI */}
                      <div
                        onClick={() => setSelectedTemplate('ejecutivo')}
                        className={`relative rounded-xl border cursor-pointer overflow-hidden p-2.5 transition-all duration-300 ${selectedTemplate === 'ejecutivo'
                          ? 'bg-teal-500/10 border-teal-500 shadow-xl shadow-teal-500/20 ring-2 ring-teal-500/40 scale-[1.02]'
                          : 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60 hover:shadow-lg hover:scale-[1.01]'
                          }`}
                      >
                        {/* Last Edited indicator badge */}
                        {lastEditedEjecutivo && useLastEditedAsBase && (
                          <div className="absolute top-3 left-3 bg-emerald-500/95 text-white font-extrabold text-[8px] px-2 py-0.5 rounded shadow border border-emerald-400/50 uppercase tracking-wider flex items-center gap-1 z-10 animate-pulse">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            <span>Carga última edición ({formatLastModified(lastEditedEjecutivo.lastModified).split(',')[0]})</span>
                          </div>
                        )}
                        {/* A4 Document Miniature */}
                        <div
                          className="w-full bg-white p-2.5 flex flex-col justify-between select-none rounded shadow-md border border-slate-100 overflow-hidden"
                          style={{ aspectRatio: '1 / 1.414' }}
                        >
                          <div>
                            {/* Header banner matching Ejecutivo (#0F1E2C) */}
                            <div className="bg-[#0F1E2C] p-1.5 rounded-t-sm flex justify-between items-center shrink-0">
                              <div className="flex flex-col gap-0.5 max-w-[65%] text-left">
                                <div className="text-[5px] font-extrabold text-white leading-none truncate">
                                  {cvData.personalInfo.name}
                                </div>
                                <div className="text-[2.8px] font-bold text-[#2DD4BF] leading-none truncate mt-0.5">
                                  {cvData.personalInfo.title}
                                </div>
                              </div>
                              <div className="flex flex-col gap-0.5 items-end text-[1.8px] text-slate-300 leading-none max-w-[33%] truncate">
                                <div>{cvData.personalInfo.email}</div>
                                <div>{cvData.personalInfo.location?.split(',')[0]}</div>
                              </div>
                            </div>

                            {/* Tagline bar matching Ejecutivo (#0D9488) */}
                            <div className="bg-[#0D9488] px-1.5 py-0.5 w-full shrink-0 flex items-center justify-center">
                              <div className="text-[2px] font-bold text-white text-center tracking-wide truncate max-w-full uppercase">
                                {cvData.personalInfo.tagline}
                              </div>
                            </div>

                            {/* Body content with 2-column layout */}
                            <div className="flex gap-2 mt-2">
                              {/* Left Column (33%) */}
                              <div className="w-[33%] border-r border-slate-100 pr-1 space-y-2">
                                {/* Contacto */}
                                <div className="space-y-0.5 text-left">
                                  <div className="text-[2.5px] font-extrabold text-[#0D9488] uppercase tracking-wider">Contacto</div>
                                  <div className="text-[1.8px] text-slate-600 leading-tight truncate">{cvData.personalInfo.phone}</div>
                                  <div className="text-[1.8px] text-slate-600 leading-tight truncate">{cvData.personalInfo.linkedin}</div>
                                </div>

                                {/* Habilidades */}
                                <div className="space-y-0.5 text-left pt-1">
                                  <div className="text-[2.5px] font-extrabold text-[#0D9488] uppercase tracking-wider">Habilidades</div>
                                  <div className="space-y-1">
                                    {cvData.skills.slice(0, 3).map((skill, i) => (
                                      <div key={i} className="leading-none">
                                        <span className="text-[1.8px] font-bold text-slate-700 block truncate">{skill.category}</span>
                                        <span className="text-[1.5px] text-slate-500 block truncate">{skill.items}</span>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Educación */}
                                <div className="space-y-0.5 text-left pt-1">
                                  <div className="text-[2.5px] font-extrabold text-[#0D9488] uppercase tracking-wider">Educación</div>
                                  <div className="space-y-0.5 leading-none">
                                    <span className="text-[1.8px] font-bold text-slate-700 block truncate">{cvData.education?.degree}</span>
                                    <span className="text-[1.5px] text-slate-500 block truncate">{cvData.education?.institution}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Right Column (67%) */}
                              <div className="flex-1 space-y-1.5 pl-0.5">
                                {/* Profil Section */}
                                <div className="space-y-0.5 text-left">
                                  <div className="text-[2.5px] font-extrabold text-[#0D9488] uppercase tracking-wider">Perfil</div>
                                  <div className="h-[0.5px] bg-[#0D9488]/20 w-full rounded-sm"></div>
                                  <div className="text-[1.8px] text-slate-600 leading-[1.1] line-clamp-2 overflow-hidden text-justify">
                                    {cvData.profile}
                                  </div>
                                </div>

                                {/* Experience Section */}
                                <div className="space-y-1 text-left">
                                  <div className="text-[2.5px] font-extrabold text-[#0D9488] uppercase tracking-wider">Experiencia</div>
                                  <div className="h-[0.5px] bg-[#0D9488]/20 w-full rounded-sm"></div>

                                  <div className="space-y-1">
                                    {cvData.experience.map((exp, i) => (
                                      <div key={i} className="space-y-0.5">
                                        <div className="flex justify-between items-center leading-none">
                                          <span className="text-[1.8px] font-bold text-slate-800 truncate max-w-[70%]">{exp.role}</span>
                                          <span className="text-[1.4px] text-slate-400 shrink-0">{exp.period?.split('(')[0]}</span>
                                        </div>
                                        <div className="text-[1.4px] font-semibold text-[#0D9488] leading-none truncate">{exp.company}</div>
                                        <div className="space-y-[0.3px] pl-0.5">
                                          {exp.bullets?.map((bullet, bIndex) => (
                                            <div key={bIndex} className="flex items-start gap-0.5">
                                              <span className="text-[1.4px] text-[#0D9488] leading-none shrink-0">•</span>
                                              <span className="text-[1.4px] text-slate-500 leading-tight line-clamp-1 truncate w-full" dangerouslySetInnerHTML={{ __html: bullet }}></span>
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
                          <div className="border-t border-slate-100 pt-1 flex justify-between items-center shrink-0">
                            <div className="h-[0.5px] w-12 bg-[#0D9488]/30 rounded-sm"></div>
                            <span className="text-[3px] text-slate-400 font-bold uppercase tracking-wider">Pág. 1 de 2</span>
                          </div>
                        </div>

                        {/* Title Floating Badge */}
                        <div className="absolute bottom-3 left-3 bg-slate-900/90 text-white font-extrabold text-[8px] px-2 py-0.5 rounded shadow border border-slate-700/50 uppercase backdrop-blur-sm tracking-wider flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full bg-teal-400"></span>
                          <span>Ejecutivo TI</span>
                        </div>

                        {/* Checkmark indicator */}
                        {selectedTemplate === 'ejecutivo' && (
                          <div className="absolute top-3 right-3 bg-teal-500 text-white p-0.5 rounded-full shadow border border-teal-400/50">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>

                      {/* Template C: Minimalista Cloud */}
                      <div
                        onClick={() => setSelectedTemplate('minimalista')}
                        className={`relative rounded-xl border cursor-pointer overflow-hidden p-2.5 transition-all duration-300 ${selectedTemplate === 'minimalista'
                          ? 'bg-amber-500/10 border-amber-500 shadow-xl shadow-amber-500/20 ring-2 ring-amber-500/40 scale-[1.02]'
                          : 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60 hover:shadow-lg hover:scale-[1.01]'
                          }`}
                      >
                        {/* Last Edited indicator badge */}
                        {lastEditedMinimalista && useLastEditedAsBase && (
                          <div className="absolute top-3 left-3 bg-emerald-500/95 text-white font-extrabold text-[8px] px-2 py-0.5 rounded shadow border border-emerald-400/50 uppercase tracking-wider flex items-center gap-1 z-10 animate-pulse">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            <span>Carga última edición ({formatLastModified(lastEditedMinimalista.lastModified).split(',')[0]})</span>
                          </div>
                        )}
                        {/* A4 Document Miniature */}
                        <div
                          className="w-full bg-white p-2.5 flex flex-col justify-between select-none rounded shadow-md border border-slate-100 overflow-hidden"
                          style={{ aspectRatio: '1 / 1.414' }}
                        >
                          <div>
                            {/* Minimalist Header (Transparent, clean text) */}
                            <div className="border-b border-slate-200 pb-1 flex justify-between items-end shrink-0">
                              <div className="flex flex-col gap-0.5 text-left max-w-[65%]">
                                <div className="text-[5px] font-extrabold text-slate-950 leading-none truncate">
                                  {cvData.personalInfo.name}
                                </div>
                                <div className="text-[2.8px] font-bold text-slate-600 leading-none truncate mt-0.5">
                                  {cvData.personalInfo.title}
                                </div>
                              </div>
                              <div className="flex flex-col gap-0.5 items-end text-[1.8px] text-slate-500 leading-none max-w-[33%] truncate">
                                <div>{cvData.personalInfo.email}</div>
                                <div>{cvData.personalInfo.location?.split(',')[0]}</div>
                              </div>
                            </div>

                            {/* Tagline style (border left gray) */}
                            <div className="border-l-2 border-slate-900 pl-1.5 bg-slate-50 py-0.5 mt-1 text-left">
                              <div className="text-[1.8px] font-semibold text-slate-600 leading-none truncate">{cvData.personalInfo.tagline}</div>
                            </div>

                            {/* Body content with asymmetrical side headings */}
                            <div className="mt-2 space-y-2 text-slate-800">
                              {/* Perfil Row */}
                              <div className="flex gap-1">
                                <div className="w-[1cm] shrink-0 text-left">
                                  <div className="text-[2.2px] font-extrabold text-slate-950 uppercase tracking-wider">Perfil</div>
                                </div>
                                <div className="flex-1 text-left">
                                  <div className="text-[1.8px] text-slate-600 leading-[1.1] line-clamp-2 overflow-hidden text-justify">
                                    {cvData.profile}
                                  </div>
                                </div>
                              </div>

                              {/* Habilidades Row */}
                              <div className="flex gap-1">
                                <div className="w-[1cm] shrink-0 text-left">
                                  <div className="text-[2.2px] font-extrabold text-slate-950 uppercase tracking-wider">Habilidades</div>
                                </div>
                                <div className="flex-1 grid grid-cols-2 gap-x-1.5 gap-y-0.5 text-left">
                                  {cvData.skills.slice(0, 4).map((skill, i) => (
                                    <div key={i} className="leading-none">
                                      <span className="text-[1.8px] font-bold text-slate-800 block truncate">{skill.category}</span>
                                      <span className="text-[1.5px] text-slate-500 block truncate">{skill.items}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Experiencia Row */}
                              <div className="flex gap-1">
                                <div className="w-[1cm] shrink-0 text-left">
                                  <div className="text-[2.2px] font-extrabold text-slate-950 uppercase tracking-wider">Experiencia</div>
                                </div>
                                <div className="flex-1 space-y-1 text-left">
                                  {cvData.experience.map((exp, i) => (
                                    <div key={i} className="space-y-0.5">
                                      <div className="flex justify-between items-center leading-none">
                                        <span className="text-[1.8px] font-bold text-slate-800 truncate max-w-[70%]">{exp.role}</span>
                                        <span className="text-[1.4px] text-slate-400 shrink-0">{exp.period?.split('(')[0]}</span>
                                      </div>
                                      <div className="text-[1.4px] font-semibold text-slate-600 leading-none truncate">{exp.company}</div>
                                      <div className="space-y-[0.3px] pl-0.5">
                                        {exp.bullets?.map((bullet, bIndex) => (
                                          <div key={bIndex} className="flex items-start gap-0.5">
                                            <span className="text-[1.4px] text-slate-950 leading-none shrink-0">•</span>
                                            <span className="text-[1.4px] text-slate-500 leading-tight line-clamp-1 truncate w-full" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Footer */}
                          <div className="border-t border-slate-100 pt-1 flex justify-between items-center shrink-0">
                            <div className="h-[0.5px] w-10 bg-slate-400 rounded-sm"></div>
                            <span className="text-[3px] text-slate-400 font-bold uppercase tracking-wider">Pág. 1 de 2</span>
                          </div>
                        </div>

                        {/* Title Floating Badge */}
                        <div className="absolute bottom-3 left-3 bg-slate-900/90 text-white font-extrabold text-[8px] px-2 py-0.5 rounded shadow border border-slate-700/50 uppercase backdrop-blur-sm tracking-wider flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                          <span>Minimalista Cloud</span>
                        </div>

                        {/* Checkmark indicator */}
                        {selectedTemplate === 'minimalista' && (
                          <div className="absolute top-3 right-3 bg-amber-500 text-white p-0.5 rounded-full shadow border border-amber-400/50">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>

                      {/* Template D: Fotografico (Moderno con Foto) */}
                      <div
                        onClick={() => setSelectedTemplate('fotografico')}
                        className={`relative rounded-xl border cursor-pointer overflow-hidden p-2.5 transition-all duration-300 ${selectedTemplate === 'fotografico'
                          ? 'bg-fuchsia-500/10 border-fuchsia-500 shadow-xl shadow-fuchsia-500/20 ring-2 ring-fuchsia-500/40 scale-[1.02]'
                          : 'bg-slate-900/40 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60 hover:shadow-lg hover:scale-[1.01]'
                          }`}
                      >
                        {/* Last Edited indicator badge */}
                        {lastEditedFotografico && useLastEditedAsBase && (
                          <div className="absolute top-3 left-3 bg-emerald-500/95 text-white font-extrabold text-[8px] px-2 py-0.5 rounded shadow border border-emerald-400/50 uppercase tracking-wider flex items-center gap-1 z-10 animate-pulse">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                            <span>Carga última edición ({formatLastModified(lastEditedFotografico.lastModified).split(',')[0]})</span>
                          </div>
                        )}
                        {/* A4 Document Miniature */}
                        <div
                          className="w-full bg-white p-2.5 flex flex-col justify-between select-none rounded shadow-md border border-slate-100 overflow-hidden"
                          style={{ aspectRatio: '1 / 1.414' }}
                        >
                          <div className="flex gap-2 h-full overflow-hidden">
                            {/* Left Column (33%) matching sidebar */}
                            <div className="w-[33%] border-r border-slate-100 pr-1 flex flex-col items-center gap-2 shrink-0">
                              {/* Profile Photo Thumbnail with Name Initials */}
                              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-fuchsia-600 to-indigo-700 flex items-center justify-center shadow-md shrink-0 border border-fuchsia-100">
                                <span className="text-[2.2px] font-extrabold text-white">
                                  {cvData.personalInfo.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                                </span>
                              </div>

                              {/* Contacts Mini */}
                              <div className="space-y-0.5 w-full text-left">
                                <div className="h-[0.5px] w-full bg-fuchsia-100 rounded-sm my-0.5"></div>
                                <div className="text-[1.8px] text-slate-600 truncate leading-none">{cvData.personalInfo.email}</div>
                                <div className="text-[1.8px] text-slate-600 truncate leading-none">{cvData.personalInfo.phone}</div>
                                <div className="text-[1.8px] text-slate-600 truncate leading-none">{cvData.personalInfo.location?.split(',')[0]}</div>
                              </div>

                              {/* Skills Mini */}
                              <div className="space-y-0.5 w-full pt-1 text-left">
                                <div className="text-[2.2px] font-extrabold text-fuchsia-600 uppercase tracking-wider">Habilidades</div>
                                <div className="space-y-0.5">
                                  {cvData.skills.slice(0, 3).map((skill, i) => (
                                    <div key={i} className="leading-none">
                                      <span className="text-[1.8px] font-bold text-slate-700 block truncate">{skill.category}</span>
                                      <span className="text-[1.5px] text-slate-500 block truncate">{skill.items}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Education Mini */}
                              <div className="space-y-0.5 w-full pt-1 text-left">
                                <div className="text-[2.2px] font-extrabold text-fuchsia-600 uppercase tracking-wider">Educación</div>
                                <div className="leading-none">
                                  <span className="text-[1.8px] font-bold text-slate-700 block truncate">{cvData.education?.degree}</span>
                                  <span className="text-[1.5px] text-slate-500 block truncate">{cvData.education?.institution}</span>
                                </div>
                              </div>
                            </div>

                            {/* Right Column (67%) matching main area */}
                            <div className="flex-1 flex flex-col justify-between pl-1">
                              <div className="space-y-2">
                                {/* Name and Title */}
                                <div className="space-y-0.5 text-left">
                                  <div className="text-[5px] font-extrabold text-slate-950 leading-none truncate">
                                    {cvData.personalInfo.name}
                                  </div>
                                  <div className="text-[2.8px] font-bold text-fuchsia-600 leading-none truncate mt-0.5">
                                    {cvData.personalInfo.title}
                                  </div>
                                  <div className="h-[0.5px] bg-gradient-to-r from-fuchsia-500 to-indigo-500 w-full mt-0.5"></div>
                                  {cvData.personalInfo.tagline && (
                                    <div className="text-[1.8px] font-semibold text-slate-500 leading-none truncate mt-0.5">
                                      {cvData.personalInfo.tagline}
                                    </div>
                                  )}
                                </div>

                                {/* Profil Section */}
                                <div className="space-y-0.5 text-left">
                                  <div className="text-[2.2px] font-extrabold text-fuchsia-600 uppercase tracking-wider">Perfil</div>
                                  <div className="text-[1.8px] text-slate-600 leading-[1.1] line-clamp-2 overflow-hidden text-justify">
                                    {cvData.profile}
                                  </div>
                                </div>

                                {/* Experience Section */}
                                <div className="space-y-1 text-left">
                                  <div className="text-[2.2px] font-extrabold text-fuchsia-600 uppercase tracking-wider">Experiencia</div>
                                  <div className="space-y-1">
                                    {cvData.experience.map((exp, i) => (
                                      <div key={i} className="space-y-0.5">
                                        <div className="flex justify-between items-center leading-none">
                                          <span className="text-[1.8px] font-bold text-slate-800 truncate max-w-[70%]">{exp.role}</span>
                                          <span className="text-[1.4px] text-slate-400 shrink-0">{exp.period?.split('(')[0]}</span>
                                        </div>
                                        <div className="text-[1.4px] font-semibold text-fuchsia-600 leading-none truncate">{exp.company}</div>
                                        <div className="space-y-[0.3px] pl-0.5">
                                          {exp.bullets?.map((bullet, bIndex) => (
                                            <div key={bIndex} className="flex items-start gap-0.5">
                                              <span className="text-[1.4px] text-fuchsia-600 leading-none shrink-0">•</span>
                                              <span className="text-[1.4px] text-slate-500 leading-tight line-clamp-1 truncate w-full" dangerouslySetInnerHTML={{ __html: bullet }}></span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              {/* Footer */}
                              <div className="border-t border-slate-100 pt-1 flex justify-between items-center shrink-0">
                                <div className="h-[0.5px] w-12 bg-slate-300 rounded-sm"></div>
                                <span className="text-[3px] text-slate-400 font-bold uppercase tracking-wider">Pág. 1 de 2</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Title Floating Badge */}
                        <div className="absolute bottom-3 left-3 bg-slate-900/90 text-white font-extrabold text-[8px] px-2 py-0.5 rounded shadow border border-slate-700/50 uppercase backdrop-blur-sm tracking-wider flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400"></span>
                          <span>Moderno con Foto</span>
                        </div>

                        {/* Checkmark indicator */}
                        {selectedTemplate === 'fotografico' && (
                          <div className="absolute top-3 right-3 bg-fuchsia-500 text-white p-0.5 rounded-full shadow border border-fuchsia-400/50">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>

                    </div>
                  </div>
                )}

                {createModalStep === 'upload' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => setCreateModalStep('selection')}
                        className="flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition"
                      >
                        <ArrowLeft className="w-3.5 h-3.5 text-sky-400" />
                        <span>Volver</span>
                      </button>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Paso 2: Subir Respaldo
                      </span>
                    </div>

                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                      Arrastra o selecciona tu archivo
                    </label>

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingFile(true);
                      }}
                      onDragLeave={() => setIsDraggingFile(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDraggingFile(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file) handleJsonFileUpload(file);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${isDraggingFile
                        ? 'border-indigo-400 bg-indigo-500/5'
                        : 'border-slate-800 hover:border-indigo-500/40 bg-slate-900/20 hover:bg-slate-900/40'
                        }`}
                    >
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept=".json"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleJsonFileUpload(file);
                        }}
                        className="hidden"
                      />
                      <Upload className="w-8 h-8 text-indigo-400 mx-auto mb-3" />
                      <span className="text-xs font-bold text-slate-300 block">
                        Haz clic para examinar o arrastra el archivo aquí
                      </span>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Acepta únicamente archivos con formato .json de CV.AI
                      </span>
                    </div>
                  </div>
                )}

              </div>

              {/* Modal Footer */}
              <div className="border-t border-slate-800 p-4 bg-slate-900/40 flex justify-end gap-3">
                {createModalStep === 'selection' ? (
                  <button
                    type="button"
                    onClick={() => setIsCreateModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition"
                  >
                    Cancelar
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setCreateModalStep('selection')}
                      className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition"
                    >
                      Atrás
                    </button>
                    {createModalStep === 'templates' && (
                      <button
                        type="button"
                        onClick={() => handleCreateNewVersion(newCvName, selectedTemplate)}
                        disabled={!newCvName.trim()}
                        className="px-5 py-2 text-xs font-bold text-white bg-[#0284C7] hover:bg-sky-600 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed rounded-xl shadow-lg transition"
                      >
                        Crear y Comenzar
                      </button>
                    )}
                    {createModalStep === 'upload' && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl shadow-lg transition"
                      >
                        Elegir archivo JSON
                      </button>
                    )}
                  </>
                )}
              </div>

            </div>
          </div>
        )}

        {/* ─── MODAL CARGAR PERFIL (LINKEDIN / PDF) ─── */}
        <ProfileImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onProfileImported={handleProfileImported}
          currentMasterProfile={masterProfile}
          onClearMasterProfile={handleClearMasterProfile}
          onRestoreSampleProfile={handleRestoreSampleProfile}
          isInsideActiveCv={false}
        />

      </div>
    );
  }

  // ─── EDITOR VIEW (When activeVersionId is selected) ───
  const activeVersion = versions.find(v => v.id === activeVersionId);
  const activeTemplateType = activeVersion?.templateType || 'esteban';

  // "Antes (Original)": si la versión viene de subir un CV y aplicar plantilla,
  // mostramos la extracción fiel del documento subido con su diseño detectado
  // (plantilla custom + paleta original), no el CV adaptado.
  const getOriginalPreviewConfig = (): { templateType: CVVersion['templateType']; themeColors: ThemeColors } => {
    if (!activeVersion?.adaptedFromOriginal || !activeVersion.originalData) {
      return { templateType: activeTemplateType, themeColors };
    }
    const base = getTemplateDefaultTheme('custom');
    const traits = activeVersion.originalData.designTraits;
    const palette: ThemeColors = {
      ...base,
      ...(traits?.primaryColor ? { primary: traits.primaryColor, textDark: traits.primaryColor } : {}),
      ...(traits?.secondaryColor ? { secondary: traits.secondaryColor, accent: traits.secondaryColor } : {}),
    };
    return { templateType: 'custom', themeColors: palette };
  };
  const originalPreviewConfig = getOriginalPreviewConfig();

  return (
    <div className="h-[100dvh] overflow-hidden bg-[#09090b] text-zinc-100 flex flex-col font-sans">

      {/* ─── HEADER / NAVBAR ─── */}
      <header className="bg-[#09090b]/80 backdrop-blur-md border-b border-zinc-800/80 py-2.5 sm:py-3 px-3 sm:px-6 sticky top-0 z-50 shadow-sm no-print">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">

          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 sm:flex-none">
            <button
              onClick={handleGoToDashboard}
              className="flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto px-0 sm:px-3 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900/70 sm:bg-zinc-800/50 hover:bg-zinc-800 rounded-xl border border-zinc-700/60 transition cursor-pointer shrink-0"
              title="Volver al panel"
              aria-label="Volver al panel"
            >
              <ArrowLeft className="w-4 h-4 text-zinc-300" />
              <span className="hidden sm:inline">Volver</span>
            </button>

            <div className="w-8 h-8 bg-[#0284C7] rounded-lg flex items-center justify-center font-bold text-white italic shrink-0">
              CV
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="hidden sm:inline text-sm sm:text-base font-semibold tracking-tight text-white truncate min-w-0">
                  CVpiloto
                </span>
                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border truncate shrink-0 ${versions.find(v => v.id === activeVersionId)?.templateType === 'fotografico'
                  ? 'bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/20'
                  : 'bg-sky-500/10 text-[#38BDF8] border-sky-500/20'
                  }`}>
                  {versions.find(v => v.id === activeVersionId)?.templateType === 'esteban' ? 'Corporativo Premium' :
                    versions.find(v => v.id === activeVersionId)?.templateType === 'ejecutivo' ? 'Ejecutivo' :
                      versions.find(v => v.id === activeVersionId)?.templateType === 'minimalista' ? 'Minimal' :
                        versions.find(v => v.id === activeVersionId)?.templateType === 'fotografico' ? 'Diseño con Foto' : 'Custom'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                <FileText className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="text-[11px] sm:text-sm font-semibold text-zinc-200 tracking-wide truncate" title={versions.find(v => v.id === activeVersionId)?.name}>
                  {versions.find(v => v.id === activeVersionId)?.name}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center flex-nowrap gap-1 sm:gap-1.5 shrink-0 justify-end">

            {/* Sync State / Model Indicator */}
            <div className="hidden xl:flex items-center gap-2 bg-zinc-900/80 px-3 py-1.5 rounded-full border border-zinc-800 text-xs text-zinc-300">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
              <span>IA: Gemini 2.5 Flash</span>
            </div>

            {/* Reset */}
            <button
              onClick={handleResetToDefault}
              className="flex items-center justify-center w-9 h-9 sm:w-auto sm:h-auto gap-1.5 px-0 sm:px-3 py-0 sm:py-1.5 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800/50 hover:bg-zinc-800 rounded-lg border border-zinc-700/60 transition cursor-pointer shrink-0"
              title="Restaurar la versión original sin cambios"
              aria-label="Restaurar original"
            >
              <RotateCcw className="w-4 h-4 text-zinc-400" />
              <span className="hidden sm:inline">Plantilla Ejemplo</span>
            </button>

            {/* Print / Open In New Tab */}
            <button
              onClick={() => setIsPrintPreviewModalOpen(true)}
              className="flex items-center justify-center w-9 h-9 sm:w-auto sm:h-auto gap-1.5 px-0 sm:px-3 py-0 sm:py-1.5 text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-800/50 hover:bg-zinc-800 rounded-lg border border-zinc-700/60 transition cursor-pointer whitespace-nowrap shrink-0"
              title="Abrir vista previa e imprimir o guardar como PDF"
              aria-label="Imprimir o guardar como PDF"
            >
              <Printer className="w-4 h-4 text-zinc-400 shrink-0" />
              <span className="hidden sm:inline">Imprimir / PDF</span>
            </button>

            {/* Export PDF Split / Menu Button with Persistent Selection (2 Options: Vectorial Tab vs Direct Download) */}
            <div className="relative shrink-0">
              <div className="flex items-center rounded-xl shadow-lg shadow-sky-500/10 overflow-hidden">
                <button
                  onClick={handleMainExportClick}
                  disabled={isGeneratingPdf}
                  className="flex items-center justify-center w-9 h-9 sm:w-auto sm:h-auto gap-1.5 sm:gap-2 px-0 sm:px-4 py-0 sm:py-2.5 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 disabled:from-sky-700/50 disabled:to-blue-800/50 transition-all cursor-pointer whitespace-nowrap"
                  title={
                    preferredExportAction === 'vector_tab'
                      ? 'Abrir en nueva pestaña para guardar o imprimir como PDF vectorial (texto seleccionable y compatible con ATS)'
                      : 'Descarga directa de archivo PDF en tu ordenador'
                  }
                >
                  <Download className="w-4 h-4 shrink-0 sm:hidden" />
                  <span className="hidden sm:inline-flex">
                    {preferredExportAction === 'vector_tab' ? (
                      <Printer className="w-4 h-4 shrink-0" />
                    ) : (
                      <Download className="w-4 h-4 shrink-0" />
                    )}
                  </span>

                  <span className="hidden sm:inline">
                    {preferredExportAction === 'vector_tab' ? 'PDF Vectorial' : 'Descarga Directa'}
                  </span>
                </button>
                <button
                  onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
                  disabled={isGeneratingPdf}
                  className="flex items-center justify-center self-stretch px-2 sm:px-2.5 bg-blue-600 hover:bg-blue-700 border-l border-white/20 text-white transition-colors cursor-pointer"
                  title="Cambiar opción de exportación predeterminada"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Export Dropdown Menu - Unified 2 Options */}
              {isExportMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsExportMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-72 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-3 py-2 border-b border-zinc-800/80 mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                        Formato de Exportación
                      </span>
                      <span className="text-[10px] text-zinc-500">Selecciona uno</span>
                    </div>

                    {/* Option 1: PDF Vectorial / Pestaña de Impresión */}
                    <button
                      onClick={() => handleSelectExportOption('vector_tab')}
                      className={`w-full text-left p-2.5 rounded-xl transition flex items-start gap-3 cursor-pointer group ${preferredExportAction === 'vector_tab'
                        ? 'bg-sky-500/15 border border-sky-500/30'
                        : 'hover:bg-zinc-800 border border-transparent'
                        }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition ${preferredExportAction === 'vector_tab'
                        ? 'bg-sky-500 text-white'
                        : 'bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white'
                        }`}>
                        <Printer className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-bold transition ${preferredExportAction === 'vector_tab' ? 'text-sky-300' : 'text-white group-hover:text-indigo-300'
                            }`}>
                            PDF Vectorial (Pestaña)
                          </span>
                          {preferredExportAction === 'vector_tab' && (
                            <span className="text-[10px] bg-sky-500/30 text-sky-300 px-1.5 py-0.5 rounded font-semibold">
                              Activo
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-emerald-400 font-semibold block mt-0.5">
                          ✓ Compatible con ATS (Texto copiable)
                        </span>
                        <p className="text-[10px] text-zinc-400 mt-0.5 leading-tight">
                          Abre el CV en pestaña limpia para guardar como PDF vectorial con texto 100% copiable.
                        </p>
                      </div>
                    </button>

                    {/* Option 2: Direct PDF Download */}
                    <button
                      onClick={() => handleSelectExportOption('direct_download')}
                      disabled={isGeneratingPdf}
                      className={`w-full text-left p-2.5 rounded-xl transition flex items-start gap-3 cursor-pointer group mt-1 ${preferredExportAction === 'direct_download'
                        ? 'bg-sky-500/15 border border-sky-500/30'
                        : 'hover:bg-zinc-800 border border-transparent'
                        }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition ${preferredExportAction === 'direct_download'
                        ? 'bg-sky-500 text-white'
                        : 'bg-zinc-800 border border-zinc-700 text-zinc-400 group-hover:text-zinc-200'
                        }`}>
                        <Download className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className={`text-xs font-bold transition ${preferredExportAction === 'direct_download' ? 'text-sky-300' : 'text-zinc-300 group-hover:text-white'
                            }`}>
                            Descarga Directa (PDF)
                          </span>
                          {preferredExportAction === 'direct_download' && (
                            <span className="text-[10px] bg-sky-500/30 text-sky-300 px-1.5 py-0.5 rounded font-semibold">
                              Activo
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-0.5 leading-tight">
                          Genera y descarga el archivo PDF directamente en tu ordenador.
                        </p>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

          </div>
        </div>
      </header>

      {/* ─── WORKSPACE CONTENT ─── */}
      <main className={`flex-1 min-h-0 w-full max-w-[1600px] mx-auto p-3 sm:p-4 lg:p-6 flex flex-col overflow-hidden transition-all duration-200 ${isAssistantOpen ? 'lg:pr-[428px]' : ''}`}>

        <div className="flex-1 min-h-0 w-full flex flex-col bg-[#0f0f12] rounded-2xl border border-zinc-800/80 shadow-2xl overflow-hidden no-print">

          {/* Tabs principales: Documento / Diseño / Formulario */}
          <div className="flex items-center bg-zinc-950/70 border-b border-zinc-800/80 p-1.5 sm:p-2 shrink-0 gap-1.5 sm:gap-2">
            <div className="flex flex-1 items-center gap-1">
              <button
                onClick={() => setActiveTab('document')}
                className={`flex-1 sm:flex-none sm:px-6 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${activeTab === 'document'
                  ? 'bg-zinc-800/90 text-white shadow-sm border border-zinc-700/60'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                title="Ver el documento con su plantilla, Antes, Después y Comparar"
              >
                <FileText className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'document' ? 'text-sky-400' : ''}`} />
                <span className="truncate">Documento</span>
              </button>
              <button
                onClick={() => setActiveTab('design')}
                disabled={isAiLoading}
                className={`flex-1 sm:flex-none sm:px-6 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition ${isAiLoading
                  ? 'opacity-40 cursor-not-allowed text-zinc-500'
                  : activeTab === 'design'
                    ? 'bg-zinc-800/90 text-white shadow-sm border border-zinc-700/60'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  } cursor-pointer`}
                title={isAiLoading ? "Desactivado mientras la IA procesa tu solicitud" : undefined}
              >
                <Palette className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'design' ? 'text-sky-400' : ''}`} />
                <span className="truncate">Diseño</span>
              </button>
              <button
                onClick={() => setActiveTab('editor')}
                disabled={isAiLoading}
                className={`flex-1 sm:flex-none sm:px-6 flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition ${isAiLoading
                  ? 'opacity-40 cursor-not-allowed text-zinc-500'
                  : activeTab === 'editor'
                    ? 'bg-zinc-800/90 text-white shadow-sm border border-zinc-700/60'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  } cursor-pointer`}
                title={isAiLoading ? "Desactivado mientras la IA procesa tu solicitud" : undefined}
              >
                {isAiLoading ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Code className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'editor' ? 'text-sky-400' : ''}`} />}
                <span className="truncate">Formulario</span>
              </button>
            </div>

                        {/* Acceso directo al Asistente IA (además del botón circular inferior) */}
            <button
              type="button"
              onClick={() => setIsAssistantOpen(true)}
              disabled={isAssistantOpen}
              className={`hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition shrink-0 ${isAssistantOpen
                ? 'bg-sky-500/10 border-sky-500/20 text-sky-300/50 cursor-default'
                : 'bg-sky-950/60 border-sky-500/30 text-sky-300 hover:bg-sky-900/50 cursor-pointer'
              }`}
              title="Abrir el Asistente IA"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Asistente IA</span>
            </button>
          </div>

          {/* Tab content */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative bg-[#121215]">

            {/* DOCUMENTO: vista completa del CV con Antes / Después / Comparar (siempre montada para exportar desde cualquier tab) */}
            <div className={`flex-1 min-h-0 flex-col ${activeTab === 'document' ? 'flex' : 'hidden'}`}>
              <div className="bg-zinc-950/70 border-b border-zinc-800/80 py-2 px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 z-10">
                <div className="hidden sm:flex items-center gap-2 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-[#0284C7] animate-pulse"></span>
                  <span className="text-[10px] font-bold text-zinc-300 uppercase tracking-wider">
                    Vista de Documento
                  </span>
                </div>

                <div className="flex bg-zinc-900 border border-zinc-800 p-1 rounded-xl gap-1 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('original')}
                    className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] font-bold rounded-lg transition cursor-pointer ${previewMode === 'original'
                      ? 'bg-zinc-800 text-amber-400 border border-zinc-700/60'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                      }`}
                    title="Ver el CV original cargado, antes de las adaptaciones (Antes)"
                  >
                    <History className="w-3.5 h-3.5 shrink-0" />
                    <span className="sm:hidden">Antes</span>
                    <span className="hidden sm:inline">Antes (Original)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => hasChanges && setPreviewMode('adapted')}
                    disabled={!hasChanges}
                    className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] font-bold rounded-lg transition ${!hasChanges
                      ? 'opacity-40 cursor-not-allowed text-zinc-600 border border-transparent'
                      : previewMode === 'adapted'
                        ? 'bg-sky-950 text-sky-400 border border-sky-900/50 cursor-pointer'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent cursor-pointer'
                      }`}
                    title={hasChanges ? "Ver versión adaptada por la IA con tus cambios" : "Se activará cuando apliques algún cambio o adaptación"}
                  >
                    {hasChanges ? <Sparkles className="w-3.5 h-3.5 shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
                    <span className="sm:hidden">Después</span>
                    <span className="hidden sm:inline">Después (Adaptado)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => hasChanges && setPreviewMode('compare')}
                    disabled={!hasChanges}
                    className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] font-bold rounded-lg transition ${!hasChanges
                      ? 'opacity-40 cursor-not-allowed text-zinc-600 border border-transparent'
                      : previewMode === 'compare'
                        ? 'bg-zinc-800 text-teal-400 border border-zinc-700/60 cursor-pointer'
                        : 'text-zinc-400 hover:text-zinc-200 border border-transparent cursor-pointer'
                      }`}
                    title={hasChanges ? "Comparar ambas versiones de forma interactiva" : "Se activará cuando apliques algún cambio o adaptación"}
                  >
                    <GitCompare className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Comparar</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-transparent relative z-10">
            {previewMode === 'adapted' && (
              <CvPreview
                ref={cvRef}
                cvData={cvData}
                highlightSection={highlightSection}
                templateType={activeTemplateType}
                themeColors={themeColors}
                experiencesOnFirstPage={experiencesOnFirstPage}
                fontScale={fontScale}
                spacingDensity={spacingDensity}
                onLayoutStatusChange={setLayoutStatus}
              />
            )}

            {previewMode === 'original' && (
              <div className="relative">
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-amber-500/10 text-amber-400 text-[10px] font-bold px-3 py-1.5 rounded-full border border-amber-500/20 backdrop-blur shadow-lg flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  <span>Estás viendo el CV original, antes de la adaptación</span>
                </div>
                <CvPreview
                  cvData={getBaseTemplateData()}
                  highlightSection={null}
                  captureId="cv-capture-area-original"
                  templateType={originalPreviewConfig.templateType}
                  themeColors={originalPreviewConfig.themeColors}
                  experiencesOnFirstPage={experiencesOnFirstPage}
                  fontScale={fontScale}
                  spacingDensity={spacingDensity}
                />
              </div>
            )}

            {previewMode === 'compare' && (
              <div className="p-4 sm:p-6 flex flex-col gap-8">
                {/* Visual side-by-side split */}
                <div className="grid grid-cols-1 2xl:grid-cols-2 gap-6 items-start">

                  {/* Original copy */}
                  <div className="flex flex-col gap-2 relative">
                    <div className="sticky top-2 z-20 self-center sm:self-start bg-zinc-950/90 text-zinc-300 text-[10px] font-bold px-3 py-1.5 rounded-full border border-zinc-800 backdrop-blur flex items-center gap-1.5 shadow-lg">
                      <History className="w-3.5 h-3.5 text-amber-400" />
                      <span>Antes: Original</span>
                    </div>
                    <div>
                      <CvPreview
                        cvData={getBaseTemplateData()}
                        highlightSection={null}
                        captureId="cv-capture-area-original"
                        templateType={originalPreviewConfig.templateType}
                        themeColors={originalPreviewConfig.themeColors}
                        experiencesOnFirstPage={experiencesOnFirstPage}
                        fontScale={fontScale}
                        spacingDensity={spacingDensity}
                      />
                    </div>
                  </div>

                  {/* Adapted copy */}
                  <div className="flex flex-col gap-2 relative">
                    <div className="sticky top-2 z-20 self-center sm:self-start bg-sky-950/90 text-sky-300 text-[10px] font-bold px-3 py-1.5 rounded-full border border-sky-500/20 backdrop-blur flex items-center gap-1.5 shadow-lg">
                      <Sparkles className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
                      <span>Después: Adaptado</span>
                    </div>
                    <div>
                      <CvPreview
                        cvData={cvData}
                        highlightSection={highlightSection}
                        captureId="cv-capture-area-adapted"
                        templateType={activeTemplateType}
                        themeColors={themeColors}
                        experiencesOnFirstPage={experiencesOnFirstPage}
                        fontScale={fontScale}
                        spacingDensity={spacingDensity}
                        onLayoutStatusChange={setLayoutStatus}
                      />
                    </div>
                  </div>

                </div>
              </div>
            )}

              </div>
            </div>

            {activeTab === 'editor' && (
              <div className="flex-1 min-h-0 overflow-hidden p-3 sm:p-4">
                <div className="h-full max-w-4xl mx-auto w-full">
              <CvFormEditor
                cvData={cvData}
                setCvData={setCvData}
                setHighlightSection={setHighlightSection}
              />
                </div>
              </div>
            )}

            {activeTab === 'design' && (
              <div className="flex-1 min-h-0 overflow-hidden p-3 sm:p-4">
                <div className="h-full max-w-4xl mx-auto w-full">
              <CvDesignEditor
                activeTemplate={activeTemplateType}
                onTemplateChange={(newTpl) => {
                  const nextPalette = getTemplateDefaultTheme(newTpl);
                  applyThemePalette(nextPalette);
                  if (activeVersionId) {
                    setVersions(prev => prev.map(v => v.id === activeVersionId ? { ...v, templateType: newTpl, themeColors: nextPalette, lastModified: new Date().toISOString() } : v));
                  }
                }}
                themeColors={themeColors}
                onThemeColorsChange={(newColors) => {
                  applyThemePalette(newColors);
                  if (activeVersionId) {
                    setVersions(prev => prev.map(v => v.id === activeVersionId ? { ...v, themeColors: newColors } : v));
                  }
                }}
                fontScale={fontScale}
                onFontScaleChange={handleFontScaleChange}
                spacingDensity={spacingDensity}
                onSpacingDensityChange={handleSpacingDensityChange}
                experiencesOnFirstPage={experiencesOnFirstPage}
                onExperiencesOnFirstPageChange={handleExperiencesOnFirstPageChange}
                autoDistribute={autoDistribute}
                onAutoDistributeChange={setAutoDistribute}
                layoutStatus={layoutStatus}
              />
                </div>
              </div>
            )}

          </div>
        </div>

      </main>

      {/* Hidden container only displayed when browser prints (window.print) */}
      <div className="hidden print:block absolute left-0 top-0 w-full">
        <CvPreview
          cvData={cvData}
          highlightSection={null}
          captureId="cv-print-hidden"
          templateType={activeTemplateType}
          themeColors={themeColors}
          experiencesOnFirstPage={experiencesOnFirstPage}
          fontScale={fontScale}
          spacingDensity={spacingDensity}
        />
      </div>

      {/* Botón flotante circular único (abajo a la derecha): abre el Asistente IA */}
      {!isAssistantOpen && (
        <button
          type="button"
          onClick={() => setIsAssistantOpen(true)}
          aria-label="Abrir Asistente IA"
          title="Abrir Asistente IA"
          className="fixed bottom-5 right-5 z-[80] h-14 w-14 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xl shadow-sky-500/30 border border-sky-400/40 flex items-center justify-center active:scale-95 transition cursor-pointer hover:brightness-110"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}

      {/* Panel del Asistente IA:
          - En móvil: panel inferior de ancho completo anclado al borde inferior, cerrable.
          - En escritorio: panel lateral derecho dock al que el área principal deja espacio. */}
      {isAssistantOpen && (
        <>
          <div
            className="fixed inset-0 z-[85] bg-black/50 backdrop-blur-[1px] lg:hidden"
            onClick={handleCloseAssistant}
            aria-hidden="true"
          />
          <div
            id="ai-assistant-drawer"
            role="dialog"
            aria-label="Asistente IA"
            className="fixed inset-x-0 bottom-0 z-[90] h-[78dvh] max-h-[86dvh] flex flex-col rounded-t-2xl overflow-hidden border border-b-0 border-zinc-700/80 bg-[#0c0c0e] shadow-2xl shadow-black/70 animate-in slide-in-from-bottom duration-200 lg:inset-x-auto lg:top-[86px] lg:bottom-4 lg:right-4 lg:w-[400px] lg:h-auto lg:max-h-none lg:rounded-2xl lg:border-b"
          >
            <AiChatPanel
              cvData={cvData}
              setCvData={setCvData}
              chatHistory={chatHistory}
              setChatHistory={setChatHistory}
              onLoadingChange={setIsAiLoading}
              setPreviewMode={setPreviewMode}
              experiencesOnFirstPage={experiencesOnFirstPage}
              onExperiencesOnFirstPageChange={handleExperiencesOnFirstPageChange}
              fontScale={fontScale}
              onFontScaleChange={handleFontScaleChange}
              spacingDensity={spacingDensity}
              onSpacingDensityChange={handleSpacingDensityChange}
              layoutStatus={layoutStatus}
              onAutoDistributeChange={setAutoDistribute}
              onOpenImportModal={() => setIsImportModalOpen(true)}
              onClose={handleCloseAssistant}
              onBeforeApplyAiCv={handleBeforeApplyAiCv}
              autoFocusInput={chatAutoFocus}
              sessionNotice={
                activeVersionId && versions.find(v => v.id === activeVersionId)?.isDraft
                  ? {
                      text: 'Nueva versión desde tu CV base: pega la oferta laboral. Cuando la IA adapte tu CV, la versión se registrará automáticamente en tu panel sin modificar la base.',
                      tone: 'info'
                    }
                  : activeVersionId && committedSessionVersionId === activeVersionId
                    ? {
                        text: 'Esta nueva versión ya está guardada en tu panel (dashboard). Puedes seguir afinándola por chat o exportarla a PDF.',
                        tone: 'success'
                      }
                    : (activeVersionId && versions.find(v => v.id === activeVersionId)?.isBase)
                      ? {
                          text: 'Estás en tu CV base protegido: si la IA adapta algo para una oferta, se creará y guardará como una nueva versión independiente.',
                          tone: 'info'
                        }
                      : null
              }
            />
          </div>
        </>
      )}

      {/* Floating Status Toast for Exports & Diagnostics */}
      {exportToast && (
        <div className="fixed top-20 right-4 sm:right-6 z-[120] max-w-sm p-3.5 bg-zinc-900/95 border border-zinc-700 rounded-xl shadow-2xl backdrop-blur flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${exportToast.type === 'error'
              ? 'bg-rose-500 animate-pulse'
              : exportToast.type === 'warn'
                ? 'bg-amber-500'
                : exportToast.type === 'success'
                  ? 'bg-emerald-500'
                  : 'bg-sky-500 animate-pulse'
              }`}
          />
          <p className="text-xs font-medium text-zinc-200 leading-snug flex-1">
            {exportToast.message}
          </p>
          <button
            onClick={() => setExportToast(null)}
            className="text-zinc-500 hover:text-zinc-300 p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ─── MODAL CARGAR PERFIL (LINKEDIN / PDF) ─── */}
      <ProfileImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onProfileImported={handleProfileImported}
        currentMasterProfile={masterProfile}
        onClearMasterProfile={handleClearMasterProfile}
        onRestoreSampleProfile={handleRestoreSampleProfile}
        isInsideActiveCv={true}
        activeCvName={versions.find(v => v.id === activeVersionId)?.name}
      />

      {/* ─── MODAL VISTA PREVIA & GUARDAR PDF (VECTORIAL IN-APP) ─── */}
      <PrintPreviewModal
        isOpen={isPrintPreviewModalOpen}
        onClose={() => setIsPrintPreviewModalOpen(false)}
        cvData={cvData}
        templateType={activeTemplateType}
        themeColors={themeColors}
        experiencesOnFirstPage={experiencesOnFirstPage}
        fontScale={fontScale}
        spacingDensity={spacingDensity}
        docTitle={versions.find(v => v.id === activeVersionId)?.name || `${cvData.personalInfo?.name || 'CV'} - ${cvData.personalInfo?.title || 'CV'}`}
        onPrint={handlePrint}
        onDownloadPdf={handleDownloadPdf}
        onOpenNewTab={() => handleOpenInNewTab()}
        isGeneratingPdf={isGeneratingPdf}
      />

    </div>
  );
}
