import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import facebook from "@/assets/facebook.svg";
import instagram from "@/assets/instagram.svg";
import x from "@/assets/x.svg";

const headingStyles = "font-display text-heading-card font-semibold";

const listStyles = "mt-2 text-base font-medium md:mt-3";

// One line of a list: a thin line above, a small square on the left. The last one also has a line below.
const rowStyles = `
  square-marker flex min-h-11 items-center justify-between
  border-t border-crust/25 last:border-b
  before:top-1/2 before:bg-rust-light
`;

// after:inset-0 stretches the link over its whole row, so it is easy to tap.
const linkStyles = `
  underline-offset-4 outline-offset-2 outline-crust after:absolute after:inset-0
  hover:underline focus-visible:outline-2
`;

// Phone only. The negative margin cancels the empty space inside the icon, so the tip ends at the edge.
const arrowStyles = "-mr-0.75 size-4.5 shrink-0 md:hidden";

export default function Footer() {
  return (
    <footer className="@container relative bg-ink px-6 pt-12 pb-2 text-crust">
      {/* Checkerboard edge: decoration only, drawn with CSS */}
      <div aria-hidden="true" className="checker-edge" />

      {/* On phone, Visit takes the spare room. Explore moves below it only when both don't fit. */}
      <div className="flex flex-wrap gap-x-6 gap-y-7 md:grid md:grid-cols-3 lg:gap-x-16">
        <div className="w-full">
          <h2 className={headingStyles}>Hours</h2>
          <dl className={listStyles}>
            <div className={rowStyles}>
              <dt>Tue – Fri</dt>
              <dd className="font-semibold">7 am – 2 pm</dd>
            </div>
            <div className={rowStyles}>
              <dt>Sat – Sun</dt>
              <dd className="font-semibold">7 am – 1 pm</dd>
            </div>
            <div className={rowStyles}>
              <dt>Mon</dt>
              <dd className="font-semibold">Closed</dd>
            </div>
          </dl>
        </div>

        <div className="grow-999">
          <h2 className={headingStyles}>Visit</h2>
          {/* On phone the column is narrow, so only screen readers get the words on the left. */}
          <address className="not-italic">
            <dl className={listStyles}>
              <div className={rowStyles}>
                <dt className="max-md:sr-only">Address</dt>
                <dd className="md:font-semibold">418 Flour Street</dd>
              </div>
              <div className={rowStyles}>
                <dt className="max-md:sr-only">City</dt>
                <dd className="md:font-semibold">Tampa, FL 33602</dd>
              </div>
              <div className={rowStyles}>
                <dt className="max-md:sr-only">Phone</dt>
                <dd>
                  <a
                    href="tel:+18135550142"
                    className={`${linkStyles} font-semibold`}
                  >
                    (813) 555-0142
                  </a>
                </dd>
              </div>
            </dl>
          </address>
        </div>

        <nav aria-labelledby="footer-explore" className="grow basis-32">
          <h2 id="footer-explore" className={headingStyles}>
            Explore
          </h2>
          <ul role="list" className={listStyles}>
            <li className={rowStyles}>
              <Link to="/" className={linkStyles}>
                Home
              </Link>
              <span className="font-semibold max-md:hidden">Our bread</span>
              <ArrowRight className={arrowStyles} />
            </li>
            <li className={rowStyles}>
              <Link to="/about" className={linkStyles}>
                About
              </Link>
              <span className="font-semibold max-md:hidden">Our story</span>
              <ArrowRight className={arrowStyles} />
            </li>
            <li className={rowStyles}>
              <Link to="/contact" className={linkStyles}>
                Contact Us
              </Link>
              <span className="font-semibold max-md:hidden">Say hello</span>
              <ArrowRight className={arrowStyles} />
            </li>
          </ul>
        </nav>
      </div>

      {/* Big name: decoration only, so screen readers skip it */}
      <p
        aria-hidden="true"
        className="mt-6 translate-y-wordmark-top ml-wordmark-left text-center font-display text-wordmark font-bold whitespace-nowrap md:mt-7.5 lg:mt-11"
      >
        Sunday <span className="tracking-wordmark-l">L</span>oaf
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-3 border-t border-rule-inverse-subtle pt-2 md:mt-7.5 lg:mt-11">
        {/* Pictures for now. Make each one a link when the accounts are chosen. */}
        <div className="-ml-0.5 flex h-11 items-center gap-6 max-md:-ml-1">
          <img src={instagram} alt="" className="size-6 object-none max-md:object-contain max-md:p-0.5" />
          <img src={facebook} alt="" className="size-6 object-none max-md:object-contain max-md:p-0.5" />
          <img src={x} alt="" className="size-6 object-none max-md:object-contain max-md:p-1" />
        </div>

        <div className="ml-auto flex flex-col items-end text-xs max-md:-translate-y-0.75 md:flex-row md:items-center md:gap-6">
          {/* Plain text for now. Make it a link when the Privacy page is built. */}
          <p className="max-md:py-1.25">Privacy</p>
          <p>© 2026 Sunday Loaf Bakery</p>
        </div>
      </div>
    </footer>
  );
}
