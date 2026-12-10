import { test } from "node:test";
import assert from "node:assert/strict";
import {
  codeSecret,
  hashClientCode
} from "../../src/lib/gestion/clientCodes.mjs";

function withEnv(values, callback) {
  const keys = [
    "NODE_ENV",
    "ADMIN_SECRET",
    "GESTION_CODE_SECRET"
  ];

  const previous = Object.fromEntries(
    keys.map(key => [key, process.env[key]])
  );

  try {
    for (const key of keys) {
      delete process.env[key];
    }

    Object.assign(process.env, values);

    return callback();
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    }
  }
}

test("Production : secret obligatoire", () => {
  withEnv({ NODE_ENV: "production" }, () => {
    assert.throws(
      () => codeSecret(),
      /secret GESTION manquante/
    );
  });
});

test("Production : conservation ADMIN_SECRET", () => {
  withEnv({
    NODE_ENV: "production",
    ADMIN_SECRET: "test-admin-secret"
  }, () => {
    assert.equal(codeSecret(), "test-admin-secret");
  });
});

test("Compatibilite empreinte des codes", () => {
  withEnv({
    NODE_ENV: "production",
    ADMIN_SECRET: "test-admin-secret"
  }, () => {
    assert.deepEqual(
      hashClientCode("001-049/312"),
      hashClientCode(
        "001-049/312",
        "test-admin-secret"
      )
    );
  });
});

test("Priorite du secret GESTION", () => {
  withEnv({
    NODE_ENV: "production",
    ADMIN_SECRET: "test-admin-secret",
    GESTION_CODE_SECRET: "test-gestion-secret"
  }, () => {
    assert.equal(
      codeSecret(),
      "test-gestion-secret"
    );
  });
});

test("Compatibilite developpement", () => {
  withEnv({
    NODE_ENV: "development"
  }, () => {
    assert.equal(
      codeSecret(),
      "maya-gestion-codes-changez-ce-secret-en-production"
    );
  });
});
