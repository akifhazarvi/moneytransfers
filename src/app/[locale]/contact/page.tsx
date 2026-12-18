import Container from "@/components/Container";
import PolicyLinks from "@/components/PolicyLinks";
import Link from "@/components/EligibleLink";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { seoDescription } from "@/lib/seo-title";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "contact" });
  return {
    title: t("metaTitle"),
    description: seoDescription(t("metaDescription")),
    alternates: getAlternates("contact", locale),
    openGraph: {
      title: t("metaTitle"),
      description: t("metaDescription"),
      url: "https://sendmoneycompare.com/contact",
      images: DEFAULT_OG_IMAGES,
    },
  };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "contact" });
  return (
    <>
      <section className="bg-[var(--color-surface)] pt-10 pb-8 border-b border-[var(--color-outline)]">
        <Container>
          <div className="max-w-3xl mx-auto">
            <h1 className="text-h2 md:text-h1 font-normal text-[var(--color-on-surface)] leading-tight tracking-[-0.5px]">
              {t("heading")}
            </h1>
            <p className="text-md md:text-base text-[var(--color-on-surface-variant)] mt-3 leading-relaxed">
              {t("subheading")}
            </p>
          </div>
        </Container>
      </section>

      <section className="py-12">
        <Container>
          <div className="max-w-3xl mx-auto space-y-10">

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-[var(--color-surface-dim)] rounded-xl p-5">
                <h2 className="text-sm font-medium text-[var(--color-on-surface)] mb-1">{t("generalInquiries")}</h2>
                <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">{t("generalInquiriesDesc")}</p>
              </div>
              <div className="bg-[var(--color-surface-dim)] rounded-xl p-5">
                <h2 className="text-sm font-medium text-[var(--color-on-surface)] mb-1">{t("dataCorrections")}</h2>
                <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">{t("dataCorrectionsDesc")}</p>
              </div>
              <div className="bg-[var(--color-surface-dim)] rounded-xl p-5">
                <h2 className="text-sm font-medium text-[var(--color-on-surface)] mb-1">{t("partnershipInquiries")}</h2>
                <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">{t("partnershipInquiriesDesc")}</p>
              </div>
              <div className="bg-[var(--color-surface-dim)] rounded-xl p-5">
                <h2 className="text-sm font-medium text-[var(--color-on-surface)] mb-1">{t("pressMedia")}</h2>
                <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">{t("pressMediaDesc")}</p>
              </div>
            </div>

            <div className="bg-[var(--color-surface-dim)] rounded-xl p-6">
              <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
                For all inquiries, contact us at{" "}
                <span className="font-medium text-[var(--color-on-surface)]">
                  info@sendmoneycompare.com
                </span>
                .
              </p>
            </div>

            <div>
              <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-4">
                SendMoneyCompare
              </h2>
              {/* Round-2 SEO brief §2.5: no registered legal entity, so name the operator. */}
              <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed mb-3">
                Operated by{" "}
                <Link href="/about/ahsan-mukhtar" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">Ahsan Mukhtar</Link>,
                Founder &amp; CEO. SendMoneyCompare is not a registered company.
              </p>
              <address className="not-italic text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
                370 W 12th Ave<br />
                Denver, CO 80204<br />
                United States
              </address>
              <a
                href="https://www.google.com/maps/search/?api=1&query=370+W+12th+Ave+Denver+CO+80204"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-2 text-sm text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2"
              >
                View address on Google Maps
              </a>
              <p className="mt-3 text-sm text-[var(--color-on-surface-variant)]">
                <a href="tel:+447393367304" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">
                  +44 7393 367304
                </a>
              </p>
            </div>

            <div>
              <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-4">
                {t("responseTimesHeading")}
              </h2>
              <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
                We aim to respond to all inquiries within 1–2 business days.
                Data correction reports are prioritised and typically addressed
                within 24 hours.
              </p>
            </div>

            <div>
              <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-4">
                {t("importantNoteHeading")}
              </h2>
              <div className="bg-[var(--color-surface-dim)] rounded-xl p-6">
                <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
                  <strong className="text-[var(--color-on-surface)]">
                    SendMoneyCompare is a comparison platform, not a money
                    transfer provider.
                  </strong>{" "}
                  We do not process transfers, hold funds, or have access to
                  your accounts with any provider. If you need help with a
                  specific transfer, please contact your provider directly. You
                  can find contact details on each{" "}
                  <Link
                    href="/companies"
                    className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2"
                  >
                    provider&apos;s review page
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>
          <PolicyLinks current="/contact" />
        </Container>
      </section>
    </>
  );
}
