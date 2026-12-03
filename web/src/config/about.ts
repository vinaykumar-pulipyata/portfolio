// Content for the About app. Sections with empty data are hidden or show a placeholder.
// Source: the GitHub profile README (vinaykumar-pulipyata/vinaykumar-pulipyata).

export interface ExperienceItem {
  role: string
  company: string
  /** Company logo in /public/icons/companies. */
  logo?: string
  /** Client the work was done for, if any. */
  client?: string
  location?: string
  /** e.g. 'Dec 2023 - Present' */
  period: string
  /** Public-safe highlights. */
  points: string[]
}

export interface EducationItem {
  /** Optional school logo in /public/icons/education. A graduation-cap icon is used when empty. */
  logo?: string
  degree: string
  school: string
  period: string
}

export interface ProjectItem {
  /** Heading. */
  name: string
  /** One-line summary under the heading. */
  tagline: string
  description: string
  highlights: string[]
  /** Skill names; icons come from config/skillIcons.ts. */
  tech: string[]
  github: string
}

export const about = {
  /** Profile picture shown in the About sidebar. */
  photo: '/profile.gif',
  /** Opening paragraph(s) under "I'm <name>". */
  intro: [
    "I'm a Senior Backend Engineer, currently working at Tech Mahindra Ltd. In June 2016 I graduated from Vignan's University with my B.Tech in Computer Science and Engineering.",
    'I have 9+ years across the full Java/Spring microservices lifecycle: design, build, security hardening and production operations. I own services end to end, lead a small team of 4–5 engineers informally, carry on-call ownership, and drive cross-repo initiatives across 20+ repositories. I’m strongest in event-driven, distributed systems (Kafka, Cassandra, ZooKeeper), with depth in observability, security hygiene and internal developer tooling.',
  ] as string[],
  /** URL of a downloadable resume (e.g. '/resume.pdf' placed in web/public). Empty = open the Resume window instead. */
  resumeUrl: '', // [TBD]
  /** Work history, most recent first. */
  experience: [
    {
      role: 'Team Lead',
      company: 'Tech Mahindra',
      logo: '/icons/companies/TechM.png',
      client: 'Apple',
      location: 'Hyderabad',
      period: 'Dec 2023 – Present',
      points: [
        'Led the Spring Framework 5 → 6 and Jakarta EE migration across the ad-serving stack and removed legacy JDK 11 cross-build support.',
        'Built the Taboola Geo Signals feature end to end: schema negotiation with the demand client, personalized-advertising gating, provider isolation and rotating-ID logic.',
        'Drove a ZooKeeper 3.9 upgrade to resolve a SASL AUTHFAILED regression in production.',
        'Rebuilt a stale Kapacitor alerting setup in Grafana with PagerDuty, wrote the on-call runbook and led the team’s migration off Kapacitor.',
        'Led CVE remediation across the stack and fixed production defects, including a NullPointerException in ad pass-throttling and an ad autoplay failure.',
        'Migrated Docker images from OEL to RHEL/UBI, moved Cassandra endpoints to Discovery VIPs and upgraded to Gradle 8.',
        'Removed 1,000+ code smells via SonarQube with zero regressions, and built JUnit suites from scratch for the demand adapter.',
        'Authored the /lib-upgrades Claude Code skill, used to ship coordinated library upgrades.',
        'Hold a formal on-call rotation and informally lead 4–5 junior engineers through KT sessions, PR reviews and design guidance.',
      ],
    },
    {
      role: 'Custom Software Engineering Senior Analyst',
      company: 'Accenture',
      logo: '/icons/companies/Accenture.png',
      client: 'Best Buy',
      period: 'Sep 2023 – Dec 2023',
      points: [
        'Built REST endpoints that consume data from a Kafka topic and publish it to another.',
        'Wrote JUnit tests and feature-file integration tests.',
        'Ran KT sessions for new joiners on architecture and code walk-throughs.',
      ],
    },
    {
      role: 'Custom Software Engineering Senior Analyst',
      company: 'Accenture',
      logo: '/icons/companies/Accenture.png',
      client: 'Telenor',
      period: 'Nov 2022 – Sep 2023',
      points: [
        'Implemented REST APIs with Swagger and custom exceptions across multiple microservices for clearer internal errors.',
        'Fixed test-coverage gaps and bugs across services.',
        'Migrated microservices between namespaces and added YAML configs for deployment.',
      ],
    },
    {
      role: 'Application Development Senior Analyst',
      company: 'Accenture',
      logo: '/icons/companies/Accenture.png',
      client: 'Cardinal Health',
      period: 'Feb 2022 – Nov 2022',
      points: [
        'Monitored services and diagnosed production issues using Splunk and New Relic.',
        'Built reusable SQL queries and documented API workflows.',
      ],
    },
    {
      role: 'Application Development Senior Analyst',
      company: 'Accenture',
      logo: '/icons/companies/Accenture.png',
      client: 'Signet Jewelers',
      period: 'May 2021 – Feb 2022',
      points: [
        'Wrote JUnit tests and tracked coverage in SonarQube.',
        'Mentored junior engineers and acted as the backend go-to for sprint tickets and requirements.',
      ],
    },
    {
      role: 'System Engineer',
      company: 'Tata Consultancy Services',
      logo: '/icons/companies/TCS.png',
      client: 'PayPal',
      location: 'Bengaluru',
      period: 'Oct 2019 – Apr 2021',
      points: [
        'Contributed across the full SDLC in an Agile team, from design to testing.',
        'Investigated defects and recommended corrective actions.',
      ],
    },
    {
      role: 'Assistant System Engineer',
      company: 'Tata Consultancy Services',
      logo: '/icons/companies/TCS.png',
      client: 'Equifax',
      location: 'Gandhinagar',
      period: 'Jun 2018 – Sep 2019',
      points: [
        'Designed and built web applications in Java, JavaScript and JSP, and fixed performance issues.',
        'Maintained software documentation and specifications.',
      ],
    },
    {
      role: 'Assistant System Engineer',
      company: 'Tata Consultancy Services',
      logo: '/icons/companies/TCS.png',
      client: 'Madhya Pradesh Poorv Kshetra Vidyut Vitaran Company',
      location: 'Indore',
      period: 'Jan 2017 – May 2018',
      points: [
        'Resolved bugs and handled about 7 customer tickets a week.',
        'Loaded thousands of records with the DataLoad tool and PL/SQL.',
      ],
    },
  ] as ExperienceItem[],
  education: [
    {
      logo: '/icons/education/Vignan%27s.jpeg',
      degree: 'B.Tech, Computer Science and Engineering',
      school: "Vignan's University",
      period: '2012 – 2016',
    },
  ] as EducationItem[],
  /** Skills grouped by area. */
  skills: {
    Languages: ['Java 17', 'SQL', 'HiveQL'],
    Frameworks: ['Spring Boot', 'Spring MVC', 'REST APIs', 'Microservices', 'Swagger'],
    'Messaging & Data': ['Kafka', 'Cassandra', 'ZooKeeper', 'Oracle', 'MySQL', 'Hive'],
    'Build & Delivery': ['Gradle', 'Maven', 'Docker', 'Jenkins', 'Git', 'GitHub', 'Bitbucket'],
    Observability: ['Grafana', 'Splunk', 'New Relic', 'PagerDuty'],
    'Quality & Testing': ['JUnit', 'Mockito', 'SonarQube'],
    'AI Tooling': ['Claude Code'],
  } as Record<string, string[]>,
  /** Featured projects (shown in About > Projects and in the Projects window). */
  projects: [
    {
      name: 'Financial Dashboard',
      tagline: 'A private personal-finance app that runs entirely on your own computer',
      description:
        'A personal finance app for one person. Everything is counted in Indian rupees (an account can also be held in USD, EUR, GBP or VND) and shown on one web page. It keeps its data in a local file database, with no cloud, no account to create elsewhere and no live price feeds: you enter your own numbers.',
      highlights: [
        'Calendar, Transactions, Budgets, Spending Review, Stats, Accounts, Net worth, Notes and Reminders on one card, with a shared date range.',
        'Accounts across seven levels, split expenses with people, and funds and investments: Emergency Fund, goal funds, mutual funds, shares, recurring deposits and jewellery, plus a ledger for future expenses.',
        'One password with a screen lock, a private encrypted diary and automatic, checked backups.',
        'Excel export and import, and an importer for Money Manager data.',
        'Ships as self-contained executables for Linux (x64, arm64), macOS (Apple silicon) and Windows (x64), with a one-command installer and checksums.',
        'GitHub Actions for CI and releases, JUnit tests with a JaCoCo coverage report, and JavaScript tests.',
      ],
      tech: ['Java 17', 'Spring Boot', 'JPA', 'H2', 'Flyway', 'Gradle', 'JavaScript', 'GitHub Actions'],
      github: 'https://github.com/vinaykumar-pulipyata/FinancialDashboard',
    },
  ] as ProjectItem[],
  /** Longer personal story for an "About me" section (hidden while empty). */
  story: [] as string[],
  /** What you work on, as short bullets (section hidden while empty). */
  focus: [] as string[],
}
