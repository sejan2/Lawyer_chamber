import { Reveal } from "@/components/ui/reveal";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { publicApi, resolveUploadUrl } from "@/lib/api";
import lawOne from "@/assets/lawone.jpg";
import lawTwo from "@/assets/lawtwo.jpg";
import lawThree from "@/assets/lawthree.jpg";
import lawFour from "@/assets/lawfour.jpg";

// Cycled per card as a backdrop. Swap for a real office/courtroom photo
// per advocate later if you like — this just keeps every card from being
// a flat gradient.
const backdrops = [lawOne, lawTwo, lawThree, lawFour];

function AdvocateCard({ advocate, index }) {
  const photo = resolveUploadUrl(advocate.photo_url);
  const backdrop = backdrops[index % backdrops.length];

  return (
    <Link
      to={`/advocates/${advocate.id}`}
      className="group relative block h-[440px] overflow-hidden rounded-2xl bg-ink"
    >
      <img
        src={backdrop}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-40 transition-transform duration-500 group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-ink/50" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/50 via-transparent to-ink/30" />

      <div className="relative flex h-full flex-col p-6">
        <div>
          <h3 className="font-display text-lg font-semibold text-paper">{advocate.name}</h3>
          <p className="mt-1 text-sm text-paper/70">
            {advocate.designation || "Advocate"}
            {advocate.experience_years ? ` • ${advocate.experience_years}+ yrs exp` : ""}
          </p>
        </div>

        {/* Photo: larger, and sitting higher in the card. The practice areas
            and the arrow button share the strip along the bottom. */}
        <div className="mt-auto flex justify-center pb-24">
          <div className="h-60 w-60 overflow-hidden rounded-full border-4 border-paper bg-surface-2 shadow-xl ring-8 ring-paper/10">
            {photo ? (
              <img src={photo} alt={advocate.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-4xl font-semibold text-muted-2">
                {advocate.name?.[0] ?? "?"}
              </div>
            )}
          </div>
        </div>

        {advocate.practice_areas?.length > 0 && (
          <div className="absolute bottom-5 left-6 right-20 flex flex-wrap gap-1.5">
            {advocate.practice_areas.slice(0, 2).map((area) => (
              <span key={area} className="rounded-full bg-paper/15 px-2.5 py-1 text-[11px] font-medium text-paper backdrop-blur">
                {area}
              </span>
            ))}
            {advocate.practice_areas.length > 2 && (
              <span className="rounded-full bg-paper/10 px-2.5 py-1 text-[11px] text-paper/70">
                +{advocate.practice_areas.length - 2}
              </span>
            )}
          </div>
        )}

        <span className="absolute bottom-5 right-5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper text-ink transition-transform group-hover:translate-x-0.5">
          <ArrowRight className="h-4 w-4" strokeWidth={2} />
        </span>
      </div>
    </Link>
  );
}

export function AdvocatesSection() {
  const [advocates, setAdvocates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [active, setActive] = useState("All");
  const [initialLoad, setInitialLoad] = useState(true);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    publicApi
      .getCategories()
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setFetching(true);
    const params = active === "All" ? {} : { practice: active };
    publicApi
      .browseAdvocates(params)
      .then((res) => setAdvocates(res.data.advocates || []))
      .catch(() => setAdvocates([]))
      .finally(() => {
        setFetching(false);
        setInitialLoad(false);
      });
  }, [active]);

  return (
    <section id="advocates" className="mx-auto w-full max-w-7xl scroll-mt-16 px-6 py-14 sm:px-10">
      <div className="text-center sm:text-left">
        <h2 className="font-display text-3xl text-text">Meet Our Advocates</h2>
        <div className="mt-3 h-0.5 w-14 bg-ink mx-auto sm:mx-0" />
        <p className="mt-3 text-muted">Expert Legal Representation with Proven Success</p>
      </div>

      {categories.length > 0 && (
        <div className="mt-8 flex flex-wrap justify-center gap-2 sm:justify-start">
          {["All", ...categories].map((cat) => (
            <button
              key={cat}
              onClick={() => setActive(cat)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors duration-200 ${
                active === cat
                  ? "bg-ink text-paper"
                  : "border border-border bg-paper text-text hover:bg-surface-2"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Old results stay visible (dimmed) while a new filter loads, instead of
          being unmounted — no jarring empty-state flash, no page reload. */}
      <div
        className={`mt-10 grid grid-cols-1 gap-6 transition-opacity duration-300 sm:grid-cols-2 lg:grid-cols-3 ${
          fetching ? "opacity-40" : "opacity-100"
        }`}
      >
        {initialLoad ? (
          <p className="col-span-full text-center text-muted">Loading advocates…</p>
        ) : advocates.length === 0 ? (
          <p className="col-span-full text-center text-muted">
            No advocates published in this category yet.
          </p>
        ) : (
          advocates.map((a, i) => (
            <Reveal key={a.id} delay={(i % 3) * 90}>
              <AdvocateCard advocate={a} index={i} />
            </Reveal>
          ))
        )}
      </div>
    </section>
  );
}
