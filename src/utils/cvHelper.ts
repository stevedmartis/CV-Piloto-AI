import { CVData } from '../types';
import { DEFAULT_CV } from '../defaultCv';

/**
 * Calculates duration between two dates and formats it in Spanish (e.g., "1 año 7 meses", "8 meses").
 * Supports formats like "Oct 2024 - May 2026", "2021 - 2023", "Enero 2022 - Presente", "03/2020 - 08/2022".
 */
export function calculateDurationFromDateRange(dateRangeStr: string): string {
  if (!dateRangeStr || typeof dateRangeStr !== 'string') return '';

  // If duration is already in parentheses, return as is
  const parenMatch = dateRangeStr.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1].trim()) {
    return parenMatch[1].trim();
  }

  const cleanStr = dateRangeStr.trim();
  const parts = cleanStr.split(/[-–—/]|(?:\s+a\s+)|\bto\b/i).map(s => s.trim()).filter(Boolean);
  if (parts.length < 2) return '';

  const startPart = parts[0];
  const endPart = parts[1];

  const monthMap: Record<string, number> = {
    ene: 0, ener: 0, enero: 0, jan: 0, january: 0,
    feb: 1, febr: 1, febrero: 1, february: 1,
    mar: 2, marz: 2, marzo: 2, march: 2,
    abr: 3, abri: 3, abril: 3, apr: 3, april: 3,
    may: 4, mayo: 4,
    jun: 5, juni: 5, junio: 5, june: 5,
    jul: 6, juli: 6, julio: 6, july: 6,
    ago: 7, agos: 7, agosto: 7, aug: 7, august: 7,
    sep: 8, sept: 8, septiembre: 8, set: 8, setiembre: 8, september: 8,
    oct: 9, octu: 9, octubre: 9, october: 9,
    nov: 10, novi: 10, noviembre: 10, november: 10,
    dic: 11, dici: 11, diciembre: 11, dec: 11, december: 11
  };

  const parseMonthYear = (part: string, isEnd = false): { year: number; month: number } | null => {
    const p = part.toLowerCase().trim();
    if (isEnd && (p.includes('present') || p.includes('actual') || p.includes('hoy') || p.includes('current') || p.includes('continua') || p.includes('a la fecha'))) {
      const now = new Date();
      return { year: now.getFullYear(), month: now.getMonth() };
    }

    // Check for "MM/YYYY" or "YYYY"
    const digitMatch = p.match(/(\d{1,2})[\/\-](\d{4})/);
    if (digitMatch) {
      const m = Math.max(0, Math.min(11, parseInt(digitMatch[1], 10) - 1));
      const y = parseInt(digitMatch[2], 10);
      return { year: y, month: m };
    }

    // Check for "Mes YYYY" (e.g. "Oct 2024", "Octubre 2024")
    const yearMatch = p.match(/\b(19\d\d|20\d\d)\b/);
    if (!yearMatch) return null;
    const year = parseInt(yearMatch[1], 10);

    let month = isEnd ? 11 : 0; // Default to start of year or end of year if only year is given
    for (const [key, val] of Object.entries(monthMap)) {
      if (p.includes(key)) {
        month = val;
        break;
      }
    }

    return { year, month };
  };

  const start = parseMonthYear(startPart, false);
  const end = parseMonthYear(endPart, true);

  if (!start || !end) return '';

  let totalMonths = (end.year - start.year) * 12 + (end.month - start.month) + 1;
  if (totalMonths < 1) totalMonths = 1;

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  const partsOut: string[] = [];
  if (years > 0) {
    partsOut.push(years === 1 ? '1 año' : `${years} años`);
  }
  if (months > 0) {
    partsOut.push(months === 1 ? '1 mes' : `${months} meses`);
  }

  return partsOut.length > 0 ? partsOut.join(' ') : '1 mes';
}

/**
 * Ensures that an experience period string always contains its total duration formatted in parentheses:
 * e.g. "Oct 2024 - May 2026 (1 año 7 meses)"
 */
