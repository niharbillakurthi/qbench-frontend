/** Fallback home sections when admin Site → Pages → home content is empty. */
export const HOME_DEFAULTS = {
  hero: {
    eyebrow: 'QBench Series by QBIT FORCE',
    headline: 'Bring hands-on hardware training to your lab.',
    text: 'Students design, simulate, fabricate, package and measure real microwave hardware, at room temperature, in any ordinary teaching lab.',
    primaryCta: { label: 'Explore QBench courses', href: '/#courses' },
    secondaryCta: { label: 'Request a demo', href: '/enquiry' },
  },
  trustStrip: [
    { icon: 'verified', text: 'Made in India' },
    { icon: 'thermostat', text: 'Room temperature, no cryostat or cleanroom' },
    { icon: 'menu_book', text: 'Complete 14-week curriculum' },
    { icon: 'account_balance', text: 'Built for national teaching-lab programmes' },
  ],
  coursesIntro: {
    title: 'QBench courses',
    text: 'Modular room-temperature labs that take students from first microwave resonators to sensing and communication.',
  },
  workflow: {
    title: 'The real hardware workflow',
    text: 'Every advanced microwave chip is designed, simulated, fabricated, packaged and measured. QBench trains students in exactly that loop from week one.',
    steps: [
      { title: 'Design', text: 'Lay out a 5 GHz resonator and its feedline coupling.' },
      { title: 'Simulate', text: 'Predict resonance frequency and coupling with EM solvers.' },
      { title: 'Fabricate', text: 'Cut precision Al and Cu resonators with the fibre laser.' },
      { title: 'Package', text: 'Mount carrier boards with 18 GHz SMA connectors and shielding.' },
      { title: 'Measure', text: 'Measure S21 on the VNA and fit frequency and Q-factor.' },
    ],
  },
  teachingLab: {
    title: 'A complete teaching lab',
    text: 'Every installation includes the hardware, curriculum, software, and training your faculty need from day one.',
    items: [
      { icon: 'precision_manufacturing', title: 'Bench hardware', text: 'Glass-enclosed workstation, fibre-laser head, carrier boards, and SMA test fixtures.' },
      { icon: 'calendar_month', title: '14-week curriculum', text: 'Structured semester schedule from EM simulation to VNA characterization.' },
      { icon: 'description', title: 'Lab guides', text: 'Step-by-step student experiment manuals and laser-safety protocols.' },
      { icon: 'analytics', title: 'Analysis software', text: 'Python fitting scripts and readout tools for S21 resonance and Q-factor.' },
      { icon: 'groups', title: 'Faculty training', text: 'Hands-on onboarding so your department faculty are ready to teach.' },
      { icon: 'laptop_chromebook', title: 'Online learning portal', text: 'Video lessons, module quizzes, progress tracking, and QR-verified certificates.' },
    ],
  },
  portal: {
    title: 'Learn online, alongside the bench',
    text: 'Online modules sit alongside the lab work, so students can prepare before each session and check what they measure.',
    features: [
      { icon: 'play_circle', text: 'Video lessons and notes' },
      { icon: 'quiz', text: 'Module quizzes and a final exam' },
      { icon: 'trending_up', text: 'Progress tracking' },
      { icon: 'qr_code_2', text: 'Certificate with QR verification' },
    ],
  },
  resourcesIntro: {
    title: 'Resources and news',
    text: 'Brochures, technical flyers, and articles from the QBIT FORCE engineering team.',
  },
  resourceCards: [
    {
      kind: 'Brochure',
      title: 'QBench brochure',
      text: 'QBench: Build your first microwave resonator. The workflow, the 3-tier programme and what\'s in the kit.',
      href: '/#resources',
      action: 'Download brochure',
      download: true,
    },
    {
      kind: 'Flyer',
      title: 'QBench-Sens flyer',
      text: 'Room-temperature sensing platform: 7 hands-on labs in 4 modes at 5 GHz without a cryostat.',
      href: '/#resources',
      action: 'Download flyer',
      download: true,
    },
    {
      kind: 'Article',
      title: "Building India's hardware workforce",
      text: "By Durga Dasari. Why hands-on microwave engineering at room temperature prepares students for advanced hardware R&D.",
      href: 'https://qbitforcequantum.com/',
      action: 'Read article',
      download: false,
    },
  ],
  pathCards: [
    {
      icon: 'domain',
      title: 'For institutions',
      text: 'Set up a turnkey hardware lab with curriculum, lab guides and faculty training.',
      href: '/enquiry',
      action: 'Bring QBench to your college',
    },
    {
      icon: 'co_present',
      title: 'For faculty',
      text: 'Teach with a ready 14-week course, lab guides and a college dashboard to track every student.',
      href: '/enquiry',
      action: 'See how teaching works',
    },
    {
      icon: 'school',
      title: 'For students',
      text: 'Learn the real hardware workflow, from design to measurement, and earn a certificate with QR verification.',
      href: '/students',
      action: 'How the course works',
    },
  ],
  finalCta: {
    headline: 'Bring QBench to your institution.',
    text: 'Tell us about your college and the number of students, and our team will arrange a demo.',
  },
}

export const SERIES_CARD_COPY = {
  'q-bench': {
    title: 'QBench-Resonator',
    line: 'Build your first microwave resonator.',
    meta: '14 weeks',
  },
  'qbench-sens': {
    title: 'QBench-Sens',
    line: 'In development',
    meta: 'In development',
  },
  'qbench-comm': {
    title: 'QBench-Comm',
    line: 'In development',
    meta: 'In development',
  },
}
