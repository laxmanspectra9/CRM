-- Enterprise CRM Seed Data
-- Migration: 001_seed_data.sql

-- =============================================
-- DEFAULT ADMIN USER
-- Password: Admin@123 (bcrypt hashed)
-- =============================================
INSERT INTO users (email, password_hash, first_name, last_name, phone, role, is_active, email_verified)
VALUES (
    'admin@crm.local',
    '$2b$10$rHgLq6VjPJzXxKqK8YwPq.QmMJqHH4KFZ3YmlMEL8H9Hm9K8Kq3Ky',
    'System',
    'Administrator',
    '+91-9999999999',
    'admin',
    true,
    true
) ON CONFLICT (email) DO NOTHING;

-- =============================================
-- SAMPLE USERS
-- =============================================
INSERT INTO users (email, password_hash, first_name, last_name, phone, role, is_active, email_verified)
VALUES 
    ('manager@crm.local', '$2b$10$rHgLq6VjPJzXxKqK8YwPq.QmMJqHH4KFZ3YmlMEL8H9Hm9K8Kq3Ky', 'Rahul', 'Sharma', '+91-9876543210', 'manager', true, true),
    ('sales1@crm.local', '$2b$10$rHgLq6VjPJzXxKqK8YwPq.QmMJqHH4KFZ3YmlMEL8H9Hm9K8Kq3Ky', 'Priya', 'Patel', '+91-9876543211', 'sales_rep', true, true),
    ('sales2@crm.local', '$2b$10$rHgLq6VjPJzXxKqK8YwPq.QmMJqHH4KFZ3YmlMEL8H9Hm9K8Kq3Ky', 'Amit', 'Kumar', '+91-9876543212', 'sales_rep', true, true)
ON CONFLICT (email) DO NOTHING;

-- Update manager for sales reps
UPDATE users SET manager_id = (SELECT id FROM users WHERE email = 'manager@crm.local')
WHERE email IN ('sales1@crm.local', 'sales2@crm.local');

-- =============================================
-- SAMPLE PRODUCTS
-- =============================================
INSERT INTO products (name, code, description, category, unit_price, cost_price, tax_rate, is_active)
VALUES 
    ('CRM Enterprise License', 'CRM-ENT-001', 'Full enterprise CRM license with all features', 'Software', 99999.00, 50000.00, 18.00, true),
    ('CRM Professional License', 'CRM-PRO-001', 'Professional CRM license with standard features', 'Software', 49999.00, 25000.00, 18.00, true),
    ('CRM Basic License', 'CRM-BAS-001', 'Basic CRM license for small teams', 'Software', 19999.00, 10000.00, 18.00, true),
    ('Implementation Services', 'SVC-IMP-001', 'CRM implementation and setup services', 'Services', 150000.00, 75000.00, 18.00, true),
    ('Training Package', 'SVC-TRN-001', 'User training package (5 sessions)', 'Services', 50000.00, 20000.00, 18.00, true),
    ('Annual Support', 'SUP-ANN-001', 'Annual support and maintenance package', 'Support', 30000.00, 15000.00, 18.00, true),
    ('Premium Support', 'SUP-PRM-001', 'Premium 24/7 support package', 'Support', 75000.00, 35000.00, 18.00, true),
    ('Data Migration', 'SVC-MIG-001', 'Data migration from existing systems', 'Services', 100000.00, 50000.00, 18.00, true),
    ('Custom Integration', 'SVC-INT-001', 'Custom API integration services', 'Services', 200000.00, 100000.00, 18.00, true),
    ('Add-on: Analytics', 'ADD-ANL-001', 'Advanced analytics and reporting module', 'Add-ons', 25000.00, 10000.00, 18.00, true)
ON CONFLICT (code) DO NOTHING;

-- =============================================
-- SAMPLE COMPANIES
-- =============================================
INSERT INTO companies (name, industry, website, phone, email, city, state, country, size, annual_revenue, status, description, owner_id, created_by)
SELECT 
    'TechCorp Solutions Pvt Ltd',
    'Information Technology',
    'https://techcorp.example.com',
    '+91-11-12345678',
    'contact@techcorp.example.com',
    'Bangalore',
    'Karnataka',
    'India',
    '51-200',
    50000000.00,
    'customer',
    'Leading IT solutions provider in South India',
    u.id,
    u.id
FROM users u WHERE u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO companies (name, industry, website, phone, email, city, state, country, size, annual_revenue, status, description, owner_id, created_by)
SELECT 
    'Global Manufacturing Ltd',
    'Manufacturing',
    'https://globalmfg.example.com',
    '+91-22-98765432',
    'info@globalmfg.example.com',
    'Mumbai',
    'Maharashtra',
    'India',
    '201-1000',
    250000000.00,
    'prospect',
    'Large scale manufacturing company with pan-India presence',
    u.id,
    u.id
