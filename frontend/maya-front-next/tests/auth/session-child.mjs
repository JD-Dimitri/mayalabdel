// Processus séparé pour le test T18 (plusieurs processus Passenger) : même
// fichier de session de test (ADMIN_SESSION_FILE hérité), même secret de test.
const A = await import("../../src/lib/admin-auth.js");
const [cmd, tok] = process.argv.slice(2);
if (cmd === "login") process.stdout.write(A.signSession());
else if (cmd === "verify") process.stdout.write(String(A.verifySession(tok)));
