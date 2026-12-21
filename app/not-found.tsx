export default function NotFound() {
  return (
    <section className="wrap spacious">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p className="lead">
        The page or gemstone you’re looking for is no longer here.
      </p>
      <div className="actions">
        <a className="btn primary" href="/collection">
          Explore Collection
        </a>
        <a className="btn" href="/">
          Home
        </a>
      </div>
    </section>
  );
}
