-- ==============================================================================
-- SHANTI COLLEGE OF EDUCATION - INSTITUTIONAL FEE SYSTEM SUPABASE SETUP
-- Copy and paste this script into your Supabase project's SQL Editor and click "Run".
-- ==============================================================================

-- 1. Create 'students' Table
CREATE TABLE IF NOT EXISTS public.students (
    id TEXT PRIMARY KEY,
    registration_no TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    father_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    whatsapp_no TEXT,
    stream TEXT,
    email TEXT,
    course TEXT NOT NULL CHECK (course IN ('JBT', 'B.Ed')),
    semester TEXT NOT NULL,
    roll_no TEXT NOT NULL,
    session TEXT NOT NULL,
    total_fees NUMERIC NOT NULL DEFAULT 0,
    paid_till_now NUMERIC NOT NULL DEFAULT 0,
    remaining_fees NUMERIC NOT NULL DEFAULT 0,
    fee_status TEXT NOT NULL CHECK (fee_status IN ('Paid', 'Partly Paid', 'Unpaid', 'Overdue')),
    next_due_date DATE,
    address TEXT,
    category TEXT CHECK (category IN ('General', 'OBC', 'SC', 'ST')),
    fee_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
    current_semester TEXT DEFAULT 'Sem 1',
    semester_fees JSONB NOT NULL DEFAULT '[]'::jsonb,
    payment_history JSONB NOT NULL DEFAULT '[]'::jsonb,
    discount_amount NUMERIC DEFAULT 0,
    scholarship_applied TEXT,
    last_reminder_sent TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ensure columns exist if table was previously created
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS whatsapp_no TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS stream TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS current_semester TEXT DEFAULT 'Sem 1';
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS semester_fees JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS scholarship_applied TEXT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS last_reminder_sent TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS notes TEXT;

-- 2. Create 'audit_logs' Table
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id TEXT PRIMARY KEY,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    action TEXT NOT NULL,
    details TEXT NOT NULL,
    staff_name TEXT NOT NULL,
    course TEXT CHECK (course IN ('JBT', 'B.Ed')),
    type TEXT NOT NULL CHECK (type IN ('PAYMENT', 'STUDENT_ADD', 'STUDENT_EDIT', 'REMINDER', 'SETTINGS'))
);

-- Ensure 'course' column exists so each portal can filter its own audit trail
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS course TEXT;

-- 3. Create 'fee_rules' Table (Drop legacy structure if it exists to ensure composite primary key)
DROP TABLE IF EXISTS public.fee_rules CASCADE;

CREATE TABLE public.fee_rules (
    course TEXT NOT NULL CHECK (course IN ('JBT', 'B.Ed')),
    session TEXT NOT NULL DEFAULT '2026-2027',
    tuition_fee NUMERIC NOT NULL DEFAULT 0,
    admission_fee NUMERIC NOT NULL DEFAULT 0,
    exam_fee NUMERIC NOT NULL DEFAULT 0,
    library_fee NUMERIC NOT NULL DEFAULT 0,
    development_fee NUMERIC NOT NULL DEFAULT 0,
    lab_fee NUMERIC NOT NULL DEFAULT 0,
    late_fee_per_day NUMERIC NOT NULL DEFAULT 50,
    seat_type_fees JSONB NOT NULL DEFAULT '[]'::jsonb,
    scholarship_discounts JSONB NOT NULL DEFAULT '{"SC": 10000, "ST": 10000, "OBC": 5000, "General": 0}'::jsonb,
    period_fees JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (course, session)
);

