import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, 64, { N: 2 ** 15, r: 8, p: 3, maxmem: 128 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key)
    )
  )
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  return `${salt.toString('base64')}:${(await derive(password, salt)).toString('base64')}`
}

/** Pass null when there is no such person: a hash is still checked, so the time taken doesn't reveal who exists. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [salt, key] = (stored ?? (await DUMMY_HASH)).split(':').map((part) => Buffer.from(part, 'base64'))
  const valid = timingSafeEqual(await derive(password, salt), key)
  return stored !== null && valid
}

const DUMMY_HASH = hashPassword(randomBytes(16).toString('hex'))

export const newToken = () => randomBytes(32).toString('base64url')

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
