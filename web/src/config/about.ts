// Content for the About app. Sections with empty data are hidden or show a placeholder.
// Source: the GitHub profile README (vinaykumar-pulipyata/vinaykumar-pulipyata).

export interface ExperienceItem {
  role: string
  /** The project the work was on, if it is named (shown before the role). */
  project?: string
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

/** The colour of each company's ID card and lanyard (the company's own brand colour). A company not listed here gets the neutral one. */
export const companyAccent: Record<string, string> = {
  'Tech Mahindra': '#d9263c',
  Accenture: '#a100ff',
  'Tata Consultancy Services': '#1d5fa8',
}

/** A company whose card shows its own wordmark (logo and name together, as on its real badge) instead of the small logo and the heading. */
export const companyWordmark: Record<string, string> = {
  Accenture: '/icons/companies/Accenture-wordmark.png',
  'Tech Mahindra': '/icons/companies/TechM-wordmark.png',
  'Tata Consultancy Services': '/icons/companies/TCS-wordmark.png',
}

/** A company whose card has its own colours (the card's CSS variables, see .badge__card in site.css); the others get the dark card. Tech Mahindra's is red over white, with grey bands, as its real badge. */
export const companyTheme: Record<string, Record<string, string>> = {
  'Tech Mahindra': {
    '--bg': '#f6f4f4',
    '--fg': '#1b1b1d',
    '--mute': 'rgba(27, 27, 29, 0.62)',
    '--top-fg': '#fff',
    '--wordmark-w': '150px', // its wordmark is smaller, as on the real badge
    '--shade': 'rgba(246, 244, 244, 0.94)',
    '--face':
      'linear-gradient(180deg, #d9263c 0, #d9263c 20%, rgba(217, 38, 60, 0) 44%), linear-gradient(115deg, transparent 50%, rgba(150, 145, 148, 0.4) 50%, rgba(150, 145, 148, 0.4) 58%, transparent 58%)',
  },
  // Accenture's: white, its black wordmark with the purple chevron on top, a purple glow behind the shoulders
  Accenture: {
    '--bg': '#ffffff',
    '--fg': '#1b1230',
    '--mute': 'rgba(27, 18, 48, 0.62)',
    '--wordmark-w': '190px',
    '--shade': 'rgba(255, 255, 255, 0.94)',
    '--face':
      'radial-gradient(ellipse 85% 26% at 50% 36%, rgba(161, 0, 255, 0.34), rgba(255, 70, 120, 0.16) 55%, transparent 80%), linear-gradient(115deg, transparent 50%, rgba(161, 0, 255, 0.1) 50%, rgba(161, 0, 255, 0.1) 58%, transparent 58%)',
  },
  // Tata Consultancy Services: blue over white, the wordmark on the white top as on its badge
  'Tata Consultancy Services': {
    '--bg': '#ffffff',
    '--fg': '#0f2238',
    '--mute': 'rgba(15, 34, 56, 0.62)',
    '--shade': 'rgba(255, 255, 255, 0.94)',
    '--face': 'linear-gradient(115deg, transparent 50%, rgba(29, 95, 168, 0.12) 50%, rgba(29, 95, 168, 0.12) 58%, transparent 58%)',
  },
}

export const about = {
  /** "Where it all started": a heading, a picture, and the story. */
  origin: {
    eyebrow: 'WHERE IT ALL STARTED',
    /** The picture (in web/public) and what it shows, for screen readers. */
    image: '/childhood.jpg',
    imageAlt: 'A kid playing Road Rash on an old computer, in a dim, warm room full of posters and books',
    story: [
      'As a kid, I was fascinated by computers: the screen, the games, and how everything worked behind it.',
      'One of my favourite memories is playing Road Rash for hours, racing through the tracks and dodging opponents, with no idea how big a part of my life computers would become.',
      "That curiosity grew into a genuine interest in technology, and I was eager to see where it would lead.",
    ] as string[],
  },
  /** Profile picture shown in the About sidebar: animated on the laptop's screen. */
  photo: '/profile.gif',
  /** The same picture as one still frame (a few KB), shown on a full-screen page instead of the 900 KB animated one (phones, tablets). */
  photoStill: '/profile-poster.jpg',
  /** Opening paragraph(s) under "I'm <name>". */
  intro: [
    "I'm a Senior Backend Engineer at Tech Mahindra Ltd., building and working on systems that power experiences behind the scenes. I graduated from Vignan's University with a B.Tech in Computer Science and Engineering in June 2016.",
  ] as string[],
  /** The rest of the story, each a heading and paragraphs, shown after "Where it all started". */
  chapters: [
    {
      eyebrow: 'Turning curiosity into a career',
      paragraphs: [
        "That curiosity led me to a B.Tech in Computer Science and Engineering at Vignan's University, where I graduated in June 2016. It gave me the fundamentals of computing and software development, and turned an early fascination into a real understanding of technology.",
      ],
    },
    {
      eyebrow: 'The journey so far',
      paragraphs: [
        "Today, I'm a Senior Backend Engineer at Tech Mahindra Ltd. I've grown from learning the basics of programming to solving real-world backend challenges. I enjoy understanding how systems work, building reliable solutions and improving the way software is built. For me, engineering is as much about curiosity and problem-solving as it is about writing code.",
      ],
    },
  ] as { eyebrow: string; paragraphs: string[] }[],
  /** Life outside the code: an introduction, then travelling and photography, each a heading, a paragraph and its photos (in web/public/life), the photos on the left or the right of the words, or below them. */
  beyond: {
    eyebrow: 'Beyond the world of code',
    intro: 'Technology is a big part of my life, but not all of it.',
    topics: [
      {
        title: 'Travelling',
        subtitle: 'Exploring beyond the familiar',
        paragraphs: [
          "I enjoy travelling and discovering new places. Whether it's exploring a new destination, experiencing different cultures, or simply taking a break from the usual routine, every journey brings a fresh perspective.",
          'Some of my favourite journeys are on foot, and Kedarkantha is exactly the kind of place that makes me fall in love with travelling all over again. Winding trails through dense pine forests, snow-covered paths, open meadows, and ridge walks with endless Himalayan views. There’s something special about waking up to frozen mornings, watching the first light touch the mountain peaks, and walking through quiet landscapes with nothing but the crunch of snow and the wind for company.',
          'I believe some of the best experiences come from stepping outside your comfort zone and seeing the world differently.',
        ],
        side: 'left',
        images: [{ src: '/life/travel-1.jpg', alt: 'A hiker with a backpack on a ridge, looking out over pine forest and misty mountains', w: 856, h: 1100, pos: '50% 70%' }],
      },
      {
        title: 'Photography',
        subtitle: 'Seeing the world through a lens',
        paragraphs: ["Photography lets me explore my creative side: landscapes, small details and moments that tell a story. It's a way of slowing down and preserving memories of the places I visit."],
        side: 'below',
        images: [
          { src: '/life/photo-sunset.jpg', alt: 'The sun setting over a river that winds through a green valley, with a town in the distance', w: 618, h: 1100, pos: '50% 62%' },
          { src: '/life/photo-beach.jpg', alt: 'A single footprint in wet sand beside a breaking wave', w: 618, h: 1100, pos: '45% 70%' },
        ],
      },
    ] as { title: string; subtitle: string; paragraphs: string[]; side: 'left' | 'right' | 'below'; images: { src: string; alt: string; w: number; h: number; /** Where the crop is centred (CSS object-position). */ pos: string }[] }[],
  },
  /** The last chapter, and a closing line. */
  next: {
    eyebrow: "What's next?",
    paragraphs: [
      "I'm always learning, exploring and evolving, whether it's a new engineering challenge, an unfamiliar destination or a moment captured through my camera. From a curious kid fascinated by computers to an engineer building technology today, it's been an interesting journey.",
    ] as string[],
    closing: "And there's still a lot more to explore.",
  },
  /** The resume PDF (in web/public): shown in the Resume window, which also offers it as a download. Empty = the window says it is not available. */
  resumeUrl: '/Vinay_Kumar_Pulipyata.pdf',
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
        'Led the Spring Framework 5→6 and Jakarta EE migration across the ad-serving stack, removing legacy JDK 11 cross-build support.',
        'Built the Taboola Geo Signals feature end-to-end — negotiated schema fields with the demand client and an internal transparency team, added personalized-advertising on/off gating, provider isolation, and rotating-ID logic tied to city switches.',
        'Drove a ZooKeeper 3.9 upgrade to resolve a SASL AUTHFAILED regression in production.',
        'Delivered backend changes for the Apple News & Stocks Transparency UI redesign and Creative/Ad-Marker domain modeling.',
        'Rebuilt a stale Kapacitor alerting setup from scratch in Grafana with PagerDuty-wired alerts, authored the on-call runbook, and drove the team’s migration off Kapacitor.',
        'Write HiveQL queries against ad-ranking data for RCA and incident documentation.',
        'Led CVE remediation (lz4-java, c3p0, log4j-over-slf4j, Apache Derby, spring-web, Apache Solr) across the ad-serving stack.',
        'Fixed production defects: a NullPointerException in ad pass-throttling, an ad autoplay failure, and a Creative Detail ID defect.',
        'Migrated production Docker images from Oracle Enterprise Linux to RHEL/UBI, upgraded the DAPI client, migrated Cassandra endpoints to Discovery VIPs, and upgraded build tooling to Gradle 8.',
        'Removed 1,000+ code smells via SonarQube, zero regressions, and built JUnit test suites from scratch for the demand adapter.',
        'Authored the /lib-upgrades Claude Code skill end-to-end, used to ship coordinated library upgrades, and built a personal automation that syncs the entire codebase in one pass.',
        'Drove recurring cross-team library-upgrade sprints each release cycle.',
        'Hold a formal on-call rotation, own production systems, and informally lead 7-8 junior engineers through KT sessions, PR reviews, and design guidance.',
      ],
    },
    {
      role: 'Custom Software Engineering Senior Analyst',
      company: 'Accenture',
      logo: '/icons/companies/Accenture.png',
      client: 'Best Buy',
      period: 'Sep 2023 – Dec 2023',
      points: [
        'Created REST endpoints for consuming data from a Kafka topic and publishing it to another Kafka topic.',
        'Worked on JUnit testing and integration testing with the help of feature files.',
        'Conducted KT sessions for new joiners in the project about the architecture and code walk-through of the services.',
      ],
    },
    {
      role: 'Custom Software Engineering Senior Analyst',
      company: 'Accenture',
      logo: '/icons/companies/Accenture.png',
      client: 'Telenor',
      period: 'Nov 2022 – Sep 2023',
      points: [
        "Implemented REST API's using Swagger and Custom Exceptions on multiple microservices for better understanding of internal errors.",
        'Resolved test coverage issues and bugs across multiple services.',
        "I've been working on migration of microservices from one namespace to another, and added yaml config files for better deployment.",
        'Identified staff knowledge deficiencies, scheduling educational activities to correct gaps in previous training.',
      ],
    },
    {
      role: 'Application Development Senior Analyst',
      company: 'Accenture',
      logo: '/icons/companies/Accenture.png',
      client: 'Cardinal Health',
      period: 'Feb 2022 – Nov 2022',
      points: [
        'Monitored ongoing operation of assigned services and responded to problems by diagnosing and correcting logic and errors in coding using tools like Splunk and New Relic.',
        'Developed and implemented reusable queries (SQL) in coding.',
        'Analyzed and documented the workflow of APIs for updating the implementation.',
      ],
    },
    {
      role: 'Application Development Senior Analyst',
      company: 'Accenture',
      logo: '/icons/companies/Accenture.png',
      client: 'Signet Jewelers',
      period: 'May 2021 – Feb 2022',
      points: [
        'Mentored junior members and delivered training to boost team skills set.',
        'Developed JUnit test cases for testing and code coverage in SonarQube.',
        'Worked on SAP-Hybris to create pages for tracking the status of jewelry repair for multiples banners like Zales, Kay, Jared.',
        'Acted as go-to resource for backend team, providing clarity on tasks, gathering missing requirements and handling sprint tickets.',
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
        'Participated in complete software development lifecycle, including performance analysis, design, development and testing.',
        'Collaborated in team-based, Agile environment to accomplish objectives by deadlines.',
        'Collaborated with project managers to select ambitious, but realistic coding milestones on pre-release software project development.',
        'Investigated issues and defects to determine problem root cause and formulate corrective action recommendations.',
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
        'Designed, developed and implemented software applications for website based on analyzed requirements and understanding of industry technical standards.',
        'Diagnosed and corrected errors within Java, JavaScript and JSP codes to improve performance.',
        'Designed intuitive user interfaces using knowledge of serial communications and database design to improve user experience.',
        'Wrote, modified and maintained software documentation and specification.',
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
        'Resolved bugs, improved operations and provided exceptional client support.',
        'Contributed to database by adding thousands of records using automated tool (DataLoad) for data entry on multiple machines.',
        'Handled 7 tickets per week to address customer inquiries and concerns.',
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
