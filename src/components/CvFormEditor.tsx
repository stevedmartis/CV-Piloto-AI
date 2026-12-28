import React, { useRef, useState } from 'react';
import { CVData, SkillCategory, WorkExperience } from '../types';
import { formatPeriodWithDuration } from '../utils/cvHelper';
import {
  Plus,
  Trash2,
  User,
  Code,
  Briefcase,
  GraduationCap,
  Award,
  HelpCircle,
  Camera,
  Upload,
  X,
  Linkedin,
  FileText
} from 'lucide-react';

interface CvFormEditorProps {
  cvData: CVData;
  setCvData: React.Dispatch<React.SetStateAction<CVData>>;
  setHighlightSection: (section: string | null) => void;
}

export const CvFormEditor: React.FC<CvFormEditorProps> = ({
  cvData,
  setCvData,
  setHighlightSection
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isPhotoDragging, setIsPhotoDragging] = useState(false);

  const processPhotoFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Reducimos las dimensiones a un máximo de 200px para una optimización fantástica
        const maxDim = 200;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          // Convertimos a JPEG con calidad de 0.75 para excelente compresión
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.75);

          setCvData((prev) => ({
            ...prev,
            personalInfo: {
              ...prev.personalInfo,
              photo: compressedBase64,
              showPhoto: true
            }
          }));
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processPhotoFile(file);
  };

  const handlePhotoDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsPhotoDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        processPhotoFile(file);
      }
    }
  };

  const handlePhotoDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsPhotoDragging(true);
  };

  const handlePhotoDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsPhotoDragging(false);
  };

  const handleRemovePhoto = () => {
    setCvData((prev) => ({
      ...prev,
      personalInfo: {
        ...prev.personalInfo,
        photo: '',
        showPhoto: false
      }
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePersonalInfoChange = (field: keyof CVData['personalInfo'], value: string) => {
    setCvData((prev) => ({
      ...prev,
      personalInfo: {
        ...prev.personalInfo,
        [field]: value
      }
    }));
  };

  const handleProfileChange = (value: string) => {
    setCvData((prev) => ({
      ...prev,
      profile: value
    }));
  };

  // ─── SKILLS HANDLERS ───
  const handleSkillChange = (index: number, field: keyof SkillCategory, value: string) => {
    setCvData((prev) => {
      const updatedSkills = [...prev.skills];
      updatedSkills[index] = { ...updatedSkills[index], [field]: value };
      return { ...prev, skills: updatedSkills };
    });
  };

  const addSkillRow = () => {
    setCvData((prev) => ({
      ...prev,
      skills: [...prev.skills, { category: '', items: '' }]
    }));
  };

  const removeSkillRow = (index: number) => {
    setCvData((prev) => ({
      ...prev,
      skills: prev.skills.filter((_, i) => i !== index)
    }));
  };

  // ─── EXPERIENCE HANDLERS ───
  const handleExperienceChange = (index: number, field: keyof WorkExperience, value: any) => {
    setCvData((prev) => {
      const updatedExp = [...prev.experience];
      updatedExp[index] = { ...updatedExp[index], [field]: value };
      return { ...prev, experience: updatedExp };
    });
  };

  const handleBulletChange = (expIndex: number, bulletIndex: number, value: string) => {
    setCvData((prev) => {
      const updatedExp = [...prev.experience];
      const updatedBullets = [...updatedExp[expIndex].bullets];
      updatedBullets[bulletIndex] = value;
      updatedExp[expIndex] = { ...updatedExp[expIndex], bullets: updatedBullets };
      return { ...prev, experience: updatedExp };
    });
  };

  const addBullet = (expIndex: number) => {
    setCvData((prev) => {
      const updatedExp = [...prev.experience];
      updatedExp[expIndex] = {
        ...updatedExp[expIndex],
        bullets: [...updatedExp[expIndex].bullets, '']
      };
      return { ...prev, experience: updatedExp };
    });
  };

  const removeBullet = (expIndex: number, bulletIndex: number) => {
    setCvData((prev) => {
      const updatedExp = [...prev.experience];
      updatedExp[expIndex] = {
        ...updatedExp[expIndex],
        bullets: updatedExp[expIndex].bullets.filter((_, i) => i !== bulletIndex)
      };
      return { ...prev, experience: updatedExp };
    });
  };

  const addExperience = () => {
    setCvData((prev) => ({
      ...prev,
      experience: [
        ...prev.experience,
        {
          role: 'Nuevo Cargo',
          company: 'Nueva Empresa',
          location: 'Ciudad, País',
          period: 'Mes Año - Mes Año',
          bullets: ['Nueva responsabilidad o logro destacado']
        }
      ]
    }));
  };

  const removeExperience = (index: number) => {
    setCvData((prev) => ({
      ...prev,
      experience: prev.experience.filter((_, i) => i !== index)
    }));
  };

  // ─── EDUCATION HANDLERS ───
  const handleEducationChange = (field: keyof CVData['education'], value: string) => {
    setCvData((prev) => ({
      ...prev,
      education: {
        ...prev.education,
        [field]: value
      }
    }));
  };

  // ─── CERTIFICATION HANDLERS ───
  const handleCertChange = (index: number, value: string) => {
    setCvData((prev) => {
      const updatedCerts = [...prev.certifications];
      updatedCerts[index] = value;
      return { ...prev, certifications: updatedCerts };
    });
  };

  const addCertification = () => {
    setCvData((prev) => ({
      ...prev,
      certifications: [...prev.certifications, 'Nueva Certificación o Idioma']
    }));
  };

  const removeCertification = (index: number) => {
    setCvData((prev) => ({
      ...prev,
      certifications: prev.certifications.filter((_, i) => i !== index)
    }));
  };

  return (
    <div className="flex flex-col gap-6 h-full overflow-y-auto pr-2 pb-20 lg:pb-8 text-zinc-100">

      {/* ─── INFO GENERAL ─── */}
      <section
        className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-[#0284C7]/40 transition"
        onMouseEnter={() => setHighlightSection('personalInfo')}
        onMouseLeave={() => setHighlightSection(null)}
      >
        <div className="flex items-center gap-2 mb-4">
          <User className="w-5 h-5 text-[#38BDF8]" />
          <h3 className="text-md font-bold text-white">Información de Contacto y Cabecera</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* FOTO DE PERFIL PROFESIONAL */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsPhotoDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsPhotoDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handlePhotoDrop(e);
            }}
            className={`col-span-1 sm:col-span-2 p-4 rounded-xl border transition-all duration-200 mb-2 relative ${isPhotoDragging
              ? 'bg-sky-500/10 border-sky-500 shadow-lg shadow-sky-500/10 ring-2 ring-sky-500/30'
              : 'bg-zinc-950/80 border-zinc-800/80 hover:border-zinc-700/80'
              }`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                <Camera className="w-3.5 h-3.5 text-sky-400" />
                <span>Foto de Perfil Profesional</span>
              </span>
              <span className="text-[10px] text-zinc-500 font-medium">
                JPG, PNG • Máx 5MB
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* Photo Avatar Thumbnail */}
              <div className="relative w-20 h-20 rounded-2xl border-2 border-zinc-800 bg-[#09090b] flex items-center justify-center overflow-hidden shrink-0 group shadow-md">
                {cvData.personalInfo.photo ? (
                  <img
                    src={cvData.personalInfo.photo}
                    alt="Foto de perfil"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <User className="w-10 h-10 text-zinc-600" />
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition duration-150 text-white cursor-pointer"
                  title="Cambiar foto"
                >
                  <Camera className="w-5 h-5 text-sky-400" />
                  <span className="text-[9px] font-bold mt-0.5">Cambiar</span>
                </button>
              </div>

              {/* Action Buttons & Description */}
              <div className="flex-1 flex flex-col gap-2 w-full">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-xs font-bold text-sky-400 hover:text-sky-300 rounded-lg transition cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Subir Foto</span>
                    </button>
                    {cvData.personalInfo.photo && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-xs font-bold text-rose-400 hover:text-rose-300 rounded-lg transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Quitar</span>
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-[11px] text-zinc-400 leading-snug">
                  Arrastra tu foto de perfil aquí o haz clic en <strong className="text-zinc-200">Subir Foto</strong>.
                </p>

                {/* Inline Toggle Row */}
                <div className="flex items-center justify-between bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-800/80 mt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-zinc-200">Mostrar foto en el CV</span>
                    <span className="text-[10px] text-zinc-500 font-semibold">
                      ({cvData.personalInfo.showPhoto ? 'Visible' : 'Oculta'})
                    </span>
                  </div>
                  <button
                    type="button"
                    id="toggle-show-photo"
                    onClick={() => setCvData(prev => ({
                      ...prev,
                      personalInfo: {
                        ...prev.personalInfo,
                        showPhoto: !prev.personalInfo.showPhoto
                      }
                    }))}
                    className={`relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${cvData.personalInfo.showPhoto ? 'bg-emerald-500' : 'bg-zinc-700'
                      }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${cvData.personalInfo.showPhoto ? 'translate-x-4.5' : 'translate-x-0'
                        }`}
                    />
                  </button>
                </div>
              </div>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handlePhotoUpload}
                accept="image/*"
                className="hidden"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Nombre Completo</label>
            <input
              type="text"
              value={cvData.personalInfo.name}
              onChange={(e) => handlePersonalInfoChange('name', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1 col-span-1 sm:col-span-2">
            <label className="text-xs font-semibold text-zinc-400">Título Profesional</label>
            <input
              type="text"
              value={cvData.personalInfo.title}
              onChange={(e) => handlePersonalInfoChange('title', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Correo Electrónico</label>
            <input
              type="email"
              value={cvData.personalInfo.email}
              onChange={(e) => handlePersonalInfoChange('email', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Teléfono</label>
            <input
              type="text"
              value={cvData.personalInfo.phone}
              onChange={(e) => handlePersonalInfoChange('phone', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Ubicación</label>
            <input
              type="text"
              value={cvData.personalInfo.location}
              onChange={(e) => handlePersonalInfoChange('location', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Modalidad de Trabajo</label>
            <input
              type="text"
              placeholder="ej: Híbrido / Remoto"
              value={cvData.personalInfo.modality || ''}
              onChange={(e) => handlePersonalInfoChange('modality', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">LinkedIn URL</label>
            <input
              type="text"
              value={cvData.personalInfo.linkedin}
              onChange={(e) => handlePersonalInfoChange('linkedin', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1 col-span-1 sm:col-span-2">
            <label className="text-xs font-semibold text-zinc-400">Línea de Enfoque (Tagline)</label>
            <input
              type="text"
              value={cvData.personalInfo.tagline}
              onChange={(e) => handlePersonalInfoChange('tagline', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
        </div>
      </section>

      {/* ─── PERFIL PROFESIONAL ─── */}
      <section
        className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-[#0284C7]/40 transition"
        onMouseEnter={() => setHighlightSection('profile')}
        onMouseLeave={() => setHighlightSection(null)}
      >
        <div className="flex items-center gap-2 mb-4">
          <HelpCircle className="w-5 h-5 text-[#38BDF8]" />
          <h3 className="text-md font-bold text-white">Perfil Profesional</h3>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-zinc-400">Resumen Ejecutivo</label>
          <textarea
            rows={5}
            value={cvData.profile}
            onChange={(e) => handleProfileChange(e.target.value)}
            className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition resize-none leading-relaxed"
          />
        </div>
      </section>

      {/* ─── HABILIDADES TÉCNICAS ─── */}
      <section
        className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-[#0284C7]/40 transition"
        onMouseEnter={() => setHighlightSection('skills')}
        onMouseLeave={() => setHighlightSection(null)}
      >
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <Code className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="text-md font-bold text-white">Habilidades Técnicas</h3>
          </div>
          <button
            onClick={addSkillRow}
            className="flex items-center gap-1 text-xs text-[#38BDF8] hover:text-white font-semibold bg-sky-500/10 hover:bg-sky-600/20 px-2.5 py-1.5 rounded-lg border border-sky-500/20 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Añadir Categoría
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {cvData.skills.map((skill, index) => (
            <div key={index} className="flex flex-col sm:flex-row gap-2 items-start border-b border-zinc-800/80 pb-3 sm:pb-0 sm:border-0">
              <input
                type="text"
                placeholder="Categoría (ej: Frontend)"
                value={skill.category}
                onChange={(e) => handleSkillChange(index, 'category', e.target.value)}
                className="w-full sm:w-1/4 px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs font-semibold text-white focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none"
              />
              <input
                type="text"
                placeholder="Herramientas · Frameworks (separados por ·)"
                value={skill.items}
                onChange={(e) => handleSkillChange(index, 'items', e.target.value)}
                className="flex-1 w-full px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none"
              />
              <button
                onClick={() => removeSkillRow(index)}
                className="p-1.5 text-zinc-500 hover:text-red-400 rounded transition self-end sm:self-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ─── EXPERIENCIA PROFESIONAL ─── */}
      <section
        className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-[#0284C7]/40 transition"
        onMouseEnter={() => setHighlightSection('experience')}
        onMouseLeave={() => setHighlightSection(null)}
      >
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="text-md font-bold text-white">Experiencia Profesional</h3>
          </div>
          <button
            onClick={addExperience}
            className="flex items-center gap-1 text-xs text-[#38BDF8] hover:text-white font-semibold bg-sky-500/10 hover:bg-sky-600/20 px-2.5 py-1.5 rounded-lg border border-sky-500/20 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Añadir Experiencia
          </button>
        </div>

        <div className="flex flex-col gap-6">
          {cvData.experience.map((job, expIndex) => (
            <div key={expIndex} className="p-4 border border-zinc-800 bg-zinc-950/60 rounded-lg relative flex flex-col gap-3 hover:border-zinc-700/60 transition">

              <button
                onClick={() => removeExperience(expIndex)}
                className="absolute top-4 right-4 p-1 text-zinc-500 hover:text-red-400 rounded transition cursor-pointer"
                title="Eliminar Experiencia"
              >
                <Trash2 className="w-4 h-4" />
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pr-8">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Rol / Cargo</label>
                  <input
                    type="text"
                    value={job.role}
                    onChange={(e) => handleExperienceChange(expIndex, 'role', e.target.value)}
                    className="px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs font-semibold text-white focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Periodo</label>
                  <input
                    type="text"
                    placeholder="ej: Oct 2022 - May 2024"
                    value={job.period}
                    onChange={(e) => handleExperienceChange(expIndex, 'period', e.target.value)}
                    onBlur={(e) => {
                      const formatted = formatPeriodWithDuration(e.target.value);
                      if (formatted !== e.target.value) {
                        handleExperienceChange(expIndex, 'period', formatted);
                      }
                    }}
                    className="px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Empresa / Cliente</label>
                  <input
                    type="text"
                    value={job.company}
                    onChange={(e) => handleExperienceChange(expIndex, 'company', e.target.value)}
                    className="px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Ubicación</label>
                  <input
                    type="text"
                    value={job.location}
                    onChange={(e) => handleExperienceChange(expIndex, 'location', e.target.value)}
                    className="px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-bold uppercase text-zinc-400">Modalidad</label>
                  <input
                    type="text"
                    placeholder="Ej. Remoto, Híbrido, Presencial"
                    value={job.modality || ''}
                    onChange={(e) => handleExperienceChange(expIndex, 'modality', e.target.value)}
                    className="px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none"
                  />
                </div>
              </div>

              {/* Bullets Sub-editor */}
              <div className="flex flex-col gap-2 mt-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold uppercase text-zinc-400">Logros y Responsabilidades (Bullets)</span>
                  <button
                    onClick={() => addBullet(expIndex)}
                    className="text-[10px] font-bold text-[#38BDF8] hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Añadir Bullet
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {job.bullets.map((bullet, bulletIndex) => (
                    <div key={bulletIndex} className="flex gap-2 items-start">
                      <textarea
                        rows={2}
                        value={bullet}
                        onChange={(e) => handleBulletChange(expIndex, bulletIndex, e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-white focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none resize-none"
                        placeholder="Describe una responsabilidad o logro usando formato HTML para negritas (ej: <b>logro</b>)..."
                      />
                      <button
                        onClick={() => removeBullet(expIndex, bulletIndex)}
                        className="p-1 text-zinc-500 hover:text-red-400 rounded transition mt-1 cursor-pointer"
                        title="Eliminar Bullet"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          ))}
        </div>
      </section>

      {/* ─── FORMACIÓN ACADÉMICA ─── */}
      <section
        className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-[#0284C7]/40 transition"
        onMouseEnter={() => setHighlightSection('education')}
        onMouseLeave={() => setHighlightSection(null)}
      >
        <div className="flex items-center gap-2 mb-4">
          <GraduationCap className="w-5 h-5 text-[#38BDF8]" />
          <h3 className="text-md font-bold text-white">Formación Académica</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Título / Carrera</label>
            <input
              type="text"
              value={cvData.education.degree}
              onChange={(e) => handleEducationChange('degree', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Institución</label>
            <input
              type="text"
              value={cvData.education.institution}
              onChange={(e) => handleEducationChange('institution', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Estado (eg: Titulado)</label>
            <input
              type="text"
              value={cvData.education.status}
              onChange={(e) => handleEducationChange('status', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-zinc-400">Periodo</label>
            <input
              type="text"
              value={cvData.education.period}
              onChange={(e) => handleEducationChange('period', e.target.value)}
              className="px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
            />
          </div>
        </div>
      </section>

      {/* ─── CERTIFICACIONES E IDIOMAS ─── */}
      <section
        className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/80 shadow-lg hover:border-[#0284C7]/40 transition"
        onMouseEnter={() => setHighlightSection('certifications')}
        onMouseLeave={() => setHighlightSection(null)}
      >
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="text-md font-bold text-white">Certificaciones e Idiomas</h3>
          </div>
          <button
            onClick={addCertification}
            className="flex items-center gap-1 text-xs text-[#38BDF8] hover:text-white font-semibold bg-sky-500/10 hover:bg-sky-600/20 px-2.5 py-1.5 rounded-lg border border-sky-500/20 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Añadir Línea
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {cvData.certifications.map((cert, index) => (
            <div key={index} className="flex gap-2 items-center">
              <input
                type="text"
                value={cert}
                onChange={(e) => handleCertChange(index, e.target.value)}
                className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] outline-none transition"
              />
              <button
                onClick={() => removeCertification(index)}
                className="p-1.5 text-zinc-500 hover:text-red-400 rounded transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
};
