import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { webcrypto } from "node:crypto";

// jsdom não implementa SubtleCrypto; usa a implementação real do Node nos recibos.
Object.defineProperty(globalThis.crypto, "subtle", { value: webcrypto.subtle, configurable: true });

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
