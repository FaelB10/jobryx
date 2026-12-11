/**
 * Seed — admin account + sample offers.
 * Run with: npm run db:seed
 */
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Link demo offers to a real WLD search results page (the API's seoAlias
// doesn't match welovedevs.com's public URL slugs, so direct /job/<slug>
// links 404). The search by title surfaces the closest real posting.
const WLD_SEARCH_BASE = 'https://welovedevs.com/fr/app/jobs';

function wldDemoUrl(_company: string, title: string): string {
  const t = title.trim();
  return t ? `${WLD_SEARCH_BASE}?keywords=${encodeURIComponent(t)}` : WLD_SEARCH_BASE;
}

const OFFERS = [
  { title: 'Backend Python',        company: 'Datalys',    location: 'Paris',     work_mode: 'Hybride',     contract: 'CDI',        salary: '50–65k €', tags: ['Python','FastAPI','PostgreSQL'],   score: 94, source: 'welovedevs', posted_at: new Date('2026-04-28'),
    description: "Rejoignez l'équipe plateforme de Datalys pour concevoir et maintenir des APIs Python à fort trafic. Vous travaillerez sur l'architecture des services, l'optimisation des requêtes PostgreSQL et la fiabilité de la production." },
  { title: 'Ingénieur DevOps',      company: 'OvhCloud',   location: 'Lyon',      work_mode: 'Sur site',    contract: 'CDI',        salary: '55–70k €', tags: ['Docker','Kubernetes','Terraform'], score: 89, source: 'welovedevs', posted_at: new Date('2026-04-27'),
    description: "OvhCloud recherche un ingénieur DevOps pour industrialiser ses déploiements. Vous automatiserez l'infrastructure avec Terraform, gérerez des clusters Kubernetes et améliorerez l'observabilité des services." },
  { title: 'Stage Data Engineer',   company: 'Dataiku',    location: 'Remote',    work_mode: 'Full remote', contract: 'STAGE',      salary: '1 400 €',  tags: ['Spark','dbt','Airflow'],           score: 86, source: 'welovedevs', posted_at: new Date('2026-04-26'),
    description: "Stage de 6 mois au sein de l'équipe Data de Dataiku. Vous contribuerez à la construction de pipelines de données avec Spark et Airflow, et à la modélisation analytique avec dbt." },
  { title: 'Frontend React Senior', company: 'Doctolib',   location: 'Levallois', work_mode: 'Hybride',     contract: 'CDI',        salary: '60–80k €', tags: ['React','TypeScript','Tailwind'],   score: 82, source: 'welovedevs', posted_at: new Date('2026-04-25'),
    description: "Doctolib renforce son équipe produit avec un développeur frontend React senior. Vous livrerez des interfaces accessibles et performantes utilisées par des millions de patients et de praticiens." },
  { title: 'Alternance ML Engineer', company: 'Mistral AI', location: 'Paris',    work_mode: 'Hybride',     contract: 'ALTERNANCE', salary: null,       tags: ['PyTorch','CUDA','Python'],         score: 78, source: 'welovedevs', posted_at: new Date('2026-04-24'),
    description: "Alternance au cœur de la recherche appliquée de Mistral AI. Vous participerez à l'entraînement et à l'optimisation de modèles avec PyTorch et CUDA, encadré par des ingénieurs ML expérimentés." },
  { title: 'Développeur Go Backend',     company: 'BlaBlaCar',   location: 'Paris',      work_mode: 'Hybride',     contract: 'CDI',        salary: '55–70k €', tags: ['Go','gRPC','PostgreSQL'],          score: 90, source: 'welovedevs', posted_at: new Date('2026-04-23'),
    description: "BlaBlaCar recherche un développeur Go pour son équipe Mobility. Vous contribuerez à des services backend critiques traitant des millions de requêtes par jour." },
  { title: 'Stage Cybersécurité',        company: 'Thales',      location: 'Toulouse',   work_mode: 'Sur site',    contract: 'STAGE',      salary: '1 200 €',  tags: ['Pentest','Burp','OWASP'],          score: 84, source: 'welovedevs', posted_at: new Date('2026-04-22'),
    description: "Stage 6 mois en équipe Red Team chez Thales. Tests d'intrusion sur applications critiques, rédaction de rapports techniques et défensifs." },
  { title: 'Alternance Cloud DevOps',    company: 'Scaleway',    location: 'Lille',      work_mode: 'Hybride',     contract: 'ALTERNANCE', salary: null,       tags: ['AWS','Terraform','GitLab CI'],     score: 80, source: 'welovedevs', posted_at: new Date('2026-04-21'),
    description: "Alternance 12-24 mois pour participer à la plateforme cloud Scaleway. Automatisation de pipelines, observabilité et fiabilisation production." },
  { title: 'Freelance Mobile Flutter',   company: 'Yuka',        location: 'Remote',     work_mode: 'Full remote', contract: 'FREELANCE',  salary: '500 €/j',  tags: ['Flutter','Dart','Firebase'],       score: 76, source: 'welovedevs', posted_at: new Date('2026-04-20'),
    description: "Mission freelance 3 mois renouvelable pour Yuka. Évolution de l'app mobile cross-platform Flutter et intégration de nouvelles fonctionnalités produit." },
  { title: 'Développeur Java Spring',    company: 'Société Générale', location: 'Paris', work_mode: 'Sur site',    contract: 'CDI',        salary: '50–62k €', tags: ['Java','Spring Boot','Oracle'],     score: 74, source: 'welovedevs', posted_at: new Date('2026-04-19'),
    description: "Développement d'APIs Spring Boot pour les services bancaires en ligne. Environnement réglementé, exigences fortes en sécurité et qualité." },
  { title: 'Stage Frontend Vue.js',      company: 'Doctolib',    location: 'Levallois',  work_mode: 'Hybride',     contract: 'STAGE',      salary: '1 350 €',  tags: ['Vue','TypeScript','Vitest'],       score: 72, source: 'welovedevs', posted_at: new Date('2026-04-18'),
    description: "Stage 6 mois équipe produit Doctolib. Intégration de composants Vue accessibles et performants utilisés en production." },
  { title: 'Data Analyst',               company: 'ManoMano',    location: 'Bordeaux',   work_mode: 'Hybride',     contract: 'CDI',        salary: '42–55k €', tags: ['SQL','dbt','Looker'],              score: 70, source: 'welovedevs', posted_at: new Date('2026-04-17'),
    description: "ManoMano recrute un Data Analyst pour son équipe Growth. Modélisation, dashboards et analyses ad hoc pour les directions marketing et produit." },
  { title: 'Lead Rust Systems',          company: 'Qonto',       location: 'Paris',      work_mode: 'Hybride',     contract: 'CDI',        salary: '75–95k €', tags: ['Rust','Tokio','Kafka'],            score: 88, source: 'welovedevs', posted_at: new Date('2026-04-16'),
    description: "Qonto cherche un Lead Rust pour la plateforme de paiements temps-réel. Architecture systèmes distribués, performance et fiabilité." },
  { title: 'Alternance Data Engineer',   company: 'Back Market', location: 'Paris',      work_mode: 'Hybride',     contract: 'ALTERNANCE', salary: null,       tags: ['Snowflake','Airflow','Python'],    score: 68, source: 'welovedevs', posted_at: new Date('2026-04-15'),
    description: "Alternance 24 mois data team Back Market. Pipelines Snowflake, qualité de données, contribution aux modèles dbt." },
  { title: 'Développeur PHP Symfony',    company: 'Le Monde',    location: 'Paris',      work_mode: 'Hybride',     contract: 'CDI',        salary: '45–58k €', tags: ['PHP','Symfony','MySQL'],           score: 66, source: 'welovedevs', posted_at: new Date('2026-04-14'),
    description: "Évolution de la plateforme éditoriale de Le Monde. Refonte progressive, performance et stabilité d'une audience massive." },
  { title: 'Stage Product Designer',     company: 'Alan',        location: 'Paris',      work_mode: 'Full remote', contract: 'STAGE',      salary: '1 500 €',  tags: ['Figma','UX','Design System'],      score: 64, source: 'welovedevs', posted_at: new Date('2026-04-13'),
    description: "Stage 6 mois chez Alan. Contribution au design system et aux parcours santé en collaboration avec les équipes produit." },
  { title: 'Ingénieur SRE',              company: 'Datadog',     location: 'Paris',      work_mode: 'Hybride',     contract: 'CDI',        salary: '65–85k €', tags: ['Kubernetes','Prometheus','Go'],    score: 92, source: 'welovedevs', posted_at: new Date('2026-04-12'),
    description: "SRE chez Datadog : observabilité d'une plateforme SaaS mondiale, automatisation, performance et résilience à grande échelle." },
  { title: 'Freelance Tech Lead Node',   company: 'Payfit',      location: 'Remote',     work_mode: 'Full remote', contract: 'FREELANCE',  salary: '650 €/j',  tags: ['Node.js','NestJS','PostgreSQL'],   score: 73, source: 'welovedevs', posted_at: new Date('2026-04-11'),
    description: "Mission Tech Lead freelance 6 mois Payfit. Architecture d'un nouveau domaine produit en NestJS, mentoring d'une squad." },
  { title: 'Développeur iOS Swift',      company: 'Leboncoin',   location: 'Paris',      work_mode: 'Hybride',     contract: 'CDI',        salary: '52–68k €', tags: ['Swift','SwiftUI','Combine'],       score: 67, source: 'welovedevs', posted_at: new Date('2026-04-10'),
    description: "Équipe iOS Leboncoin. Évolution d'une app utilisée par des millions de Français, focus performance et qualité." },
  { title: 'Alternance Full Stack JS',   company: 'Ouihelp',     location: 'Paris',      work_mode: 'Hybride',     contract: 'ALTERNANCE', salary: null,       tags: ['TypeScript','React','Node.js'],    score: 62, source: 'welovedevs', posted_at: new Date('2026-04-09'),
    description: "Alternance 24 mois équipe produit Ouihelp. Stack TypeScript end-to-end, contribution à des features visibles par les aidants." },
] as const;

async function main() {
  const hash = await bcrypt.hash('Admin@jobryx1!', 12);
  const admin = await prisma.user.upsert({
    where:  { email: 'admin@jobryx.dev' },
    update: { username: 'admin', password_hash: hash, role: 'ADMIN' },
    create: { email: 'admin@jobryx.dev', username: 'admin', password_hash: hash, role: 'ADMIN' },
  });
  console.log(`✓ Admin: ${admin.email}`);

  const existing = await prisma.offer.count();
  if (existing > 0) {
    console.log(`✓ Skipping offer seed (${existing} already in DB).`);
  } else {
    for (const o of OFFERS) {
      await prisma.offer.create({
        data: {
          ...o,
          tags:       [...o.tags],
          salary:     o.salary ?? null,
          source_url: wldDemoUrl(o.company, o.title),
        },
      });
    }
    console.log(`✓ Seeded ${OFFERS.length} offers.`);
  }

  // Idempotent backfill: SQL-level URL encoding can't handle accents/unicode
  // reliably, so we re-encode every WLD offer's source_url using JS
  // encodeURIComponent. Only writes rows whose value differs from the
  // expected one — a no-op on subsequent startups.
  const wldOffers = await prisma.offer.findMany({
    where:  { source: 'welovedevs' },
    select: { id: true, title: true, source_url: true },
  });

  let fixed = 0;
  for (const o of wldOffers) {
    const expected = wldDemoUrl('', o.title);
    if (o.source_url !== expected) {
      await prisma.offer.update({ where: { id: o.id }, data: { source_url: expected } });
      fixed++;
    }
  }
  if (fixed > 0) console.log(`✓ Re-encoded ${fixed} WeLoveDevs source URLs.`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