FROM users u WHERE u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO companies (name, industry, website, phone, email, city, state, country, size, annual_revenue, status, description, owner_id, created_by)
SELECT 
    'Retail Express',
    'Retail',
    'https://retailexpress.example.com',
    '+91-40-55667788',
    'sales@retailexpress.example.com',
    'Hyderabad',
    'Telangana',
    'India',
    '11-50',
    10000000.00,
    'active',
    'Growing retail chain in Telangana region',
    u.id,
    u.id
FROM users u WHERE u.email = 'sales2@crm.local'
ON CONFLICT DO NOTHING;

-- =============================================
-- SAMPLE CONTACTS
-- =============================================
INSERT INTO contacts (first_name, last_name, email, phone, mobile, job_title, department, company_id, city, state, country, status, owner_id, created_by)
SELECT 
    'Vikram',
    'Mehta',
    'vikram.mehta@techcorp.example.com',
    '+91-11-12345678',
    '+91-9876500001',
    'CTO',
    'Technology',
    c.id,
    'Bangalore',
    'Karnataka',
    'India',
    'active',
    u.id,
    u.id
FROM companies c, users u 
WHERE c.name = 'TechCorp Solutions Pvt Ltd' AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO contacts (first_name, last_name, email, phone, mobile, job_title, department, company_id, city, state, country, status, owner_id, created_by)
SELECT 
    'Neha',
    'Agarwal',
    'neha.agarwal@techcorp.example.com',
    '+91-11-12345679',
    '+91-9876500002',
    'Procurement Manager',
    'Operations',
    c.id,
    'Bangalore',
    'Karnataka',
    'India',
    'active',
    u.id,
    u.id
FROM companies c, users u 
WHERE c.name = 'TechCorp Solutions Pvt Ltd' AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO contacts (first_name, last_name, email, phone, mobile, job_title, department, company_id, city, state, country, status, owner_id, created_by)
SELECT 
    'Rajesh',
    'Gupta',
    'rajesh.gupta@globalmfg.example.com',
    '+91-22-98765433',
    '+91-9876500003',
    'VP Operations',
    'Operations',
    c.id,
    'Mumbai',
    'Maharashtra',
    'India',
    'active',
    u.id,
    u.id
FROM companies c, users u 
WHERE c.name = 'Global Manufacturing Ltd' AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

-- =============================================
-- SAMPLE LEADS
-- =============================================
INSERT INTO leads (first_name, last_name, email, phone, company_name, job_title, city, state, country, source, status, score, industry, description, owner_id, created_by)
SELECT 
    'Ankit',
    'Verma',
    'ankit.verma@startupabc.example.com',
    '+91-9988776655',
    'Startup ABC',
    'Founder & CEO',
    'Delhi',
    'Delhi',
    'India',
    'website',
    'new',
    75,
    'Technology',
    'Interested in CRM solution for their growing team',
    u.id,
    u.id
FROM users u WHERE u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO leads (first_name, last_name, email, phone, company_name, job_title, city, state, country, source, status, score, industry, description, owner_id, created_by)
SELECT 
    'Sunita',
    'Reddy',
    'sunita.reddy@pharmaplus.example.com',
    '+91-9876543000',
    'PharmaPlus Healthcare',
    'Director Sales',
    'Chennai',
    'Tamil Nadu',
    'India',
    'referral',
    'qualified',
    90,
    'Healthcare',
    'Looking for enterprise CRM with custom reporting',
    u.id,
    u.id
FROM users u WHERE u.email = 'sales2@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO leads (first_name, last_name, email, phone, company_name, job_title, city, state, country, source, status, score, industry, description, owner_id, created_by)
SELECT 
    'Mohammed',
    'Khan',
    'mohammed.khan@buildcon.example.com',
    '+91-9123456789',
    'BuildCon Infra',
    'General Manager',
    'Pune',
    'Maharashtra',
    'India',
    'cold_call',
    'contacted',
    60,
    'Construction',
    'Evaluating CRM options for project management',
    u.id,
    u.id
FROM users u WHERE u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

-- =============================================
-- SAMPLE DEALS
-- =============================================
INSERT INTO deals (name, description, amount, stage, probability, expected_close_date, company_id, contact_id, owner_id, created_by)
SELECT 
    'TechCorp CRM Implementation',
    'Enterprise CRM license with implementation services',
    350000.00,
    'proposal',
    50,
    CURRENT_DATE + INTERVAL '30 days',
    c.id,
    ct.id,
    u.id,
    u.id
FROM companies c, contacts ct, users u 
WHERE c.name = 'TechCorp Solutions Pvt Ltd' 
  AND ct.email = 'vikram.mehta@techcorp.example.com'
  AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO deals (name, description, amount, stage, probability, expected_close_date, company_id, contact_id, owner_id, created_by)
SELECT 
    'Global Mfg Enterprise Deal',
    'Full enterprise package with premium support',
    750000.00,
    'qualification',
    20,
    CURRENT_DATE + INTERVAL '60 days',
    c.id,
    ct.id,
    u.id,
    u.id
FROM companies c, contacts ct, users u 
WHERE c.name = 'Global Manufacturing Ltd' 
  AND ct.email = 'rajesh.gupta@globalmfg.example.com'
  AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

