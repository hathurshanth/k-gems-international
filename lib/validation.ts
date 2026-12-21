export const limits = {
  fullName: 120,
  email: 254,
  phone: 32,
  country: 80,
  gemstone: 160,
  budget: 80,
  message: 4000,
} as const;
export type Fields = Record<keyof typeof limits, string> & {
  consent: boolean;
  website: string;
};
export type Errors = Partial<Record<keyof Fields | "form", string>>;
export const initial: Fields = {
  fullName: "",
  email: "",
  phone: "",
  country: "",
  gemstone: "",
  budget: "",
  message: "",
  consent: false,
  website: "",
};
export function validate(input: Record<string, unknown>, serverTime?: number) {
  const errors: Errors = {};
  const fields = { ...initial, consent: input.consent === true };
  for (const [field, max] of Object.entries(limits)) {
    const k = field as keyof typeof limits;
    const raw = input[k];
    fields[k] = typeof raw === "string" ? raw.trim() : "";
    if (fields[k].length > max)
      errors[k] = "Use at most " + max + " characters.";
  }
  if (fields.fullName.length < 2) errors.fullName = "Enter your full name.";
  fields.email = fields.email.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(fields.email))
    errors.email = "Enter a valid email address.";
  if (
    !/^[+()\d][\d\s().-]{5,31}$/.test(fields.phone) ||
    fields.phone.replace(/\D/g, "").length < 6
  )
    errors.phone = "Enter a valid phone or WhatsApp number.";
  if (fields.country.length < 2) errors.country = "Enter your country.";
  if (fields.message.length < 10)
    errors.message = "Include at least 10 characters about your request.";
  if (!fields.consent) errors.consent = "Confirm that we may contact you.";
  if (
    serverTime !== undefined &&
    (typeof input.startedAt !== "number" ||
      !Number.isFinite(input.startedAt) ||
      serverTime - input.startedAt < 1200)
  )
    errors.form =
      "Please take a moment to review your enquiry before submitting.";
  return { fields, errors };
}
