"use client";
import { useShowroom } from "@/lib/showroom-settings";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { intents } from "@/data/commerce";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { useInventory } from "@/lib/inventory";
import {
  validate,
  initial,
  limits,
  type Fields,
  type Errors,
} from "@/lib/validation";
const configs = [
  ["fullName", "Full name", "text", "name"],
  ["email", "Email address", "email", "email"],
  ["phone", "Phone / WhatsApp", "tel", "tel"],
  ["country", "Country", "text", "country-name"],
] as const;
export default function EnquiryForm() {
  const { waLink } = useShowroom();
  const { rows, state, retry } = useInventory();
  const [fields, update] = useState(initial),
    [errors, report] = useState<Errors>({}),
    [busy, setBusy] = useState(false),
    [reference, finish] = useState("");
  const form = useRef<HTMLFormElement>(null),
    success = useRef<HTMLHeadingElement>(null),
    start = useRef(0);
  const [intent, setIntent] = useState<string>("General enquiry");
  const [invalidRef, setInvalidRef] = useState(false);
  const picked = useRef(false);
  useEffect(() => {
    start.current = Date.now();
    const fill = (e: Event) => {
      const text = (e as CustomEvent<{ message?: string }>).detail?.message;
      if (!text) return;
      finish("");
      report({});
      setIntent("Showroom appointment");
      update((f) => ({ ...f, message: text }));
      requestAnimationFrame(() =>
        form.current?.querySelector("textarea")?.focus({ preventScroll: true }),
      );
    };
    window.addEventListener("kgi:enquiry-prefill", fill);
    return () => window.removeEventListener("kgi:enquiry-prefill", fill);
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (picked.current || state !== "ready") return;
    const ref = params.get("stone")?.trim().toUpperCase(),
      message = params.get("message");
    const requested = params.get("intent");
    const kind = intents.find((i) => i === requested) || "General enquiry";
    const gem = rows.find(
      (g) =>
        (g.status !== "Sold" || kind === "Similar items") &&
        g.reference.toUpperCase() === ref,
    );
    picked.current = true;
    queueMicrotask(() => {
      setIntent(kind);
      setInvalidRef(Boolean(ref && !gem));
      update((v) => ({
        ...v,
        gemstone: v.gemstone || gem?.reference || "",
        message:
          v.message ||
          message?.slice(0, 4000) ||
          (gem
            ? "I would like to enquire about " +
              gem.name +
              " (" +
              gem.reference +
              ")."
            : ""),
      }));
    });
  }, [state, rows]);
  useEffect(() => {
    if (reference) success.current?.focus();
  }, [reference]);
  useEffect(() => {
    if (
      state !== "ready" ||
      !fields.gemstone ||
      rows.some((g) => g.reference === fields.gemstone)
    )
      return;
    const removed = fields.gemstone;
    queueMicrotask(() => {
      setInvalidRef(true);
      update((v) => (v.gemstone === removed ? { ...v, gemstone: "" } : v));
    });
  }, [fields.gemstone, rows, state]);
  function set<K extends keyof Fields>(key: K, val: Fields[K]) {
    if (key === "gemstone") {
      picked.current = true;
      setInvalidRef(false);
    }
    update((old) => ({ ...old, [key]: val }));
    report((old) => ({ ...old, [key]: undefined, form: undefined }));
  }
  function fail(err: Errors) {
    report(err);
    const bad = ([...Object.keys(limits), "consent"] as (keyof Fields)[]).find(
      (k) => err[k],
    );
    requestAnimationFrame(() =>
      form.current
        ?.querySelector<HTMLElement>(
          bad ? '[name="' + bad + '"]' : '[role="alert"]',
        )
        ?.focus(),
    );
  }
  const submitting = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || submitting.current) return;
    const { errors: issues } = validate(fields);
    if (Object.keys(issues).length) {
      fail(issues);
      return;
    }
    submitting.current = true;
    setBusy(true);
    report({});
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        signal: AbortSignal.timeout(30000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, intent, startedAt: start.current }),
      });
      const data = await res.json();
      if (res.ok && data.reference) {
        finish(data.reference);
        update(initial);
      } else
        fail(
          data.fieldErrors ?? {
            form:
              data.message ||
              "Your enquiry couldn’t be saved. Please try again.",
          },
        );
    } catch {
      fail({
        form: "Couldn’t reach K Gems. Please try again or contact us directly.",
      });
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const described = (key: keyof Fields) => ({
    "aria-invalid": !!errors[key],
    "aria-describedby": errors[key] ? key + "-error" : undefined,
  });
  const error = (key: keyof Fields) =>
    errors[key] && (
      <span className="field-error" id={key + "-error"}>
        {errors[key]}
      </span>
    );
  if (reference)
    return (
      <section role="status" className="confirmation">
        <CheckCircle2 />
        <h3 tabIndex={-1} ref={success}>
          Enquiry received
        </h3>
        <p>Keep your reference for follow-up.</p>
        <p className="mono">{reference}</p>
        <a
          className="btn primary"
          href={waLink(
            "Hello K Gems International, I am following up on enquiry " +
              reference +
              ".",
          )}
        >
          <MessageCircle size={17} />
          Follow up on WhatsApp
        </a>
        <button
          className="text-link"
          type="button"
          onClick={() => {
            finish("");
            start.current = Date.now();
          }}
        >
          Send another enquiry
        </button>
      </section>
    );
  return (
    <form
      className="fields"
      ref={form}
      onSubmit={submit}
      noValidate
      aria-busy={busy}
    >
      <input
        type="text"
        hidden
        aria-hidden="true"
        name="website"
        autoComplete="off"
        tabIndex={-1}
        value={fields.website}
        onChange={(e) => set("website", e.target.value)}
      />
      {configs.map(([key, label, type, auto]) => (
        <label key={key}>
          {label} *
          <input
            name={key}
            type={type}
            autoComplete={auto}
            maxLength={limits[key]}
            required
            value={fields[key]}
            onChange={(e) => set(key, e.target.value)}
            {...described(key)}
          />
          {error(key)}
        </label>
      ))}
      <label className="wide">
        Product of interest
        <select
          name="gemstone"
          onChange={(e) => set("gemstone", e.target.value)}
          value={fields.gemstone}
          {...described("gemstone")}
        >
          <option value="">General enquiry</option>
          {rows
            .filter((g) => g.status !== "Sold" || intent === "Similar items")
            .map((g) => (
              <option value={g.reference} key={g.reference}>
                {g.name} — {g.reference}
                {g.demo ? " (demo)" : ""}
              </option>
            ))}
        </select>
        {error("gemstone")}
      </label>
      <label className="wide">
        Enquiry type
        <select value={intent} onChange={(e) => setIntent(e.target.value)}>
          {intents.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {invalidRef && (
        <p className="wide notice" role="status">
          The requested reference is unavailable. You can include it in your
          message.
        </p>
      )}
      {state === "error" && (
        <p className="wide notice" role="alert">
          Couldn’t refresh the collection.{" "}
          <button type="button" onClick={retry}>
            Try again
          </button>
        </p>
      )}
      <label className="wide">
        Budget range (optional)
        <input
          name="budget"
          value={fields.budget}
          maxLength={80}
          onChange={(e) => set("budget", e.target.value)}
          {...described("budget")}
        />
        {error("budget")}
      </label>
      <label className="wide">
        Message *
        <textarea
          id="message"
          rows={4}
          required
          name="message"
          maxLength={4000}
          placeholder="Tell us about the gemstone or viewing you have in mind."
          value={fields.message}
          onChange={(e) => set("message", e.target.value)}
          {...described("message")}
        />
        {error("message")}
      </label>
      <div className="wide">
        <label className="check">
          <input
            name="consent"
            type="checkbox"
            checked={fields.consent}
            required
            onChange={(e) => set("consent", e.target.checked)}
            {...described("consent")}
          />
          <span>
            I agree that K Gems International may contact me about this enquiry.{" "}
            <a href="/privacy" target="_blank" rel="noreferrer">
              Privacy Policy
            </a>
          </span>
        </label>
        {error("consent")}
      </div>
      {errors.form && (
        <p tabIndex={-1} role="alert" className="wide field-error">
          {errors.form}
        </p>
      )}
      <button type="submit" className="btn primary wide" disabled={busy}>
        {busy ? "Sending…" : "Send Enquiry"}
      </button>
    </form>
  );
}
