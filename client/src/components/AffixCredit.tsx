import { AFFIX_DEVELOPER_URL, AFFIX_TRANSPARENT_LOGO_URL } from "@/lib/externalLinks";
import "./AffixCredit.css";

/** Site-wide developer credit displayed after every application route. */
export default function AffixCredit() {
  return (
    <footer
      aria-label="Website developer credit"
      style={{
        width: "100%",
        background: "#070b12",
        borderTop: "1px solid rgba(255,255,255,.08)",
        padding: "13px 16px",
        display: "flex",
        justifyContent: "center",
        position: "relative",
        zIndex: 20,
      }}
    >
      <a
        className="affix-credit-link"
        href={AFFIX_DEVELOPER_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Developed by Affix World Developers — opens in a new tab"
      >
        <span>Developed by</span>
        <span className="affix-credit-logo-wrap" aria-hidden="true">
          <img
            className="affix-credit-logo"
            src={AFFIX_TRANSPARENT_LOGO_URL}
            alt=""
            width={70}
            height={26}
            loading="lazy"
          />
          <span className="affix-credit-cursor">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 3.5 19 14l-6.1 1.1 3.4 5.2-2.7 1.7-3.3-5.2L6.7 22 5 3.5Z" />
            </svg>
          </span>
        </span>
      </a>
    </footer>
  );
}
