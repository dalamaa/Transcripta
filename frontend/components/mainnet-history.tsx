"use client";

import { ExternalLink } from "lucide-react";
import { EXPLORER_TX_BASE, mainnetAudit, MAINNET_CREDENTIAL, MAINNET_VAULT } from "../lib/mainnet-audit";

const short = (value: string) => `${value.slice(0, 10)}…${value.slice(-6)}`;

export default function MainnetHistory({ onCorrectionExplored }: { onCorrectionExplored?: () => void }) {
  return <div className="mainnet-history">
    <div className="audit-intro">
      <strong>Actual X Layer mainnet history</strong>
      <p>This is a different fictional record from Selene&apos;s browser demonstration. The December 1 role approvals belong to an earlier vault. The refined product starts with a record already approved through the university&apos;s own process.</p>
      <div><span>December 1, 2026</span><span>13 decoded events</span><span>1 correction and reapproval</span></div>
      <p className="audit-explorer-note">These events were checked against X Layer RPC receipts. OKLink may still report a confirmed transaction as unavailable in its explorer.</p>
    </div>
    <ol className="audit-timeline">
      {mainnetAudit.map((item, index) => <li key={`${item.tx}-${item.event}-${index}`}>
        <span className="audit-point" />
        <details onToggle={(event) => { if (item.event === "CredentialCorrected" && event.currentTarget.open) onCorrectionExplored?.(); }}>
          <summary>
            <span className="audit-time">{new Date(item.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "UTC" })} UTC</span>
            <span className="audit-summary"><strong>{item.title}</strong><small>{item.summary}</small><span className="audit-meta">{item.authority}{item.version ? ` · Record version ${item.version}` : ""}</span></span>
            <span className="audit-expand">Details</span>
          </summary>
          <div className="audit-detail">
            <div className="audit-facts">
              <div><span>Responsible actor and authority</span><strong>{item.authority}</strong><code>{item.actor}</code></div>
              {item.version && <div><span>Record version</span><strong>{item.version}</strong></div>}
              {item.before && <div><span>Previous commitment</span><code>{item.before}</code></div>}
              {item.after && <div><span>Updated commitment</span><code>{item.after}</code></div>}
              <div><span>Transaction hash · X Layer mainnet (196)</span><code>{item.tx}</code></div>
            </div>
            <div className="audit-event"><span>Recorded on-chain · {item.event}</span><dl>{Object.entries(item.params).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></div>
            {item.derived && <p><strong>Reconstructed from evidence:</strong> {item.derived}</p>}
            {item.offChain && <p><strong>Off-chain boundary:</strong> {item.offChain}</p>}
            <a href={`${EXPLORER_TX_BASE}${item.tx}`} target="_blank" rel="noreferrer">Open OKLink lookup <ExternalLink size={14} /></a>
          </div>
        </details>
      </li>)}
    </ol>
    <p className="audit-footer">Vault {short(MAINNET_VAULT)} · Credential {short(MAINNET_CREDENTIAL)} · No correction reason or supporting evidence commitment was emitted on mainnet. Earlier proof-of-concept wallets were provisioned for institutional roles; no staff names were recorded. Planned production signing maps authenticated institutional users to authorized roles behind the scenes, without requiring staff to manage wallets. Universities retain authority over academic records.</p>
  </div>;
}
