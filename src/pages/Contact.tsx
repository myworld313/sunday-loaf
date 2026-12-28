import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import errorIcon from "@/assets/error.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  checkFields,
  LIMITS,
  sendInquiry,
  type Field,
  type FieldErrors,
} from "@/lib/sendInquiry";
import { showSpamCheck, type SpamCheck } from "@/lib/turnstile";

const FIELDS: Field[] = ["name", "email", "message"];

// Shown under a box that is empty or not filled in right
const FIELD_ERRORS = {
  name: "Enter your name",
  email: "Enter an email like name@example.com",
  message: "Write a message",
};

const TOO_LONG_ERRORS = {
  name: `Shorten your name to ${LIMITS.name} characters or fewer`,
  email: `Use an email with ${LIMITS.email} characters or fewer`,
  message: `Shorten your message to ${LIMITS.message} characters or fewer`,
};

// \u00a0 is a space and \u2060 is invisible. Both stop the number from splitting onto two lines.
const PHONE = "(813)\u00a0555-\u20600142";

// Shown above the Send message button when the message can't be sent
const NOTICES = {
  failed: {
    title: "Your message didn’t send",
    text: `Everything you typed is still here. Try again, or call ${PHONE}.`,
  },
  unconfirmed: {
    title: "We can’t tell if your message sent",
    text: `It may have reached us. Everything you typed is still here. To be sure, call ${PHONE}.`,
  },
  spam_check_failed: {
    title: "The spam check didn’t pass",
    text: "Everything you typed is still here. Try the check again, then send your message.",
  },
  spam_check_waiting: {
    title: "The spam check isn’t finished",
    text: `If you see a checkbox above, tick it. If not, wait a few seconds. Then send your message, or call ${PHONE}.`,
  },
  spam_check_not_working: {
    title: "The spam check isn’t working",
    text: `Everything you typed is still here. Wait a few seconds and try again, or call ${PHONE}.`,
  },
};

const headingStyles =
  "font-display text-heading-section font-semibold md:trim-heading";

const labelStyles = "square-marker w-fit text-sm font-semibold";

// Keyboard focus: a 2px line with a 2px gap. ring-0 turns off the shadcn/ui glow.
const focusStyles = `
  focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2
  focus-visible:outline-ink focus-visible:outline-solid
`;

// Focus: a second 2px line just inside the border, so the border looks twice as thick and nothing moves.
// Last line: browsers paint autofilled boxes blue or yellow, so a crust layer covers that and the text stays ink.
const boxStyles = `
  rounded-none border-2 border-ink p-4 md:text-base
  focus-visible:border-rust focus-visible:ring-0 focus-visible:outline-2 focus-visible:-outline-offset-4
  focus-visible:outline-rust focus-visible:outline-solid
  aria-invalid:ring-0 aria-invalid:outline-error
  inset-ring-1000 inset-ring-crust caret-ink [-webkit-text-fill-color:var(--color-ink)]
`;

export default function Contact() {
  return (
    <main className="px-6 py-14">
      <title>Contact Us | Sunday Loaf</title>
      <div className="flex flex-col gap-10 md:flex-row md:gap-4 lg:gap-6">
        <div className="flex flex-col gap-4 md:flex-1 lg:gap-6">
          <h1 className={headingStyles}>Contact Us</h1>
          <p className="square-marker text-body-xl md:max-w-92 lg:max-w-146">
            Have a question about our bread, or want a loaf set aside? Send us a
            note. We're a small team on Flour Street, and one of our bakers will
            get back to you.
          </p>
        </div>

        <div className="flex flex-col gap-4 md:w-72.5 lg:flex-1 lg:gap-6">
          <h2 id="form-heading" className={headingStyles}>
            Message us
          </h2>
          <ul
            role="list"
            className="flex flex-col gap-2 text-body-xl text-balance"
          >
            <li className="square-marker">
              Ask <span className="max-lg:hidden">us </span>a question or order
              ahead. Tell us which bread, how many and what day.
            </li>
            <li className="square-marker">Big group? Tell us how many.</li>
            <li className="square-marker">Tell us about food allergies.</li>
          </ul>
        </div>
      </div>

      <ContactForm />
    </main>
  );
}

