import "@fontsource-variable/red-hat-display";
import "@fontsource-variable/red-hat-text";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDown, BellRing, Camera, FileLock2, History, LineChart, Plus, ShieldCheck, Smartphone, UserCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { DemoForm } from "@/components/landing/demo-form";
import { DoctorProfile } from "@/components/landing/doctor-profile";
import { MobileMenu } from "@/components/landing/mobile-menu";
import { ProductTour } from "@/components/landing/product-tour";
import { CompareSlider } from "@/components/landing/compare-slider";
import { RootJourney } from "@/components/landing/root-journey";
import journey from "@/components/landing/root-journey.module.css";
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
  { src: "/landing/growth-cycle.webp", title: "Hair grows in cycles", text: "Each hair grows for years, rests for about three months, then falls out as a new one starts.", alt: "Illustration of the growing, shrinking, resting and shedding phases of a hair" },
  { src: "/landing/pattern-hair-loss.webp", title: "Pattern hair loss is slow", text: "Follicles shrink over years, so each new hair comes back shorter and finer.", alt: "Illustration comparing full-size follicles with the smaller follicles of pattern hair loss" },
  { src: "/landing/scalp-conditions.webp", title: "The scalp matters too", text: "Flakes, itching or red patches are worth showing a dermatologist.", alt: "Illustration of a healthy scalp, a scalp with dandruff and an irritated scalp" },
];

const FAQ = [
  ["Who is RF Health Hair & Scalp for?", "Dermatology, trichology and hair clinics, and the patients they treat. The clinic uses the web software and each patient gets their own app."],
  ["Does the software diagnose or choose treatment?", "No. Your doctors make every diagnosis and choose every treatment. The software keeps the record, the photos and the reviews in order."],
  ["Do patients need an app store?", "No. They scan the QR code shown at the clinic and the app opens in their phone's browser."],
  ["Who can see patient photos?", "Only people whose role allows it. Everyone signs in with their own login, and views, edits and exports are kept in an activity log."],
  ["Is it normal to lose hair every day?", "Yes. For most people, 50 to 100 hairs a day is normal. See a dermatologist if you notice more than usual, thinning, or bald patches."],
];

const cta = "inline-flex h-[54px] items-center justify-center gap-[10px] rounded-[14px] px-[24px] text-[16px] font-semibold active:scale-[0.98]";
const raised = "shadow-[var(--shadow-card)]";
const raisedSm = "shadow-[var(--shadow-raised-sm)]";
const inset = "shadow-[var(--shadow-inset)]";
const insetSm = "shadow-[var(--shadow-inset-sm)]";

