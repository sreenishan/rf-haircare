import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/figtree";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDown, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { DemoForm } from "@/components/landing/demo-form";
import { DoctorProfile } from "@/components/landing/doctor-profile";
import { MobileMenu } from "@/components/landing/mobile-menu";
import { ClinicScreens, PatientPhone } from "@/components/landing/product-stage";
import { CompareSlider } from "@/components/landing/compare-slider";
import { Film } from "@/components/landing/film";
import { Backdrop } from "@/components/landing/backdrop";
import { WarmUp } from "@/components/landing/warm-up";
import { Parting } from "@/components/landing/parting";
import { RootJourney } from "@/components/landing/root-journey";
import { LANDING } from "@/lib/landing-config";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = {
  title: { absolute: "RF Health · Hair & Scalp" },
  description: "Get to the root of hair fall. Clinic software and a patient app for hair and scalp care, with every photo, plan and review in one record.",
};

const NAV_LINKS = [
  ["#step-before", "How it works"],
  ["#learn", "About hair fall"],
  ["#product", "Product"],
  ["#app", "Patient app"],
  ["#privacy", "Privacy"],
  ["#faq", "FAQ"],
  ["#demo", "Request a demo"],
];

const LEARN = [
  { src: "/landing/growth-cycle-dark.webp", title: "Hair grows in cycles", text: "Each hair grows for years, rests for about three months, then falls out as a new one starts.", alt: "Illustration of the growing, shrinking, resting and shedding phases of a hair" },
  { src: "/landing/pattern-hair-loss-dark.webp", title: "Pattern hair loss is slow", text: "Follicles shrink over years, so each new hair comes back shorter and finer.", alt: "Illustration comparing full-size follicles with the smaller follicles of pattern hair loss" },
  { src: "/landing/scalp-conditions-dark.webp", title: "The scalp matters too", text: "Flakes, itching or red patches are worth showing a dermatologist.", alt: "Illustration of a healthy scalp, a scalp with dandruff and an irritated scalp" },
];

const FAQ = [
  ["Who is RF Health Hair & Scalp for?", "Dermatology, trichology and hair clinics, and the patients they treat. The clinic uses the web software and each patient gets their own app."],
  ["Does the software diagnose or choose treatment?", "No. Your doctors make every diagnosis and choose every treatment. The software keeps the record, the photos and the reviews in order."],
  ["Do patients need an app store?", "No. They scan the QR code shown at the clinic and the app opens in their phone's browser."],
  ["Who can see patient photos?", "Only people whose role allows it. Everyone signs in with their own login, and views, edits and exports are kept in an activity log."],
  ["Is it normal to lose hair every day?", "Yes. For most people, 50 to 100 hairs a day is normal. See a dermatologist if you notice more than usual, thinning, or bald patches."],
];

const cta = "inline-flex h-[54px] items-center justify-center gap-[10px] rounded-[14px] px-[24px] text-[16px] font-semibold active:scale-[0.98]";
const wide = "relative z-[2] mx-auto max-w-[1840px] px-[20px] sm:px-[28px] lg:px-[48px]";
const lifted = "shadow-[0_50px_90px_-30px_rgb(0_0_0/0.6)]";

/** The two section colours: the dark of the top part, and the forest green. */
const DARK = "#04100e";
const GREEN = "#164734";
const TONE_DARK = "tone bg-[#04100e]";
const TONE_GREEN = "tone bg-[#164734]";

/** A soft change of colour between two sections, with room to see the hair behind them. */
function Blend({ from, to }: { from: string; to: string }) {
  return <div aria-hidden data-gap className="h-[45svh]" style={{ background: `linear-gradient(${from}, ${to})` }} />;
}

