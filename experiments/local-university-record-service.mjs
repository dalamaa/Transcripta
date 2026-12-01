import http from "node:http";

const port = Number(process.env.VERIFIGATE_UNIVERSITY_PORT ?? 3010);
let available = true;

const response = (request, serverResponse, status, payload) => {
  if (request.method === "OPTIONS") {
    serverResponse.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,OPTIONS" });
    serverResponse.end();
    return;
  }
  serverResponse.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
  serverResponse.end(JSON.stringify(payload));
};

const server = http.createServer((request, serverResponse) => {
  if (request.url === "/health" && request.method === "GET") return response(request, serverResponse, available ? 200 : 503, { service: "university-records", available });
  if (request.url === "/records/demo" && request.method === "GET") return response(request, serverResponse, available ? 200 : 503, available ? { service: "university-records", recordSource: "fictional-demo" } : { service: "university-records", available: false });
  if (request.url === "/outage" && request.method === "POST") { available = false; return response(request, serverResponse, 200, { service: "university-records", available }); }
  if (request.url === "/restore" && request.method === "POST") { available = true; return response(request, serverResponse, 200, { service: "university-records", available }); }
  return response(request, serverResponse, 404, { error: "Not found" });
});

server.listen(port, "127.0.0.1", () => console.log(JSON.stringify({ service: "university-records", url: `http://127.0.0.1:${port}`, pid: process.pid })));
