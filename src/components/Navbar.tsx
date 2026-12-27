import { useEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'

// The name on the left, page links at the right edge, with a thin ink line under them.

// The current page gets an ink line under its link.
const linkStyles = `
  flex w-fit items-center border-transparent
  max-md:min-h-16 short:min-h-11 max-md:border-b-6 max-md:text-menu-link max-md:font-semibold
  md:min-h-11 md:border-b-4 md:pt-2 md:text-nav md:font-medium
  hover:border-current/40
  aria-[current=page]:border-ink
  outline-offset-4 outline-current focus-visible:outline-2
`

const labelStyles = 'text-menu-label font-extrabold uppercase'

export default function Navbar() {
  const menu = useRef<HTMLDialogElement>(null)
  const location = useLocation()

  function closeMenu() {
    menu.current?.close()
  }

  useEffect(closeMenu, [location])
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)')
    desktop.addEventListener('change', closeMenu)
    return () => desktop.removeEventListener('change', closeMenu)
  }, [])

  const logo = (
    <Link
      to="/"
      onClick={closeMenu}
      className="max-md:py-0.5 font-body text-masthead font-extrabold whitespace-nowrap outline-offset-2 outline-current focus-visible:outline-2"
    >
      Sunday Loaf
    </Link>
  )
  const links = (
    <nav aria-label="Main" className="max-md:px-6 max-md:pt-menu-top">
      <ul className="flex flex-col gap-2 short:gap-1 md:flex-row md:gap-6 lg:gap-8">
        <li>
          <NavLink to="/" onClick={closeMenu} className={linkStyles}>
            Home
          </NavLink>
        </li>
        <li>
          <NavLink to="/about" onClick={closeMenu} className={linkStyles}>
            About
          </NavLink>
        </li>
        <li>
          <NavLink to="/contact" onClick={closeMenu} className={linkStyles}>
            Contact Us
          </NavLink>
        </li>
      </ul>
    </nav>
  )

  return (
    <header className="flex items-center justify-between border-b-2 border-ink bg-crust py-1.5 pr-3 pl-6 text-ink md:items-baseline-last md:pt-3.5 md:pr-6 md:pb-5 lg:px-8">
      {logo}
      <div className="hidden md:block">{links}</div>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Open menu"
        aria-haspopup="dialog"
        aria-controls="main-menu"
        onClick={() => menu.current?.showModal()}
        className="size-12 focus-visible:ring-red md:hidden"
      >
        <svg viewBox="0 0 24 24" className="size-6 stroke-current stroke-3" aria-hidden="true">
          <path d="M0 5H24M0 12H24M0 19H24" />
        </svg>
      </Button>

      <dialog
        ref={menu}
        id="main-menu"
        aria-label="Main menu"
        className="fixed inset-0 h-dvh max-h-none w-full max-w-none flex-col overflow-y-auto overscroll-contain bg-crust text-ink open:flex"
      >
        <div className="flex shrink-0 items-center justify-between border-b-2 border-ink py-1.5 pr-3 pl-6">
          {logo}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close menu"
            className="size-12 focus-visible:ring-red"
            onClick={closeMenu}
          >
            <svg viewBox="0 0 24 24" className="size-6 stroke-current stroke-3" aria-hidden="true">
              <path d="M3 3 21 21M21 3 3 21" />
            </svg>
          </Button>
        </div>
        {links}

        <div className="flex grow flex-col justify-evenly gap-12 px-6 pt-12 pb-9 text-xl font-medium short:gap-4 short:pt-4 short:pb-2">
          <div>
            <p className={`${labelStyles} mb-2`}>Hours</p>
            <dl className="grid w-fit grid-cols-[auto_auto] gap-x-4">
              <dt>Tue – Fri</dt>
              <dd className="text-right font-semibold">7 am – 2 pm</dd>
              <dt>Sat – Sun</dt>
              <dd className="text-right font-semibold">7 am – 1 pm</dd>
              <dt>Mon</dt>
              <dd className="text-right font-semibold">Closed</dd>
            </dl>
          </div>

          <div>
            <p className={labelStyles}>Visit</p>
            <address className="mt-2 not-italic">
              <p>418 Flour Street</p>
              <p>Tampa, FL 33602</p>
            </address>
          </div>
        </div>

        <a
          href="tel:+18135550142"
          className="mx-6 mb-2 w-fit shrink-0 py-3 text-xl font-semibold short:mb-0 short:py-2 underline-offset-4 outline-current hover:underline focus-visible:outline-2"
        >
          (813) 555-0142
        </a>
        <a
          href="mailto:hello@sundayloaf.com"
          className="shrink-0 bg-ink px-6 py-4 text-nav text-crust font-medium short:py-3 underline-offset-4 hover:underline -outline-offset-4 outline-crust focus-visible:outline-2"
        >
          hello@sundayloaf.com
        </a>
      </dialog>
    </header>
  )
}