/** Public home page. Signed-in users go straight to their workspace. */
export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? "/account?first=1" : landingFor(user));

  return (
    <div className="landing min-h-[100dvh] overflow-x-clip bg-surface text-ink">
      <Nav />
      <WarmUp />

      <main className="relative">
        <RootJourney
          hero={
            <div className="max-w-[900px]">
              <h1 className="text-balance text-[54px] font-bold leading-[1] tracking-[-0.045em] sm:text-[72px] lg:w-max lg:max-w-[60vw] lg:text-[clamp(60px,7.6vw,150px)]">
                Get to the root of hair fall.
              </h1>
              <p className="mt-[22px] max-w-[540px] text-[17px] leading-[27px] text-white/85 lg:text-[20px] lg:leading-[32px]">
                Clinic software and a patient app for hair and scalp care. Every photo, plan and review in one record.
              </p>
              <div className="mt-[30px] flex flex-wrap items-center gap-[12px]">
                <Link href="/register" className={cn(cta, "bg-[#5df2a3] text-[#04201a] hover:bg-[#86f7bb]")}>Create your clinic account</Link>
                <a href="#step-before" className={cn(cta, "border border-white/45 text-white hover:border-white hover:bg-white/10")}>
                  Follow the hair <ArrowDown className="size-[18px]" aria-hidden />
                </a>
              </div>
              <Link href="/login?tab=patient" className="mt-[20px] inline-flex min-h-[44px] items-center gap-[8px] text-[15px] font-medium text-white/85 underline decoration-white/40 underline-offset-4 hover:text-white">
                A patient? Open your patient app
              </Link>
            </div>
          }
        />

        <div className="relative">
        <Backdrop />
        <section id="results" className="relative -mt-[2px] scroll-mt-[72px] text-white">
          <div className="bg-[linear-gradient(to_bottom,#04100e_10%,#164734)]">
          <div className="relative z-[2] mx-auto grid max-w-[1840px] items-center gap-[36px] px-[20px] pb-[32px] pt-[72px] sm:px-[28px] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-[72px] lg:px-[48px] lg:pb-[48px] lg:pt-[112px]">
          <div>
            <h2 className="max-w-[900px] text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] sm:text-[44px] lg:text-[clamp(46px,4.2vw,84px)]">Progress you can both see.</h2>
            <p className="mt-[16px] max-w-[620px] text-[17px] leading-[27px] lg:text-[19px] lg:leading-[30px] text-white/85">The same view, lined up, months apart. The doctor chooses which photos to share and adds a note, so the patient sees what changed and why the plan matters.</p>
          </div>
          <div className="w-full max-w-[820px] lg:justify-self-end">
            <CompareSlider
              before={{ src: "/landing/scalp-camera-day1.webp", label: "Day 1", alt: "3D illustration of a scalp camera view: a thin patch with a few short, fine hairs" }}
              after={{ src: "/landing/scalp-camera-month6.webp", label: "Month 6", alt: "The same scalp camera view with longer, thicker and closer hairs" }}
            />
            <p className="mt-[12px] text-[14px] text-white/75">Drag to compare. Sample 3D illustration, not a patient result. Results differ from person to person.</p>
          </div>
          </div>
          </div>
          <Blend from={GREEN} to={DARK} />
        </section>

        <section id="learn" className={cn(TONE_DARK, "scroll-mt-[72px]")}>
          <div className={cn(wide, "pb-[24px] pt-[76px] lg:pt-[110px]")}>
            <div className="grid items-center gap-[34px] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-[72px]">
              <SectionHead title="Hair fall, explained in 33 seconds." text="A short film you can show patients in the waiting room. A voice explains each step, and the main points are on screen too." />
              <Film className={cn("rounded-[18px]", lifted)} label="Animated film about hair fall and the hair growth cycle" />
            </div>
            <ul className="mt-[44px] grid gap-[34px] md:grid-cols-3 lg:mt-[80px] lg:gap-[40px]">
              {LEARN.map((l) => (
                <li key={l.src}>
                  <Image src={l.src} alt={l.alt} width={1000} height={750} className="h-auto w-full rounded-[18px]" />
                  <h3 className="mt-[18px] text-[20px] font-bold lg:text-[22px]">{l.title}</h3>
                  <p className="mt-[4px] text-[17px] leading-[26px] text-ink-2">{l.text}</p>
                </li>
              ))}
            </ul>
          </div>
          <Blend from={DARK} to={GREEN} />
        </section>

        <section id="product" className={cn(TONE_GREEN, "scroll-mt-[72px]")}>
          <ClinicScreens />
          <Blend from={GREEN} to={DARK} />
        </section>

        <section id="app" className={cn(TONE_DARK, "scroll-mt-[72px]")}>
          <PatientPhone />
          <Parting from={DARK} to={GREEN} />
        </section>

        <section id="privacy" className={cn(TONE_GREEN, "scroll-mt-[72px]")}>
          <div className={cn(wide, "grid items-center gap-[34px] pb-[24px] pt-[76px] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-[72px] lg:pt-[110px]")}>
            <SectionHead
              title="Patient photos are sensitive. We treat them that way."
              text="Built for India’s DPDP Act from day one: consent per purpose, logged exports, erasure and breach reporting. AI that would grade or measure hair is held back until it has a regulatory assessment."
            />
              <PlainList items={[
              ["Consent per purpose", "Clinical record, teaching and research, each revocable."],
              ["Personal accounts", "Everyone signs in with their own login; the owner can switch anyone off."],
              ["Role-based access", "Doctors, staff, owners and patients see only their part."],
              ["Every change logged", "Views, edits and exports are kept in an activity log."],
            ]} />
          </div>
          <Blend from={GREEN} to={DARK} />
        </section>

        <div className={TONE_DARK}>
          <div className="relative z-[2]"><DoctorProfile /></div>
          <section id="faq" className={cn(wide, "grid scroll-mt-[72px] items-center gap-[28px] pb-[24px] pt-[76px] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-[72px] lg:pt-[110px]")}>
            <SectionHead title="Questions, answered." />
            <div className="divide-y divide-white/20 border-y border-white/20">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group">
                  <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-[20px] py-[16px] text-[17px] font-semibold text-white hover:text-accent lg:text-[19px] [&::-webkit-details-marker]:hidden">
                    {q}
                    <Plus className="size-[20px] shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden />
                  </summary>
                  <p className="max-w-[680px] pb-[22px] text-[16px] leading-[26px] text-ink-2">{a}</p>
                </details>
              ))}
            </div>
          </section>
          <Blend from={DARK} to={GREEN} />
        </div>

        <section className={TONE_GREEN}>
          <div className={cn(wide, "flex flex-col items-center pb-[24px] pt-[76px] text-center lg:pt-[110px]")}>
            <SectionHead title="Every visit adds to the line." text="Photos and grades from each visit are kept in order, so nobody has to rely on memory." />
            <p className="mt-[16px] text-[15px] leading-[23px] text-ink-2">The hair on this page is an illustration, not a patient result. Results differ from person to person.</p>
          </div>
          <Blend from={GREEN} to={DARK} />
        </section>

        <div className="bg-[#04100e]">
        <section id="demo" className="scroll-mt-[72px] pb-[72px] pt-[90px] text-white lg:pb-[112px] lg:pt-[130px]">
          <div className="relative z-[2] mx-auto grid max-w-[1840px] items-start gap-[36px] px-[20px] sm:px-[28px] lg:grid-cols-2 lg:gap-[72px] lg:px-[48px]">
            <div>
              <h2 className="max-w-[640px] text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] sm:text-[48px] lg:text-[clamp(46px,4.2vw,84px)]">See it with your own clinic in mind.</h2>
              <p className="mt-[16px] max-w-[520px] text-[17px] leading-[27px] lg:text-[19px] lg:leading-[30px] text-white/85">Tell us where to reach you. We&rsquo;ll call to arrange a demo and answer your questions.</p>
              {LANDING.whatsapp && (
                <a href={`https://wa.me/${LANDING.whatsapp}`} target="_blank" rel="noopener noreferrer" className={cn(cta, "mt-[28px] border border-white/45 text-white hover:border-white hover:bg-white/10")}>
                  Message us on WhatsApp
                </a>
              )}
            </div>
            <DemoForm />
          </div>
        </section>
        <footer className="text-white">
        <div className="relative z-[2] mx-auto max-w-[1840px] px-[20px] pb-[36px] pt-[72px] sm:px-[28px] lg:px-[48px] lg:pt-[112px]">
          <h2 className="max-w-[900px] text-balance text-[38px] font-bold leading-[1.04] tracking-[-0.042em] sm:text-[56px] lg:text-[clamp(60px,4.8vw,92px)]">Give every patient a clear picture.</h2>
          <div className="mt-[32px] flex flex-wrap gap-[12px]">
            <Link href="/register" className={cn(cta, "bg-[#5df2a3] text-[#0b281c] hover:bg-[#86f7bb]")}>Create your clinic account</Link>
            <a href="#demo" className={cn(cta, "border border-white/45 text-white hover:border-white hover:bg-white/10")}>Request a demo</a>
          </div>
          <div className="mt-[96px] flex flex-col gap-[14px] border-t border-white/20 pt-[24px] text-[14.5px] text-white/80 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-[10px]">
              <Image src="/brand/rf-logo.png" alt="" width={28} height={28} />
              <span className="brand-name">A product of RF Health</span>
            </div>
            <div className="flex flex-wrap gap-x-[22px] gap-y-[6px]">
              <Link href="/login" className="py-[6px] hover:text-white">Clinic sign-in</Link>
              <Link href="/login?tab=patient" className="py-[6px] hover:text-white">Patient app</Link>
              <Link href="/register" className="py-[6px] hover:text-white">Sign up</Link>
            </div>
          </div>
        </div>
        </footer>
        </div>
        </div>
      </main>
    </div>
  );
}

