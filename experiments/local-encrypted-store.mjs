import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";

const port = Number(process.env.RELAY_PORT ?? 18741);
const host = process.env.RELAY_HOST ?? "127.0.0.1";
const directory = process.env.RELAY_STORAGE_DIR ?? join(process.cwd(), `.local-relay-${port}`);
await mkdir(directory, { recursive: true });

function referenceFromPath(pathname) {
  const match = pathname.match(/^\/objects\/([a-zA-Z0-9_-]{1,160})(?:\/tamper)?$/);
  return match?.[1] ?? "";
}

async function body(request) {
  let value = "";
  for await (const chunk of request) value += chunk;
  return value ? JSON.parse(value) : {};
}

function send(response, status, value) {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url ?? "/", `http://127.0.0.1:${port}`).pathname;
    if (request.method === "POST" && pathname === "/objects") {
      const value = await body(request);
      const reference = String(value.reference ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 160);
      if (!reference || !value.payload) return send(response, 400, { error: "reference and encrypted payload are required" });
      const file = join(directory, `${reference}.json`);
      try { await readFile(file); return send(response, 409, { error: "object already exists" }); } catch {}
      await writeFile(file, JSON.stringify(value.payload), "utf8");
      return send(response, 201, { accepted: true, reference, storage: "independent-local-node", encryptedOnly: true });
    }
    if (request.method === "GET" && pathname.startsWith("/objects/")) {
      const reference = referenceFromPath(pathname);
      if (!reference) return send(response, 400, { error: "invalid reference" });
      const payload = JSON.parse(await readFile(join(directory, `${reference}.json`), "utf8"));
      return send(response, 200, { payload, reference, storage: "independent-local-node", encryptedOnly: true });
    }
    if (request.method === "PUT" && pathname.startsWith("/objects/")) {
      const reference = referenceFromPath(pathname);
      const value = await body(request);
      if (!reference || !value.payload) return send(response, 400, { error: "reference and encrypted payload are required" });
      await writeFile(join(directory, `${reference}.json`), JSON.stringify(value.payload), "utf8");
      return send(response, 200, { restored: true, reference });
    }
    if (request.method === "POST" && pathname.endsWith("/tamper")) {
      const reference = referenceFromPath(pathname);
      const file = join(directory, `${reference}.json`);
      const payload = JSON.parse(await readFile(file, "utf8"));
      payload.documentHash = `0x${"00".repeat(32)}`;
      await writeFile(file, JSON.stringify(payload), "utf8");
      return send(response, 200, { tampered: true, reference });
    }
    return send(response, 404, { error: "not found" });
  } catch (error) {
    return send(response, 404, { error: error instanceof Error ? error.message : String(error) });
  }
});

server.listen(port, host, () => console.log(JSON.stringify({ host, port, directory, storage: "independent-local-node", encryptedOnly: true })));
