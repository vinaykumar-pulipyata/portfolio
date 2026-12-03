import {
  siApachecassandra,
  siApachehive,
  siApachekafka,
  siApachemaven,
  siBitbucket,
  siClaude,
  siDocker,
  siFlyway,
  siGit,
  siGithub,
  siGradle,
  siGithubactions,
  siGrafana,
  siH2database,
  siJavascript,
  siJenkins,
  siJunit5,
  siMysql,
  siNewrelic,
  siOpenjdk,
  siPagerduty,
  siSonarqubeserver,
  siSpring,
  siSpringboot,
  siSplunk,
  siSwagger,
} from 'simple-icons'

export interface SkillIcon {
  /** SVG path (24x24) of a brand icon. */
  path?: string
  /** Short text badge, used when there is no brand icon. */
  text?: string
  /** Brand colour, used for the icon, the hover border and the hover shadow. */
  color: string
}

const brand = (i: { path: string }, color: string): SkillIcon => ({ path: i.path, color })
const badge = (text: string, color: string): SkillIcon => ({ text, color })

// Brand icons come from Simple Icons (CC0). Colours are tuned so they read on a white button.
const icons: Record<string, SkillIcon> = {
  'Java 17': brand(siOpenjdk, '#ED8B00'),
  SQL: badge('SQL', '#4479A1'),
  HiveQL: brand(siApachehive, '#D4B200'),

  'Spring Boot': brand(siSpringboot, '#6DB33F'),
  'Spring MVC': brand(siSpring, '#6DB33F'),
  'REST APIs': badge('API', '#009688'),
  Microservices: badge('µS', '#0A66C2'),
  Swagger: brand(siSwagger, '#6BA539'),

  Kafka: brand(siApachekafka, '#231F20'),
  Cassandra: brand(siApachecassandra, '#1287B1'),
  ZooKeeper: badge('ZK', '#E95420'),
  Oracle: badge('O', '#F80000'),
  MySQL: brand(siMysql, '#4479A1'),
  Hive: brand(siApachehive, '#D4B200'),

  Gradle: brand(siGradle, '#02303A'),
  Maven: brand(siApachemaven, '#C71A36'),
  Docker: brand(siDocker, '#2496ED'),
  Jenkins: brand(siJenkins, '#D24939'),
  Git: brand(siGit, '#F03C2E'),
  GitHub: brand(siGithub, '#181717'),
  Bitbucket: brand(siBitbucket, '#0052CC'),

  Grafana: brand(siGrafana, '#F46800'),
  Splunk: brand(siSplunk, '#1A1C20'),
  'New Relic': brand(siNewrelic, '#008C99'),
  PagerDuty: brand(siPagerduty, '#06AC38'),

  JUnit: brand(siJunit5, '#25A162'),
  Mockito: badge('M', '#78A641'),
  SonarQube: brand(siSonarqubeserver, '#126ED3'),

  'Claude Code': brand(siClaude, '#D97757'),

  JavaScript: brand(siJavascript, '#D4B200'),
  JPA: badge('JPA', '#59666C'),
  H2: brand(siH2database, '#09476B'),
  Flyway: brand(siFlyway, '#CC0200'),
  'GitHub Actions': brand(siGithubactions, '#2088FF'),
}

/** Icon for a skill; unknown skills get a letter badge so new entries still look right. */
export const skillIcon = (name: string): SkillIcon =>
  icons[name] ?? badge(name[0]?.toUpperCase() ?? '?', '#1767ee')