// Outside the component, so it runs once: when "Message sent" appears.
// Scrolls only if part of it is off the screen.
function scrollToSent(sent: HTMLElement | null) {
  sent?.scrollIntoView({ block: "nearest" });
}

function ContactForm() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<keyof typeof NOTICES | null>(null);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState(""); // the visitor's email, while "Message sent" shows
  const [announcement, announce] = useState("");
  const sendButton = useRef<HTMLButtonElement>(null);

  // The spam check. Adding 1 to checkNumber removes the old check and starts a new one.
  const spamBox = useRef<HTMLDivElement>(null);
  const [spamCheck, setSpamCheck] = useState<SpamCheck>({ status: "waiting" });
  const [checkNumber, setCheckNumber] = useState(1);

  useEffect(() => {
    const check = showSpamCheck(spamBox.current!, setSpamCheck);
    return check.remove;
  }, [checkNumber]);

  function restartSpamCheck() {
    setSpamCheck({ status: "waiting" });
    setCheckNumber((number) => number + 1);
  }

  // Waits a moment, so the old words clear first. Without that, screen readers
  // may skip a message that is the same as the last one.
  const announceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pendingErrorField = useRef<Field | undefined>(undefined);
  const announcedErrorField = useRef<Field | undefined>(undefined);
  function announceSoon(text: string, field?: Field) {
    pendingErrorField.current = field;
    announcedErrorField.current = undefined;
    announceTimer.current = setTimeout(() => {
      announce(text);
      pendingErrorField.current = undefined;
      announcedErrorField.current = field;
    }, 100);
  }

  function showNotice(name: keyof typeof NOTICES) {
    setNotice(name);
    announceSoon(`${NOTICES[name].title}. ${NOTICES[name].text}`);
  }

  function showErrors(newErrors: FieldErrors) {
    // Show the errors now, so screen readers read the message with the field
    flushSync(() => setErrors(newErrors));
    const firstBad = FIELDS.find((field) => newErrors[field]);
    if (!firstBad) return;
    const box = document.getElementById(firstBad);
    if (box === document.activeElement) {
      // Focus won't move, so nothing would be read out. Announce the error instead.
      announceSoon(errorText(firstBad, newErrors[firstBad]), firstBad);
    }
    box?.focus();
  }

  // Runs on every change in the form. Hides "Message sent", and updates
  // an error that is already showing.
  function handleChange(event: FormEvent<HTMLFormElement>) {
    if (sentTo) {
      setSentTo("");
      announce("");
    }
    const field = (event.target as HTMLInputElement).name as Field;
    if (errors[field]) {
      const newError = checkFields(readValues(event.currentTarget))[field];
      setErrors({ ...errors, [field]: newError });
      if (
        !newError &&
        (pendingErrorField.current === field || announcedErrorField.current === field)
      ) {
        clearTimeout(announceTimer.current);
        pendingErrorField.current = undefined;
        announcedErrorField.current = undefined;
        announce("");
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    clearTimeout(announceTimer.current); // an older message must not arrive late
    pendingErrorField.current = undefined;
    announcedErrorField.current = undefined;
    setNotice(null);
    setSentTo("");
    announce("");

    const form = event.currentTarget;
    const values = readValues(form);
    const newErrors = checkFields(values);
    showErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    if (spamCheck.status === "waiting") return showNotice("spam_check_waiting");
    if (spamCheck.status === "failed") {
      restartSpamCheck();
      return showNotice("spam_check_not_working");
    }

    setSending(true);
    announce("Sending…");
    const result = await sendInquiry({ ...values, token: spamCheck.token });
    setSending(false);

    if (result.status === "sent") {
      form.reset();
      restartSpamCheck(); // each check works for one try only
      announce(`Message sent. We’ll write back to ${values.email}.`);
      setSentTo(values.email);
      sendButton.current?.focus(); // also closes the phone keyboard
      return;
    }
    if (result.status === "invalid_fields") {
      announce("");
      return showErrors(result.fields);
    }
    // Cloudflare consumes a Turnstile response during verification. After a
    // definite save failure, mount a fresh check so a retry can reach storage.
    restartSpamCheck();
    showNotice(result.status === "save_failed" ? "failed" : result.status);
  }

  // What each box needs to show its error
  function errorProps(field: Field) {
    return {
      "aria-invalid": Boolean(errors[field]),
      "aria-describedby": errors[field] ? `${field}-error` : undefined,
    };
  }

  return (
    <form
      aria-labelledby="form-heading"
      noValidate
      onChange={handleChange}
      onSubmit={handleSubmit}
      className="mt-10 md:mt-12"
    >
      <div className="grid gap-8 md:grid-cols-2 md:gap-x-4 lg:gap-x-6">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name" className={labelStyles}>
            Name
          </Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            readOnly={sending}
            {...errorProps("name")}
            className={`${boxStyles} h-12 py-2.5`}
          />
          <FieldError field="name" errors={errors} />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className={labelStyles}>
            Email address
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            readOnly={sending}
            {...errorProps("email")}
            className={`${boxStyles} h-12 py-2.5`}
          />
          <FieldError field="email" errors={errors} />
        </div>

        <div className="flex flex-col gap-2 md:col-span-2">
          <Label htmlFor="message" className={labelStyles}>
            Message
          </Label>
          <Textarea
            id="message"
            name="message"
            required
            readOnly={sending}
            {...errorProps("message")}
            className={`${boxStyles} min-h-43 wrap-anywhere md:min-h-54 lg:min-h-60`}
          />
          <FieldError field="message" errors={errors} />
          <p className="text-xs text-umber">All fields are required</p>
        </div>
      </div>

      {/* Cloudflare puts the spam check in here, so leave it empty. While nothing
          shows, its top and bottom margins merge into one, so there is no extra gap. */}
      <div ref={spamBox} className="mt-10 mb-6 max-w-88" />

      {notice && (
        <div className="mb-6 flex gap-3 border-2 border-error p-4 lg:half-row">
          <img src={errorIcon} alt="" className="size-6 shrink-0" />
          <div className="flex flex-col gap-1">
            <p className="font-semibold text-error">{NOTICES[notice].title}</p>
            <p>{NOTICES[notice].text}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-5 md:flex-row md:items-center md:gap-6">
        <Button
          ref={sendButton}
          type="submit"
          disabled={sending}
          focusableWhenDisabled
          className={`h-12 rounded-none border-0 bg-rust text-sm font-semibold hover:bg-rust-deep aria-disabled:cursor-default aria-disabled:bg-rust-deep md:w-42 lg:w-43 ${focusStyles}`}
        >
          {sending ? "Sending…" : "Send message"}
        </Button>

        {sentTo && (
          <div
            ref={scrollToSent}
            className="square-marker flex scroll-mb-6 flex-col gap-1 pb-1 text-sm"
          >
            <p className="font-semibold">Message sent</p>
            <p className="text-xs wrap-anywhere">
              We’ll write back to {sentTo}.
            </p>
          </div>
        )}
      </div>

      {/* Screen readers read this out when it changes. It must always be on the page. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </form>
  );
}

function errorText(field: Field, error: FieldErrors[Field]) {
  return error === "too_long" ? TOO_LONG_ERRORS[field] : FIELD_ERRORS[field];
}

function FieldError({ field, errors }: { field: Field; errors: FieldErrors }) {
  if (!errors[field]) return null;
  return (
    <p id={`${field}-error`} className="flex gap-2 text-error">
      <img src={errorIcon} alt="" className="size-6 shrink-0" />
      {errorText(field, errors[field])}
    </p>
  );
}

function readValues(form: HTMLFormElement): Record<Field, string> {
  const data = new FormData(form);
  return {
    name: String(data.get("name")).trim(),
    email: String(data.get("email")).trim(),
    message: String(data.get("message")).trim(),
  };
}
