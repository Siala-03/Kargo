import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'

import { connect } from './db.ts'
import { MIN_PASSWORD, saveStaff } from './staff.ts'
import { InvalidInput } from './validate.ts'

const query = connect()

let hidden = false
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk)
    done()
  },
})
const prompt = createInterface({ input: process.stdin, output, terminal: true })

async function askHidden(question: string) {
  const answer = prompt.question(question)
  hidden = true
  const value = await answer
  hidden = false
  process.stdout.write('\n')
  return value
}

console.log('Add a staff member. Use an existing email to reset that person’s password.\n')
try {
  const email = await prompt.question('Email: ')
  const name = await prompt.question('Name: ')
  const password = await askHidden(`Password (at least ${MIN_PASSWORD} characters, hidden as you type): `)
  const again = await askHidden('Repeat password: ')
  if (password !== again) throw new InvalidInput('The passwords do not match.')
  console.log(`\nSaved. ${await saveStaff(query, { email, name, password })} can now sign in at /dispatch`)
} catch (error) {
  if (!(error instanceof InvalidInput)) throw error
  console.error(`\nNot saved: ${error.message}`)
  process.exitCode = 1
} finally {
  prompt.close()
}
