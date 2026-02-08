# Proteus SDK - Standalone Mode Setup Guide

This directory contains SQL migrations for setting up your own Supabase database to use with the Proteus SDK in **standalone mode**.

## Overview

### What are these migrations for?

These migrations create the database tables and security policies needed to run the Proteus SDK with your own Supabase instance, independent of the Proteus Kernel.

### When to use standalone vs proteus mode

- **Standalone mode**: Use when you want to control your own database, ideal for development, testing, or applications that don't need the full Proteus Kernel features.
- **Proteus mode**: Use when you want to connect to the Proteus Kernel API, which provides additional features like badge scoring, encryption tiers, and cross-module data sharing.

### What you'll get after running the migrations

After running these migrations, you'll have:
- **`proteus_records`** table: Stores all your Proteus records with classification, data layers, and provenance tracking
- **`relationships`** table: Connects records together (e.g., person works_at organization)
- **Row Level Security (RLS)** policies: Automatic module isolation ensuring each module only sees its own data
- **Helper functions**: `set_current_module()` and `get_current_module()` for session management

## Prerequisites

Before you begin, you'll need:

1. **Supabase account** - Sign up at [supabase.com](https://supabase.com) (free tier available)
2. **Supabase project created** - Create a new project in your Supabase dashboard
3. **Connection details** - You'll need your project's URL and anon key (we'll show you where to find these)

## Step-by-Step Setup

### Step 1: Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and sign in
2. Click "New Project"
3. Choose your organization and enter:
   - Project name (e.g., "proteus-dev")
   - Database password (save this securely)
   - Region (choose closest to your users)
4. Click "Create new project" and wait 2-3 minutes for setup to complete

### Step 2: Run Migrations

You have two options for running the migrations:

#### Option A: Using Supabase Dashboard SQL Editor (Recommended)

This is the easiest method for getting started.

1. In your Supabase project, navigate to the **SQL Editor** (left sidebar)
2. Click **"New query"**
3. Copy the contents of `001_proteus_records.sql` and paste into the editor
4. Click **"Run"** (or press Cmd+Enter / Ctrl+Enter)
5. You should see: `Success. No rows returned`
6. Repeat steps 2-5 for `002_relationships.sql`
7. Repeat steps 2-5 for `003_rls_policies.sql`

**Important**: Run the migrations in order (001, 002, 003). Each migration builds on the previous one.

**Expected Success Messages**:
- After 001: Table `proteus_records` created with indexes and triggers
- After 002: Table `relationships` created with indexes
- After 003: RLS enabled and policies created

#### Option B: Using Supabase CLI (Advanced)

If you're comfortable with command-line tools and have the [Supabase CLI](https://supabase.com/docs/guides/cli) installed:

```bash
# Initialize Supabase in your project
supabase init

# Link to your remote project
supabase link --project-ref your-project-ref

# Push migrations to your database
supabase db push
```

### Step 3: Get Connection Details

Now you need to get your Supabase connection credentials.

1. In your Supabase project dashboard, click **Settings** (gear icon in left sidebar)
2. Navigate to **API** section

You'll need two values:

**SUPABASE_URL** (Project URL):
- Found under "Project URL"
- Format: `https://xxxxxxxxxxx.supabase.co`

**SUPABASE_ANON_KEY** (Public anon key):
- Found under "Project API keys" → "anon public"
- Long string starting with `eyJ...`

**Security Note**: The anon (anonymous) key is safe to use in client-side applications because Row Level Security policies protect your data. However, never commit these keys to public repositories. Use environment variables instead.

**Service Role Key**: You'll also see a "service_role" key. This bypasses RLS and should ONLY be used in secure server environments, never in client-side code.

### Step 4: Configure SDK

Now you can use the Proteus SDK with your Supabase database.

#### Environment Variables

Create a `.env` file in your project:

```bash
SUPABASE_URL=https://xxxxxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGc...your-key-here
```

#### SDK Initialization

In your application code:

```typescript
import { createClient } from '@proteus/sdk';

const proteus = createClient({
  mode: 'standalone',
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseKey: process.env.SUPABASE_ANON_KEY,
  moduleId: 'module:my_app'
});

// Now you can use the SDK
const record = await proteus.records.create({
  primitiveType: 'entity:person',
  recordType: 'contact',
  data: {
    name: 'Jane Doe',
    email: 'jane@example.com'
  }
});

console.log('Created record:', record.id);
```

#### Module ID Format

Your `moduleId` must follow the format `module:<name>`. This is used for:
- Tracking which module created each record
- Enforcing RLS policies (module isolation)
- Namespacing module-specific data in the `module_data` JSONB field

Examples:
- `module:my_app`
- `module:crm`
- `module:ai_assistant`

## Module Isolation

### How RLS Policies Work

The migrations include Row Level Security (RLS) policies that automatically enforce module isolation. Here's what happens:

1. When you initialize the SDK with a `moduleId`, the SDK calls `set_current_module('module:your_app')` on your database session
2. All records created are tagged with `created_by_module = 'module:your_app'`
3. RLS policies ensure that:
   - `SELECT` queries only return records where `created_by_module` matches your module
   - `INSERT` operations automatically set `created_by_module` to your module
   - `UPDATE` and `DELETE` only work on records your module created

### Setting the Module Context

The SDK handles this automatically, but if you're writing raw SQL queries, you need to set the module context first:

```sql
-- Set your module context
SELECT set_current_module('module:my_app');

-- Now queries are automatically filtered
SELECT * FROM proteus_records WHERE record_type = 'contact';
-- Only returns contacts created by module:my_app
```

### When to Customize Policies

You might want to customize the RLS policies to integrate with your authentication system:

**Example: Integrate with Supabase Auth**
```sql
-- Modify policies to use Supabase's built-in auth
DROP POLICY IF EXISTS select_own_records ON proteus_records;
CREATE POLICY select_own_records ON proteus_records
  FOR SELECT
  USING (auth.uid() = organization_id);
```

**Example: Share data across modules**
```sql
-- Allow reading records from any module
DROP POLICY IF EXISTS select_own_records ON proteus_records;
CREATE POLICY select_own_records ON proteus_records
  FOR SELECT
  USING (true);
```

**Example: Disable RLS entirely** (only if you handle access control in your app)
```sql
ALTER TABLE proteus_records DISABLE ROW LEVEL SECURITY;
ALTER TABLE relationships DISABLE ROW LEVEL SECURITY;
```

## Migration Files Reference

| File | Purpose | Tables/Functions Created |
|------|---------|-------------------------|
| **001_proteus_records.sql** | Core records table with classification, data layers, and provenance tracking | `proteus_records` table, indexes, triggers |
| **002_relationships.sql** | Relationships between records (e.g., person works_at organization) | `relationships` table, indexes |
| **003_rls_policies.sql** | Row Level Security policies for module isolation | `set_current_module()`, `get_current_module()`, RLS policies |

### Key Features in Each Migration

**001_proteus_records.sql**:
- Supports 7 primitive types (person, organization, event, item, content, transaction, relationship)
- FACTS layer (`data` field) for shared data
- OPINIONS layer (`module_data` field) for module-specific data
- Provenance tracking (`created_by_module`, `modified_by_module`)
- Badge system placeholders for future Kernel features
- External references for bi-directional sync

**002_relationships.sql**:
- Bidirectional queryable (find relationships FROM or TO a record)
- Automatic cascade deletion (if a record is deleted, its relationships are too)
- Module-defined relationship types (no fixed enum)
- Optional metadata in `data` field (e.g., job title for works_at)

**003_rls_policies.sql**:
- Session-based module context (flexible for any auth system)
- Policies for SELECT, INSERT, UPDATE, DELETE on both tables
- Helper functions for setting/getting current module
- Extensive comments and customization examples

## Troubleshooting

### "relation does not exist" error

**Problem**: `ERROR: relation "proteus_records" does not exist`

**Solution**: You haven't run the migrations yet, or they failed. Run them in order: 001, 002, 003.

### "permission denied for table proteus_records"

**Problem**: `ERROR: permission denied for table proteus_records`

**Solution**: RLS is blocking your query. Make sure:
1. You're using the correct `moduleId` when initializing the SDK
2. The `moduleId` matches the `created_by_module` value of the records you're trying to access
3. If writing raw SQL, you called `SELECT set_current_module('module:your_app')` first

### "duplicate key value violates unique constraint"

**Problem**: `ERROR: duplicate key value violates unique constraint "proteus_records_pkey"`

**Solution**: You're trying to run the migrations again, but tables already exist. This is safe to ignore - the migrations use `CREATE TABLE IF NOT EXISTS`, so existing tables won't be modified. If you need to start fresh, drop the tables first:

```sql
DROP TABLE IF EXISTS relationships CASCADE;
DROP TABLE IF EXISTS proteus_records CASCADE;
```

### No rows returned after INSERT

**Problem**: You inserted a record but can't see it when querying

**Solution**: Check your module context. You might have inserted with one `moduleId` but are querying with a different one. RLS policies ensure you only see records created by your current module.

Debug with:
```sql
-- Check current module
SELECT get_current_module();

-- Temporarily bypass RLS to see all records (requires service_role key)
SELECT * FROM proteus_records;
```

### Migration already applied

**Problem**: You need to re-run a migration but it's already been applied

**Solution**: The migrations are idempotent (safe to run multiple times) thanks to:
- `CREATE TABLE IF NOT EXISTS`
- `CREATE INDEX IF NOT EXISTS`
- `DROP POLICY IF EXISTS` before `CREATE POLICY`
- `CREATE OR REPLACE FUNCTION`

Just run the migration again - it will safely update only what's needed.

## Next Steps

Now that your database is set up, you can:

1. **Read the SDK documentation** - Learn about all available methods for creating, reading, updating, and deleting records
2. **Explore example usage** - Check out example applications in the `examples/` directory
3. **Understand the data model** - Review the [KERNEL_SCHEMA.md](../../../docs/KERNEL_SCHEMA.md) to understand how primitive types, record types, and data layers work
4. **Switch to proteus mode later** - If you eventually want to use the Proteus Kernel API, simply change `mode: 'standalone'` to `mode: 'proteus'` and provide kernel credentials

### Resources

- [Proteus SDK Documentation](../README.md)
- [Supabase Documentation](https://supabase.com/docs)
- [Proteus Kernel Architecture](../../../docs/ARCHITECTURE.md)
- [Example Applications](../../../examples/)

---

**Questions or Issues?**

If you encounter problems not covered in the troubleshooting section, please:
1. Check the [GitHub Issues](https://github.com/proteus/proteus-kernel/issues)
2. Join our [Discord community](https://discord.gg/proteus)
3. Review the [FAQ](../../../docs/FAQ.md)
