"use client";

import { useState, useSyncExternalStore } from "react";
import type { Locale } from "@/lib/i18n";

type FormKind = "demo-request" | "business-inquiry";

const copy = {
  en: {
    sending: "Sending…",
    sent: "Thank you. Your request was sent. We will reply within one business day.",
    error: "The form could not be sent. Email info@fieldbrim.com and we will help.",
    submitDemo: "Request a demo",
    submitInquiry: "Send inquiry",
    name: "Your name",
    email: "Work email",
    company: "Company",
    role: "Your role",
    phone: "Phone (optional)",
    crewSize: "Approximate crew size (optional)",
    topic: "Topic",
    message: "What should we cover?",
    inquiryMessage: "How can we help?",
    honeypot: "Leave this field empty",
  },
  es: {
    sending: "Enviando…",
    sent: "Gracias. Su solicitud fue enviada. Responderemos en un día hábil.",
    error: "No se pudo enviar el formulario. Escriba a info@fieldbrim.com y le ayudaremos.",
    submitDemo: "Solicitar una demostración",
    submitInquiry: "Enviar consulta",
    name: "Su nombre",
    email: "Correo de trabajo",
    company: "Empresa",
    role: "Su puesto",
    phone: "Teléfono (opcional)",
    crewSize: "Tamaño aproximado de la cuadrilla (opcional)",
    topic: "Tema",
    message: "¿Qué debemos cubrir?",
    inquiryMessage: "¿Cómo podemos ayudar?",
    honeypot: "Deje este campo vacío",
  },
} as const;

export function LeadForm({ locale, kind }: { locale: Locale; kind: FormKind }) {
  const text = copy[locale];
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const ready = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const subject = kind === "demo-request" ? "FieldBrim demo request" : "FieldBrim business inquiry";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus("sending");
    try {
      const params = new URLSearchParams();
      for (const [key, value] of new FormData(form).entries()) {
        if (typeof value === "string") params.append(key, value);
      }
      const response = await fetch("/__forms.html", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      const body = await response.text();
      // A static host can echo the skeleton HTML with 200. That is not a stored submission.
      const accepted = response.ok && !body.includes('name="demo-request"') && !body.includes("FieldBrim forms");
      setStatus(accepted ? "sent" : "error");
      if (accepted) form.reset();
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <p className="note" role="status">
        {text.sent}
      </p>
    );
  }

  return (
    <form name={kind} method="POST" action="/__forms.html" className="space-y-4" onSubmit={onSubmit}>
      <input type="hidden" name="form-name" value={kind} />
      <input type="hidden" name="subject" value={subject} />
      <input type="hidden" name="locale" value={locale} />
      <p className="hidden" aria-hidden="true">
        <label>
          {text.honeypot}
          <input name="bot-field" tabIndex={-1} autoComplete="off" />
        </label>
      </p>
      <label className="block">
        <span className="label">{text.name}</span>
        <input className="input" name="name" autoComplete="name" required />
      </label>
      <label className="block">
        <span className="label">{text.email}</span>
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block">
        <span className="label">{text.company}</span>
        <input className="input" name="company" autoComplete="organization" required />
      </label>
      {kind === "demo-request" ? (
        <>
          <label className="block">
            <span className="label">{text.role}</span>
            <input className="input" name="role" autoComplete="organization-title" required />
          </label>
          <label className="block">
            <span className="label">{text.phone}</span>
            <input className="input" name="phone" type="tel" autoComplete="tel" />
          </label>
          <label className="block">
            <span className="label">{text.crewSize}</span>
            <input className="input" name="crewSize" />
          </label>
          <label className="block">
            <span className="label">{text.message}</span>
            <textarea className="input min-h-28" name="message" required />
          </label>
          <button className="btn" type="submit" disabled={!ready || status === "sending"}>
            {status === "sending" ? text.sending : text.submitDemo}
          </button>
        </>
      ) : (
        <>
          <label className="block">
            <span className="label">{text.topic}</span>
            <input className="input" name="topic" required />
          </label>
          <label className="block">
            <span className="label">{text.inquiryMessage}</span>
            <textarea className="input min-h-28" name="message" required />
          </label>
          <button className="btn" type="submit" disabled={!ready || status === "sending"}>
            {status === "sending" ? text.sending : text.submitInquiry}
          </button>
        </>
      )}
      {status === "error" ? (
        <p className="alert" role="alert">
          {text.error}
        </p>
      ) : null}
    </form>
  );
}
