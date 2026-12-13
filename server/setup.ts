import { connect } from './db.ts'
import { SCHEMA } from './schema.ts'

const query = connect()
for (const statement of SCHEMA) await query(statement)
const [{ count }] = await query('SELECT count(*)::int AS count FROM requests')
console.log(`Database ready. Requests saved so far: ${count}`)
