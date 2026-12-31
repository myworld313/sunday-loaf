import { Minus, Plus } from "lucide-react";
import { useId, useState } from "react";
import { Link } from "react-router";
import heroPhoto from "@/assets/home-hero.webp";

// The rust squares are 8 wide with the text 16 in, on phone too
const markerStyles = "square-marker max-md:pl-4 max-md:before:size-2";

// Bread cards from tablet up: a line above the row, and a light rust square beside it
const breadRowStyles =
  "border-crust/25 md:square-marker md:border-t md:py-3 md:before:top-6 md:before:bg-rust-light";

// \u00a0 is a space that keeps the last two words on the same line
const breads = [
  {
    name: "Country loaf",
    subheading: "Rustic and flour-dusted",
    calories: 130,
    description: "A hearty loaf with a deeply browned\u00a0crust.",
  },
  {
    name: "Classic baguette",
    subheading: "Thin, crackling crust",
    calories: 135,
    description: "A long overnight rise gives it an open, chewy\u00a0crumb.",
  },
  {
    name: "Rosemary focaccia",
    subheading: "Airy, with crisp edges",
    calories: 145,
    description: "Finished with rosemary and flaky sea\u00a0salt.",
  },
  {
    name: "Dark rye",
    subheading: "Dense and earthy",
    calories: 130,
    description: "A rye loaf with a dark crust and a gently tangy\u00a0finish.",
  },
  {
    name: "Butter brioche",
    subheading: "Glossy and golden",
    calories: 180,
    description: "A soft, buttery crumb with a touch of\u00a0sweetness.",
  },
  {
    name: "Olive sourdough",
    subheading: "Crackly and chewy",
    calories: 135,
    description: "A sourdough loaf studded with briny\u00a0olives.",
  },
];

const reviews = [
  {
    name: "Grace W.",
    quote:
      "“The country loaf is our Saturday habit. The crust crackles, and leftovers make great toast on\u00a0Monday.”",
  },
  {
    name: "Marcus T.",
    quote:
      "“I pick up a baguette before work, and half of it is gone by the time I park. Crisp outside, soft and chewy\u00a0inside.”",
  },
  {
    name: "Elena P.",
    quote:
      "“The rosemary focaccia is the one my kids ask for. We go early on Sundays, while it’s still warm from the\u00a0oven.”",
  },
];

const questions = [
  {
    question: "What if I have a food allergy?",
    answer:
      "Our breads contain gluten, and we can’t promise that anything we bake is free of any allergen. Please ask us before you\u00a0buy.",
  },
  {
    question: "What if my favorite has sold out?",
    answer:
      "Come back early the next day we’re open, when there’s a fresh batch. We can also help you choose something\u00a0similar.",
  },
  {
    question: "Can I order bread ahead of time?",
    answer:
      "Yes. Send us a message with the bread, the number of loaves and the day you need it. Please wait for our reply before you pick\u00a0it\u00a0up.",
  },
  {
    question: "How do I keep a loaf fresh?",
    answer:
      "Leave it cut side down on a board for the first day, then slice and freeze the rest. Skip the fridge, which makes bread go stale\u00a0faster.",
  },
  {
    question: "What’s best for sandwiches?",
    answer:
      "Butter brioche is soft and rich, and country loaf holds up to bigger fillings. For a crusty sandwich, split a classic\u00a0baguette.",
  },
  {
    question: "Do you bake more than bread?",
    answer:
      "Yes. We bake cakes and pastries by hand too. See what’s on the counter when you come in, or send us a message to\u00a0ask.",
  },
];

type QuestionProps = {
  question: string;
  answer: string;
  startsOpen: boolean;
};

// On phone, tapping the question opens or closes its answer. From tablet up, every answer shows.
function Question({ question, answer, startsOpen }: QuestionProps) {
  const [open, setOpen] = useState(startsOpen);
  const answerId = useId(); // connects the button to its answer for screen readers
  const Sign = open ? Minus : Plus;

  return (
    <li className="border-t border-ink/25 md:py-6 lg:py-8">
      <h3 className="text-subheading font-semibold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={answerId}
          onClick={() => setOpen(!open)}
          className={`flex w-full items-center justify-between gap-2.75 pt-5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid md:hidden ${open ? "pb-2" : "pb-5"}`}
        >
          {question}
          {/* The icon has 5 of empty space inside. The negative margin puts the sign at the edge. */}
          <Sign
            strokeLinecap="butt"
            className="-mr-1.25 shrink-0 text-rust"
          />
        </button>
        <span className="max-md:hidden">{question}</span>
      </h3>
      <p
        id={answerId}
        className={`text-body-xl max-md:pb-5 md:square-marker md:mt-4 ${open ? "" : "max-md:hidden"}`}
      >
        {answer}
      </p>
    </li>
  );
}

