// Single source of truth for personal details. [TBD] values to be decided.
export const profile = {
  name: 'Vinay Kumar Pulipyata',
  role: 'Senior Backend Engineer',
  email: 'p.vinayk555@outlook.com',
  links: {
    github: 'https://github.com/vinaykumar-pulipyata',
    linkedin: 'https://www.linkedin.com/in/vinaykumarpulipyata',
  },
  // [TBD] Optional form service URL (e.g. a Formspree endpoint). When set, the Contact
  // form POSTs JSON there and shows sent/error states. When empty it falls back to mailto.
  formEndpoint: '',
} as const
