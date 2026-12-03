import { about } from '../config/about'
import { profile } from '../config/profile'

/** What running a command produces. The component turns `action` into side effects. */
export const THEMES = ['green', 'amber', 'white'] as const
export type Theme = (typeof THEMES)[number]
export const isTheme = (v: unknown): v is Theme => THEMES.includes(v as Theme)

export interface CommandResult {
  lines: string[]
  error?: boolean
  action?:
    | { type: 'clear' }
    | { type: 'url'; url: string }
    | { type: 'theme'; name: Theme }
    | { type: 'matrix' }
    | { type: 'exit' }
    /** Print lines one at a time, `delay` ms apart (input is locked until done; Ctrl+C aborts). */
    | { type: 'stream'; lines: string[]; delay: number }
}

export const user = profile.name.split(' ')[0].toLowerCase()
export const PROMPT = `${user}@portfolio ~ %`

const HELP = [
  'Available commands:',
  '  help                 show this list',
  '  github               open my GitHub in a new tab',
  '  linkedin             open my LinkedIn in a new tab',
  '  pwd                  print the working directory',
  '  date                 print the date and time',
  '  echo <text>          print text',
  '  whois <name>         who is behind this portfolio?',
  '  ./gradlew build      run the build',
  '  resume --download    download my resume (coming soon)',
  '  theme <name>         change colours: green, amber or white',
  '  matrix               digital rain (press any key to stop)',
  '  clear                clear the screen (or press Ctrl+L)',
  '  exit                 close the terminal',
  '',
  'Tip: press Tab to complete, and ↑ / ↓ for earlier commands.',
]

export const COMMAND_NAMES = ['help', 'github', 'linkedin', 'pwd', 'date', 'echo', 'whois', './gradlew', 'resume', 'theme', 'matrix', 'clear', 'exit', 'sudo']

/** Tab completion: completes the command name when there is exactly one match. */
export function complete(input: string): string {
  const parts = input.split(/\s+/)
  const last = parts[parts.length - 1]
  if (!last) return input
  // first word: command names; after `theme`: theme names
  const ARGS: Record<string, readonly string[]> = {
    theme: THEMES,
    './gradlew': ['build'],
    gradlew: ['build'],
    resume: ['--download'],
    whois: [user],
  }
  const pool = parts.length === 1 ? COMMAND_NAMES : parts.length === 2 ? (ARGS[parts[0]] ?? []) : []
  const hits = pool.filter((n) => n.startsWith(last))
  return hits.length === 1 ? [...parts.slice(0, -1), hits[0]].join(' ') + ' ' : input
}

/** Fake Gradle output. The portfolio itself is built with Vite; this is just for fun. */
const GRADLE_BUILD = [
  'Starting a Gradle Daemon (subsequent builds will be faster)',
  '',
  '> Task :compileJava',
  '> Task :processResources',
  '> Task :classes',
  '> Task :bootJar',
  '> Task :assemble',
  '> Task :compileTestJava',
  '> Task :processTestResources',
  '> Task :testClasses',
  '> Task :test',
  '> Task :check',
  '> Task :build',
  '',
  'BUILD SUCCESSFUL in 3s',
  '12 actionable tasks: 12 executed',
  '',
  '(Not a real build: this portfolio is built with Vite. But Java pays the bills.)',
]

const whoisRecord = (): string[] => {
  const job = about.experience[0]
  const school = about.education[0]
  const today = new Date().toISOString().slice(0, 10)
  return [
    `Domain Name:        ${user.toUpperCase()}`,
    `Registrant Name:    ${profile.name}`,
    `Registrant Title:   ${profile.role}`,
    ...(job ? [`Registrant Org:     ${job.company}`] : []),
    ...(school ? [`Registrant Edu:     ${school.school} (${school.period})`] : []),
    `Registrant Email:   ${profile.email}`,
    `Registrar:          GitHub (${profile.links.github})`,
    'Status:             employed, open to a good conversation',
    '',
    `>>> Last update of WHOIS database: ${today} <<<`,
  ]
}

const out = (lines: string[]): CommandResult => ({ lines })
const err = (line: string): CommandResult => ({ lines: [line], error: true })

export function run(raw: string): CommandResult {
  const input = raw.trim()
  if (!input) return out([])
  const [cmd, ...args] = input.split(/\s+/)

  switch (cmd) {
    case 'help':
    case '?':
      return out(HELP)
    case 'github':
      return { lines: [profile.links.github], action: { type: 'url', url: profile.links.github } }
    case 'linkedin':
      return { lines: [profile.links.linkedin], action: { type: 'url', url: profile.links.linkedin } }
    case 'pwd':
      return out([`/home/${user}/portfolio`])
    case 'date':
      return out([new Date().toString()])
    case 'echo':
      return out([args.join(' ')])
    case 'theme': {
      const name = args[0]?.toLowerCase()
      if (!name) return err(`theme: choose one of ${THEMES.join(', ')}  (example: theme amber)`)
      if (!isTheme(name)) return err(`theme: unknown theme '${name}' (${THEMES.join(', ')})`)
      return { lines: [`Theme set to ${name}.`], action: { type: 'theme', name } }
    }
    case 'matrix':
      return { lines: [], action: { type: 'matrix' } }
    case './gradlew':
    case 'gradlew':
      if (args[0] === 'build') return { lines: [], action: { type: 'stream', lines: GRADLE_BUILD, delay: 200 } }
      if (!args[0]) return out(["Try './gradlew build'."])
      return err(`Task '${args[0]}' not found in root project 'portfolio'.`)
    case 'resume':
      if (args[0] === '--download') return out(['Resume download is coming soon.'])
      return err('usage: resume --download')
    case 'whois': {
      const q = args.join(' ').toLowerCase()
      if (!q) return err('usage: whois <name>   (try: whois vinay)')
      if (!profile.name.toLowerCase().includes(q)) return err(`No match for "${args.join(' ').toUpperCase()}".`)
      return out(whoisRecord())
    }
    case 'rm': {
      const flags = args.filter((a) => a.startsWith('-'))
      const targets = args.filter((a) => !a.startsWith('-'))
      if (targets.length === 0) return err('rm: missing operand')
      const recursive = flags.some((f) => /^-[a-z]*[rR][a-z]*$/.test(f))
      if (recursive && targets.some((t) => t === '/' || t === '/*')) {
        if (flags.includes('--no-preserve-root')) {
          return {
            lines: [],
            action: {
              type: 'stream',
              delay: 450,
              lines: [
                'removing /bin …',
                'removing /etc …',
                'removing /home …',
                'removing /portfolio …',
                '… just kidding. Nothing was deleted. (Backups: verified. I have done on-call.)',
              ],
            },
          }
        }
        return {
          error: true,
          lines: [
            "rm: it is dangerous to operate recursively on '/'",
            'rm: use --no-preserve-root to override this failsafe',
            '(Nice try. The filesystem is imaginary, and so is the permission.)',
          ],
        }
      }
      return err(`rm: cannot remove '${targets[0]}': Read-only file system`)
    }
    case 'clear':
      return { lines: [], action: { type: 'clear' } }
    case 'exit':
    case 'logout':
      return { lines: ['logout'], action: { type: 'exit' } }
    case 'sudo':
      return err(`${user} is not in the sudoers file. This incident will be reported.`)
    default:
      return err(`zsh: command not found: ${cmd}  (type 'help')`)
  }
}
