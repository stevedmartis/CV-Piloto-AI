import { CVData } from './types';

export const EJECUTIVO_CV: CVData = {
  personalInfo: {
    name: "Alex Morales",
    title: "Senior Full Stack Engineer & Cloud Architect",
    email: "alex.morales.pro@gmail.com",
    phone: "+56 9 8765 4321",
    location: "Santiago, Chile",
    linkedin: "linkedin.com/in/alexmorales-dev",
    tagline: "React · Node.js · Cloud Native Architectures · Generative AI Solutions",
    modality: "Híbrido / Remoto"
  },
  profile: "Ingeniero Civil en Informática con más de 8 años de trayectoria liderando el diseño y la implementación de sistemas empresariales de alta disponibilidad. Especializado en ecosistemas basados en JavaScript/TypeScript (React, NestJS) y arquitecturas orientadas a eventos en la nube. Apasionado por la integración de soluciones de Inteligencia Artificial Generativa para automatizar flujos de trabajo empresariales y potenciar experiencias de usuario excepcionales.",
  skills: [
    { category: "Frontend Core", items: "React · TypeScript · Next.js · Tailwind CSS · Redux Toolkit · HTML5/CSS3" },
    { category: "Backend & APIs", items: "Node.js · NestJS · Express · GraphQL · RESTful APIs · Microservicios" },
    { category: "Cloud & DevOps", items: "AWS (S3, Lambda, API Gateway) · GCP (App Engine, Cloud SQL) · Docker · CI/CD" },
    { category: "Bases de Datos", items: "PostgreSQL · MongoDB · Redis · DynamoDB · SQL Server" }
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
        "Desarrollo backend con Node.js / Express (dominio consolidado): APIs RESTful, microservicios and BFF conectados a PostgreSQL para conciliaciones y operaciones bancarias diarias.",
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

export const FOTOGRAFICO_CV: CVData = {
  personalInfo: {
    name: "Sofia Valenzuela",
    title: "Lead Full Stack & UI Engineer",
    email: "sofia.valenzuela.dev@gmail.com",
    phone: "+56 9 8123 4567",
    location: "Santiago, Chile",
    linkedin: "linkedin.com/in/sofia-valenzuela-ui",
    tagline: "React · Node.js · UX/UI Architecture · Generative AI Integrations",
    modality: "Híbrido / Remoto",
    photo: ""
  },
  profile: "Ingeniero Civil en Informática apasionado por la convergencia del diseño de alta fidelidad y el desarrollo de sistemas robustos. Con más de 8 años de trayectoria creando productos web interactivos y escalables. Especialista en React/Next.js, interfaces animadas y backends eficientes con Node.js, optimizados para ofrecer la mejor experiencia de usuario y rendimiento.",
  skills: [
    { category: "Frontend Tech", items: "React · Next.js · TypeScript · Tailwind CSS · Framer Motion · Redux Toolkit" },
    { category: "Backend & Cloud", items: "Node.js · NestJS · Express · GraphQL · PostgreSQL · AWS Services · GCP" },
    { category: "Diseño & UX", items: "Diseño UI/UX · Figma · Prototipado rápido · Sistemas de Diseño · Web Performance" },
    { category: "Metodologías", items: "Agile/Scrum · Clean Code · GitFlow · Integración Continua (CI/CD)" }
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
        "Desarrollo backend con Node.js / Express (dominio consolidado): APIs RESTful, microservicios and BFF conectados a PostgreSQL para conciliaciones y operaciones bancarias diarias.",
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

export const MINIMALISTA_CV: CVData = {
  personalInfo: {
    name: "Carlos Mendoza",
    title: "Cloud & DevOps Specialist",
    email: "carlos.mendoza.devops@gmail.com",
    phone: "+56 9 8987 6543",
    location: "Santiago, Chile",
    linkedin: "linkedin.com/in/carlos-mendoza-cloud",
    tagline: "Infrastructure as Code · Kubernetes · CI/CD Automation · GCP & AWS",
    modality: "100% Remoto"
  },
  profile: "Especialista DevOps enfocado en la automatización de infraestructura, confiabilidad del sistema (SRE) y optimización de entrega de software. Con amplia experiencia gestionando clústeres de Kubernetes en producción y escribiendo manifiestos con Terraform para Cloud Providers como Google Cloud Platform y AWS.",
  skills: [
    { category: "DevOps & IaC", items: "Terraform · Ansible · Kubernetes · Helm · Docker · Docker Compose" },
    { category: "CI/CD & Git", items: "GitLab CI/CD · GitHub Actions · Jenkins · ArgoCD · GitOps" },
    { category: "Sistemas & Cloud", items: "Google Cloud Platform · Amazon Web Services · Linux (Ubuntu, Debian, Alpine)" },
    { category: "Monitoreo", items: "Prometheus · Grafana · ELK Stack · Datadog · CloudWatch" }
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
        "Desarrollo backend con Node.js / Express (dominio consolidado): APIs RESTful, microservicios and BFF conectados a PostgreSQL para conciliaciones y operaciones bancarias diarias.",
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
