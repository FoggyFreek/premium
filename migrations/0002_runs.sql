-- 0 waiting for a replay, 1 replayed, 2 could not be reproduced (hidden).
ALTER TABLE scores ADD COLUMN checked INTEGER NOT NULL DEFAULT 0;
-- Packed decisions, kept until the replay succeeds.
ALTER TABLE scores ADD COLUMN run TEXT;
