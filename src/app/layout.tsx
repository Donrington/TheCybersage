import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Space_Grotesk } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { headers } from 'next/headers';
import './globals.css';
import { FAQS } from '@/content/faq';
import { SoundLayer } from '@/components/SoundLayer';
import { CommandPalette } from '@/components/CommandPalette';
import { PageTransitions } from '@/components/PageTransitions';
import { Snowfall } from '@/components/festive/Snowfall';
import { FestiveProvider } from '@/lib/festive';
import { festiveState } from '@/lib/festiveDate';

// The face for the small uppercase labels (BASE, STACK, STATUS, the nav cells, the sheet annotations). Variable, so the
// weights are free; next/font self-hosts it and sizes a fallback to match, so labels do not jump when it arrives.
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-grotesk',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument',
  display: 'swap',
});

const BASE_URL = 'https://cybersage.dev';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),

  title: {
    default: 'Abakwe Carrington | Software Engineer & Systems Architect',
    template: '%s | Abakwe Carrington',
  },

  // About 150 characters: Google cuts descriptions off at roughly 155-160.
  description:
    'Software engineer and systems architect in Lagos, Nigeria. 5+ years building cloud infrastructure and Go & Django backends for clients worldwide.',

  // No <meta name="keywords">: Google ignores it, and a 60-term list reads as stuffing.

  authors: [{ name: 'Abakwe Carrington', url: BASE_URL }],
  creator: 'Abakwe Carrington',
  publisher: 'Abakwe Carrington',

  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/sage/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/sage/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/sage/apple-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: '/favicon.ico',
  },

  openGraph: {
    type: 'profile',
    firstName: 'Abakwe',
    lastName: 'Carrington',
    username: 'cybersage',
    url: BASE_URL,
    siteName: 'Cybersage — Abakwe Carrington',
    title:
      'Abakwe Carrington — Software Engineer & Systems Architect',
    description:
      'Software engineer and systems architect in Lagos, Nigeria. AWS, Docker, Go, Django and PostgreSQL for clients worldwide.',
    locale: 'en_US',
    images: [
      {
        // WhatsApp and LinkedIn both read og:image (there's no separate
        // "whatsapp:image"/"linkedin:image" tag) — this is the one that
        // shows in link previews on both. X/Twitter reads its own
        // twitter:image tag instead (set separately below), so it isn't
        // affected by this file.
        url: `${BASE_URL}/sage/cybersage_og_whatsapp.png`,
        width: 1200,
        height: 630,
        alt: 'Cybersage — Abakwe Carrington, Software Engineer & Systems Architect',
        type: 'image/png',
      },
      {
        url: `${BASE_URL}/me.png`,
        width: 1393,
        height: 1149,
        alt: 'Portrait of Abakwe Carrington, software engineer and systems architect based in Lagos, Nigeria',
        type: 'image/png',
      },
    ],
  },

  twitter: {
    card: 'summary_large_image',
    site: '@CarlSwitch_CHUG',
    creator: '@CarlSwitch_CHUG',
    title:
      'Abakwe Carrington — Software Engineer & Systems Architect',
    description:
      'Software engineer and systems architect in Lagos, Nigeria. AWS, Docker, Go, Django and PostgreSQL for clients worldwide.',
    images: [`${BASE_URL}/sage/cybersage_og_whatsapp.png`],
  },

  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  alternates: {
    canonical: BASE_URL,
    languages: {
      'en-US': BASE_URL,
      'en-GB': BASE_URL,
      'en-CA': BASE_URL,
      'en-AU': BASE_URL,
      'en-NG': BASE_URL,
      'x-default': BASE_URL,
    },
  },

  category: 'technology',

  appleWebApp: {
    capable: true,
    title: 'Cybersage',
    statusBarStyle: 'black-translucent',
  },

  other: {
    'theme-color': '#0A0A0A',
    'msapplication-TileColor': '#0A0A0A',
    'application-name': 'Cybersage',
    // Geo targeting — Lagos, Nigeria & Global Reach
    'geo.region': 'NG-LA',
    'geo.placename': 'Lagos, Nigeria',
    'geo.position': '6.5244;3.3792',
    ICBM: '6.5244, 3.3792',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0A0A0A',
};

/* ── Structured data — single @graph so every entity cross-references ── */

const LAGOS = {
  '@type': 'Place',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Lagos',
    addressRegion: 'Lagos State',
    addressCountry: 'NG',
  },
};

