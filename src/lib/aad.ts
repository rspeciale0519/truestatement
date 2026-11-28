import { utf8Encode } from "./bytes";

/** AES-GCM additional authenticated data: vault id plus record id. */
export function recordAad(vaultId: string, recordId: string): Uint8Array {
  return utf8Encode(`${vaultId}:${recordId}`);
}