export function formatPeriodWithDuration(period: string): string {
  if (!period || typeof period !== 'string' || !period.trim()) {
    return period || '';
  }

  const trimmed = period.trim();

  // If it already has parentheses with content, preserve it
  if (/\([^)]+\)/.test(trimmed)) {
    return trimmed;
  }

  const duration = calculateDurationFromDateRange(trimmed);
  if (duration) {
    return `${trimmed} (${duration})`;
  }

  return trimmed;
}

export const EMPTY_CV_DATA: CVData = {
  personalInfo: {
    name: '',
    title: '',
    email: '',
    phone: '',
    location: '',
    linkedin: '',
    tagline: '',
    modality: 'Remoto / Híbrido',
    photo: '',
    showPhoto: false
  },
  profile: '',
  skills: [],
  experience: [],
  education: {
    degree: '',
    institution: '',
    status: '',
    period: ''
  },
  certifications: []
};

/**
 * Ensures that any CVData object is fully compliant with the expected structure.
 * It fills in any missing properties or undefined sub-objects with default values
 * to completely eliminate runtime undefined crashes on the client.
 */
export function ensureCvDataDefaults(data: any): CVData {
  if (!data || typeof data !== 'object') {
    return { ...EMPTY_CV_DATA };
  }

  // Sanitizar personalInfo
  const rawPersonalInfo = data.personalInfo || {};
  const globalName = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_name') : null;
  const globalEmail = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_email') : null;
  const globalPhone = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_phone') : null;
  const globalLocation = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_location') : null;
  const globalLinkedin = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_linkedin') : null;
  const globalPhoto = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_photo') : null;
  const globalShowPhoto = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_show_photo') !== 'false' : false;

  const photo = (typeof rawPersonalInfo.photo === 'string' && rawPersonalInfo.photo.trim() !== '')
    ? rawPersonalInfo.photo
    : (globalPhoto || '');

  const showPhoto = typeof rawPersonalInfo.showPhoto === 'boolean'
    ? rawPersonalInfo.showPhoto
    : (photo ? (globalShowPhoto !== false) : false);

  const personalInfo = {
    name: typeof rawPersonalInfo.name === 'string' && rawPersonalInfo.name.trim() !== ''
      ? rawPersonalInfo.name
      : (globalName || rawPersonalInfo.name || ''),
    title: typeof rawPersonalInfo.title === 'string' ? rawPersonalInfo.title : '',
    email: typeof rawPersonalInfo.email === 'string' && rawPersonalInfo.email.trim() !== ''
      ? rawPersonalInfo.email
      : (globalEmail || rawPersonalInfo.email || ''),
    phone: typeof rawPersonalInfo.phone === 'string' && rawPersonalInfo.phone.trim() !== ''
      ? rawPersonalInfo.phone
      : (globalPhone || rawPersonalInfo.phone || ''),
    location: typeof rawPersonalInfo.location === 'string' && rawPersonalInfo.location.trim() !== ''
      ? rawPersonalInfo.location
      : (globalLocation || rawPersonalInfo.location || ''),
    linkedin: typeof rawPersonalInfo.linkedin === 'string' && rawPersonalInfo.linkedin.trim() !== ''
      ? rawPersonalInfo.linkedin
      : (globalLinkedin || rawPersonalInfo.linkedin || ''),
    tagline: typeof rawPersonalInfo.tagline === 'string' ? rawPersonalInfo.tagline : '',
    modality: typeof rawPersonalInfo.modality === 'string' ? rawPersonalInfo.modality : 'Remoto / Híbrido',
    photo: photo,
    showPhoto: showPhoto
  };

  // Sanitizar profile
  const profile = typeof data.profile === 'string' ? data.profile : '';

  // Sanitizar skills
  let skills: { category: string; items: string }[] = [];
  if (Array.isArray(data.skills)) {
    skills = data.skills.map((s: any) => ({
      category: s && typeof s.category === 'string' ? s.category : '',
      items: s && typeof s.items === 'string' ? s.items : ''
    }));
  }

  // Sanitizar experience
  let experience: any[] = [];
  if (Array.isArray(data.experience)) {
    experience = data.experience.map((exp: any) => ({
      role: exp && typeof exp.role === 'string' ? exp.role : '',
      company: exp && typeof exp.company === 'string' ? exp.company : '',
      location: exp && typeof exp.location === 'string' ? exp.location : '',
      period: exp && typeof exp.period === 'string' ? formatPeriodWithDuration(exp.period) : '',
      modality: exp && typeof exp.modality === 'string' ? exp.modality : '',
      bullets: exp && Array.isArray(exp.bullets) ? exp.bullets.map((b: any) => typeof b === 'string' ? b : String(b)) : []
    }));
  }

  // Sanitizar education
  const rawEducation = data.education || {};
  const education = {
    degree: typeof rawEducation.degree === 'string' ? rawEducation.degree : '',
    institution: typeof rawEducation.institution === 'string' ? rawEducation.institution : '',
    status: typeof rawEducation.status === 'string' ? rawEducation.status : '',
    period: typeof rawEducation.period === 'string' ? rawEducation.period : ''
  };

  // Sanitizar certifications
  let certifications: string[] = [];
  if (Array.isArray(data.certifications)) {
    certifications = data.certifications.map((c: any) => typeof c === 'string' ? c : String(c));
  }

  // Sanitizar designTraits (diseño exacto del documento original)
  let designTraits = data.designTraits;
  if (designTraits && typeof designTraits === 'object') {
    designTraits = {
      layoutType: designTraits.layoutType || 'single_column',
      primaryColor: designTraits.primaryColor || '#0F172A',
      secondaryColor: designTraits.secondaryColor || '#334155',
      fontFamily: designTraits.fontFamily || 'sans',
      headerAlignment: designTraits.headerAlignment || 'split',
      hasDividers: typeof designTraits.hasDividers === 'boolean' ? designTraits.hasDividers : true,
      sectionOrder: Array.isArray(designTraits.sectionOrder) ? designTraits.sectionOrder : ['profile', 'skills', 'experience', 'education', 'certifications']
    };
  }

  return {
    personalInfo,
    profile,
    skills,
    experience,
    education,
    certifications,
    ...(designTraits ? { designTraits } : {})
  };
}

