import { Link } from 'react-router-dom'
import { FOOTER_COLUMNS, FOOTER_SOCIAL, SITE } from '../../data/site'
import { LAUNCH_MESSAGE, useComingSoon } from '../components/Toast'

const focusRing =
  'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 focus-visible:ring-offset-[#e7e7e7]'

const linkClass = `inline-flex items-center gap-2 text-[17px] text-ink no-underline hover:text-navy hover:underline ${focusRing}`

export function Footer() {
  const year = new Date().getFullYear()
  const launchSoon = useComingSoon(LAUNCH_MESSAGE)

  return (
    <footer className="w-full bg-[#e7e7e7] text-navy">
      <div className="mx-auto w-full max-w-[1240px] px-6 pb-8 pt-12 lg:pt-[72px]">
        <div className="flex flex-col gap-6 border-b border-line py-14 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <h2 className="font-display text-[30px] font-bold leading-[1.05] tracking-tight text-navy lg:text-[44px]">
              Your hardware training partner
            </h2>
            <p className="mt-3 text-[18px] leading-7 text-mute">
              Hands-on microwave hardware labs and online courses for colleges, faculty and students. Made in India.
            </p>
          </div>
          <a
            href={`mailto:${SITE.contactEmail}`}
            className={`inline-flex h-12 shrink-0 items-center justify-center self-start rounded-full bg-navy px-6 text-[17px] font-semibold text-white no-underline hover:bg-navy-deep md:self-center ${focusRing}`}
          >
            Contact
          </a>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-1 gap-12 pt-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <img src="/assets/brand/logo.png" alt="QBIT FORCE" className="h-10 w-auto object-contain" />
            <p className="mt-4 max-w-sm text-[16px] leading-6 text-mute">
              QBench Learning is the training platform of QBIT FORCE: real hardware workflows, from design to measurement.
            </p>
            <a href={`mailto:${SITE.contactEmail}`} className={`mt-4 ${linkClass} text-navy`}>
              <MailIcon />
              {SITE.contactEmail}
            </a>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="mb-5 text-[14px] font-bold uppercase tracking-[0.08em] text-mute">{column.title}</h2>
              <ul className="grid gap-[14px]">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <FooterLink href={link.href} onClick={link.comingSoon ? launchSoon : undefined}>
                      {link.label}
                      {(link.label === 'QBench-Sens' || link.label === 'QBench-Comm') && (
                        <span className="rounded-full bg-soft px-2 py-0.5 text-[11px] font-semibold text-mute">Soon</span>
                      )}
                    </FooterLink>
                  </li>
                ))}
                {column.title === 'Explore' && (
                  <li>
                    <FooterLink href="/login" onClick={launchSoon}>
                      Sign in
                    </FooterLink>
                  </li>
                )}
              </ul>
            </div>
          ))}

          <div>
            <h2 className="mb-5 text-[14px] font-bold uppercase tracking-[0.08em] text-mute">Say hello!</h2>
            <ul className="grid gap-[14px]">
              {FOOTER_SOCIAL.map((link) => (
                <li key={link.href}>
                  <FooterLink href={link.href}>
                    <SocialIcon name={link.icon} />
                    {link.label}
                  </FooterLink>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <img
          src="/assets/brand/logo.png"
          alt=""
          aria-hidden="true"
          className="mx-auto mt-12 h-auto max-h-[160px] w-full object-contain"
        />

        <div className="mt-6 flex flex-col gap-2 border-t border-line py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] text-mute">© {year} QBIT FORCE. All rights reserved.</p>
          <p className="text-[15px] text-mute">QBench Series · Made in India</p>
        </div>
      </div>
    </footer>
  )
}

function FooterLink({ href, onClick, children }) {
  const external = href.startsWith('http')
  if (external || href.startsWith('mailto:')) {
    return (
      <a
        href={href}
        className={linkClass}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    )
  }
  return (
    <Link to={href} onClick={onClick} className={linkClass}>
      {children}
    </Link>
  )
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4.5 7.5 7.5 6 7.5-6" />
    </svg>
  )
}

function SocialIcon({ name }) {
  const common = 'h-4 w-4 shrink-0'
  if (name === 'x') {
    return (
      <svg viewBox="0 0 24 24" className={common} aria-hidden="true">
        <path
          fill="currentColor"
          d="M14.7 10.3 21.4 3h-1.6l-5.8 6.4L9.2 3H3.5l7 10L3.5 21h1.6l6.2-6.8 4.9 6.8h5.7l-7.2-10.7Zm-2.2 2.4-.7-1-5.7-7.8h2.4l4.6 6.3.7 1 6 8.2h-2.4l-4.9-6.7Z"
        />
      </svg>
    )
  }
  if (name === 'mail') {
    return (
      <svg viewBox="0 0 24 24" className={common} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
        <path d="m4.5 7.5 7.5 6 7.5-6" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" className={common} aria-hidden="true">
      <path
        fill="currentColor"
        d="M6.5 9H4V20h2.5V9ZM5.2 3.5A1.6 1.6 0 1 0 5.2 6.7 1.6 1.6 0 0 0 5.2 3.5ZM20 20h-2.5v-5.6c0-1.6-.6-2.6-2-2.6-1 0-1.6.7-1.9 1.4-.1.2-.1.6-.1.9V20H11V9h2.4v1.5c.4-.7 1.3-1.8 3.2-1.8 2.3 0 4 1.5 4 4.8V20Z"
      />
    </svg>
  )
}
