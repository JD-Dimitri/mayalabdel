const { loadEnvConfig } = require("@next/env");
const { createServer } = require("http");
const next = require("next");

loadEnvConfig(process.cwd());

const port = parseInt(process.env.PORT || "3000", 10);
const hostname = "0.0.0.0";
const dev = process.env.NODE_ENV !== "production";

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// V5.4 : la maintenance et les sessions ADMIN
// sont gerees exclusivement par src/proxy.js.

app.prepare().then(() => {
  createServer((req, res) => {
    handle(req, res);
  }).listen(port, hostname, () => {
    console.log("Maya server running on port " + port);
  });
});
