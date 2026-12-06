/**
 * @module Scripts/BuildMembersContent/Upload
 * @description Uploading the members' files (unit U8, MembersContentBuilder).
 * A file is serialised in full ({@link toFile}) before {@link uploadFile}
 * sends it, and the Storage adapter replaces the stored file only when the
 * upload succeeds, so nothing half-built is ever uploaded and a failed run
 * leaves yesterday's file in place.
 *
 * @author Hack23 AB
 * @license Apache-2.0
 */

import type { MembersStorage } from '../../supabase/functions/_shared/members/storage.js';

export interface BuiltFile {
  /** Path in the members' bucket, for example `forecasts.json`. */
  path: string;
  /** The complete JSON document. */
  body: string;
}

/** A finished document, serialised in full. */
export function toFile(path: string, document: unknown): BuiltFile {
  return { path, body: JSON.stringify(document) };
}

/** Uploads one finished file. */
export async function uploadFile(storage: Pick<MembersStorage, 'upload'>, file: BuiltFile): Promise<{ ok: true } | { ok: false; detail: string }> {
  const uploaded = await storage.upload(file.path, file.body);
  return uploaded.ok ? { ok: true } : { ok: false, detail: uploaded.detail };
}
