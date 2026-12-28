export interface PersonalInfo {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  tagline: string;
  modality?: string;
  photo?: string;
  showPhoto?: boolean;
}

export interface SkillCategory {
  category: string;
  items: string;
}

export interface WorkExperience {
  role: string;
  company: string;
  location: string;
  period: string;
  bullets: string[];
  modality?: string;
}

export interface Education {
  degree: string;
  institution: string;
  status: string;
  period: string;
}

export interface CVDesignTraits {
  layoutType?: 'single_column' | 'sidebar_left' | 'sidebar_right' | 'minimal' | 'executive' | 'classic';
  primaryColor?: string;
  secondaryColor?: string;
  fontFamily?: 'sans' | 'serif' | 'mono';
  headerAlignment?: 'left' | 'center' | 'split';
  hasDividers?: boolean;
  sectionOrder?: Array<'profile' | 'experience' | 'skills' | 'education' | 'certifications'>;
}

export interface CVData {
  personalInfo: PersonalInfo;
  profile: string;
  skills: SkillCategory[];
  experience: WorkExperience[];
  education: Education;
  certifications: string[];
  designTraits?: CVDesignTraits;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface ApiResponse {
  message: string;
  cvData: CVData;
}

export interface CVVersion {
  id: string;
  name: string;
  lastModified: string;
  data: CVData;
  /** Snapshot del CV original cargado (o base de la plantilla si no hubo carga). */
  originalData?: CVData;
  /** true cuando la versión proviene de subir un CV y adaptarlo/plantillarlo. */
  adaptedFromOriginal?: boolean;
  /** true en la versión base mejorada de referencia desde la que se generan versiones por oferta. */
  isBase?: boolean;
  /** Borrador de sesión "Nueva versión": se confirma cuando la IA aplica cambios o se descarta al volver. */
  isDraft?: boolean;
  /** Paleta propia de la versión; si falta se usa la paleta nativa de la plantilla. */
  themeColors?: ThemeColors;
  chatHistory: ChatMessage[];
  templateType: 'esteban' | 'ejecutivo' | 'minimalista' | 'custom' | 'fotografico';
}

export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  textDark: string;
  bgPage: string;
}

