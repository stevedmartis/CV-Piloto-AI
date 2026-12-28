import { CVData } from './types';

export const DEFAULT_CV: CVData = {
  personalInfo: {
    name: "Alex Morales",
    title: "Senior Full Stack Engineer & Cloud Architect",
    email: "alex.morales.pro@gmail.com",
    phone: "+56 9 8765 4321",
    location: "Santiago, Chile",
    linkedin: "linkedin.com/in/alexmorales-dev",
    tagline: "Banca & Fintech · Cloud Native · Microservicios · Integración de IA",
    modality: "Híbrido / Remoto"
  },
  profile: "Ingeniero en Informática con más de 7 años de experiencia en desarrollo de software, especializado en arquitecturas distribuidas y microservicios para sectores altamente regulados: banca, fintech y telecomunicaciones. Sólido dominio de Node.js (7 años) con NestJS como framework principal (4 años), complementado con Go (Golang) durante los últimos 4 años para servicios de alta concurrencia. Experiencia comprobada en desarrollo Full Stack (Angular, Flutter) y soluciones Cloud con GCP y AWS. Líder técnico con gestión 360°: desde arquitectura hasta despliegue productivo, aplicando metodologías ágiles, TDD y CI/CD en equipos multidisciplinarios.",
  skills: [
    { category: "Backend Core", items: "Node.js (7 años) · NestJS (4 años) · Go / Golang (4 años) · Express · Python" },
    { category: "Frontend", items: "Flutter / Dart (2 años) · Angular (12/15) · RxJS · SCSS · Material Design · Cupertino" },
    { category: "Bases de Datos", items: "PostgreSQL · MongoDB · Redis · SQLite · BigQuery (modelado, índices, optimización SQL)" },
    { category: "Cloud & DevOps", items: "GCP (Cloud Functions, Pub/Sub, Firestore, BigQuery, Data Fusion, Cloud Build) · AWS (Lambda, S3, Cognito)" },
    { category: "Mensajería", items: "Google Cloud Pub/Sub · Apache Kafka · RabbitMQ · Event-Driven Architecture" },
    { category: "Testing & Calidad", items: "Jest · Flutter Test · TDD · >80–90% cobertura · SOLID · Arquitectura Hexagonal" },
    { category: "CI/CD & Containers", items: "Docker · Docker Compose · Cloud Build · Container Registry · GitHub Actions · GitLab CI" },
    { category: "Metodologías", items: "Scrum / Agile · Microservicios · BFF · REST APIs · Spec-Driven Development (SDD)" }
  ],
  experience: [
    {
      role: "Sr. Software Developer Engineer - Mobile & Backend",
      company: "WOM Chile",
      location: "Santiago, Chile - Remoto",
      period: "Oct 2024 - May 2026 (1 año 7 meses)",
      bullets: [
        "Diseñé e implementé arquitectura escalable para app móvil cross-platform B2C (prepago, portabilidad y activación de planes) con Flutter/Dart, publicada en producción para uso interno y comercial.",
        "Desarrollé servicios backend con Node.js (NestJS) y microservicios de alta concurrencia en Go (Golang) para orquestar activación de servicios, portabilidad numérica y validación de identidad vía GCP.",
        "Apliqué rol de IA Integrator: automatización de generación de código, tests y documentación técnica con LLMs; supervisión crítica de PRs asistidos por agentes de IA.",
        "Implementé lógica de negocio avanzada: cálculo de planes, promociones dinámicas y sincronización con sistemas legacy (CRM, billing).",
        "Backend: Node.js · NestJS · Go (Golang) · IA Integrator | Frontend: Flutter/Dart · Firebase · GCP (Cloud Functions, Firestore, Pub/Sub)."
      ]
    },
    {
      role: "Sr. Full Stack Developer",
      company: "Qintess - Cliente: Banco Santander",
      location: "Santiago, Chile - Remoto",
      period: "Feb 2023 - Sep 2024 (1 año 7 meses)",
      bullets: [
        "Backend Node.js (NestJS) con PostgreSQL y GCP; servicios de procesamiento masivo de datos financieros con módulos en Go (Golang) para mayor rendimiento y concurrencia.",
        "Implementé soluciones GCP: BigQuery, Cloud Storage, Data Fusion, Cloud Banking Solutions e integración de sistemas legacy vía Cloud Pub/Sub y Cloud Functions.",
        "Ejercí rol de IA Integrator: herramientas LLM para optimizar entregas, corregir errores y refactorizar código legacy bajo regulaciones financieras complejas.",
        "Pruebas unitarias con Flutter Test y Jest alcanzando >80% de cobertura. CI/CD con Cloud Build y Container Registry. Frontend Flutter (iOS/Android).",
        "Backend: Node.js · NestJS · Go (Golang) · IA Integrator | Data: PostgreSQL · BigQuery · GCP (Pub/Sub, Cloud Functions, Data Fusion)."
      ]
    },
    {
      role: "Tech Lead Sr. Software Developer Engineer",
      company: "Coca-Cola Andina",
      location: "Santiago, Chile - Remoto",
      period: "Sep 2020 - Ene 2023 (2 años 4 meses)",
      bullets: [
        "Lideré arquitectura backend con Node.js (NestJS) sobre microservicios AWS (Lambda, Cognito, S3); primeras implementaciones productivas en Go (Golang) para módulos de alta carga y procesamiento paralelo.",
        "Lideré desarrollo de portal B2B corporativo con Angular 15 + NestJS: reducción del 40% en tiempo de compra mediante mejoras UX y arquitectura front modular.",
        "Integración con Shopify e inventario interno vía servicios REST. TDD con Jest logrando >90% de cobertura. Ceremonias Scrum y estándares de calidad técnica.",
        "Backend: Node.js · NestJS (consolidación) · Go/Golang (inicio productivo) | Frontend: Angular 12/15 | Cloud: AWS (Lambda, S3, Cognito) · Jest · RxJS."
      ]
    },
    {
      role: "Sr. Software Developer Engineer",
      company: "Banco Santander Chile",
      location: "Santiago, Chile - Remoto",
      period: "Feb 2019 - Ago 2020 (1 año 6 meses)",
      bullets: [
        "Desarrollo backend con Node.js / Express (dominio consolidado): APIs RESTful, microservicios y BFF conectados a PostgreSQL para conciliaciones y operaciones bancarias diarias.",
        "Automatización de pipelines de datos con GCP (BigQuery, Data Fusion), mejorando reporting financiero y trazabilidad. Integración de sistemas legacy con Cloud Functions + Pub/Sub.",
        "CI/CD con Cloud Build + Docker. Desarrollo mobile complementario con Flutter/Dart y Angular en frontend.",
        "Backend: Node.js · Express · PostgreSQL · GCP (BigQuery, Cloud Functions, Pub/Sub) | Frontend: Angular · Flutter/Dart | CI/CD: Docker · Cloud Build."
      ]
    }
  ],
  education: {
    degree: "Ingeniería en Informática – Desarrollo de Sistemas",
    institution: "Instituto Profesional Andrés Bello (AIEP)",
    status: "Titulado",
    period: "Mar 2017 – Oct 2020"
  },
  certifications: [
    "Scrum Master Certified (SMC) — ScrumStudy",
    "Microsoft Certified: Azure Developer Associate (AZ-204) — en curso",
    "Idiomas: Español (nativo) · Inglés técnico intermedio (B2)"
  ]
};
