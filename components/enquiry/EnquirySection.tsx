"use client";
import { useShowroom } from "@/lib/showroom-settings";
import EnquiryForm from "./EnquiryForm";
import { MessageCircle, Mail, Phone } from "lucide-react";
export default function EnquirySection({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const { waLink, telLink, mailLink, phoneLabel, email } = useShowroom();
  const H = standalone ? "h1" : "h2";
  return (
    <section className="enquiry" id="enquiry" aria-labelledby="enquiry-title">
      <div className="wrap spacious split">
        <div>
          <p className="eyebrow">Private Enquiries</p>
          <H id="enquiry-title">
            Tell Us What
            <br />
            <em>You’re Looking For.</em>
          </H>
          <p className="lead">
            Ask about a listed gemstone or describe the colour, size and budget
            you have in mind.
          </p>
          <div className="links">
            <a href={telLink}>
              <Phone />
              {phoneLabel}
            </a>
            <a
              href={waLink(
                "Hello K Gems International, I would like to make a private gemstone enquiry.",
              )}
            >
              <MessageCircle />
              WhatsApp
            </a>
            <a href={mailLink()}>
              <Mail />
              {email}
            </a>
          </div>
          <ol className="process">
            <li>We review your request personally.</li>
            <li>We share suitable options and any available documentation.</li>
            <li>We can arrange a private viewing in Colombo or Oddamavadi.</li>
          </ol>
        </div>
        <EnquiryForm />
      </div>
    </section>
  );
}
