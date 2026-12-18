import { Link } from 'react-router-dom'

const base =
  'inline-flex items-center justify-center gap-2.5 rounded-full font-semibold leading-none ' +
  'border-[1.5px] transition-[transform,background-color,color] duration-200 hover:-translate-y-px ' +
  'disabled:opacity-50 disabled:pointer-events-none cursor-pointer whitespace-nowrap'

const VARIANTS = {
  primary: 'bg-navy text-white border-navy hover:bg-navy-deep hover:border-navy-deep',
  outline: 'bg-transparent text-navy border-navy hover:bg-navy/5',
  light: 'bg-white text-navy border-white hover:bg-white/90',
  'outline-light': 'bg-transparent text-white border-white hover:bg-white/10',
}

const SIZES = {
  md: 'min-h-12 px-[22px] text-[15px]',
  sm: 'min-h-[42px] px-[18px] text-[15px]',
}

/**
 * @param {'primary'|'outline'|'light'|'outline-light'} [variant]
 * @param {'md'|'sm'} [size]
 */
export const buttonClass = (variant = 'primary', size = 'md', extra = '') =>
  `${base} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`

/** Button for actions. */
export function Button({ variant, size, className = '', ...rest }) {
  return <button className={buttonClass(variant, size, className)} {...rest} />
}

/** Link styled as a button. `to` for in-app routes, `href` for anchors or external links. */
export function ButtonLink({ variant, size, className = '', to, href, children, ...rest }) {
  const cls = buttonClass(variant, size, className)
  if (to)
    return (
      <Link to={to} className={cls} {...rest}>
        {children}
      </Link>
    )
  return (
    <a href={href} className={cls} {...rest}>
      {children}
    </a>
  )
}
