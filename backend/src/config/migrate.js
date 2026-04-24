const db = require('./db');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function migrate() {
  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    // Organizations table
    await client.query(`
      CREATE TABLE IF NOT EXISTS organizations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        slug VARCHAR(100) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        phone VARCHAR(50),
        address TEXT,
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'cancelled')),
        plan_id UUID,
        plan_expires_at TIMESTAMP,
        max_extensions INT DEFAULT 5,
        current_extensions INT DEFAULT 0,
        balance DECIMAL(10,4) DEFAULT 0.0000,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Plans table
    await client.query(`
      CREATE TABLE IF NOT EXISTS plans (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(100) NOT NULL,
        description TEXT,
        price DECIMAL(10,2) NOT NULL,
        billing_cycle VARCHAR(20) DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly', 'one_time')),
        max_extensions INT NOT NULL DEFAULT 5,
        max_concurrent_calls INT NOT NULL DEFAULT 2,
        minutes_included INT DEFAULT 0,
        features JSONB DEFAULT '[]',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        role VARCHAR(20) DEFAULT 'agent' CHECK (role IN ('super_admin', 'org_admin', 'supervisor', 'agent')),
        extension_id UUID,
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
        last_login TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Extensions (SIP accounts) table
    await client.query(`
      CREATE TABLE IF NOT EXISTS extensions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
        extension_number VARCHAR(20) NOT NULL,
        sip_username VARCHAR(100) UNIQUE NOT NULL,
        sip_password VARCHAR(255) NOT NULL,
        display_name VARCHAR(255),
        assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
        registration_status VARCHAR(20) DEFAULT 'unregistered',
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(organization_id, extension_number)
      )
    `);

    // Call logs / CDR
    await client.query(`
      CREATE TABLE IF NOT EXISTS call_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
        caller_id VARCHAR(100),
        destination VARCHAR(100),
        direction VARCHAR(10) DEFAULT 'outbound' CHECK (direction IN ('inbound', 'outbound', 'internal')),
        duration INT DEFAULT 0,
        billable_duration INT DEFAULT 0,
        status VARCHAR(20) DEFAULT 'answered' CHECK (status IN ('answered', 'no_answer', 'busy', 'failed')),
        cost DECIMAL(10,4) DEFAULT 0.0000,
        recording_url TEXT,
        asterisk_unique_id VARCHAR(100),
        started_at TIMESTAMP DEFAULT NOW(),
        ended_at TIMESTAMP
      )
    `);

    // Invoices
    await client.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
        plan_id UUID REFERENCES plans(id),
        amount DECIMAL(10,2) NOT NULL,
        status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
        due_date DATE,
        paid_at TIMESTAMP,
        notes TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // DID Numbers
    await client.query(`
      CREATE TABLE IF NOT EXISTS did_numbers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
        number VARCHAR(50) UNIQUE NOT NULL,
        country_code VARCHAR(5),
        provider VARCHAR(50),
        monthly_cost DECIMAL(10,2) DEFAULT 0,
        status VARCHAR(20) DEFAULT 'available' CHECK (status IN ('available', 'assigned', 'suspended')),
        assigned_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await client.query('COMMIT');
    console.log('✅ Tables created successfully');

    // Seed default plans
    await seedPlans();
    // Seed super admin
    await seedSuperAdmin();

    console.log('✅ Migration complete');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', err);
    throw err;
  } finally {
    client.release();
  }
}

async function seedPlans() {
  const existing = await db.query('SELECT id FROM plans LIMIT 1');
  if (existing.rows.length > 0) return;

  const plans = [
    {
      name: 'Starter',
      description: 'Perfect for small teams',
      price: 29.99,
      billing_cycle: 'monthly',
      max_extensions: 5,
      max_concurrent_calls: 2,
      minutes_included: 500,
      features: JSON.stringify(['5 Extensions', 'Basic Call Logs', 'Web Dialer', 'Email Support']),
    },
    {
      name: 'Business',
      description: 'For growing businesses',
      price: 79.99,
      billing_cycle: 'monthly',
      max_extensions: 25,
      max_concurrent_calls: 10,
      minutes_included: 2000,
      features: JSON.stringify(['25 Extensions', 'Advanced CDR', 'Call Recording', 'IVR', 'Priority Support']),
    },
    {
      name: 'Enterprise',
      description: 'Unlimited scale',
      price: 199.99,
      billing_cycle: 'monthly',
      max_extensions: 999,
      max_concurrent_calls: 100,
      minutes_included: 10000,
      features: JSON.stringify(['Unlimited Extensions', 'Full Analytics', 'Call Recording', 'IVR', 'API Access', '24/7 Support']),
    },
  ];

  for (const plan of plans) {
    await db.query(
      `INSERT INTO plans (name, description, price, billing_cycle, max_extensions, max_concurrent_calls, minutes_included, features)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [plan.name, plan.description, plan.price, plan.billing_cycle, plan.max_extensions, plan.max_concurrent_calls, plan.minutes_included, plan.features]
    );
  }
  console.log('✅ Default plans seeded');
}

async function seedSuperAdmin() {
  const email = process.env.SUPER_ADMIN_EMAIL || 'admin@voipplatform.com';
  const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) return;

  const password = await bcrypt.hash(process.env.SUPER_ADMIN_PASSWORD || 'Admin@123456', 12);
  await db.query(
    `INSERT INTO users (email, password, first_name, last_name, role)
     VALUES ($1, $2, 'Super', 'Admin', 'super_admin')`,
    [email, password]
  );
  console.log(`✅ Super admin created: ${email}`);
}

migrate().catch(console.error).finally(() => process.exit(0));
