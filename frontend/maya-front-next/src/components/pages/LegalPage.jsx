export default function LegalPage({ title, sections, dir = "ltr" }) {
  const [mainTitle, ...subtitleLines] = title.split("\n");
  const subtitle = subtitleLines.join(" ");

  return (
    <>
      <style>{`
        .lg {
          font-family: var(--font-cormorant), Georgia, "Times New Roman", serif;
          background: #000;
          color: rgba(248, 244, 236, 0.85);
          padding: 0 24px 72px;
        }
        .lg-wrap {
          max-width: 640px;
          margin: 0 auto;
        }
        .lg-title {
          font-size: clamp(14.4px, 3.89vw, 27.36px);
          font-weight: 300;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: rgba(248, 244, 236, 0.78);
          text-align: center;
          margin: 0;
          white-space: pre-line;
          line-height: 1.1;
        }
        .lg-subtitle {
          font-size: clamp(11px, 2.2vw, 13px);
          font-weight: 400;
          letter-spacing: 0.42em;
          text-transform: uppercase;
          color: rgba(248, 244, 236, 0.78);
          text-align: center;
          margin: 28px 0 21.33px;
        }
        .lg-section {
          margin-bottom: 40px;
        }
        /* Espace avant le footer = 72px (référence /residence) : on annule
           les marges basses du dernier bloc pour que seul le padding compte. */
        .lg-section:last-child,
        .lg-section:last-child > :last-child {
          margin-bottom: 0;
        }
        .lg-h3 {
          font-size: clamp(14.4px, 3.89vw, 27.36px); /* = titres de page */
          font-style: italic;
          font-weight: 600;
          color: rgba(248, 244, 236, 0.78);
          letter-spacing: 0.03em;
          margin: 0 0 14px;
        }
        .lg-h4 {
          font-size: clamp(13px, 2.8vw, 15px);
          font-style: italic;
          font-weight: 600;
          color: rgba(248, 244, 236, 0.78);
          margin: 18px 0 8px;
        }
        .lg-p {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          margin: 0 0 12px;
          color: rgba(248, 244, 236, 0.78);
        }
        .lg-ul {
          margin: 0 0 12px;
          padding-left: 22px;
        }
        .lg-li {
          font-style: italic;
          font-weight: 400;
          font-size: clamp(14px, 3.2vw, 18px);
          line-height: 2;
          color: rgba(248, 244, 236, 0.78);
        }
        .lg-a {
          color: rgba(248, 244, 236, 0.78);
          text-decoration: none;
        }
        .lg-a:hover {
          text-decoration: underline;
        }

        /* ===== Réduction 1/16 des caractères chinois ===== */
        :lang(zh) .lg-title {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .lg-subtitle {
          font-size: clamp(10.31px, 2.06vw, 12.19px);
        }
        :lang(zh) .lg-h3 {
          font-size: clamp(13.5px, 3.65vw, 25.65px);
        }
        :lang(zh) .lg-h4 {
          font-size: clamp(12.19px, 2.63vw, 14.06px);
        }
        :lang(zh) .lg-p,
        :lang(zh) .lg-li {
          font-size: clamp(13.13px, 3vw, 16.88px);
        }

        /* ===== Réduction 1/16 puis 1/18 supplémentaire des caractères coréens et japonais ===== */
        :lang(ko) .lg-title, :lang(ja) .lg-title {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .lg-subtitle, :lang(ja) .lg-subtitle {
          font-size: clamp(9.74px, 1.95vw, 11.51px);
        }
        :lang(ko) .lg-h3, :lang(ja) .lg-h3 {
          font-size: clamp(12.75px, 3.45vw, 24.23px);
        }
        :lang(ko) .lg-h4, :lang(ja) .lg-h4 {
          font-size: clamp(11.51px, 2.48vw, 13.28px);
        }
        :lang(ko) .lg-p, :lang(ja) .lg-p,
        :lang(ko) .lg-li, :lang(ja) .lg-li {
          font-size: clamp(12.4px, 2.83vw, 15.94px);
        }
      `}</style>

      <section className="lg" dir={dir}>
        <div className="lg-wrap">
          <h1 className="lg-title" style={subtitle ? undefined : { marginBottom: "49.33px" }}>{mainTitle}</h1>
          {subtitle && <p className="lg-subtitle">{subtitle}</p>}

          {sections.map((section, si) => (
            <div className="lg-section" key={si}>
              {section.h3 && <h2 className="lg-h3">{section.h3}</h2>}
              {section.blocks.map((block, bi) => {
                if (block.h4) {
                  return <h3 className="lg-h4" key={bi}>{block.h4}</h3>;
                }
                if (block.list) {
                  return (
                    <ul className="lg-ul" key={bi}>
                      {block.list.map((item, ii) => (
                        <li className="lg-li" key={ii}>{item}</li>
                      ))}
                    </ul>
                  );
                }
                return <p className="lg-p" key={bi}>{block.p}</p>;
              })}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
