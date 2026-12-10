import { Effect } from "effect"
import type { DatabaseMigration } from "../migration.js"

const migration: DatabaseMigration.Migration = {
  id: "20261210053428_office_agent",
  up(tx) {
    return Effect.gen(function* () {
      yield* tx.run(`
        CREATE TABLE \`office_agent\` (
          \`id\` text PRIMARY KEY,
          \`agent_id\` text NOT NULL,
          \`name\` text NOT NULL,
          \`description\` text,
          \`status_message\` text,
          \`avatar\` text,
          \`system\` text NOT NULL,
          \`home_session_id\` text NOT NULL,
          \`directory\` text NOT NULL,
          \`time_created\` integer NOT NULL,
          \`time_updated\` integer NOT NULL
        );
      `)
      yield* tx.run(`CREATE UNIQUE INDEX \`office_agent_agent_id_idx\` ON \`office_agent\` (\`agent_id\`);`)
    })
  },
}

export default migration
