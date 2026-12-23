import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import Navbar from "./components/Navbar";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

const InquiryForm = lazy(() => import("./components/InquiryForm"));

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route
          path="/contact/inquiry"
          element={
            <main className="mx-auto max-w-xl px-6 py-12 text-ink">
              <h1 className="mb-6 font-display text-4xl font-bold">Send an inquiry</h1>
              <Suspense fallback={<p>Loading form…</p>}>
                <InquiryForm />
              </Suspense>
            </main>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
