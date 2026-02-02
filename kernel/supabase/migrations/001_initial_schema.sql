-- ============================================
-- PROTEUS KERNEL - INITIAL SCHEMA
-- Organization-Based Multi-Tenancy
-- Version: 1.0.0
-- Date: 2026-02-01
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- Note: pgvector can be enabled later for RAG support
-- CREATE EXTENSION IF NOT EXISTS "pgvector";

-- ============================================
-- 1. ORGANIZATIONS (Top-level container)
-- ============================================
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE,
    type TEXT DEFAULT 'personal' CHECK (type IN ('personal', 'team', 'enterprise')),
    owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    -- Billing (at org level, not user level)
    plan_tier TEXT DEFAULT 'free' CHECK (plan_tier IN ('free', 'pro', 'team', 'enterprise')),
    credits INTEGER DEFAULT 25,

    -- Settings
    settings JSONB DEFAULT '{}',

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. MEMBERSHIPS (User <-> Organization, N:M)
-- ============================================
CREATE TABLE memberships (
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member', 'guest')),
    invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, organization_id)
);

-- ============================================
-- 3. RECORDS (All module data)
-- ============================================
CREATE TABLE records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Core fields
    record_type TEXT NOT NULL,
    owner_module TEXT NOT NULL,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE NOT NULL,
    status TEXT DEFAULT 'active' CHECK (status IN ('draft', 'active', 'archived')),
    data JSONB NOT NULL,

    -- Future: Data Sovereignty
    encryption_level TEXT DEFAULT 'cloud' CHECK (encryption_level IN ('cloud', 'encrypted', 'local_only')),
    permissions JSONB DEFAULT '{}',
    sync_status TEXT DEFAULT 'synced' CHECK (sync_status IN ('synced', 'pending', 'local_only', 'conflict')),
    last_synced_at TIMESTAMPTZ,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. RECORD RELATIONSHIPS (Cross-module links)
