ALTER TABLE movies
    ADD COLUMN genre text NOT NULL DEFAULT 'Film',
    ADD COLUMN secondary_genre text NOT NULL DEFAULT '',
    ADD COLUMN age_rating text NOT NULL DEFAULT '',
    ADD COLUMN description text NOT NULL DEFAULT '',
    ADD COLUMN art_key text NOT NULL DEFAULT 'horizon' CHECK (art_key ~ '^[a-z0-9_-]+$');
