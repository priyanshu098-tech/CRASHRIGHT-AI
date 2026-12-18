-- CRASHRIGHT AI deterministic synthetic PoC seed
-- Run supabase/schema.sql first. Existing rows are preserved.
-- Capability fields: PoC seed data — verify with hospital.

insert into public.crashright_hospitals (id,name,lat,lon,segment,seed_notice) values
('aiims-bhubaneswar', 'AIIMS Bhubaneswar', 20.2286, 85.8289, 'Bhubaneswar', 'PoC seed data — verify with hospital'),
('capital-bhubaneswar', 'Capital Hospital Bhubaneswar', 20.266, 85.84, 'Bhubaneswar', 'PoC seed data — verify with hospital'),
('kims-bhubaneswar', 'KIMS Bhubaneswar', 20.244, 85.785, 'Bhubaneswar', 'PoC seed data — verify with hospital'),
('sum-ultimate', 'Sum Ultimate Medicare', 20.3, 85.82, 'Bhubaneswar', 'PoC seed data — verify with hospital'),
('scb-cuttack', 'SCB Medical College Cuttack', 20.465, 85.883, 'Cuttack', 'PoC seed data — verify with hospital'),
('ashwini-cuttack', 'Ashwini Hospital Cuttack', 20.475, 85.865, 'Cuttack', 'PoC seed data — verify with hospital'),
('khordha-dhh', 'Khordha District Headquarters Hospital', 20.183, 85.616, 'Khordha', 'PoC seed data — verify with hospital'),
('tangi-chc', 'Tangi Community Health Centre', 20.15, 85.55, 'Tangi', 'PoC seed data — verify with hospital')
on conflict (id) do nothing;