-- ============================================
CREATE TABLE record_relationships (
    source_id UUID REFERENCES records(id) ON DELETE CASCADE,
    target_id UUID REFERENCES records(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (source_id, target_id, relationship_type)
);

-- ============================================
-- 5. CREDIT TRANSACTIONS (Audit trail)
-- ============================================
CREATE TABLE credit_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL,  -- Positive = add, Negative = deduct
    reason TEXT,
    module TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 6. LOGS (Observability - high volume)
-- ============================================
CREATE TABLE logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Three-level taxonomy
    origin TEXT NOT NULL,
    source TEXT NOT NULL,
    target TEXT,

    -- Classification
    event_type TEXT NOT NULL,
    level TEXT DEFAULT 'info' CHECK (level IN ('debug', 'info', 'warn', 'error')),
    status TEXT DEFAULT 'success' CHECK (status IN ('success', 'failure', 'pending')),

    -- Details
    message TEXT,
    duration_ms INTEGER,
    trace_id TEXT,
    context JSONB DEFAULT '{}',

    -- Multi-tenancy
    organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 7. INDEXES
-- ============================================

-- Organizations
CREATE INDEX idx_organizations_owner ON organizations(owner_id);
CREATE INDEX idx_organizations_slug ON organizations(slug);

-- Memberships
CREATE INDEX idx_memberships_user ON memberships(user_id);
CREATE INDEX idx_memberships_org ON memberships(organization_id);

-- Records
CREATE INDEX idx_records_org ON records(organization_id);
CREATE INDEX idx_records_type ON records(record_type);
CREATE INDEX idx_records_module ON records(owner_module);
CREATE INDEX idx_records_status ON records(status);
CREATE INDEX idx_records_org_type ON records(organization_id, record_type);

-- Record Relationships
CREATE INDEX idx_relationships_source ON record_relationships(source_id);
CREATE INDEX idx_relationships_target ON record_relationships(target_id);
CREATE INDEX idx_relationships_type ON record_relationships(relationship_type);

-- Credit Transactions
CREATE INDEX idx_credits_org ON credit_transactions(organization_id);
CREATE INDEX idx_credits_created ON credit_transactions(created_at DESC);

-- Logs
CREATE INDEX idx_logs_created ON logs(created_at DESC);
CREATE INDEX idx_logs_org ON logs(organization_id);
CREATE INDEX idx_logs_origin_source ON logs(origin, source);
CREATE INDEX idx_logs_level ON logs(level);
CREATE INDEX idx_logs_trace ON logs(trace_id) WHERE trace_id IS NOT NULL;

-- ============================================
-- 8. ROW LEVEL SECURITY (RLS)
-- ============================================

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE records ENABLE ROW LEVEL SECURITY;
ALTER TABLE record_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE logs ENABLE ROW LEVEL SECURITY;

-- Organizations: Users can see orgs they're members of
CREATE POLICY "Users can view their organizations"
ON organizations FOR SELECT
USING (
    id IN (
        SELECT organization_id FROM memberships WHERE user_id = auth.uid()
    )
);

-- Organizations: Only owners can update
CREATE POLICY "Owners can update their organizations"
ON organizations FOR UPDATE
USING (owner_id = auth.uid());

-- Memberships: Users can see their own memberships
CREATE POLICY "Users can view their memberships"
ON memberships FOR SELECT
USING (user_id = auth.uid());

-- Records: Users can access records from their orgs
CREATE POLICY "Users can view records from their orgs"
ON records FOR SELECT
USING (
    organization_id IN (
        SELECT organization_id FROM memberships WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Users can insert records to their orgs"
ON records FOR INSERT
WITH CHECK (
    organization_id IN (
        SELECT organization_id FROM memberships WHERE user_id = auth.uid()
    )
);

CREATE POLICY "Users can update records in their orgs"
ON records FOR UPDATE
USING (
    organization_id IN (
        SELECT organization_id FROM memberships WHERE user_id = auth.uid()
    )
);

-- Credit Transactions: Users can view their org's transactions
CREATE POLICY "Users can view their org credit transactions"
ON credit_transactions FOR SELECT
USING (
    organization_id IN (
        SELECT organization_id FROM memberships WHERE user_id = auth.uid()
    )
);

-- Logs: Users can view their org's logs
CREATE POLICY "Users can view their org logs"
ON logs FOR SELECT
USING (
    organization_id IN (
        SELECT organization_id FROM memberships WHERE user_id = auth.uid()
    )
);

-- ============================================
-- 9. FUNCTIONS
-- ============================================

-- Function to create personal org on user signup
-- NOTE: Must use explicit public. prefix because this trigger runs from auth schema context
-- See TDR-005 "Implementation Note: Cross-Schema Triggers" for details
CREATE OR REPLACE FUNCTION public.create_personal_org()
RETURNS TRIGGER AS $$
DECLARE
    new_org_id UUID;
BEGIN
    -- Create personal organization (explicit public schema required for cross-schema triggers)
    INSERT INTO public.organizations (name, type, owner_id, credits)
    VALUES ('Personal', 'personal', NEW.id, 25)
    RETURNING id INTO new_org_id;

    -- Create membership (explicit public schema required)
    INSERT INTO public.memberships (user_id, organization_id, role)
    VALUES (NEW.id, new_org_id, 'owner');

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger on user creation
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION create_personal_org();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_organizations_updated_at
    BEFORE UPDATE ON organizations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_records_updated_at
    BEFORE UPDATE ON records
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- Function to deduct credits
-- NOTE: Using explicit public. prefix for consistency (SECURITY DEFINER functions)
CREATE OR REPLACE FUNCTION public.deduct_credits(
    p_organization_id UUID,
    p_amount INTEGER,
    p_reason TEXT DEFAULT NULL,
    p_module TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    current_credits INTEGER;
BEGIN
    -- Get current credits with lock
    SELECT credits INTO current_credits
    FROM public.organizations
    WHERE id = p_organization_id
    FOR UPDATE;

    -- Check if enough credits
    IF current_credits < p_amount THEN
        RETURN FALSE;
    END IF;

    -- Deduct credits
    UPDATE public.organizations
    SET credits = credits - p_amount
    WHERE id = p_organization_id;

    -- Log transaction
    INSERT INTO public.credit_transactions (organization_id, amount, reason, module)
    VALUES (p_organization_id, -p_amount, p_reason, p_module);

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to add credits
-- NOTE: Using explicit public. prefix for consistency (SECURITY DEFINER functions)
CREATE OR REPLACE FUNCTION public.add_credits(
    p_organization_id UUID,
    p_amount INTEGER,
    p_reason TEXT DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    -- Add credits
    UPDATE public.organizations
    SET credits = credits + p_amount
    WHERE id = p_organization_id;

    -- Log transaction
    INSERT INTO public.credit_transactions (organization_id, amount, reason)
    VALUES (p_organization_id, p_amount, p_reason);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
