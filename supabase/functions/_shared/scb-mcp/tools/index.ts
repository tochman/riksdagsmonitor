// From https://github.com/isakskogstad/SCB-MCP at 5a89b98 (MIT, see LICENSE in _shared/scb-mcp). Only the import paths are changed.
import { registerApiStatus } from "./api-status.ts";
import {
  registerGetTableData,
  registerPreviewData,
  registerTestSelection,
} from "./data.ts";
import type { RegisterTool } from "./helpers.ts";
import { registerFindRegionCode, registerGetCodelist } from "./regions.ts";
import { registerSearchTables } from "./search-tables.ts";
import { registerTableInfo, registerTableVariables } from "./table-info.ts";

/**
 * All tools the server exposes, in the order clients list them.
 *
 * To add your own tool: create a file in this folder that exports a
 * `RegisterTool` function and add it to this list. To remove a tool, delete
 * its line. See docs/BYGG-EGEN-SERVER.md.
 */
export const TOOLS: RegisterTool[] = [
  registerSearchTables,
  registerTableInfo,
  registerTableVariables,
  registerFindRegionCode,
  registerGetCodelist,
  registerTestSelection,
  registerPreviewData,
  registerGetTableData,
  registerApiStatus,
];
