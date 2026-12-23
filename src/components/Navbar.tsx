import { useState } from 'react'
import { Link, NavLink } from 'react-router'

// All three links share these classes. The max-md line is the big phone menu text.
const linkStyles = `
  block border-b-2 border-transparent pb-2 font-medium
  max-md:w-fit max-md:pt-2 max-md:pb-1 max-md:font-display max-md:text-[39px]/[43px] max-md:font-semibold max-md:tracking-[-0.02em]
  md:text-nav
  lg:pb-1
  hover:border-rule-inverse
  aria-[current=page]:border-crust max-md:aria-[current=page]:mb-1.5 md:aria-[current=page]:font-bold
  outline-offset-4 outline-crust focus-visible:outline-2
`

// The phone and email links at the bottom of the phone menu.
const contactLinkStyles = 'block w-fit pt-3 pb-2 underline-offset-4 hover:underline outline-offset-4 outline-crust focus-visible:outline-2'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header
      onKeyDown={(event) => event.key === 'Escape' && closeMenu()}
      className={`flex flex-wrap items-center justify-between gap-2 bg-ink py-2 pr-3 pl-6 text-crust md:h-18 md:px-10 lg:h-20 lg:px-20 ${
        // On phones, the open menu fills the screen.
        menuOpen ? 'max-md:fixed max-md:inset-0 max-md:z-10 max-md:content-start max-md:overflow-y-auto' : ''
      }`}
    >
      <Link
        to="/"
        onClick={closeMenu}
        className="font-display text-wordmark-nav font-bold max-md:py-[7px] outline-offset-4 outline-crust focus-visible:outline-2"
      >
        Sunday Loaf
      </Link>

      <button
        type="button"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="main-menu"
        onClick={() => setMenuOpen(!menuOpen)}
        className="cursor-pointer p-3 outline-offset-4 outline-crust focus-visible:outline-2 md:hidden"
      >
        <svg viewBox="0 0 24 24" className="size-6 stroke-current stroke-2" aria-hidden="true">
          {/* An X when open, three lines when closed */}
          <path d={menuOpen ? 'M3 3 21 21M21 3 3 21' : 'M0 5H24M0 12H24M0 19H24'} />
        </svg>
      </button>

      {/* On phones, this fills the space under the 72px top part of the open menu. */}
      <div
        id="main-menu"
        className={`flex-col max-md:min-h-[calc(100dvh-72px)] max-md:w-full md:block ${menuOpen ? 'flex' : 'hidden'}`}
      >
        <nav aria-label="Main" className="max-md:py-12">
          <ul className="flex flex-col gap-3.5 md:flex-row md:gap-9 md:pr-2 lg:gap-12">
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

        {/* Hours and Visit: phone menu only. mt-auto pushes it to the bottom. */}
        <div className="mt-auto mr-3 border-t border-rule-inverse-subtle pt-6 pb-8 md:hidden">
          <p className="text-label-section font-bold uppercase">Hours</p>
          <dl className="mt-3 mb-6 space-y-1">
            <div className="flex gap-3">
              <dt>Tue – Fri</dt>
              <dd>7 am – 2 pm</dd>
            </div>
            <div className="flex gap-3">
              <dt>Sat – Sun</dt>
              <dd>7 am – 1 pm</dd>
            </div>
            <div className="flex gap-3">
              <dt>Mon</dt>
              <dd>Closed</dd>
            </div>
          </dl>

          <p className="text-label-section font-bold uppercase">Visit</p>
          <address className="mt-3 space-y-1 not-italic">
            <p>418 Flour Street</p>
            <p>Tampa, FL 33602</p>
            <a href="tel:+18135550142" className={contactLinkStyles}>
              (813) 555-0142
            </a>
            <a href="mailto:hello@sundayloaf.com" className={contactLinkStyles}>
              hello@sundayloaf.com
            </a>
          </address>
        </div>
      </div>
    </header>
  )
}