insert into public.crashright_hospital_capabilities (hospital_id,service,status,verifier,verified_at,ttl_minutes) values
('aiims-bhubaneswar', 'CT', 'available', 'seed', now() - interval '3600 seconds', 240),
('aiims-bhubaneswar', 'Neurosurgery', 'unavailable', 'seed', now() - interval '17280 seconds', 1440),
('aiims-bhubaneswar', 'Orthopaedics', 'available', 'seed', now() - interval '17280 seconds', 1440),
('aiims-bhubaneswar', 'BloodBank', 'available', 'seed', now() - interval '36720 seconds', 720),
('aiims-bhubaneswar', 'ICU', 'available', 'seed', now() - interval '1260 seconds', 30),
('aiims-bhubaneswar', 'Burns', 'unavailable', 'seed', now() - interval '17280 seconds', 1440),
('aiims-bhubaneswar', 'Paediatric', 'available', 'seed', now() - interval '17280 seconds', 1440),
('aiims-bhubaneswar', 'TraumaBay', 'available', 'seed', now() - interval '8640 seconds', 720),
('capital-bhubaneswar', 'CT', 'available', 'seed', now() - interval '18000 seconds', 240),
('capital-bhubaneswar', 'Neurosurgery', 'available', 'seed', now() - interval '17280 seconds', 1440),
('capital-bhubaneswar', 'Orthopaedics', 'available', 'seed', now() - interval '56160 seconds', 1440),
('capital-bhubaneswar', 'BloodBank', 'available', 'seed', now() - interval '8640 seconds', 720),
('capital-bhubaneswar', 'ICU', 'available', 'seed', now() - interval '360 seconds', 30),
('capital-bhubaneswar', 'Burns', 'unknown', 'seed', null, 1440),
('capital-bhubaneswar', 'Paediatric', 'unknown', 'seed', null, 1440),
('capital-bhubaneswar', 'TraumaBay', 'available', 'seed', now() - interval '32400 seconds', 720),
('kims-bhubaneswar', 'CT', 'available', 'seed', now() - interval '2880 seconds', 240),
('kims-bhubaneswar', 'Neurosurgery', 'available', 'seed', now() - interval '21600 seconds', 1440),
('kims-bhubaneswar', 'Orthopaedics', 'available', 'seed', now() - interval '17280 seconds', 1440),
('kims-bhubaneswar', 'BloodBank', 'available', 'seed', now() - interval '10800 seconds', 720),
('kims-bhubaneswar', 'ICU', 'available', 'seed', now() - interval '540 seconds', 30),
('kims-bhubaneswar', 'Burns', 'available', 'seed', now() - interval '47520 seconds', 1440),
('kims-bhubaneswar', 'Paediatric', 'available', 'seed', now() - interval '17280 seconds', 1440),
('kims-bhubaneswar', 'TraumaBay', 'available', 'seed', now() - interval '8640 seconds', 720),
('sum-ultimate', 'CT', 'available', 'seed', now() - interval '2160 seconds', 240),
('sum-ultimate', 'Neurosurgery', 'available', 'seed', now() - interval '12960 seconds', 1440),
('sum-ultimate', 'Orthopaedics', 'available', 'seed', now() - interval '12960 seconds', 1440),
('sum-ultimate', 'BloodBank', 'available', 'seed', now() - interval '6480 seconds', 720),
('sum-ultimate', 'ICU', 'available', 'seed', now() - interval '270 seconds', 30),
('sum-ultimate', 'Burns', 'available', 'seed', now() - interval '12960 seconds', 1440),
('sum-ultimate', 'Paediatric', 'available', 'seed', now() - interval '12960 seconds', 1440),
('sum-ultimate', 'TraumaBay', 'available', 'seed', now() - interval '6480 seconds', 720),
('scb-cuttack', 'CT', 'available', 'seed', now() - interval '10080 seconds', 240),
('scb-cuttack', 'Neurosurgery', 'available', 'seed', now() - interval '25920 seconds', 1440),
('scb-cuttack', 'Orthopaedics', 'available', 'seed', now() - interval '17280 seconds', 1440),
('scb-cuttack', 'BloodBank', 'available', 'seed', now() - interval '8640 seconds', 720),
('scb-cuttack', 'ICU', 'available', 'seed', now() - interval '2700 seconds', 30),
('scb-cuttack', 'Burns', 'available', 'seed', now() - interval '69120 seconds', 1440),
('scb-cuttack', 'Paediatric', 'available', 'seed', now() - interval '34560 seconds', 1440),
('scb-cuttack', 'TraumaBay', 'available', 'seed', now() - interval '8640 seconds', 720),
('ashwini-cuttack', 'CT', 'available', 'seed', now() - interval '12960 seconds', 240),
('ashwini-cuttack', 'Neurosurgery', 'unavailable', 'seed', now() - interval '17280 seconds', 1440),
('ashwini-cuttack', 'Orthopaedics', 'available', 'seed', now() - interval '17280 seconds', 1440),
('ashwini-cuttack', 'BloodBank', 'available', 'seed', now() - interval '47520 seconds', 720),
('ashwini-cuttack', 'ICU', 'available', 'seed', now() - interval '360 seconds', 30),
('ashwini-cuttack', 'Burns', 'unavailable', 'seed', now() - interval '17280 seconds', 1440),
('ashwini-cuttack', 'Paediatric', 'unknown', 'seed', null, 1440),
('ashwini-cuttack', 'TraumaBay', 'available', 'seed', now() - interval '17280 seconds', 720),
('khordha-dhh', 'CT', 'available', 'seed', now() - interval '8640 seconds', 240),
('khordha-dhh', 'Neurosurgery', 'unavailable', 'seed', now() - interval '17280 seconds', 1440),
('khordha-dhh', 'Orthopaedics', 'available', 'seed', now() - interval '17280 seconds', 1440),
('khordha-dhh', 'BloodBank', 'available', 'seed', now() - interval '8640 seconds', 720),
('khordha-dhh', 'ICU', 'unknown', 'seed', null, 30),
('khordha-dhh', 'Burns', 'unavailable', 'seed', now() - interval '17280 seconds', 1440),
('khordha-dhh', 'Paediatric', 'available', 'seed', now() - interval '34560 seconds', 1440),
('khordha-dhh', 'TraumaBay', 'available', 'seed', now() - interval '30240 seconds', 720),
('tangi-chc', 'CT', 'unknown', 'seed', null, 240),
('tangi-chc', 'Neurosurgery', 'unavailable', 'seed', now() - interval '17280 seconds', 1440),
('tangi-chc', 'Orthopaedics', 'available', 'seed', now() - interval '69120 seconds', 1440),
('tangi-chc', 'BloodBank', 'unknown', 'seed', null, 720),
('tangi-chc', 'ICU', 'unavailable', 'seed', now() - interval '360 seconds', 30),
('tangi-chc', 'Burns', 'unavailable', 'seed', now() - interval '17280 seconds', 1440),
('tangi-chc', 'Paediatric', 'available', 'seed', now() - interval '25920 seconds', 1440),
('tangi-chc', 'TraumaBay', 'available', 'seed', now() - interval '51840 seconds', 720)
on conflict (hospital_id,service) do nothing;

-- Insert a deterministic genesis only when the audit table is completely empty.
insert into public.crashright_audit_events (seq,ts_iso,incident_id,type,payload,prev_hash,hash)
select 1, '2026-01-01T00:00:00.000Z', 'SYSTEM', 'system_seeded', '{"hospitals":8,"capability_notice":"PoC seed data — verify with hospital","store":"supabase"}'::jsonb, '0000000000000000000000000000000000000000000000000000000000000000', 'a59f7c91ab2fd05f23443d2b82c2b3ac8649e4fc1432ee75a533ad037045b5bd'
where not exists (select 1 from public.crashright_audit_events)
on conflict do nothing;

-- Explicit genesis sequence values do not advance an identity sequence.
select setval('public.crashright_audit_events_seq_seq', (select coalesce(max(seq), 1) from public.crashright_audit_events), true);
