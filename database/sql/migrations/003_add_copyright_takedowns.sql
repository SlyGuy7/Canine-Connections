-- Copyright (DMCA) takedowns and the repeat-infringer policy.
-- Stories can now be removed (status 'removed', with the reason), each copyright takedown
-- counts a strike against the author, and accounts with too many strikes are closed.
-- Run once, before deploying the matching backend and database workers.
USE adoption_center;

ALTER TABLE `users`
  ADD COLUMN `copyright_strikes` int NOT NULL DEFAULT 0,
  ADD COLUMN `is_banned` tinyint(1) NOT NULL DEFAULT 0;

ALTER TABLE `success_stories`
  MODIFY `status` enum('pending','approved','rejected','removed') NOT NULL DEFAULT 'pending',
  ADD COLUMN `removal_reason` enum('copyright','other','account_closed') DEFAULT NULL;
