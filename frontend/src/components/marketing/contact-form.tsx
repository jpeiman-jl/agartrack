"use client";

import { useState, type FormEvent } from "react";

type SubmissionStatus = {
  kind: "success" | "error";
  message: string;
} | null;

export function ContactForm() {
  const [isSending, setIsSending] = useState(false);
  const [status, setStatus] = useState<SubmissionStatus>(null);

  async function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending) return;

    setIsSending(true);
    setStatus(null);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

    try {
      const response = await fetch(`${apiBase}/api/v1/public/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          message: formData.get("message"),
          website: formData.get("website")
        })
      });

      if (response.status === 429) {
        setStatus({ kind: "error", message: "Too many submissions. Please wait a moment before trying again." });
        return;
      }
      if (response.status === 422) {
        setStatus({ kind: "error", message: "Please check your name, email, and message, then try again." });
        return;
      }
      if (!response.ok) {
        console.error(`Contact request failed with HTTP ${response.status}`);
        setStatus({ kind: "error", message: "We could not send your message right now. Please try again later." });
        return;
      }

      form.reset();
      setStatus({ kind: "success", message: "Thanks for reaching out. Your message has been received." });
    } catch (error) {
      console.error("Contact request could not reach the API", error);
      setStatus({ kind: "error", message: "The contact service is temporarily unreachable. Please try again later." });
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form className="about-contact-form" onSubmit={submitContact}>
      <div className="about-contact-field">
        <label htmlFor="contact-name">Name</label>
        <input autoComplete="name" id="contact-name" maxLength={120} minLength={1} name="name" required />
      </div>
      <div className="about-contact-field">
        <label htmlFor="contact-email">Email</label>
        <input autoComplete="email" id="contact-email" maxLength={254} name="email" required type="email" />
      </div>
      <div className="about-contact-field">
        <label htmlFor="contact-message">Message</label>
        <textarea id="contact-message" maxLength={5000} minLength={1} name="message" required rows={5} />
      </div>
      <div aria-hidden="true" className="about-contact-honeypot">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input autoComplete="off" id="contact-website" name="website" tabIndex={-1} />
      </div>
      <button className="about-contact-submit marketing-button" disabled={isSending} type="submit">
        {isSending ? "Sending…" : "Send message"} <span aria-hidden="true">↗</span>
      </button>
      <p className="about-contact-privacy">Your message is used only to respond to this inquiry. Do not include financial or sensitive personal information.</p>
      {status && (
        <p aria-live="polite" className={`about-contact-status is-${status.kind}`} role={status.kind === "error" ? "alert" : "status"}>
          {status.message}
        </p>
      )}
    </form>
  );
}
