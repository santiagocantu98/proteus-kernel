import { createProteus } from '@proteus/sdk'

async function main() {
  // Initialize SDK in dev mode (local SQLite)
  const proteus = createProteus({ mode: 'dev' })

  console.log('SDK Mode:', proteus.mode)

  // Create a record
  const record = await proteus.records.create({
    type: 'note',
    data: { title: 'Hello World', content: 'My first record!' }
  })
  console.log('Created:', record)

  // List records
  const notes = await proteus.records.list({ type: 'note' })
  console.log('All notes:', notes)

  // Update record
  const updated = await proteus.records.update(record.id, {
    content: 'Updated content!'
  })
  console.log('Updated:', updated)

  // Get auth info (dev mode returns mock user)
  const user = await proteus.auth.getUser()
  console.log('Current user:', user)

  // Get credits (dev mode returns 1000)
  const balance = await proteus.credits.getBalance()
  console.log('Credit balance:', balance)
}

main().catch(console.error)
