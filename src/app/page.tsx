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
import { HairPage } from "@/components/landing/hair-page";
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
                <Link href="/register" className={cn(cta, "bg-[#5df2a3] text-[#0b281c] hover:bg-[#86f7bb]")}>Create your clinic account</Link>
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

        <section id="results" className="relative -mt-[2px] scroll-mt-[72px] bg-[linear-gradient(to_bottom,#04100e_10%,#164734)] text-white">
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

        {/* From here one long hair runs through all sections. data-hair marks its places. */}
        <HairPage>
        <section id="learn" className="scroll-mt-[72px] pb-[110px] pt-[72px] text-white lg:pb-[170px] lg:pt-[96px]">
          <div className="mx-auto max-w-[1840px] px-[20px] sm:px-[28px] lg:px-[48px]">
            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-[56px]">
              <div>
              <h2 className="max-w-[900px] text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] sm:text-[48px] lg:text-[clamp(46px,3.7vw,72px)]">Hair fall, explained in 33 seconds.</h2>
              <p className="mt-[16px] max-w-[620px] text-[17px] leading-[27px] lg:text-[19px] lg:leading-[30px] text-white/85">A short film you can show patients in the waiting room. A voice explains each step, and the main points are on screen too.</p>
              </div>
              <div data-hair="root" className="mt-[52px] h-[300px] lg:mt-0 lg:h-[clamp(420px,31vw,620px)]" />
            </div>
            <div className="mt-[36px] grid gap-[36px] lg:mt-[64px] xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] xl:gap-[56px]">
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

        <section id="progress-line" data-hair="cream" className="mx-auto max-w-[1840px] px-[20px] pt-[110px] sm:px-[28px] lg:px-[48px] lg:pt-[190px]">
          <SectionHead title="Every visit adds to the line." text="Photos and grades from each visit are kept in order, so nobody has to rely on memory." />
          <div data-hair="chart" className="relative mt-[40px] h-[400px] border-b-2 border-[#0c291e]/25 lg:h-[clamp(440px,36vw,680px)]">
            {[["12%", "Day 1"], ["49%", "Month 3"], ["86%", "Month 6"]].map(([left, label]) => (
              <div key={label} className="absolute inset-y-0 -z-20 border-l-[1.5px] border-dashed border-[#0c291e]/20" style={{ left }}>
                <span className="absolute left-0 top-full mt-[12px] -translate-x-1/2 whitespace-nowrap text-[15px] font-semibold lg:text-[17px]">{label}</span>
              </div>
            ))}
            {[["12%", "34%", "scalp-camera-day1", "Scalp camera view on day 1: a thin patch"], ["86%", "10%", "scalp-camera-month6", "The same view in month 6 with more hair"]].map(([left, bottom, src, alt]) => (
              <Image key={src} src={`/landing/${src}.webp`} alt={alt} width={480} height={480} className="absolute aspect-square w-[clamp(104px,15vw,280px)] -translate-x-1/2 rounded-full object-cover shadow-[0_0_0_6px_var(--color-surface),0_0_0_9px_#164734]" style={{ left, bottom }} />
            ))}
          </div>
          <p className="mt-[56px] text-[14px] text-ink-2">Sample 3D illustration, not a patient result. Results differ from person to person.</p>
        </section>

        <section id="product" className={cn("mx-auto max-w-[1840px] scroll-mt-[72px] px-[20px] sm:px-[28px] lg:px-[48px]", "py-[72px] lg:py-[112px]")}>
          <div className="lg:grid lg:grid-cols-2 lg:items-center">
            <SectionHead title="This is what your team opens every morning." />
            <div data-hair="curl" className="hidden h-[clamp(220px,17vw,320px)] lg:block" />
          </div>
          <div className="mt-[32px]">
            <ProductTour />
          </div>
        </section>

        {/* Patient app */}
        <section id="app" className="mx-auto grid max-w-[1840px] scroll-mt-[72px] items-center gap-[48px] px-[16px] pb-[72px] pt-[110px] sm:px-[28px] lg:px-[48px] lg:grid-cols-2 lg:gap-[72px] lg:pb-[96px] lg:pt-[150px]">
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
                    <span className="block text-[17px] font-semibold text-[#0c291e] lg:text-[19px]">{t}</span>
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
                  <h2 className="text-balance text-[30px] font-bold leading-[1.1] text-[#0c291e] sm:text-[38px] lg:text-[clamp(38px,2.7vw,52px)]">Patient photos are sensitive. We treat them that way.</h2>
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
                      <div className="mt-[10px] text-[17px] font-semibold text-[#0c291e]">{t}</div>
                      <div className="mt-[2px] text-[15.5px] leading-[23px] text-ink-2">{d}</div>
                    </div>
                  ))}
                </div>
              </div>
            </Bezel>
          </div>
        </section>

        <DoctorProfile />

        <section id="faq" className={cn("mx-auto max-w-[1840px] scroll-mt-[72px] px-[20px] sm:px-[28px] lg:px-[48px]", "grid gap-[28px] pb-[120px] pt-[72px] lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-[72px] lg:pb-[190px] lg:pt-[112px]")}>
          <div className="flex flex-col">
            <SectionHead title="Questions, answered." />
            <div data-hair="ask" className="mt-[24px] hidden min-h-[300px] flex-1 lg:block" />
          </div>
          <div className="divide-y divide-[#d3caa9] border-y border-[#d3caa9]">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-[20px] py-[16px] text-[17px] font-semibold text-[#0c291e] hover:text-accent lg:text-[19px] [&::-webkit-details-marker]:hidden">
                  {q}
                  <Plus className="size-[20px] shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden />
                </summary>
                <p className="max-w-[680px] pb-[22px] text-[16px] leading-[26px] text-ink-2">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="demo" data-hair="green" className="scroll-mt-[72px] pb-[72px] pt-[100px] text-white lg:pb-[112px] lg:pt-[170px]">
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
        <footer className="text-white">
        <div className="mx-auto max-w-[1840px] px-[20px] pb-[36px] pt-[72px] sm:px-[28px] lg:px-[48px] lg:pt-[112px]">
          <h2 className="max-w-[900px] text-balance text-[38px] font-bold leading-[1.04] tracking-[-0.042em] sm:text-[56px] lg:text-[clamp(60px,4.8vw,92px)]">Give every patient a clear picture.</h2>
          <div className="mt-[76px] flex flex-wrap gap-x-[64px] gap-y-[48px] pl-[12px] lg:pl-[34px]">
            <Link href="/register" data-hair="button" className={cn(cta, "bg-[#5df2a3] text-[#0b281c] hover:bg-[#86f7bb]")}>Create your clinic account</Link>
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
        </HairPage>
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
      <h2 className="text-balance text-[34px] font-bold leading-[1.06] tracking-[-0.038em] text-[#0c291e] sm:text-[44px] lg:text-[clamp(46px,3.7vw,72px)]">{title}</h2>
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
    <div data-hair="loop" className="relative mx-auto flex h-[620px] w-full max-w-[720px] items-center justify-center lg:h-[clamp(620px,46vw,740px)] lg:w-[92%]">
      {[["Dose taken", "left-[1%] top-[7%] lg:left-[2%] lg:top-[34%] lg:-translate-x-1/2"], ["Home photo sent", "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2"], ["Doctor reviews it", "right-[1%] top-[7%] lg:right-[2%] lg:top-[34%] lg:translate-x-1/2"]].map(([label, place]) => (
        <span key={label} data-label data-on="false" className={cn("group/label absolute z-10 flex items-center gap-[8px] whitespace-nowrap rounded-[12px] bg-[#164734] px-[12px] py-[9px] text-[13.5px] font-semibold text-white lg:px-[15px] lg:py-[11px] lg:text-[16px]", place)}>
          <i aria-hidden className="size-[13px] rounded-full shadow-[inset_0_0_0_2px_#fff] transition-colors duration-300 group-data-[on=true]/label:bg-[#5df2a3] group-data-[on=true]/label:shadow-none" />
          {label}
        </span>
      ))}
      <div className="w-[56%] max-w-[330px]">
      <div className={cn("rounded-[46px] bg-surface p-[10px]", raised)}>
        <Image
          src="/landing/app-home.webp"
          alt="Patient app home screen with a ring showing one of three doses taken today"
          width={780}
          height={1560}
          className="h-auto w-full rounded-[38px]"
        />
      </div>
      </div>
    </div>
  );
}