/** Public home page. Signed-in users go straight to their workspace. */
export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? "/account?first=1" : landingFor(user.role));

  return (
    <div className="landing min-h-[100dvh] overflow-x-clip bg-surface text-ink">
      <Nav />

      <main className="relative">
        <RootJourney
          hero={
            <>
              <h1 className={journey.title}>Get to the root of hair fall.</h1>
              <p className={journey.text}>
                Clinic software and a patient app for hair and scalp care. Every photo, plan and review in one record.
              </p>
              <div className="mt-[24px] flex flex-wrap items-center gap-[12px]">
                <Link href="/register" className={cn(cta, "bg-[#5df2a3] text-[#04201a] hover:bg-[#86f7bb]")}>Create your clinic account</Link>
                <a href="#step-before" className={cn(cta, "border border-white/45 text-white hover:border-white hover:bg-white/10")}>
                  Follow the hair <ArrowDown className="size-[18px]" aria-hidden />
                </a>
              </div>
              <Link href="/login?tab=patient" className="mt-[20px] inline-flex min-h-[44px] items-center gap-[8px] text-[15px] font-medium text-white/85 underline decoration-white/40 underline-offset-4 hover:text-white">
                A patient? Open your patient app
              </Link>
            </>
          }
        />

        <section id="results" className="relative -mt-[2px] scroll-mt-[72px] bg-[linear-gradient(to_bottom,#04100e_35%,#0b2b26)] text-white">
          <div className="mx-auto grid max-w-[1840px] items-center gap-[36px] px-[20px] py-[72px] sm:px-[28px] lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-[72px] lg:px-[48px] lg:py-[112px]">
          <div>
            <h2 className="max-w-[900px] text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] sm:text-[44px] lg:text-[clamp(46px,3.7vw,72px)]">Progress you can both see.</h2>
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
        </section>

        <section id="learn" className="relative -mt-[2px] scroll-mt-[72px] bg-[#0b2b26] py-[72px] text-white lg:py-[112px]">
          <div className="mx-auto max-w-[1840px] px-[20px] sm:px-[28px] lg:px-[48px]">
            <div>
              <h2 className="max-w-[900px] text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] sm:text-[48px] lg:text-[clamp(46px,3.7vw,72px)]">Hair fall, explained in 33 seconds.</h2>
              <p className="mt-[16px] max-w-[620px] text-[17px] leading-[27px] lg:text-[19px] lg:leading-[30px] text-white/85">A short film you can show patients in the waiting room. A voice explains each step, and the main points are on screen too.</p>
            </div>
            <div className="mt-[36px] grid gap-[36px] xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] xl:gap-[56px]">
              <div>
                <video controls playsInline preload="none" poster="/landing/hair-growth-poster.webp" width={1280} height={720} className="block h-auto w-full rounded-[18px]" aria-label="Animated film about hair fall and the hair growth cycle">
                  <source src="/landing/hair-growth-voice.mp4" type="video/mp4" />
                  <track kind="captions" src="/landing/hair-growth-voice.vtt" srcLang="en" label="English" />
                </video>
              </div>
              <ul className="grid content-between gap-[24px] md:grid-cols-3 xl:grid-cols-1">
                {LEARN.map((l) => (
                  <li key={l.src} className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-[18px] md:grid-cols-1 md:content-start xl:grid-cols-[180px_minmax(0,1fr)] xl:content-normal">
                    <Image src={l.src} alt={l.alt} width={1000} height={750} className="h-auto w-full rounded-[12px]" />
                    <div>
                      <h3 className="text-[19px] font-semibold">{l.title}</h3>
                      <p className="mt-[4px] text-[16px] leading-[24px] text-white/85">{l.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="product" className={cn("mx-auto max-w-[1840px] scroll-mt-[72px] px-[20px] sm:px-[28px] lg:px-[48px]", "py-[72px] lg:py-[112px]")}>
          <div>
            <SectionHead title="This is what your team opens every morning." />
          </div>
          <div className="mt-[32px]">
            <ProductTour />
          </div>
        </section>

        {/* Patient app */}
        <section id="app" className="mx-auto grid max-w-[1840px] scroll-mt-[72px] items-center gap-[48px] px-[16px] py-[56px] sm:px-[28px] lg:px-[48px] lg:grid-cols-2 lg:gap-[72px] lg:py-[64px]">
          <div className="order-2 lg:order-1">
            <PhoneMock />
          </div>
          <div className="order-1 lg:order-2">
            <SectionHead title="The patient app keeps treatment on track." text="Patients activate it with the QR code shown at the clinic. No app store needed." />
            <ul className="mt-[30px] space-y-[14px]">
              {[
                { icon: BellRing, t: "Dose reminders", d: "Tap Taken after each dose; the doctor sees adherence before the review." },
                { icon: Camera, t: "Monthly home photos", d: "The same guided views, checked for light and focus before they are sent." },
                { icon: LineChart, t: "Progress the doctor releases", d: "Before-and-after photos lined up fairly, with the doctor's note." },
                { icon: Smartphone, t: "Reviews and refills", d: "See the next review, switch to video, and reorder prescribed products." },
              ].map(({ icon: Icon, t, d }) => (
                <li key={t} className="flex gap-[16px]">
                  <span className={cn("flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-surface text-accent", raisedSm)}>
                    <Icon className="size-[19px]" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-[17px] font-semibold text-[#0d2b27] lg:text-[19px]">{t}</span>
                    <span className="block text-[15.5px] leading-[23px] text-ink-2 lg:text-[17px] lg:leading-[25px]">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" className="mx-auto max-w-[1840px] scroll-mt-[72px] px-[16px] py-[56px] sm:px-[28px] lg:px-[48px] lg:py-[64px]">
          <div>
            <Bezel>
              <div className="grid gap-[36px] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
                <div>
                  <h2 className="text-balance text-[30px] font-bold leading-[1.1] text-[#0d2b27] sm:text-[38px] lg:text-[clamp(38px,2.7vw,52px)]">Patient photos are sensitive. We treat them that way.</h2>
                  <p className="mt-[14px] text-[16.5px] leading-[26px] text-ink-2 lg:text-[18px] lg:leading-[28px]">
                    Built for India&rsquo;s DPDP Act from day one: consent per purpose, logged exports, erasure and breach
                    reporting. AI that would grade or measure hair is held back until it has a regulatory assessment.
                  </p>
                </div>
                <div className="grid gap-[14px] sm:grid-cols-2">
                  {[
                    { icon: ShieldCheck, t: "Consent per purpose", d: "Clinical record, teaching and research, each revocable." },
                    { icon: UserCheck, t: "Personal accounts", d: "Everyone signs in with their own login; the owner can switch anyone off." },
                    { icon: FileLock2, t: "Role-based access", d: "Doctors, staff, owners and patients see only their part." },
                    { icon: History, t: "Every change logged", d: "Views, edits and exports are kept in an activity log." },
                  ].map(({ icon: Icon, t, d }) => (
                    <div key={t} className={cn("rounded-[20px] bg-surface p-[18px]", inset)}>
                      <Icon className="size-[20px] text-accent" aria-hidden />
                      <div className="mt-[10px] text-[17px] font-semibold text-[#0d2b27]">{t}</div>
                      <div className="mt-[2px] text-[15.5px] leading-[23px] text-ink-2">{d}</div>
                    </div>
                  ))}
                </div>
              </div>
            </Bezel>
          </div>
        </section>

        <DoctorProfile />

        <section id="faq" className={cn("mx-auto max-w-[1840px] scroll-mt-[72px] px-[20px] sm:px-[28px] lg:px-[48px]", "grid gap-[28px] py-[72px] lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-[72px] lg:py-[112px]")}>
          <SectionHead title="Questions, answered." />
          <div className="divide-y divide-[#b9c6d3] border-y border-[#b9c6d3]">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-[20px] py-[16px] text-[17px] font-semibold text-[#0d2b27] hover:text-accent lg:text-[19px] [&::-webkit-details-marker]:hidden">
                  {q}
                  <Plus className="size-[20px] shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden />
                </summary>
                <p className="max-w-[680px] pb-[22px] text-[16px] leading-[26px] text-ink-2">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="demo" className="scroll-mt-[72px] bg-[#0b2b26] py-[72px] text-white lg:py-[112px]">
          <div className="mx-auto grid max-w-[1840px] items-start gap-[36px] px-[20px] sm:px-[28px] lg:grid-cols-2 lg:gap-[72px] lg:px-[48px]">
            <div>
              <h2 className="max-w-[640px] text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] sm:text-[48px] lg:text-[clamp(46px,3.7vw,72px)]">See it with your own clinic in mind.</h2>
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
      </main>

      <footer className="bg-[#04100e] text-white">
        <div className="mx-auto max-w-[1840px] px-[20px] pb-[36px] pt-[72px] sm:px-[28px] lg:px-[48px] lg:pt-[112px]">
          <h2 className="max-w-[900px] text-balance text-[38px] font-bold leading-[1.04] tracking-[-0.042em] sm:text-[56px] lg:text-[clamp(60px,4.8vw,92px)]">Give every patient a clear picture.</h2>
          <div className="mt-[30px] flex flex-wrap gap-[12px]">
            <Link href="/register" className={cn(cta, "bg-[#5df2a3] text-[#04201a] hover:bg-[#86f7bb]")}>Create your clinic account</Link>
            <a href="#demo" className={cn(cta, "border border-white/45 text-white hover:border-white hover:bg-white/10")}>Request a demo</a>
          </div>
          <div className="mt-[72px] flex flex-col gap-[14px] border-t border-white/20 pt-[24px] text-[14.5px] text-white/80 sm:flex-row sm:items-center sm:justify-between">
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
          <Link href="/register" className="hidden h-[44px] items-center whitespace-nowrap rounded-[12px] bg-[#5df2a3] px-[18px] text-[14.5px] font-semibold text-[#04201a] hover:bg-[#86f7bb] sm:inline-flex">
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
      <h2 className="text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] text-[#0d2b27] sm:text-[44px] lg:text-[clamp(46px,3.7vw,72px)]">{title}</h2>
      {text && <p className="mt-[16px] max-w-[620px] text-[17px] leading-[27px] lg:text-[19px] lg:leading-[30px] text-ink-2">{text}</p>}
    </div>
  );
}

/** Double bezel: a pressed-in tray holding a raised plate. */
function Bezel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[32px] bg-surface p-[7px]", insetSm, className)}>
      <div className={cn("h-full rounded-[26px] border border-white/60 bg-surface p-[24px] sm:p-[30px]", raised)}>{children}</div>
    </div>
  );
}

function PhoneMock() {
  return (
    <div className="mx-auto w-full max-w-[330px]">
      <div className={cn("rounded-[46px] bg-surface p-[10px]", raised)}>
        <Image
          src="/landing/app-home.webp"
          alt="Patient app home screen with today's treatment, monthly photos due and the next review"
          width={780}
          height={1560}
          className="h-auto w-full rounded-[38px]"
        />
      </div>
    </div>
  );
}
