INSERT INTO app.centers (name, kind, city, address, phone, opening_hours) VALUES
('Centre de dépistage Démo Agdal', 'screening', 'Rabat', 'Adresse fictive, Agdal', '0500000001', 'Lun-Ven 8h30-16h30'),
('Clinique Démo Hay Riad', 'clinic', 'Rabat', 'Adresse fictive, Hay Riad', '0500000002', 'Lun-Sam 9h00-18h00'),
('Centre de santé Démo Temara', 'health_center', 'Temara', 'Adresse fictive, centre-ville', '0500000003', 'Lun-Ven 8h30-16h30');
-- Passages d'unités mobiles : DÉMONSTRATION (is_demo = true), à remplacer par les vrais passages.
INSERT INTO app.mobile_units (city, place, start_date, end_date, opening_hours, campaign, is_demo) VALUES
('Casablanca', 'Place Mohammed V (démo)', '2026-12-15', '2026-12-19', '9h00-16h00', 'Octobre Rose', true),
('Rabat', 'Esplanade Bab El Had (démo)', '2027-01-05', '2027-01-09', '9h00-16h00', 'Octobre Rose', true),
('Marrakech', 'Place Jemaa el-Fna (démo)', '2027-01-19', '2027-01-23', '9h00-15h00', 'Octobre Rose', true);
