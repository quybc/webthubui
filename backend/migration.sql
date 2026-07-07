-- Up Migration: Create pancake_configs and pancake_customers tables

-- Create pancake_configs table
CREATE TABLE IF NOT EXISTS pancake_configs (
    id SERIAL PRIMARY KEY,
    shop_id VARCHAR(100) NOT NULL,
    api_key VARCHAR(255) NOT NULL,
    api_url VARCHAR(255) NOT NULL DEFAULT 'https://pos.pages.fm/api/v1',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create pancake_customers table
CREATE TABLE IF NOT EXISTS pancake_customers (
    id SERIAL PRIMARY KEY,
    pancake_customer_id VARCHAR(100),
    full_name VARCHAR(255),
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(190),
    source VARCHAR(50) NOT NULL DEFAULT 'PANCAKE',
    sync_at TIMESTAMP WITH TIME ZONE,
    order_count INTEGER NOT NULL DEFAULT 0,
    purchased_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    last_order_at TIMESTAMP WITH TIME ZONE,
    is_approved BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indices for performance
CREATE UNIQUE INDEX IF NOT EXISTS uq_pancake_customers_phone ON pancake_customers (phone);
CREATE INDEX IF NOT EXISTS idx_pancake_customers_pancake_customer_id ON pancake_customers (pancake_customer_id);

CREATE TABLE IF NOT EXISTS customer_masters (
    id SERIAL PRIMARY KEY,
    phone VARCHAR(50) NOT NULL,
    phone_normalized VARCHAR(20) NOT NULL UNIQUE,
    full_name VARCHAR(255),
    email VARCHAR(190),
    source VARCHAR(20) NOT NULL DEFAULT 'PANCAKE',
    has_web_account BOOLEAN NOT NULL DEFAULT FALSE,
    web_user_id INTEGER NULL,
    pancake_customer_id VARCHAR(100),
    zalo_opt_in_status VARCHAR(20) NOT NULL DEFAULT 'unknown',
    can_receive_zalo_campaign BOOLEAN NOT NULL DEFAULT TRUE,
    do_not_contact BOOLEAN NOT NULL DEFAULT FALSE,
    customer_tags TEXT NOT NULL DEFAULT '[]',
    order_count INTEGER NOT NULL DEFAULT 0,
    purchased_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    last_order_at TIMESTAMP WITH TIME ZONE,
    imported_at TIMESTAMP WITH TIME ZONE,
    last_sync_at TIMESTAMP WITH TIME ZONE,
    last_campaign_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_customer_masters_source ON customer_masters (source);
CREATE INDEX IF NOT EXISTS idx_customer_masters_web_user_id ON customer_masters (web_user_id);

CREATE TABLE IF NOT EXISTS message_template_bindings (
    id SERIAL PRIMARY KEY,
    code VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(30) NOT NULL DEFAULT 'campaign',
    zalo_template_id VARCHAR(100) NOT NULL,
    variable_mapping TEXT NOT NULL DEFAULT '{}',
    default_values TEXT NOT NULL DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS zalo_campaign_runs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    mode VARCHAR(20) NOT NULL DEFAULT 'manual',
    trigger_code VARCHAR(100),
    template_binding_code VARCHAR(100) NOT NULL,
    template_id VARCHAR(100) NOT NULL,
    filters TEXT NOT NULL DEFAULT '{}',
    customer_ids TEXT NOT NULL DEFAULT '[]',
    runtime_context TEXT NOT NULL DEFAULT '{}',
    status VARCHAR(20) NOT NULL DEFAULT 'completed',
    dry_run BOOLEAN NOT NULL DEFAULT FALSE,
    total_recipients INTEGER NOT NULL DEFAULT 0,
    success_count INTEGER NOT NULL DEFAULT 0,
    fail_count INTEGER NOT NULL DEFAULT 0,
    stub_count INTEGER NOT NULL DEFAULT 0,
    result_summary TEXT NOT NULL DEFAULT '{}',
    executed_by_user_id INTEGER NULL,
    executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
