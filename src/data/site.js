/**
 * Site-wide settings. Change names and navigation here, not inside components.
 */
export const SITE = {
  company: 'QbitForce',
  product: 'QBench Learning',
  legalName: 'QBIT FORCE',
  contactEmail: 'info@qbitforcequantum.com',
  companySite: 'https://qbitforcequantum.com/',
  tagline: 'Made-in-India, room-temperature hardware training labs by QBIT FORCE.',
}

/** Canonical path for the Q Bench published course (portal). */
export const QBENCH_COURSE_PATH = '/courses/q-bench'

/** Primary public nav. Every item scrolls to a home page section. */
export const MAIN_NAV = [
  { id: 'courses', label: 'QBench courses', to: '/#courses' },
  { id: 'how', label: 'How it works', to: '/#how-it-works' },
  { id: 'lab', label: 'Teaching lab', to: '/#teaching-lab' },
  { id: 'portal', label: 'Online portal', to: '/#online-portal' },
  { id: 'resources', label: 'Resources', to: '/#resources' },
]

export const FOOTER_COLUMNS = [
  {
    title: 'Labs',
    links: [
      { label: 'QBench', href: '/courses/q-bench', comingSoon: true },
      { label: 'QBench-Sens', href: '/labs', comingSoon: true },
      { label: 'QBench-Comm', href: '/labs', comingSoon: true },
    ],
  },
  {
    title: 'Explore',
    links: [
      { label: 'Courses', href: '/courses', comingSoon: true },
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'Resources', href: '/#resources' },
      { label: 'About', href: SITE.companySite },
    ],
  },
]

export const FOOTER_SOCIAL = [
  { label: '@qbit_force', href: 'https://x.com/qbit_force', icon: 'x' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/qbit-force', icon: 'linkedin' },
  { label: 'Email', href: 'mailto:info@qbitforcequantum.com', icon: 'mail' },
]

/** @deprecated Prefer MAIN_NAV — kept for any legacy imports. */
export const SUB_NAV = MAIN_NAV
