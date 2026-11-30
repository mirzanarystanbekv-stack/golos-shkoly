import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

export function openDatabase(file = ':memory:') {
  const sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA busy_timeout=3000;');
  sqlite.exec(readFileSync(new URL('../drizzle/0000_school_dialog.sql',import.meta.url),'utf8'));
  return {
    close: () => sqlite.close(),
    prepare(query) {
      const statement = sqlite.prepare(query);
      function prepared(parameters) {
        return {
          bind: (...values) => prepared(values),
          first: () => statement.get(...parameters) ?? null,
          all: () => ({results:statement.all(...parameters)}),
          run: () => ({meta:{changes:Number(statement.run(...parameters).changes)}})
        };
      }
      return prepared([]);
    },
    batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map(statement => statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch(error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
}
