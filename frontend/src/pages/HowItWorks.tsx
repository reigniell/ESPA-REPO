import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Brain, CloudOff, Info, Users } from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { WholePathDiagram } from '../features/how-it-works/Diagrams.tsx';
import { PanelistMath } from '../features/how-it-works/PanelistMath.tsx';
import { SampleCard } from '../features/how-it-works/SampleCard.tsx';
import { Reveal } from '../features/how-it-works/Reveal.tsx';
import { ScorePicker } from '../features/how-it-works/ScorePicker.tsx';
import { ScrollProgress } from '../features/how-it-works/ScrollProgress.tsx';

/** The four steps every concept paper goes through (SPEC "How it works page"), in plain words. */
const STEPS = [
  {
    name: 'Check',
    question: 'Is it complete?',
    text: 'Before anything else, ESPA checks that there is enough to read. A paper with fewer than 80 words, or fewer than two filled-in sections, is sent back so you can finish it. It isn’t scored.',
  },
  {
    name: 'Compare',
    question: 'Has it been done before?',
    text: 'ESPA compares your title, word by word, with every past CCS study and shows how similar the closest ones are. Then the AI reads the three past studies that share the most words with your paper, to catch the same idea under a different title.',
  },
  {
    name: 'Read',
    question: 'What would a panelist say?',
    text: 'The AI reads your paper the way a panelist does, with the Rating Sheet in mind: topic alignment, novelty, purpose, related literature and system, and feasibility. For every weakness it finds, it quotes your own words, so you can see exactly what it means.',
  },
  {
    name: 'Score',
    question: 'What’s the score?',
    text: 'The AI gives one score from 0 to 100. ESPA then adjusts it using past panel results, and the adjusted score decides the verdict: Approved, Approved with Revisions or Disapproved.',
  },
] as const;

/** One short part of "Step 4, continued". */
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal className="mt-10 max-w-2xl">
      <section>
        <h3 className="text-sm font-bold uppercase tracking-widest text-brand">{title}</h3>
        <div className="mt-2 space-y-3 text-gray-700">{children}</div>
      </section>
    </Reveal>
  );
}

/** Step 4, continued: how the AI's number comes about, and why and how ESPA adjusts it. */
function ScoreExplained() {
  return (
    <>
      <Part title="How the AI gives its number">
        <p>
          The AI writes its feedback first: the weaknesses, each with a quote from your paper, then the strengths and a plan to improve.
          Only after that does it give one score from 0 to 100, the way a panelist gives one final score rather than a score for each criterion.
        </p>
      </Part>
      <Part title="Why the number is adjusted">
        <p>
          When we compared the AI’s scores with real panel results, the AI turned out to be a strict grader. It often scored papers 20 to 30 points
          lower than the panel did, the way one teacher grades harder than another. It usually put the better paper higher; its scores were just too low.
        </p>
      </Part>
      <Part title="How the adjustment was learned">
        <p>
          We took 23 past concept papers whose panel results we know and found the conversion that best matches the AI’s scores to the panel’s.
          Eleven had a panel score. The other twelve were Disapproved, and the panel doesn’t write a score for those, so the conversion uses what we
          do know: their score was below 75.
        </p>
        <p>Pick one of the AI’s usual scores to see what ESPA shows for it:</p>
        <ScorePicker />
        <p className="flex items-start gap-2 text-sm font-bold text-gray-800">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
          Learned from 23 papers, so treat it as an estimate. The panel decides.
        </p>
      </Part>
      <Reveal><PanelistMath /></Reveal>
    </>
  );
}

/** The three things people most often assume ESPA does, and it doesn't. */
const DOES_NOT = [
  { icon: CloudOff, title: 'It doesn’t send your paper online', text: 'The AI runs on the ESPA computer itself. Your paper is never sent to an online AI service.' },
  { icon: Users, title: 'It doesn’t decide your grade', text: 'The panel does. ESPA’s score is a guide to help you prepare.' },
  { icon: Brain, title: 'It doesn’t learn from your paper', text: 'Your paper isn’t used to train or change the AI, or the way scores are adjusted.' },
];

