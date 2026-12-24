import Image from "next/image";
import { UserRound } from "lucide-react";
import { LANDING } from "@/lib/landing-config";

/** The doctor behind the product. Details live in src/lib/landing-config.ts. */
export function DoctorProfile() {
  const d = LANDING.doctor;
  if (!d && process.env.NODE_ENV === "production") return null;
  return (
    <section id="doctor" className="mx-auto grid max-w-[1840px] scroll-mt-[72px] items-center gap-[32px] px-[20px] py-[72px] sm:px-[28px] md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-[72px] lg:px-[48px] lg:py-[112px]">
      <div className="relative aspect-[4/5] w-full max-w-[520px] overflow-hidden rounded-[22px] bg-[#103829]">
        {d ? (
          <Image src={d.photo} alt={`Portrait of ${d.name}`} fill sizes="(max-width: 767px) 100vw, 520px" className="object-cover object-top" />
        ) : (
          <UserRound className="absolute inset-0 m-auto size-[96px] text-white/40" strokeWidth={1.2} aria-hidden />
        )}
      </div>
      {d ? (
        <div>
          <h2 className="text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] text-[#0c291e] sm:text-[44px] lg:text-[clamp(46px,3.7vw,72px)]">{d.name}</h2>
          <p className="mt-[10px] text-[18px] font-semibold text-accent">{d.qualifications}</p>
          <p className="mt-[2px] text-[17px] text-ink-2">{d.role}</p>
          <p className="mt-[20px] max-w-[620px] text-[17px] leading-[28px] text-ink-2">{d.bio}</p>
          {d.facts.length > 0 && (
            <dl className="mt-[28px] max-w-[620px] divide-y divide-[#d3caa9] border-y border-[#d3caa9]">
              {d.facts.map((f) => (
                <div key={f.label} className="flex flex-wrap justify-between gap-x-[20px] py-[13px] text-[16px]">
                  <dt className="text-ink-2">{f.label}</dt>
                  <dd className="font-semibold text-[#0c291e]">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ) : (
        <div>
          <h2 className="text-[34px] font-bold leading-[1.06] tracking-[-0.038em] text-[#0c291e] sm:text-[44px] lg:text-[clamp(46px,3.7vw,72px)]">Your doctor&rsquo;s profile goes here.</h2>
          <p className="mt-[16px] max-w-[620px] text-[17px] leading-[28px] text-ink-2">
            Needed: name, qualifications, role, a short introduction, registration number and a portrait photo. Only you can see this reminder. It stays hidden on the live site until the details are added.
          </p>
        </div>
      )}
    </section>
  );
}
