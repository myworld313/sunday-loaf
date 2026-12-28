import { useLayoutEffect } from "react";
import { Route, Routes, useLocation, useNavigationType } from "react-router";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

export default function App() {
  const location = useLocation();
  const navigationType = useNavigationType();

  // When a link opens a page, start at the top and tell screen readers its heading
  useLayoutEffect(() => {
    // "POP" is the first load, Back or Forward: the browser handles those
    if (navigationType === "POP") return;

    window.scrollTo(0, 0);
    const heading = document.querySelector<HTMLElement>("main h1");
    if (heading) {
      heading.tabIndex = -1; // lets code focus it, without adding a Tab stop
      heading.focus({ preventScroll: true });
    }
  }, [location, navigationType]);

  return (
    // At least as tall as the screen, so the footer sits at the bottom on short pages
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <div className="grow">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}
