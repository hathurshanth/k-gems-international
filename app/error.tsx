"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section role="alert" className="wrap spacious">
      <h1>We couldn’t load this page.</h1>
      <div className="actions">
        <button className="btn primary" onClick={reset}>
          Try again
        </button>
        <a className="btn" href="/">
          Home
        </a>
      </div>
    </section>
  );
}