const headshot = {
  '@type': 'ImageObject',
  '@id': `${BASE_URL}/#headshot`,
  url: `${BASE_URL}/me.png`,
  contentUrl: `${BASE_URL}/me.png`,
  width: 1393,
  height: 1149,
  caption:
    'Abakwe Carrington — software engineer and Infrastructure & Systems Architect based in Lagos, Nigeria',
  creditText: 'Abakwe Carrington (Cybersage)',
  representativeOfPage: true,
};

const personSchema = {
  '@type': 'Person',
  '@id': `${BASE_URL}/#person`,
  name: 'Abakwe Carrington',
  givenName: 'Abakwe',
  familyName: 'Carrington',
  alternateName: ['Cybersage', 'Carrington Abakwe', 'Donrington'],
  url: BASE_URL,
  image: { '@id': `${BASE_URL}/#headshot` },
  jobTitle: ['Infrastructure & Systems Architect', 'Software Engineer', 'Senior Backend Engineer'],
  description:
    'Abakwe Carrington is a software engineer and Infrastructure & Systems Architect based in Lagos, Nigeria, with 5+ years of experience designing distributed, production-grade platforms — cloud infrastructure, DevOps pipelines, and resilient backends on AWS, Docker, Go, Django, and PostgreSQL — for clients worldwide.',
  email: 'hello@cybersage.dev',
  nationality: { '@type': 'Country', name: 'Nigeria' },
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Lagos',
    addressRegion: 'Lagos State',
    addressCountry: 'NG',
  },
  homeLocation: LAGOS,
  workLocation: [
    LAGOS,
    { '@type': 'Place', name: 'Remote — Worldwide' },
  ],
  worksFor: { '@id': `${BASE_URL}/#org` },
  hasOccupation: [
    {
      '@type': 'Occupation',
      name: 'Software Engineer',
      description:
        'Designs and builds production software — distributed backends, APIs, and full-stack products — from Lagos, Nigeria for clients worldwide.',
      occupationLocation: [
        { '@type': 'City', name: 'Lagos' },
        { '@type': 'Country', name: 'Nigeria' },
      ],
      skills:
        'Software Engineering, Go, Django, Python, TypeScript, Next.js, React, PostgreSQL, Redis, REST APIs, Microservices',
    },
    {
      '@type': 'Occupation',
      name: 'Infrastructure & Systems Architect',
      description:
        'Designs cloud infrastructure, distributed backends, and system architecture — from data models and service boundaries to zero-downtime deployment.',
      occupationLocation: [
        { '@type': 'City', name: 'Lagos' },
        { '@type': 'Country', name: 'Nigeria' },
      ],
      skills:
        'System Design, Cloud Architecture, AWS, Docker, Kubernetes, Terraform, CI/CD, DevOps, Infrastructure as Code, High Availability',
    },
  ],
  knowsAbout: [
    'Software Engineering', 'System Design', 'Cloud Architecture', 'Distributed Systems',
    'AWS', 'Docker', 'Kubernetes', 'Terraform',
    'CI/CD', 'DevOps', 'Infrastructure as Code',
    'Go', 'Django', 'Python', 'Node.js',
    'PostgreSQL', 'Redis', 'MongoDB',
    'REST APIs', 'Microservices', 'High Availability',
    'Web Performance Optimisation',
    'Next.js', 'React', 'TypeScript', 'JavaScript',
    'Computer Vision', 'Embedded Systems', 'WebRTC',
    'Real-time Systems', 'AI Engineering', 'HIPAA Compliance',
  ],
  knowsLanguage: ['English'],
  alumniOf: [
    {
      '@type': 'EducationalOrganization',
      name: 'Moat Academy',
      address: { '@type': 'PostalAddress', addressLocality: 'Lagos', addressCountry: 'NG' },
    },
    { '@type': 'EducationalOrganization', name: 'IBT Learning' },
    { '@type': 'EducationalOrganization', name: 'TS Academy' },
  ],
  hasCredential: [
    {
      '@type': 'EducationalOccupationalCredential',
      name: 'Software Development',
      credentialCategory: 'certificate',
      recognizedBy: { '@type': 'EducationalOrganization', name: 'TS Academy' },
    },
    {
      '@type': 'EducationalOccupationalCredential',
      name: 'Web Application Development',
      credentialCategory: 'certificate',
      recognizedBy: { '@type': 'EducationalOrganization', name: 'Moat Academy' },
    },
    {
      '@type': 'EducationalOccupationalCredential',
      name: 'Full Stack Engineering',
      credentialCategory: 'certificate',
      recognizedBy: { '@type': 'EducationalOrganization', name: 'IBT Learning' },
    },
    {
      '@type': 'EducationalOccupationalCredential',
      name: 'Web Development Internship',
      credentialCategory: 'certificate',
      recognizedBy: { '@type': 'Organization', name: 'Zidio Development' },
    },
  ],
  makesOffer: [
    {
      '@type': 'Offer',
      areaServed: ['Nigeria', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Worldwide'],
      itemOffered: {
        '@type': 'Service',
        name: 'Systems Architecture & Design',
        description:
          'Data models, service boundaries, API contracts, and capacity planning — system design before production code.',
      },
    },
    {
      '@type': 'Offer',
      areaServed: ['Nigeria', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Worldwide'],
      itemOffered: {
        '@type': 'Service',
        name: 'Cloud Infrastructure & DevOps',
        description:
          'AWS cloud infrastructure, CI/CD pipelines, Docker containerisation, and zero-downtime deployment automation.',
      },
    },
    {
      '@type': 'Offer',
      areaServed: ['Nigeria', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Worldwide'],
      itemOffered: {
        '@type': 'Service',
        name: 'Distributed Backend & API Engineering',
        description:
          'Go and Django services with rate-limiting, idempotency, circuit breakers, and caching strategies built for scale.',
      },
    },
    {
      '@type': 'Offer',
      areaServed: ['Nigeria', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Worldwide'],
      itemOffered: {
        '@type': 'Service',
        name: 'Full Stack Product Delivery',
        description:
          'High-performance React and Next.js frontends built on top of sound architecture — end-to-end delivery.',
      },
    },
  ],
  sameAs: [
    'https://github.com/Donrington',
    'https://www.linkedin.com/in/carrington-abakwe-b0b0a0217',
    'https://x.com/CarlSwitch_CHUG',
  ],
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'hello@cybersage.dev',
    contactType: 'professional inquiry',
    availableLanguage: 'English',
    areaServed: 'Worldwide',
  },
};

const orgSchema = {
  '@type': 'ProfessionalService',
  '@id': `${BASE_URL}/#org`,
  name: 'Cybersage',
  legalName: 'Cybersage — Abakwe Carrington',
  url: BASE_URL,
  logo: {
    '@type': 'ImageObject',
    url: `${BASE_URL}/sage/icon-512.png`,
    width: 512,
    height: 512,
  },
  image: { '@id': `${BASE_URL}/#headshot` },
  description:
    'Independent software engineering and systems architecture practice of Abakwe Carrington — distributed platforms, cloud infrastructure, and production-grade backends. Based in Lagos, Nigeria; serving clients worldwide.',
  founder: { '@id': `${BASE_URL}/#person` },
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Lagos',
    addressRegion: 'Lagos State',
    addressCountry: 'NG',
  },
  areaServed: [
    { '@type': 'Country', name: 'Nigeria' },
    { '@type': 'Country', name: 'United States' },
    { '@type': 'Country', name: 'United Kingdom' },
    { '@type': 'Country', name: 'Canada' },
    { '@type': 'Country', name: 'Australia' },
    'Worldwide',
  ],
  knowsAbout: [
    'Software Engineering', 'Systems Architecture', 'Cloud Infrastructure',
    'DevOps', 'Distributed Systems', 'Backend Engineering',
  ],
  email: 'hello@cybersage.dev',
  sameAs: [
    'https://github.com/Donrington',
    'https://www.linkedin.com/in/carrington-abakwe-b0b0a0217',
    'https://x.com/CarlSwitch_CHUG',
  ],
};

const websiteSchema = {
  '@type': 'WebSite',
  '@id': `${BASE_URL}/#website`,
  url: BASE_URL,
  name: 'Cybersage — Abakwe Carrington',
  alternateName: ['cybersage.dev', 'Abakwe Carrington Portfolio'],
  description:
    'Portfolio and professional profile of Abakwe Carrington — software engineer and Infrastructure & Systems Architect in Lagos, Nigeria.',
  author: { '@id': `${BASE_URL}/#person` },
  publisher: { '@id': `${BASE_URL}/#org` },
  inLanguage: 'en',
  copyrightYear: new Date().getFullYear(),
};

const profilePageSchema = {
  '@type': 'ProfilePage',
  '@id': `${BASE_URL}/#profilepage`,
  url: BASE_URL,
  name: 'Abakwe Carrington — Software Engineer & Systems Architect (Lagos, Nigeria & Remote Worldwide)',
  description:
    'Professional portfolio of Abakwe Carrington (Cybersage), a software engineer and Infrastructure & Systems Architect based in Lagos, Nigeria, with 5+ years of experience designing production-grade distributed systems.',
  isPartOf: { '@id': `${BASE_URL}/#website` },
  about: { '@id': `${BASE_URL}/#person` },
  mainEntity: { '@id': `${BASE_URL}/#person` },
  primaryImageOfPage: { '@id': `${BASE_URL}/#headshot` },
  dateCreated: '2024-01-01',
  dateModified: new Date().toISOString().split('T')[0],
  inLanguage: 'en',
  breadcrumb: {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: BASE_URL },
    ],
  },
  speakable: {
    '@type': 'SpeakableSpecification',
    cssSelector: ['h1', 'h2', '#about p', '#faq-section'],
  },
};

