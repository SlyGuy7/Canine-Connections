-- Adds the application answers the form collected but never saved.
-- Run once, before deploying the matching backend and database workers.
USE adoption_center;

ALTER TABLE `adoption_applications`
  ADD COLUMN `household_size` varchar(50) DEFAULT NULL AFTER `children_ages`,
  ADD COLUMN `hours_alone` text AFTER `household_size`,
  ADD COLUMN `handling_destruction` text AFTER `hours_alone`,
  ADD COLUMN `allergies` text AFTER `handling_destruction`;
