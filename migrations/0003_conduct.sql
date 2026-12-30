-- Earlier boards have no record of the company's final ratings.
ALTER TABLE scores ADD COLUMN ethics INTEGER CHECK (ethics BETWEEN 0 AND 100);
ALTER TABLE scores ADD COLUMN reputation INTEGER CHECK (reputation BETWEEN 0 AND 100);
DROP INDEX IF EXISTS scores_board;
CREATE INDEX scores_board ON scores(
  version, years, checked DESC, (ethics + reputation) DESC, cents DESC, entry
) WHERE checked <> 2;
