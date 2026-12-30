import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, ArrowRight, Gavel, Headset, GraduationCap, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import lawOne from "@/assets/lawone.jpg";
import lawTwo from "@/assets/lawtwo.jpg";
import lawThree from "@/assets/lawthree.jpg";
import lawFour from "@/assets/lawfour.jpg";

const slides = [
  { src: lawOne, caption: "Your Trusted Legal Partner in Bangladesh" },
  { src: lawTwo, caption: "Speak with a verified advocate before you commit." },
  { src: lawThree, caption: "Submit your case with documents in minutes." },
  { src: lawFour, caption: "Contracts and agreements, drafted and reviewed by experts." },
];

const features = [
  { label: "All Types of Advocates", icon: Gavel },
  { label: "24/7 Legal Services", icon: Headset },
  { label: "Experienced Experts", icon: GraduationCap },
  { label: "District to Int'l Courts", icon: Globe2 },
];

const INTERVAL_MS = 5000;

export function Hero() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <section>
      {/* Carousel */}
      <div className="relative h-[420px] w-full overflow-hidden md:h-[480px]">
        {slides.map((slide, i) => (
          <img
            key={slide.src}
            src={slide.src}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-in-out"
            style={{ opacity: i === index ? 1 : 0 }}
          />
        ))}

        {/* Reduced-opacity dark overlay so text stays legible over any photo */}
        {/* Slight black overlay for text readability */}
<div className="absolute inset-0 bg-black/55" />
<div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />

        {/* Content */}
        <div className="relative mx-auto flex h-full max-w-6xl animate-fade-up flex-col items-center justify-center px-6 text-center">
          <h1 className="font-display text-5xl font-semibold text-paper md:text-6xl">
            Law Chamber
          </h1>

          <div className="mt-5 rounded-full border border-paper/50 px-6 py-2 text-sm tracking-wide text-paper">
            Excellence &nbsp;•&nbsp; Integrity &nbsp;•&nbsp; Justice
          </div>

          <p className="mt-4 text-paper/85">{slides[index].caption}</p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button variant="soft" size="lg" className="gap-2">
              Book Consultation
              <CalendarDays className="h-4 w-4" strokeWidth={1.75} />
            </Button>
            <Link to="/register">
              <Button
                size="lg"
                className="gap-2 border border-paper/40 bg-ink/80 text-paper hover:bg-ink"
              >
                Explore Services
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Button>
            </Link>
          </div>
        </div>

        {/* Dots */}
        <div className="absolute inset-x-0 bottom-5 flex justify-center gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              aria-label={`Show slide ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-6 bg-paper" : "w-1.5 bg-paper/50"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Feature strip */}
      <div className="border-b border-border bg-paper">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 py-6 md:grid-cols-4 md:gap-6 md:px-6">
          {features.map(({ label, icon: Icon }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-xl border border-border px-4 py-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink">
                <Icon className="h-4.5 w-4.5 text-paper" strokeWidth={1.75} />
              </div>
              <span className="text-sm font-medium text-text">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