export default function Home() {
  return (
    <main>
      {/* Desktop: the empty first and last rows center the text beside the photo */}
      <section className="grid px-6 py-14 md:grid-cols-2 md:gap-x-6 lg:min-h-hero lg:grid-rows-[1fr_repeat(6,auto)_1fr] lg:py-6">
        <h1 className="font-display font-semibold md:col-span-full md:row-1 lg:col-1 lg:row-2">
          <span className="block text-home-line-1 trim-heading">
            Freshly baked
          </span>{" "}
          <span className="mt-4 block text-home-line-2 trim-heading md:mt-6">
            goods every day
          </span>
        </h1>

        <div className="relative mt-14 aspect-342/344 stepped-corner md:col-span-full md:aspect-9/7 md:max-lg:corner-tl lg:col-2 lg:row-span-full lg:mt-0 lg:aspect-auto">
          <img
            src={heroPhoto}
            width={1536}
            height={864}
            alt="A baker’s hands shaping a round of dough on a floured wooden table"
            fetchPriority="high"
            className="absolute size-full object-cover object-[38%_50%] md:object-[85%_50%] lg:object-[40%_50%]"
          />
        </div>

        <h2 className="mt-6 font-display text-heading-opening font-semibold max-md:trim-heading md:col-1 md:row-3 md:mt-8.5 lg:mt-12.5">
          Worth getting up for
        </h2>
        <p
          className={`${markerStyles} mt-6 text-detail font-semibold md:col-1 md:row-5 lg:row-4 lg:mt-2`}
        >
          Sourdough, rye, focaccia and brioche from our Tampa kitchen.
        </p>

        <div className="mt-4 md:col-2 md:row-start-3 md:row-span-3 md:mt-8.5 md:flex md:flex-col md:justify-between md:gap-5 lg:col-1 lg:row-5 lg:mt-4 lg:max-w-150">
          {/* Tablet only */}
          <p
            className={`${markerStyles} hidden text-detail font-semibold md:max-lg:block`}
          >
            No need to order ahead. Just <br />
            walk in and pick out your loaf <br />
            while it’s still warm.
          </p>
          <p className={`${markerStyles} text-body-xl lg:text-pretty`}>
            Our bakery is built on the joy of sharing freshly baked bread, cakes
            and pastry. Everything is made by hand and baked the same day you
            buy&nbsp;it.
          </p>
        </div>

        {/* Two lines on phone and tablet, one line with a dot on desktop */}
        <p
          className={`${markerStyles} mt-6 text-detail font-semibold md:col-1 md:row-4 lg:row-6 lg:mt-8`}
        >
          Open Tue – Sun from 7 am <br className="lg:hidden" />
          <span className="max-lg:hidden">· </span>
          418 Flour Street, Tampa
        </p>

        <Link
          to="/contact"
          className="mt-6 flex h-14 items-center justify-center bg-rust font-semibold text-crust hover:bg-rust-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid md:col-2 md:row-1 md:mt-0 md:w-50.25 md:justify-self-end lg:col-1 lg:row-7 lg:mt-8 lg:justify-self-start"
        >
          Contact us
        </Link>
      </section>

      <section className="bg-ink px-6 py-14 text-crust">
        <h2 className="side-squares font-display text-home-section font-semibold">
          Our daily bread
        </h2>
        <ul className="mt-8 grid gap-6 md:mt-12 md:grid-cols-2 md:gap-y-18 lg:mt-16 lg:grid-cols-3 lg:gap-y-22">
          {breads.map((bread) => (
            // Phone: photo on the left, text on the right. Tablet and desktop: photo on top.
            // The 1fr row takes any extra height, so the last lines in a row of cards are level.
            <li
              key={bread.name}
              className="grid grid-cols-[128px_1fr] grid-rows-[auto_auto_1fr] md:grid-cols-[1fr_auto] md:grid-rows-[repeat(4,auto)_1fr]"
            >
              {/* Placeholder: a real photo goes here later */}
              <div
                aria-hidden="true"
                className="row-span-3 mb-5 aspect-112/120 w-28 self-start bg-umber md:col-span-2 md:row-span-1 md:mb-8 md:aspect-348/249 md:w-full lg:aspect-448/492"
              />
              <h3 className="mt-0.5 font-display text-bread-name font-semibold md:col-span-2 md:mt-0 md:mb-4">
                {bread.name}
              </h3>
              <p className={`${breadRowStyles} mt-1 font-semibold md:mt-0`}>
                {bread.subheading}
              </p>
              <p
                className={`${breadRowStyles} mt-2 mb-5 md:order-2 md:col-span-2 md:my-0 md:border-b`}
              >
                {bread.description}
              </p>
              <p
                className={`${breadRowStyles} border-y py-2 font-medium md:order-1 md:col-span-2 md:flex md:justify-between md:border-b-0`}
              >
                {/* On phone, only screen readers get this label */}
                <span className="max-md:sr-only">Serving size</span>{" "}
                <span className="md:font-semibold">50 g slice</span>
              </p>
              <p className="border-y border-crust/25 py-2 text-right font-semibold md:border-b-0 md:py-3">
                <span className="sr-only">Calories: </span>
                {bread.calories} cal
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Equal rows keep both photos as tall as the longer text column. */}
      <div className="py-14 md:grid md:auto-rows-fr md:gap-14">
        <section className="grid px-6 max-md:pb-14 md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-6 lg:gap-x-10">
          <h2 className="font-display text-heading-section font-semibold md:mt-0.5 md:trim-heading lg:mt-1">
            Shaped by hand
          </h2>

          {/* On tablet and desktop, these spread out evenly down to the bottom of the photo */}
          <div className="mt-6 flex flex-col gap-4 md:justify-between md:gap-10 lg:mt-8">
            <p
              className={`${markerStyles} mb-4 text-subheading font-semibold md:mb-0`}
            >
              Slow-fermented bread, shaped <br className="lg:hidden" />
              and baked by hand in our <br className="lg:hidden" />
              Tampa kitchen every&nbsp;morning.
            </p>
            <p className={`${markerStyles} text-body-xl`}>
              We don’t rush our dough. Every loaf gets a long, slow rise, then
              goes from the oven to the counter that same morning, with a
              crackling crust and a soft, chewy middle.
            </p>
            <p className={`${markerStyles} text-body-xl`}>
              The ingredient list is short: flour, water, salt and our own
              starter. The rest is time, and that’s where the flavor comes from.
            </p>
            <p className={`${markerStyles} text-body-xl`}>
              Nothing sits on the shelf overnight, so what you take home is always
              fresh. When a loaf sells out, we bake more the next day.
            </p>
            <Link
              to="/about"
              className="mt-4 self-start text-detail font-semibold text-rust underline hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid md:mt-0"
            >
              Read our story
            </Link>
          </div>

          {/* On tablet and desktop, the photo gets taller if the text needs more room */}
          <div className="relative mt-8 aspect-342/326 stepped-corner corner-br md:col-2 md:row-span-full md:mt-0 md:aspect-auto md:min-h-142.25 lg:min-h-132">
            {/* Placeholder: a real photo goes here later */}
            <div aria-hidden="true" className="absolute size-full bg-umber" />
          </div>
        </section>

        <section className="grid px-6 md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-6 lg:gap-x-10">
          <h2 className="font-display text-heading-section font-semibold md:col-2 md:mt-0.5 md:trim-heading lg:mt-1">
            Come by early
          </h2>

          <div className="mt-6 flex flex-col gap-4 md:col-2 md:justify-between md:gap-10 lg:mt-8">
            <p
              className={`${markerStyles} mb-4 text-subheading font-semibold md:mb-0`}
            >
              The best time to visit is early, when the bread is still warm and
              there’s plenty to choose&nbsp;from.
            </p>
            <p className={`${markerStyles} text-body-xl`}>
              We light the oven long before sunrise, so the shelves are full by
              the time the doors open. Ask what just came out and we’ll point you
              to&nbsp;it.
            </p>
            <p className={`${markerStyles} text-body-xl`}>
              The oven goes on at 4&nbsp;am, the first loaves come out at
              5&nbsp;am and the doors open at 7&nbsp;am, Tuesday to&nbsp;Sunday.
            </p>
            <p className={`${markerStyles} text-body-xl`}>
              You’ll find us at 418 Flour Street in Tampa. We close at 2&nbsp;pm
              Tuesday to Friday and 1&nbsp;pm on weekends, so mornings
              are&nbsp;best.
            </p>
          </div>

          {/* Under the text on phone, on the left from tablet up */}
          <div className="relative mt-8 aspect-342/326 stepped-corner corner-tl md:col-1 md:row-span-full md:mt-0 md:aspect-auto md:min-h-142.25 lg:min-h-132">
            {/* Placeholder: a real photo goes here later */}
            <div aria-hidden="true" className="absolute size-full bg-umber" />
          </div>
        </section>
      </div>

      <section className="bg-ink px-6 py-14 text-crust">
        <h2 className="font-display text-heading-section font-semibold md:trim-heading">
          From our regulars
        </h2>
        <ul className="mt-8 grid gap-6 md:grid-cols-3">
          {reviews.map((review) => (
            <li key={review.name}>
              {/* figure and figcaption tell screen readers who said the quote */}
              <figure className="flex h-full flex-col border-t border-crust/25 pt-6 md:pt-8">
                {/* grow: a short quote takes the extra height, so the names are level */}
                <blockquote className="grow text-body-xl lg:square-marker lg:before:bg-rust-light">
                  {review.quote}
                </blockquote>
                <figcaption className="mt-4 text-detail font-semibold text-rust-light lg:pl-4">
                  {review.name}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </section>

      <section className="px-6 py-14">
        <h2 className="font-display text-heading-section font-semibold md:trim-heading">
          Common questions
        </h2>
        <ul className="mt-8 grid md:grid-cols-2 md:gap-x-6 lg:gap-x-10">
          {questions.map((item, index) => (
            <Question
              key={item.question}
              question={item.question}
              answer={item.answer}
              startsOpen={index === 0}
            />
          ))}
        </ul>
        {/* The questions already leave 20, 24 or 32 below them. The margin makes it 32 at every size. */}
        <Link
          to="/contact"
          className="mt-3 flex h-14 items-center justify-center bg-rust font-semibold text-crust hover:bg-rust-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid md:mt-2 md:w-50.25 lg:mt-0"
        >
          Contact us
        </Link>
      </section>
    </main>
  );
}
