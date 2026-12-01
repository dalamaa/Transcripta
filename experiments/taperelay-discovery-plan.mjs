// Read-only TapeRelay discovery check plus the exact manual setup sequence.
// Discovery registration is wallet-signed and intentionally not automated.
const servers = (process.env.TAPERELAY_SERVERS ?? "relay1.taperelay.com,relay2.taperelay.com,relay3.taperelay.com")
  .split(",").map((value) => value.trim()).filter(Boolean);

async function main() {
  const info = await Promise.all(servers.map(async (server) => {
    const url = `https://${server}/v1/info`;
    try {
      const response = await fetch(url);
      const body = await response.json();
      return { server, url, httpStatus: response.status, accepted: response.ok, retention: body.retention ?? null, error: body.error ?? null };
    } catch (error) {
      return { server, url, accepted: false, error: error?.message ?? String(error) };
    }
  }));
  console.log(JSON.stringify({
    evidence: "read-only-relay-discovery-check",
    servers,
    info,
    manualSequence: [
      "1. In https://www.taperelay.com/console/ connect a wallet that holds an X Layer TapeOut circuit. This TapeRelay identity is separate from the academic approval LATCH processor; the LATCH circuit is not a prerequisite.",
      "2. Cheapest zero-cost path: select an existing X Layer circuit whose container is already opened and whose discovery file already lists official nodes. This requires the holder's wallet and a holder-signed authorization; there is no anonymous storage path.",
      "3. If the selected circuit is not opened or has no on-chain node discovery, the console requires the corresponding holder-signed setup transaction(s). Do not treat the 0.08 OKB estimate as avoidable unless this existing-container condition is met.",
      "4. On Keys, create a developer key with store/read scope (and delete only if needed), sign once, and download the .env file. The key starts with trk1_ and is shown only once.",
      "5. Put TAPERELAY_KEY, TAPERELAY_CIRCUIT, MY_FILE_SECRET and TAPERELAY_SERVERS in a local untracked .env; run Node with node --env-file=.env.",
      "6. Run taperelay:authenticated-upload, copy only the printed envelope hash into TAPERELAY_ENVELOPE, then run taperelay:retrieve from a separate process/client.",
      "7. Run taperelay:wrong-key; only commitment-mismatch counts as a successful wrong-key rejection.",
    ],
    costAndRetention: "The official guide says setup is about 0.08 OKB plus gas; exact wallet prompts are authoritative. Keep three operators and inspect each /v1/info retention response before relying on availability.",
    note: "No wallet signature, discovery write, developer key, upload, or paid transaction was attempted by this script.",
  }, null, 2));
}

main().catch((error) => { console.error(error?.stack ?? error); process.exitCode = 1; });
