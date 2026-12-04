"use client";

import Link from "next/link";
import {
  ArrowRight,
  Inbox,
  LockKeyhole,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  loadRecords,
  type AcademicRecord,
  type DeliveryRecord,
} from "../lib/secure-record";
import { getRequest } from "../lib/request-state";
import { deployment } from "../lib/deployment";
import { loadDemoAwareRecords } from "../lib/demo-data";

type RecipientNotification = {
  record: AcademicRecord;
  delivery: DeliveryRecord;
  reference: string;
};

function notificationReference(delivery: DeliveryRecord) {
  const request = getRequest(delivery.requestId);
  if (request?.institutionReference) return request.institutionReference;
  const year = new Date(delivery.createdAt).getFullYear();
  const suffix =
    Number.parseInt(delivery.authorizationId.slice(-4), 16) % 10000;
  return `CFU/TR/${year}/${String(suffix).padStart(4, "0")}`;
}

function localNotifications() {
  return (deployment.submissionPreview ? loadDemoAwareRecords(loadRecords()) : loadRecords())
    .flatMap((record) =>
      record.deliveries
        .filter(
          (delivery) =>
            delivery.relayStatus === "accepted" &&
            delivery.accessStatus !== "revoked" &&
            /^0x[0-9a-fA-F]{64}$/.test(delivery.authorizationId),
        )
        .map((delivery) => ({
          record,
          delivery,
          reference: notificationReference(delivery),
        })),
    )
    .sort(
      (a, b) =>
        new Date(b.delivery.createdAt).getTime() -
        new Date(a.delivery.createdAt).getTime(),
    );
}

export default function RecipientShell() {
  const [reference, setReference] = useState("");
  const [notifications, setNotifications] = useState<RecipientNotification[]>(
    [],
  );

  useEffect(() => {
    setNotifications(localNotifications());
  }, []);

  const latest = useMemo(() => notifications[0], [notifications]);

  return (
    <main className="recipient-shell">
      <header className="recipient-header">
        <Link className="brand-lockup" href="/">
          <span className="brand-symbol">
            <ShieldCheck size={18} aria-hidden="true" />
          </span>
          Transcripta
        </Link>
        <span className="recipient-chip">Receiving institution</span>
      </header>

      <section className="recipient-page" aria-labelledby="recipient-title">
        <div className="recipient-branding">
          <div className="recipient-university-mark" aria-hidden="true">
            C
          </div>
          <div>
            <span className="section-label">Office of the Registrar</span>
            <h1 id="recipient-title">Cedarfield University</h1>
          </div>
        </div>

        <div className="recipient-heading">
          <span className="section-label">Official transcript delivery</span>
          <h2>Secure documents from the institution.</h2>
          <p>
            Access, verify and download your official academic transcript.
          </p>
        </div>

        <section
          className="recipient-notification-card"
          aria-labelledby="inbox-title"
        >
          <div className="recipient-card-heading">
            <div>
              <span className="section-label">Transcript notifications</span>
              <h2 id="inbox-title">Registrar notifications</h2>
            </div>
            <Inbox size={20} aria-hidden="true" />
          </div>

          {latest ? (
            <article className="recipient-notification">
              <div className="recipient-notification-topline">
                <span className="recipient-notification-sender">
                  Cedarfield University · Office of the Registrar
                </span>
                <span className="recipient-test-badge">
                  Demonstration notification
                </span>
              </div>
              <h3>Official academic transcript available</h3>
              <dl className="recipient-notification-details">
                <div>
                  <dt>Intended recipient</dt>
                  <dd>{latest.delivery.recipientInstitution}</dd>
                </div>
                <div>
                  <dt>Transcript reference</dt>
                  <dd>{latest.reference}</dd>
                </div>
                <div>
                  <dt>Delivery status</dt>
                  <dd>{latest.delivery.seeded ? "Fictional example" : "Ready to verify"}</dd>
                </div>
              </dl>
              <Link
                className="button button-primary recipient-open-button"
                href={latest.delivery.seeded ? "/verify" : `/verify?reference=${encodeURIComponent(latest.delivery.authorizationId)}`}
              >
                {latest.delivery.seeded ? "Explore verification" : "View transcript"} <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <p className="recipient-privacy-note">
                <LockKeyhole size={14} aria-hidden="true" />
                {latest.delivery.seeded ? "This fictional notification has no live document or chain receipt." : "Transcript details will appear after verification."}
              </p>
            </article>
          ) : (
            <div className="recipient-empty-state">
              <Inbox size={20} aria-hidden="true" />
              <strong>No transcript notifications yet</strong>
              <p>
                When a transcript is ready, its notification will appear here.
              </p>
            </div>
          )}
        </section>

        <section
          className="recipient-lookup-card"
          aria-labelledby="lookup-title"
        >
          <div className="recipient-card-heading">
            <div>
              <span className="section-label">Already have a reference?</span>
              <h2 id="lookup-title">Open a secure delivery</h2>
            </div>
            <Search size={20} aria-hidden="true" />
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (reference.trim())
                window.location.assign(
                  `/verify?reference=${encodeURIComponent(reference.trim())}`,
                );
            }}
          >
            <label className="field-group" htmlFor="recipient-reference">
              <span className="form-label">Secure delivery reference</span>
              <input
                id="recipient-reference"
                className="form-input"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="Paste the secure delivery reference"
                autoComplete="off"
              />
            </label>
            <button
              className="button button-secondary"
              type="submit"
              disabled={!reference.trim()}
            >
              Continue to verification{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>
        </section>

        <p className="recipient-attribution">
          Powered by TapeOut <span aria-hidden="true">·</span> Built on X Layer
        </p>
        <p className="recipient-disclosure">
          {deployment.submissionPreview ? "Fictional product tour · real verification requires an authorized recipient." : "Demonstration mode · notification delivery is simulated locally."}
        </p>
      </section>
    </main>
  );
}
