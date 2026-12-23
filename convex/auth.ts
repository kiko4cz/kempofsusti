import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import bcrypt from "bcryptjs";

const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_PREFIX = "pbkdf2_sha256";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function derivePbkdf2(password: string, salt: Uint8Array): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return toHex(new Uint8Array(bits));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivePbkdf2(password, salt);
  return `${PBKDF2_PREFIX}$${toHex(salt)}$${hash}`;
}

export const { auth, signIn, signOut, store } = convexAuth({
  providers: [
    Password({
      crypto: {
        hashSecret: hashPassword,
        verifySecret: async (password: string, storedHash: string) => {
          if (storedHash.startsWith(`${PBKDF2_PREFIX}$`)) {
            const [, saltHex, expectedHex] = storedHash.split("$");
            if (!saltHex || !expectedHex) return false;
            const actualHex = await derivePbkdf2(password, fromHex(saltHex));
            return actualHex === expectedHex;
          }
          return bcrypt.compareSync(password, storedHash);
        },
      },
      profile(params) {
        return {
          email: params.email as string,
          name: params.name as string,
          phone: params.phone as string,
        };
      },
    }),
  ],
});