/** Which step is in the middle of the screen, from the list items given to `ref`. */
function useActiveStep() {
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const items = [...(list.current?.children ?? [])];
    // A step counts as active while it crosses the screen's middle line.
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(items.indexOf(e.target))),
      { rootMargin: '-50% 0px -50% 0px' },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);
  return { list, active };
}

/** The public page that explains how ESPA arrives at its score (SPEC "How it works page"). */
export function HowItWorks() {
  const { list, active } = useActiveStep();
  const steps = useRef<HTMLDivElement>(null);
  // The router moves with pushState, which never scrolls to a #hash itself (e.g. the results page's link to #score).
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    // data-snap-page turns on one-scroll-one-step snapping (index.css).
    <article data-snap-page className="mx-auto max-w-5xl">
      {/* A snap point at the top too, or the page would jump straight to Step 1 on load. */}
      <div className="snap-start scroll-mt-24">
        <PageHeader title="How ESPA scores a paper" subtitle="Four steps, in about a minute" />
        <p className="mb-6 max-w-2xl text-gray-700">
          When you send in a concept paper, ESPA goes through four steps before you see a score. Here is what happens in each one.
        </p>
      </div>
      {/* Its own snap point: inside the block above, a laptop screen could never show the whole diagram at once. */}
      <div className="mb-10 snap-start scroll-mt-24"><WholePathDiagram /></div>
      {/* minmax(0, ...): a plain 1fr can't shrink below its content, so the math section's formulas would widen it. */}
      <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-10">
        <div ref={steps} className="flex">
          <ScrollProgress section={steps} />
          <ol ref={list} className="min-w-0 flex-1">
            {STEPS.map((step, i) => (
              // Each step fills the screen below the navbar (6rem with its margin), so one snap is one step.
              <li key={step.name} id={step.name === 'Score' ? 'score' : undefined} className="min-h-[calc(100svh-6rem)] snap-start scroll-mt-24 pb-16">
                <Reveal>
                  <p className="text-xs font-bold uppercase tracking-widest text-gray-500">Step {i + 1} · {step.name}</p>
                  <h2 className="mt-1 text-xl font-bold uppercase text-brand sm:text-2xl">{step.question}</h2>
                  <p className="mt-3 max-w-2xl text-gray-700">{step.text}</p>
                  {/* Phones see each step's card here; wide screens see the sticky one, so here it's for screen readers only. */}
                  <div className="mt-4 md:sr-only"><SampleCard step={i} active={active === i} /></div>
                </Reveal>
                {step.name === 'Score' && <ScoreExplained />}
              </li>
            ))}
          </ol>
        </div>
        {/* Below the 64–68 px navbar; a visual copy of the cards above, so screen readers skip it. */}
        <div className="hidden md:block" aria-hidden>
          <div className="sticky top-24"><SampleCard step={active} active /></div>
        </div>
      </div>
      {/* Snapping to its end (its large bottom margin is clamped to the page's end) lets the page reach the footer. */}
      <Reveal className="snap-end scroll-mb-40">
        <section className="border-t border-gray-200 pt-10">
          <h2 className="text-xl font-bold uppercase text-brand sm:text-2xl">What ESPA doesn’t do</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {DOES_NOT.map(({ icon: Icon, title, text }) => (
              <li key={title} className="border border-gray-200 bg-white p-5">
                <p className="flex items-center gap-2 font-bold text-gray-900">
                  <Icon size={18} className="shrink-0 text-brand" aria-hidden /> {title}
                </p>
                <p className="mt-2 text-sm text-gray-700">{text}</p>
              </li>
            ))}
          </ul>
        </section>
      </Reveal>
    </article>
  );
}