-- Manual semester/session split overrides keyed by period name, e.g. {"Sem 1": 20000}.
-- An empty object means every period falls back to the equal split of the tuition fee.
ALTER TABLE public.fee_rules ADD COLUMN IF NOT EXISTS period_fees JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Create 'student_logins' Table (self-service student portal credentials)
-- The initial password is students.phone, so only a changed password needs
-- storing here, alongside sign-in activity for the staff access register.
CREATE TABLE IF NOT EXISTS public.student_logins (
    registration_no TEXT PRIMARY KEY,
    custom_password TEXT,
    password_changed_at TIMESTAMP WITH TIME ZONE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    login_count INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Enable Row Level Security (RLS) & Public Access Policies for Web Application
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_logins ENABLE ROW LEVEL SECURITY;

-- Create Policies allowing anonymous/public read, insert, update access for web portal operations
CREATE POLICY "Allow public select on students" ON public.students FOR SELECT USING (true);
CREATE POLICY "Allow public insert on students" ON public.students FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on students" ON public.students FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on students" ON public.students FOR DELETE USING (true);

CREATE POLICY "Allow public select on audit_logs" ON public.audit_logs FOR SELECT USING (true);
CREATE POLICY "Allow public insert on audit_logs" ON public.audit_logs FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow public select on fee_rules" ON public.fee_rules FOR SELECT USING (true);
CREATE POLICY "Allow public upsert on fee_rules" ON public.fee_rules FOR ALL USING (true);

CREATE POLICY "Allow public select on student_logins" ON public.student_logins FOR SELECT USING (true);
CREATE POLICY "Allow public upsert on student_logins" ON public.student_logins FOR ALL USING (true);

-- Insert Default Prescribed Fee Rules for JBT & B.Ed
INSERT INTO public.fee_rules (course, session, tuition_fee, admission_fee, exam_fee, library_fee, development_fee, lab_fee, late_fee_per_day, scholarship_discounts)
VALUES 
    ('JBT', '2026-2027', 45000, 5000, 4000, 3000, 5000, 3000, 50, '{"SC": 10000, "ST": 10000, "OBC": 5000, "General": 0}'::jsonb),
    ('B.Ed', '2026-2027', 55000, 6000, 5000, 4000, 5000, 3000, 75, '{"SC": 12000, "ST": 12000, "OBC": 6000, "General": 0}'::jsonb)
ON CONFLICT (course, session) DO NOTHING;

-- Seed Initial Student Records (JBT & B.Ed)
INSERT INTO public.students (
    id, registration_no, name, father_name, phone, email, course, semester, roll_no, session, 
    total_fees, paid_till_now, remaining_fees, fee_status, next_due_date, address, category, 
    fee_breakdown, payment_history
) VALUES 
(
    'STU-JBT-001', 'REG-2024-JBT-01', 'Aarav Sharma', 'Sanjay Sharma', '9816012345', 'aarav.sharma@gmail.com',
    'JBT', '1st Year', 'JBT-24-001', '2024-2026', 65000, 35000, 30000, 'Partly Paid', '2024-11-15',
    'VPO Chamiyana, Tehsil & Distt Shimla, HP', 'General',
    '{"tuitionFee": 45000, "admissionFee": 5000, "examFee": 4000, "libraryFee": 3000, "developmentFee": 5000, "labFee": 3000}'::jsonb,
    '[{"id": "RCP-2024-101", "amount": 35000, "date": "2024-07-15", "mode": "UPI", "transactionRef": "UPI/409182736", "remark": "1st Installment Paid"}]'::jsonb
),
(
    'STU-BED-001', 'REG-2024-BED-01', 'Ananya Thakur', 'Rajinder Thakur', '9816067890', 'ananya.thakur@gmail.com',
    'B.Ed', '1st Semester', 'BED-24-001', '2024-2026', 78000, 78000, 0, 'Paid', '2025-03-31',
    'Lower Bazaar, Solan, HP', 'SC',
    '{"tuitionFee": 55000, "admissionFee": 6000, "examFee": 5000, "libraryFee": 4000, "developmentFee": 5000, "labFee": 3000}'::jsonb,
    '[{"id": "RCP-2024-201", "amount": 78000, "date": "2024-07-20", "mode": "NEFT", "transactionRef": "NEFT/SBIN890123", "remark": "Full Annual Fee Paid"}]'::jsonb
)
ON CONFLICT (id) DO NOTHING;