/**
 * Combines the user's master profile content with a specific template's design/structure,
 * preserving the candidate's authentic experiences, skills, profile, and education.
 */
export function applyMasterProfileToTemplate(templateBase: CVData, masterProfile: CVData): CVData {
  if (!masterProfile || (!masterProfile.personalInfo?.name && (!masterProfile.experience || masterProfile.experience.length === 0))) {
    return JSON.parse(JSON.stringify(templateBase));
  }

  const globalPhoto = typeof window !== 'undefined' ? localStorage.getItem('cv_expert_global_photo') : null;
  const globalShowPhoto = typeof window !== 'undefined' ? (localStorage.getItem('cv_expert_global_show_photo') !== 'false') : false;

  const resolvedPhoto = (masterProfile.personalInfo?.photo && masterProfile.personalInfo.photo.trim() !== '')
    ? masterProfile.personalInfo.photo
    : (globalPhoto || templateBase.personalInfo?.photo || '');

  const resolvedShowPhoto = masterProfile.personalInfo?.showPhoto !== undefined
    ? masterProfile.personalInfo.showPhoto
    : (resolvedPhoto ? (globalShowPhoto !== false) : (templateBase.personalInfo?.showPhoto ?? false));

  return {
    personalInfo: {
      ...masterProfile.personalInfo,
      photo: resolvedPhoto,
      showPhoto: resolvedShowPhoto
    },
    profile: masterProfile.profile !== undefined ? masterProfile.profile : (templateBase.profile || ''),
    skills: masterProfile.skills && masterProfile.skills.length > 0
      ? JSON.parse(JSON.stringify(masterProfile.skills))
      : (templateBase.skills ? JSON.parse(JSON.stringify(templateBase.skills)) : []),
    experience: masterProfile.experience && masterProfile.experience.length > 0
      ? JSON.parse(JSON.stringify(masterProfile.experience))
      : (templateBase.experience ? JSON.parse(JSON.stringify(templateBase.experience)) : []),
    education: masterProfile.education && (masterProfile.education.degree || masterProfile.education.institution)
      ? JSON.parse(JSON.stringify(masterProfile.education))
      : { degree: '', institution: '', status: '', period: '' },
    certifications: masterProfile.certifications && masterProfile.certifications.length > 0
      ? JSON.parse(JSON.stringify(masterProfile.certifications))
      : []
  };
}

