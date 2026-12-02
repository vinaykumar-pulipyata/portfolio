// Content for the About app. Sections with empty data are hidden automatically.
// [TBD] Replace the placeholders with your real details (public-safe, no internal Apple info).
export const about = {
  /** Profile picture shown in the About sidebar. */
  photo: '/profile.gif',
  /** Opening paragraph(s) under "I'm <name>". */
  intro: [
    "I'm a Senior Backend Engineer, currently working at Tech Mahindra Ltd. In June 2016 I graduated from Vignan's University with my B.Tech in Computer Science and Engineering.",
  ] as string[],
  /** URL of a downloadable resume (e.g. '/resume.pdf' placed in web/public). Empty = open the Resume window instead. */
  resumeUrl: '', // [TBD]
  /** Longer personal story for the "About Me" section. */
  story: [] as string[], // [TBD]
  /** What you work on, as short bullets. */
  focus: [] as string[], // [TBD]
  /** Skills grouped by area, e.g. { Languages: ['Java'], Cloud: [...] } */
  skills: {} as Record<string, string[]>, // [TBD]
  /** Quick facts shown in the sidebar, e.g. { Location: '...' } */
  facts: {} as Record<string, string>, // [TBD]
}
