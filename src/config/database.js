// Load environment variables before creating the Prisma client.
// This ensures DATABASE_URL is available even when the module is imported
// from a script that does not already call dotenv.
require('dotenv').config()

const path = require('path')
const { PrismaClient } = require('@prisma/client')

const defaultDbPath = path.join(process.cwd(), 'prisma', 'dev.db')
let databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  databaseUrl = `file:${defaultDbPath.replace(/\\/g, '/')}`
} else if (databaseUrl.startsWith('file:')) {
  const dbPath = databaseUrl.slice(5)
  if (!path.isAbsolute(dbPath)) {
    const resolved = path.resolve(process.cwd(), dbPath)
    databaseUrl = `file:${resolved.replace(/\\/g, '/')}`
  }
}

process.env.DATABASE_URL = databaseUrl

if (process.env.NODE_ENV !== 'production') {
  console.log('Prisma DATABASE_URL:', process.env.DATABASE_URL)
}

const prisma = new PrismaClient()

module.exports = prisma
