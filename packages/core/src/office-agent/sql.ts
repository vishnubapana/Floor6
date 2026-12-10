import { sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core"
import type { Agent } from "@opencode/schema/agent"
import type { OfficeAgent } from "@opencode/schema/office-agent"
import type { SessionID } from "@opencode/schema/session-id"
import { directoryColumn } from "../database/path.js"
import { Timestamps } from "../database/schema.sql.js"

export const OfficeAgentTable = sqliteTable(
  "office_agent",
  {
    id: text().$type<OfficeAgent.ID>().primaryKey(),
    agent_id: text().$type<Agent.ID>().notNull(),
    name: text().notNull(),
    description: text(),
    status_message: text(),
    avatar: text(),
    system: text().notNull(),
    home_session_id: text().$type<SessionID>().notNull(),
    directory: directoryColumn().notNull(),
    ...Timestamps,
  },
  (table) => [uniqueIndex("office_agent_agent_id_idx").on(table.agent_id)],
)
