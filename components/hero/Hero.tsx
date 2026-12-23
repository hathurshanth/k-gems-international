import Universe from "./UniverseView";
import "./universe.css";

export default function Hero() {
  return (
    <section id="home" className="universe-hero" aria-labelledby="hero-heading">
      <div className="universe-layout wrap">
        <div className="universe-copy">
          <p className="eyebrow">K GEMS INTERNATIONAL</p>
          <h1 id="hero-heading">
            The Gemstone
            <br />
            <em>Universe</em>
          </h1>
          <p className="universe-subheading">Discover the Extraordinary.</p>
          <p className="universe-description">
            Explore 25 remarkable gemstones through an immersive
            journey of colour, brilliance and natural beauty.
          </p>
          <div className="universe-actions">
            <a className="btn primary" href="#gemstone-index">
              Explore All 25 Gemstones
            </a>
            <a className="story-link" href="/collection">
              View Our Collection
            </a>
          </div>
        </div>
        <Universe />
      </div>
    </section>
  );
}
