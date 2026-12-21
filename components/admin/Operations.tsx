"use client";
import { useState, useEffect, type FormEvent } from "react";
import { request, json } from "./client";
import { defaultShowroom, enquiryStatuses } from "@/data/showroom";
type Staff = { id: string; role: string; enabled: boolean };
type Message = {
  id: string;
  reference: string;
  receivedAt: string;
  status: string;
  intent?: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  message: string;
  budget: string;
  gemstone?: string;
  productUrl?: string;
  stoneName?: string;
  productId?: string;
};
type Log = {
  id: string;
  user: string;
  at: string;
  action: string;
  subject?: string;
};
export type Operation =
  "categories" | "settings" | "enquiries" | "users" | "activity";
export default function Operations({ section }: { section: Operation }) {
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [version, refresh] = useState(0);
  const [cats, categoryText] = useState(""),
    [settings, setSettings] = useState(defaultShowroom),
    [staff, setStaff] = useState<Staff[]>([]),
    [logs, setLogs] = useState<Log[]>([]),
    [rows, setRows] = useState<Message[]>([]),
    [cursor, setCursor] = useState(""),
    [person, setPerson] = useState<Staff>({
      id: "",
      role: "Inventory",
      enabled: true,
    }),
    [password, setPassword] = useState("");
  const url = "/api/admin/" + section;
  useEffect(() => {
    const c = new AbortController();
    async function read() {
      try {
        if (section === "settings")
          setSettings(await request(url, { signal: c.signal }));
        else if (section === "categories")
          categoryText(
            (await request<string[]>(url, { signal: c.signal })).join("\n"),
          );
        else if (section === "users")
          setStaff(await request(url, { signal: c.signal }));
        else if (section === "activity")
          setLogs(await request(url, { signal: c.signal }));
        else {
          const { items, cursor } = await request<{
            items: Message[];
            cursor?: string;
          }>(url, { signal: c.signal });
          setRows(items);
          setCursor(cursor || "");
        }
      } catch (e) {
        if (!c.signal.aborted)
          setError(e instanceof Error ? e.message : "Unable to load.");
      } finally {
        if (!c.signal.aborted) setBusy(false);
      }
    }
    void read();
    return () => c.abort();
  }, [section, url, version]);
  async function change(method: string, body: unknown) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(url, json(method, body));
      setNotice("Changes saved.");
      refresh((n) => n + 1);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (section === "settings") await change("PUT", settings);
    else if (section === "categories")
      await change("PUT", {
        categories: cats
          .split("\n")
          .map((v) => v.trim())
          .filter(Boolean),
      });
    else if (await change("POST", { ...person, password })) {
      setPassword("");
      setPerson({ id: "", role: "Inventory", enabled: true });
    }
  }
  async function more() {
    setBusy(true);
    try {
      const data = await request<{ items: Message[]; cursor?: string }>(
        url + "?cursor=" + encodeURIComponent(cursor),
      );
      setRows((r) => [...r, ...data.items]);
      setCursor(data.cursor || "");
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="wrap portal operation">
      <h1>
        {
          {
            enquiries: "Customer enquiries",
            activity: "Activity history",
            users: "Staff accounts",
            settings: "Website settings",
            categories: "Product categories",
          }[section]
        }
      </h1>
      {busy && <p role="status">Loading…</p>}
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            onClick={() => {
              setError("");
              refresh((n) => n + 1);
            }}
          >
            Retry
          </button>
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {section === "enquiries" ? (
        <>
          {!busy && !rows.length && <p>No customer enquiries have arrived.</p>}
          {rows.map((m) => (
            <article key={m.id} className="operation-row">
              <h2>{m.fullName}</h2>
              <p>
                {m.reference} · {m.receivedAt.slice(0, 10)} ·{" "}
                {m.intent || "General enquiry"}
              </p>
              <p>
                <a href={"mailto:" + m.email}>{m.email}</a> · {m.phone} ·{" "}
                {m.country}
              </p>
              <p className="message-copy">{m.message}</p>
              {m.stoneName && (
                <p>
                  {m.productUrl ? (
                    <a href={m.productUrl}>{m.stoneName}</a>
                  ) : (
                    m.stoneName
                  )}{" "}
                  · {m.gemstone}
                </p>
              )}
              {m.budget && <p>Budget {m.budget}</p>}
              <label>
                Status
                <select
                  value={m.status}
                  disabled={busy}
                  onChange={(e) =>
                    void change("PATCH", { id: m.id, status: e.target.value })
                  }
                >
                  {enquiryStatuses.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </article>
          ))}
          {cursor && (
            <button disabled={busy} onClick={more}>
              Load more enquiries
            </button>
          )}
        </>
      ) : section === "activity" ? (
        <>
          {!busy && !logs.length && <p>No recorded activity.</p>}
          <ul className="log-list">
            {logs.map((l) => (
              <li key={l.id}>
                <time>{new Date(l.at).toLocaleString()}</time> · {l.user} ·{" "}
                {l.action} {l.subject || ""}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <form className="fields" onSubmit={save}>
          {section === "categories" ? (
            <label>
              Category names, one per line
              <textarea
                rows={10}
                value={cats}
                onChange={(e) => categoryText(e.target.value)}
              />
            </label>
          ) : section === "settings" ? (
            Object.entries({
              phone: "Telephone with country code",
              phoneLabel: "Telephone display text",
              email: "Contact email",
              whatsapp: "WhatsApp number with country code",
              viewing: "Private viewing information",
            }).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  required
                  value={settings[k as keyof typeof settings]}
                  onChange={(e) =>
                    setSettings({ ...settings, [k]: e.target.value })
                  }
                />
              </label>
            ))
          ) : (
            <>
              <ul className="log-list">
                {staff.map((u) => (
                  <li key={u.id}>
                    {u.id} · {u.role} · {u.enabled ? "Active" : "Disabled"}{" "}
                    {u.id !== "owner" && (
                      <button
                        type="button"
                        onClick={() => {
                          setPerson(u);
                          setPassword("");
                        }}
                      >
                        Edit account
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <label>
                Staff username
                <input
                  required
                  value={person.id}
                  onChange={(e) => setPerson({ ...person, id: e.target.value })}
                />
              </label>
              <label>
                Role
                <select
                  value={person.role}
                  onChange={(e) =>
                    setPerson({ ...person, role: e.target.value })
                  }
                >
                  <option>Inventory</option>
                  <option>Enquiries</option>
                </select>
              </label>
              <label>
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  minLength={12}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={person.enabled}
                  onChange={(e) =>
                    setPerson({ ...person, enabled: e.target.checked })
                  }
                />{" "}
                Allow sign-in
              </label>
            </>
          )}
          <button disabled={busy} className="btn primary">
            Save changes
          </button>
        </form>
      )}
    </section>
  );
}
