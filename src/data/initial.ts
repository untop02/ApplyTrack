import type { Application, StoreData } from "@/types";

/**
 * The real starting dataset: Unto Pulkkinen's 17 submitted applications,
 * all awaiting a first response. No submission dates, interviews,
 * follow-ups, notes, contacts or timeline events are invented — those are
 * filled in as real events happen.
 */
const APPLICATIONS: Array<{ company: string; position: string }> = [
  { company: "HSL", position: "Digital Growth Developer" },
  { company: "Supercell", position: "Audiovisual Support Intern" },
  { company: "Alko", position: "Service Manager" },
  { company: "Helsingin Satama", position: "IT Architect" },
  { company: "ECHA / Manpower", position: "ICT / Data Support" },
  { company: "S-Pankki", position: "IT Analyst" },
  { company: "Danfoss", position: "Application Software Engineer" },
  { company: "With Skill Tech Oy / GarageSoft", position: "Customer Support and Implementation Specialist" },
  { company: "Gapps", position: "AI Solutions Engineer" },
  { company: "HelsinkiTech", position: "AI Software Engineer (Agentic AI), Freelance" },
  { company: "BCG Platinion", position: "AI Tech Consultant" },
  { company: "OP Pohjola", position: "Software Developer, CIDA" },
  { company: "Zalando", position: "Fullstack Engineer" },
  { company: "Tilastokeskus", position: "Machine Learning and AI Specialist" },
  { company: "Edenred", position: "IT Support Specialist" },
  { company: "Emsec", position: "Security Systems Installer" },
  { company: "Museovirasto", position: "Security Manager" },
];

export function createInitialData(): StoreData {
  const now = new Date().toISOString();
  return {
    version: 2,
    profile: {
      name: "Unto Pulkkinen",
      email: "",
      role: "",
      currency: "EUR",
    },
    settings: {
      reduceMotion: "system",
      defaultView: "table",
    },
    applications: APPLICATIONS.map(({ company, position }, i) => {
      const app: Application = {
        id: `app_${String(i + 1).padStart(2, "0")}`,
        company,
        position,
        currency: "EUR",
        status: "submitted",
        submissionConfirmed: true,
        submittedAt: null,
        stage: "awaiting_response",
        responseReceived: false,
        outcome: null,
        priority: "medium",
        notes: [],
        contacts: [],
        events: [],
        createdAt: now,
        updatedAt: now,
      };
      return app;
    }),
    interviews: [],
    followUps: [],
  };
}