/* ---------- Pieces ---------- */

function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-white/10 bg-[#04100e]/85 text-white backdrop-blur-md">
      <nav aria-label="Main" className="relative mx-auto flex h-[68px] max-w-[1840px] items-center gap-[10px] px-[20px] sm:px-[28px] lg:px-[48px]">
        <Link href="/" className="flex items-center gap-[10px]" aria-label="RF Health Hair & Scalp, home">
          <Image src="/brand/rf-logo.png" alt="" width={38} height={38} priority />
          <span className="brand-name leading-tight">
            <span className="block text-[15.5px] font-bold tracking-[-0.02em]">RF Health</span>
            <span className="block text-[12px] font-medium text-[#5df2a3]">Hair &amp; Scalp</span>
          </span>
        </Link>
        <div className="ml-auto hidden items-center gap-[2px] xl:flex">
          {NAV_LINKS.map(([href, label]) => (
            <a key={href} href={href} className="whitespace-nowrap rounded-[10px] px-[12px] py-[10px] text-[14.5px] font-medium text-white/85 hover:bg-white/10 hover:text-white">
              {label}
            </a>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-[6px] xl:ml-[10px]">
          <Link href="/login" className="whitespace-nowrap rounded-[10px] px-[12px] py-[12px] text-[14.5px] font-semibold hover:bg-white/10">
            Sign in
          </Link>
          <Link href="/register" className="hidden h-[44px] items-center whitespace-nowrap rounded-[12px] bg-[#5df2a3] px-[18px] text-[14.5px] font-semibold text-[#0b281c] hover:bg-[#86f7bb] sm:inline-flex">
            Create account
          </Link>
          <MobileMenu links={[...NAV_LINKS, ["/register", "Create account"]]} />
        </div>
      </nav>
    </header>
  );
}

function SectionHead({ title, text }: { title: string; text?: string }) {
  return (
    <div className="max-w-[900px]">
      <h2 className="text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] text-white sm:text-[44px] lg:text-[clamp(46px,4.2vw,84px)]">{title}</h2>
      {text && <p className="mt-[16px] max-w-[620px] text-pretty text-[17px] leading-[27px] lg:text-[19px] lg:leading-[30px] text-ink-2">{text}</p>}
    </div>
  );
}

/** Points with a thin line above each. */
function PlainList({ items }: { items: [string, string][] }) {
  return (
    <ul className="mt-[26px]">
      {items.map(([title, text]) => (
        <li key={title} className="border-t border-white/20 py-[14px]">
          <b className="block text-[18px] font-bold lg:text-[19px]">{title}</b>
          <span className="text-[16.5px] leading-[25px] text-ink-2 lg:text-[17px]">{text}</span>
        </li>
      ))}
    </ul>
  );
}
