# Seed Data

Sample data for testing @proteus/sdk in dev mode.

## Files

- `users.json` - Sample user profiles
- `records.json` - Sample records of various types

## Usage

The SDK's dev mode automatically loads this data on initialization:

```typescript
const proteus = createProteus({
  mode: 'dev',
  seedData: './path/to/seed-data'
})
```

Or import and use programmatically:

```typescript
import users from './seed-data/users.json'
import records from './seed-data/records.json'
```