-- =============================================
-- SAMPLE TASKS
-- =============================================
INSERT INTO tasks (title, description, priority, status, due_date, entity_type, entity_id, assigned_to, created_by)
SELECT 
    'Follow up on proposal',
    'Call Vikram to discuss the proposal and address any concerns',
    'high',
    'pending',
    CURRENT_TIMESTAMP + INTERVAL '2 days',
    'deal',
    d.id,
    u.id,
    u.id
FROM deals d, users u 
WHERE d.name = 'TechCorp CRM Implementation' AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO tasks (title, description, priority, status, due_date, entity_type, entity_id, assigned_to, created_by)
SELECT 
    'Schedule demo',
    'Arrange product demo for Global Manufacturing team',
    'medium',
    'pending',
    CURRENT_TIMESTAMP + INTERVAL '5 days',
    'deal',
    d.id,
    u.id,
    u.id
FROM deals d, users u 
WHERE d.name = 'Global Mfg Enterprise Deal' AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO tasks (title, description, priority, status, due_date, entity_type, entity_id, assigned_to, created_by)
SELECT 
    'Qualify lead requirements',
    'Conduct discovery call to understand their specific requirements',
    'high',
    'in_progress',
    CURRENT_TIMESTAMP + INTERVAL '1 day',
    'lead',
    l.id,
    u.id,
    u.id
FROM leads l, users u 
WHERE l.email = 'sunita.reddy@pharmaplus.example.com' AND u.email = 'sales2@crm.local'
ON CONFLICT DO NOTHING;

-- =============================================
-- SAMPLE INTERACTIONS
-- =============================================
INSERT INTO interactions (type, subject, description, outcome, duration_minutes, entity_type, entity_id, created_by, created_at)
SELECT 
    'call',
    'Initial discovery call',
    'Discussed current pain points and requirements. They are using spreadsheets currently.',
    'positive',
    30,
    'contact',
    ct.id,
    u.id,
    CURRENT_TIMESTAMP - INTERVAL '7 days'
FROM contacts ct, users u 
WHERE ct.email = 'vikram.mehta@techcorp.example.com' AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO interactions (type, subject, description, outcome, duration_minutes, entity_type, entity_id, created_by, created_at)
SELECT 
    'meeting',
    'Product Demo',
    'Conducted 1-hour product demo. Team was impressed with the dashboard and reporting features.',
    'positive',
    60,
    'deal',
    d.id,
    u.id,
    CURRENT_TIMESTAMP - INTERVAL '3 days'
FROM deals d, users u 
WHERE d.name = 'TechCorp CRM Implementation' AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

INSERT INTO interactions (type, subject, description, outcome, duration_minutes, entity_type, entity_id, created_by, created_at)
SELECT 
    'email',
    'Proposal sent',
    'Sent detailed proposal with pricing breakdown and implementation timeline.',
    'neutral',
    NULL,
    'deal',
    d.id,
    u.id,
    CURRENT_TIMESTAMP - INTERVAL '1 day'
FROM deals d, users u 
WHERE d.name = 'TechCorp CRM Implementation' AND u.email = 'sales1@crm.local'
ON CONFLICT DO NOTHING;

-- =============================================
-- DEFAULT SETTINGS
-- =============================================
INSERT INTO settings (key, value, description, user_id)
VALUES 
    ('currency', '"INR"', 'Default currency for deals', NULL),
    ('date_format', '"DD/MM/YYYY"', 'Default date format', NULL),
    ('fiscal_year_start', '"04"', 'Fiscal year start month', NULL),
    ('lead_scoring_enabled', 'true', 'Enable automatic lead scoring', NULL)
ON CONFLICT DO NOTHING;

-- =============================================
-- EMAIL TEMPLATES
-- =============================================
INSERT INTO email_templates (name, subject, body, category, is_active)
VALUES 
    ('Welcome Email', 'Welcome to {{company_name}}!', 'Dear {{first_name}},\n\nThank you for your interest in our CRM solution. We are excited to help you streamline your sales process.\n\nBest regards,\n{{sender_name}}', 'general', true),
    ('Follow Up', 'Following up on our conversation', 'Hi {{first_name}},\n\nI wanted to follow up on our recent conversation about {{topic}}. Do you have any questions I can help answer?\n\nBest regards,\n{{sender_name}}', 'sales', true),
    ('Proposal', 'Proposal for {{company_name}}', 'Dear {{first_name}},\n\nPlease find attached our proposal for {{product_name}}. I am happy to walk you through the details at your convenience.\n\nBest regards,\n{{sender_name}}', 'sales', true),
    ('Meeting Reminder', 'Reminder: Meeting scheduled for {{meeting_date}}', 'Hi {{first_name}},\n\nThis is a reminder about our scheduled meeting on {{meeting_date}} at {{meeting_time}}.\n\nAgenda: {{meeting_agenda}}\n\nLooking forward to speaking with you.\n\nBest regards,\n{{sender_name}}', 'meetings', true)
ON CONFLICT DO NOTHING;
