-- Seed: synthetic supplier / godown directory demo rows.
-- These are NOT real businesses or quotes; every price is labelled COMMUNITY_SUBMITTED with a clear demo note.
insert into suppliers (id, name, type, materials, location, lat, lng, phone, created_by)
values
('d0000000-0000-4000-8000-000000000001', 'Shree Balaji Wholesale Market (Demo)', 'WHOLESALER',
  array['Rice', 'Wheat Flour', 'Pulses'], 'Delhi', 28.6562, 77.2410, '+91 90000 00001', null),
('d0000000-0000-4000-8000-000000000002', 'Mumbai Central Godown (Demo)', 'GODOWN',
  array['Packaging Material', 'Cartons', 'Plastic Crates'], 'Mumbai', 19.0760, 72.8777, '+91 90000 00002', null),
('d0000000-0000-4000-8000-000000000003', 'Bengaluru Wholesale Depot (Demo)', 'WHOLESALER',
  array['Coffee Beans', 'Sugar', 'Milk Powder'], 'Bengaluru', 12.9716, 77.5946, '+91 90000 00003', null),
('d0000000-0000-4000-8000-000000000004', 'Jaipur Textile Godown (Demo)', 'GODOWN',
  array['Cotton Fabric', 'Silk', 'Dye'], 'Jaipur', 26.9124, 75.7873, '+91 90000 00004', null),
('d0000000-0000-4000-8000-000000000005', 'Surat Fabric Manufacturer (Demo)', 'MANUFACTURER',
  array['Polyester Fabric', 'Cotton Fabric'], 'Surat', 21.1702, 72.8311, '+91 90000 00005', null),
('d0000000-0000-4000-8000-000000000006', 'Ludhiana Hardware Warehouse (Demo)', 'WAREHOUSE',
  array['Steel', 'Tools', 'Fasteners'], 'Ludhiana', 30.9010, 75.8573, '+91 90000 00006', null),
('d0000000-0000-4000-8000-000000000007', 'Hyderabad Spice Market (Demo)', 'SHOP',
  array['Chilli', 'Turmeric', 'Coriander'], 'Hyderabad', 17.3850, 78.4867, '+91 90000 00007', null),
('d0000000-0000-4000-8000-000000000008', 'Kolkata Packaging Supplier (Demo)', 'SHOP',
  array['Paper Bags', 'Cartons', 'Tape'], 'Kolkata', 22.5726, 88.3639, '+91 90000 00008', null);

insert into supplier_prices (id, supplier_id, material, unit, price, source_type, note, submitted_by, last_verified_at)
values
('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Rice', 'per quintal', 3200.00,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '2 days'),
('e0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'Wheat Flour', 'per 50 kg bag', 1850.00,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '2 days'),
('e0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', 'Packaging Material', 'per 100 boxes', 2400.00,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '5 days'),
('e0000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000003', 'Coffee Beans', 'per kg', 420.00,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '1 day'),
('e0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000004', 'Cotton Fabric', 'per metre', 210.00,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '7 days'),
('e0000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000005', 'Polyester Fabric', 'per metre', 95.00,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '3 days'),
('e0000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000006', 'Steel', 'per kg', 68.50,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '4 days'),
('e0000000-0000-4000-8000-000000000008', 'd0000000-0000-4000-8000-000000000007', 'Chilli', 'per kg', 180.00,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '1 day'),
('e0000000-0000-4000-8000-000000000009', 'd0000000-0000-4000-8000-000000000008', 'Cartons', 'per 50 pieces', 900.00,
  'COMMUNITY_SUBMITTED', 'Synthetic demo data — not a real quote', null, now() - interval '6 days');
