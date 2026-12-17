INSERT INTO movies (id, title, duration_minutes, genre, secondary_genre, age_rating, art_key, description)
VALUES
    ('40000000-0000-0000-0000-000000000001', 'Beyond the Horizon', 110, 'Science fiction', 'Adventure', '12+', 'horizon',
     'A crew searching for a new home for humanity follows a mysterious signal to a distant planet.'),
    ('40000000-0000-0000-0000-000000000002', 'Redline', 99, 'Action', 'Drama', '16+', 'pulse',
     'Two brothers race through the streets of Almaty. By sunrise, only one can claim the prize they dreamed of as children.'),
    ('40000000-0000-0000-0000-000000000003', 'Summer by the Lake', 105, 'Romance', 'Comedy', '12+', 'summer',
     'A chance meeting by the lake gives two old friends a second chance at their last summer together.'),
    ('40000000-0000-0000-0000-000000000004', 'The Hidden Forest', 92, 'Animation', 'Adventure', '6+', 'island',
     'A little panda with a big backpack follows the fireflies to bring the missing stars back to the sky.'),
    ('40000000-0000-0000-0000-000000000005', 'In the Mist', 101, 'Thriller', 'Mystery', '16+', 'fog',
     'Ten years after an expedition vanished, its radio signal brings a detective back to a mountain town.')
ON CONFLICT (id) DO UPDATE SET
    title = excluded.title, genre = excluded.genre, secondary_genre = excluded.secondary_genre,
    age_rating = excluded.age_rating, art_key = excluded.art_key, description = excluded.description;