const faqSchema = {
  '@type': 'FAQPage',
  '@id': `${BASE_URL}/#faq`,
  mainEntity: FAQS.map((f) => ({
    '@type': 'Question',
    name: f.question,
    acceptedAnswer: { '@type': 'Answer', text: f.answer },
  })),
};

const projectItemListSchema = {
  '@type': 'ItemList',
  '@id': `${BASE_URL}/#projects-list`,
  name: 'Featured Engineering Projects by Abakwe Carrington',
  itemListElement: [
    {
      '@type': 'ListItem',
      position: 1,
      item: {
        '@type': 'SoftwareApplication',
        name: 'Wytnest',
        operatingSystem: 'Web-based',
        applicationCategory: 'BusinessApplication',
        description: 'Isolated Shadow DOM testimonial SaaS with automated AI speech-to-text transcription.',
      },
    },
    {
      '@type': 'ListItem',
      position: 2,
      item: {
        '@type': 'SoftwareApplication',
        name: 'Axflo System',
        operatingSystem: 'Linux / Docker',
        applicationCategory: 'DeveloperApplication',
        description: 'Distributed Go-based fleet telemetry and real-time WebSocket ingestion engine handling 10k+ geo-pings/sec.',
      },
    },
    {
      '@type': 'ListItem',
      position: 3,
      item: {
        '@type': 'SoftwareApplication',
        name: 'RecoverDerm',
        operatingSystem: 'Web-based',
        applicationCategory: 'MedicalApplication',
        description: 'US HIPAA-compliant tele-dermatology platform with WebRTC video consultation and zero-knowledge encryption.',
      },
    },
    {
      '@type': 'ListItem',
      position: 4,
      item: {
        '@type': 'SoftwareApplication',
        name: 'Chronos',
        operatingSystem: 'Linux',
        applicationCategory: 'FinanceApplication',
        description: 'Low-latency financial market telemetry engine with sub-10ms execution bounds.',
      },
    },
  ],
};

const schemaGraph = {
  '@context': 'https://schema.org',
  '@graph': [
    headshot,
    personSchema,
    orgSchema,
    websiteSchema,
    profilePageSchema,
    faqSchema,
    projectItemListSchema,
  ],
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get('x-nonce') ?? undefined;
  const festive = festiveState(new Date(), requestHeaders.get('x-search') ?? '');

  return (
    <html lang="en" className={`${instrumentSerif.variable} ${spaceGrotesk.variable}`} suppressHydrationWarning>
      <head>
        {/* Hero h1 face: fetched with the HTML, not after the CSS (LCP). */}
        <link rel="preload" href="/fonts/Satoshi-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM Machine Readable Profile" />
        <script
          type="application/ld+json"
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaGraph) }}
        />
      </head>
      <body className="antialiased">
        {/* Without JavaScript the full-screen loader can never lift: hide it so the page reads. */}
        <noscript><style>{'[role="status"][aria-label="Loading"]{display:none!important}'}</style></noscript>
        <SoundLayer />
        <FestiveProvider on={festive.on}>{children}</FestiveProvider>
        <CommandPalette />
        <PageTransitions />
        <Snowfall />
        <Analytics />
      </body>
    </html>
  );
}
