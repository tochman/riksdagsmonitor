/**
 * @module tests/supabase/scb-mcp/config.test
 * @description The settings of the function `mcp-scb`: it checks its own key,
 * and Deno runs the same package versions as these tests do.
 */

import fs from 'node:fs';

import { describe, expect, it } from 'vitest';

describe('the function mcp-scb', () => {
  it('checks its own key, so Supabase asks for no sign-in', () => {
    const section = fs.readFileSync('supabase/config.toml', 'utf8').split('[functions.mcp-scb]')[1]?.split('\n[')[0] ?? '';
    expect(section).toContain('verify_jwt = false');
    expect(section).toContain('import_map = "./functions/deno.json"');
  });

  it('runs fixed package versions, the same as the tests', () => {
    const { imports } = JSON.parse(fs.readFileSync('supabase/functions/deno.json', 'utf8')) as { imports: Record<string, string> };
    const { devDependencies } = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { devDependencies: Record<string, string> };
    expect(imports['@modelcontextprotocol/sdk/']).toBe(`npm:/@modelcontextprotocol/sdk@${devDependencies['@modelcontextprotocol/sdk']}/`);
    expect(imports.zod).toBe(`npm:zod@${devDependencies.zod}`);
  });
});
