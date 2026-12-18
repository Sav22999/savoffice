<?php
/**
 * SavPhotos — the photos and videos of SavDrive, by the day they were taken, with albums and the backup of a phone.
 *
 * SavPhotos has no accounts, files or space of its own: they are the ones of SavDrive. Its pages are in ../savphotos/,
 * its API is here, inside the API of SavDrive (api/?r=photos.*), so the session (the cookie of SavDrive), the uploads in
 * pieces, the trash, the stars and the space are the same. A photo is a file of SavDrive (image/* or video/*); SavPhotos
 * adds what it read from it (date taken, size in pixels, place, camera) and the albums.
 *
 * Who can use it: the master admins always; everybody else as an admin chooses in the panel of SavPhotos
 * (photo_users.enabled), or the default for whoever has no choice of their own (meta photos_default: off at the start,
 * while SavPhotos is being tried). An account must also be able to use SavDrive (confirmed and activated).
 *
 * Tables (with the prefix of SavDrive, created here the first time: meta photos_schema):
 *   photo_users  user_id, enabled (NULL = the default), changed_at, seen_at (the last visit), prefs (settings of the app)
 *   photo_meta   node_id, user_id, bkey (the content that was read: a file replaced is read again), taken_at (the local time
 *                of the camera), taken_src (exif | meta: read by the browser in the file | mp4 | modified: date of the file
 *                on the device | file: when it arrived), width, height, duration (s), lat, lon, camera, hash (SHA-256
 *                computed by the browser: a photo already there is not sent again)
 *   albums       id, uid, user_id, name, cover_id (a node), share_token (a link anyone can open), created_at, updated_at
 *   album_items  album_id, node_id, added_at
 *   (2) photo_meta also keeps: meta_v (how it was read: 2 = with every detail), exif (JSON: lens, exposure, altitude,
 *                IPTC… lib/exif.php), place, region, country (the nearest town, named offline: lib/geo/), search (the words
 *                it can be found by: places in many languages, camera, lens, keywords), phash (what the picture looks
 *                like, 256 bits: two copies of the same photo at another size or quality look the same), faces_bkey
 *                (the content whose faces were looked for)
 *   photo_people id, uid, user_id, name (NULL: not named yet), contact (the code of the contact in SavContacts), centroid
 *                (the mean of its faces), faces, hidden, me (1: the person who owns the account, one at most), created_at,
 *                updated_at
 *   photo_faces  id, user_id, node_id, bkey, person_id, x, y, w, h (the box, ten-thousandths of the picture), score,
 *                descriptor (128 numbers made in the browser by the model of face-api, ../savphotos/vendor/), crop (a small
 *                JPEG of the face), manual (chosen by the person: never moved by itself), created_at
 *   photo_notdup user_id, a, b: two photos the person said are not copies of each other
 *
 * Small pictures: <bkey>.t.jpg next to the file, as for the cards of SavDrive (lib/files.php thumb_path): made by GD for
 * the pictures it reads, or sent by the browser (photos.thumbset) for what GD cannot read (HEIC in Safari, videos).
 */

declare(strict_types=1);

require_once __DIR__ . '/exif.php';

const PHOTOS_SCHEMA = 17;
/** What the photos of an album can be kept from (albums.noscan): the search of people, animals, kinds, copies, and Memories. */
const NOSCAN_KINDS = ['faces', 'animals', 'cats', 'dupes', 'memories'];
// the animals SavPhotos recognises (COCO-SSD, in the browser): their names in photo_meta.animals, and the words a search
// finds them by (English and Italian; "animals", "pet" any of them)
const ANIMAL_KINDS = ['dog', 'cat', 'bird', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe'];
const ANIMAL_WORDS = [
    'dog' => ['dog', 'dogs', 'puppy', 'cane', 'cani', 'cagnolino', 'cagnolini', 'cucciolo', 'cuccioli'],
    'cat' => ['cat', 'cats', 'kitten', 'kitty', 'gatto', 'gatti', 'gatta', 'gatte', 'gattino', 'gattini', 'micio', 'mici'],
    'bird' => ['bird', 'birds', 'uccello', 'uccelli', 'uccellino', 'uccellini'],
    'horse' => ['horse', 'horses', 'pony', 'cavallo', 'cavalli'],
    'sheep' => ['sheep', 'lamb', 'pecora', 'pecore', 'agnello', 'agnelli'],
    'cow' => ['cow', 'cows', 'cattle', 'mucca', 'mucche', 'vacca', 'vacche'],
    'elephant' => ['elephant', 'elephants', 'elefante', 'elefanti'],
    'bear' => ['bear', 'bears', 'orso', 'orsi'],
    'zebra' => ['zebra', 'zebras', 'zebre'],
    'giraffe' => ['giraffe', 'giraffes', 'giraffa'],
    '*' => ['animal', 'animals', 'pet', 'pets', 'animale', 'animali'],
];
// the kinds of photo (the settings: "Kinds of photo"). people and animals come from what is found already (faces, animals);
// the others from MobileNet in the browser (photo_meta.cats, cats.js)
const CAT_SEEN = ['landscape', 'food', 'plants', 'city', 'vehicles', 'documents', 'screenshots'];
// Learning from the corrections by hand (kinds of photo and animals, learn_*): each photo corrected is an example, and a
// photo that looks like examples follows them. Two looks are compared by how much of what MobileNet sees in them is the
// same (0: nothing, 1: the same; the Bhattacharyya coefficient of its probabilities, from their 32 likeliest classes).
const LEARN_LOOK = 96;      // bytes of a look: 32 × (class 0..1000: 2 bytes, square root of its probability × 255: 1 byte)
// Measured: different photos 0.1-0.3, photos of one series 0.55-0.75, copies of one photo (RAW + JPEG, sent by a chat) 0.73-0.86
const LEARN_NEAR = 0.5;     // an example this alike counts, more the more alike: weight ((like - NEAR) / (1 - NEAR))²
const LEARN_ENOUGH = 0.2;   // the weight of the examples together that outvotes the model: one example 0.73 alike, two 0.66, five 0.6
const LEARN_SHARE = 0.65;   // …when this share of it says the same (otherwise the model decides)
const CAT_KINDS = ['people', 'animals', 'landscape', 'food', 'plants', 'city', 'vehicles', 'documents', 'screenshots'];
const CAT_WORDS = [
    'people' => ['people', 'person', 'persons', 'portrait', 'portraits', 'persone', 'persona', 'ritratto', 'ritratti', 'gente'],
    'landscape' => ['landscape', 'landscapes', 'nature', 'mountain', 'mountains', 'sea', 'beach', 'lake', 'paesaggio', 'paesaggi', 'natura', 'montagna', 'montagne', 'mare', 'spiaggia', 'lago'],
    'food' => ['food', 'meal', 'meals', 'dish', 'drink', 'drinks', 'cibo', 'cibi', 'piatto', 'piatti', 'pranzo', 'cena', 'bevande', 'pizza'],
    'plants' => ['plant', 'plants', 'flower', 'flowers', 'mushroom', 'mushrooms', 'pianta', 'piante', 'fiore', 'fiori', 'fungo', 'funghi'],
    'city' => ['city', 'cities', 'building', 'buildings', 'monument', 'monuments', 'street', 'città', 'citta', 'edificio', 'edifici', 'monumento', 'monumenti', 'strada', 'chiesa'],
    'vehicles' => ['vehicle', 'vehicles', 'car', 'cars', 'boat', 'boats', 'plane', 'train', 'bike', 'veicolo', 'veicoli', 'auto', 'macchina', 'barca', 'barche', 'aereo', 'treno', 'bici', 'moto'],
    'documents' => ['document', 'documents', 'receipt', 'receipts', 'paper', 'documento', 'documenti', 'scontrino', 'scontrini', 'ricevuta', 'foglio'],
    'screenshots' => ['screenshot', 'screenshots', 'screen', 'schermata', 'schermate', 'screen shot'],
];
const PHOTO_ADD_DIR = 'Added to albums'; // inside the folder of SavPhotos: a folder for each album whose link lets people add (photos.pub.add.*)
const PHOTO_ADD_MAX = 4 * 1024 * 1024 * 1024; // the biggest file a visitor can add to an album (and always within the space of its owner)
const PHOTO_META_V = 2;                    // photo_meta.meta_v: rows read before are read again (every detail, the place)
// Who each face is, is decided in the browser (../savphotos/assets/match.js, with the rules of matching): the server keeps
// the faces, their people and what is asked, and gives the browser what it needs to decide (faces_model, photos.faces.list).
// With Settings › Where faces are recognised: "device and server", the server decides instead (faces_on_server).
const FACE_MAX_PER_PHOTO = 40;
const PHOTO_ROOT = 'SavPhotos';           // the folder of My drive the photos sent from SavPhotos go into, by year
const PHOTO_THUMB_MAX = 700000;            // bytes of a small picture sent by the browser
const PHOTO_PAGE = 240;                    // photos in one answer of photos.list
/** A photo or a video (SVG is a drawing, not a photo). The table of the files is always "n". */
const PHOTO_MEDIA = "((n.mime LIKE 'image/%' AND n.mime <> 'image/svg+xml') OR n.mime LIKE 'video/%' OR LOWER(n.name) REGEXP '\\\\.(" . RAW_EXT . ")$')";
/** The RAW file of a camera (by its extension: its MIME is often a generic one). */
const PHOTO_IS_RAW = "LOWER(n.name) REGEXP '\\\\.(" . RAW_EXT . ")$'";
/** The kind of file shown on a photo and chosen in the settings: jpeg, png, gif, heic, webp, raw, video, other. */
const PHOTO_FMT = "(CASE WHEN n.mime LIKE 'video/%' THEN 'video' WHEN " . PHOTO_IS_RAW . " THEN 'raw' WHEN n.mime = 'image/jpeg' THEN 'jpeg' WHEN n.mime = 'image/png' THEN 'png'
    WHEN n.mime = 'image/gif' THEN 'gif' WHEN n.mime IN ('image/heic','image/heif') THEN 'heic' WHEN n.mime = 'image/webp' THEN 'webp' ELSE 'other' END)";
const PHOTO_FMTS = ['jpeg', 'png', 'gif', 'heic', 'webp', 'raw', 'other', 'video'];
/** The base of a name without its extension ("IMG_1.JPG" -> "img_1"), in SQL, for the table $a. */
function photo_base_sql(string $a): string
{
    return photos_base_ok() ? "$a.photo_base" : photo_base_expr("$a.name");
}
/** The name in $col without its extension, in lower case (as SQL). */
function photo_base_expr(string $col): string
{
    return "LOWER(LEFT($col, CHAR_LENGTH($col) - CHAR_LENGTH(SUBSTRING_INDEX($col, '.', -1)) - 1))";
}
/** Whether the files have their name without extension, indexed (photos_schema 8 done). */
function photos_base_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = (bool)db()->query('SHOW INDEX FROM ' . t('nodes') . " WHERE Key_name = 'ix_photo_base'")->fetchColumn(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}
/**
 * JPEG + RAW: a camera that saves both makes two files with the same name in the same folder. The RAW is shown as part
 * of its JPEG (or HEIC): "pair" of the JPEG is 1, and the RAW is left out of the lists.
 */
function photo_pair_sql(): string
{
    $same = "SELECT 1 FROM " . t('nodes') . " j WHERE j.user_id = n.user_id AND j.parent_id <=> n.parent_id AND j.kind = 'file' AND j.trashed_at IS NULL AND j.id <> n.id AND " . photo_base_sql('j') . ' = ' . photo_base_sql('n');
    return "(CASE WHEN n.mime IN ('image/jpeg','image/heic','image/heif') THEN EXISTS($same AND LOWER(j.name) REGEXP '\\\\.(" . RAW_EXT . ")$') ELSE 0 END)";
}
function photo_companion_sql(): string
{
    $same = "SELECT 1 FROM " . t('nodes') . " j WHERE j.user_id = n.user_id AND j.parent_id <=> n.parent_id AND j.kind = 'file' AND j.trashed_at IS NULL AND j.id <> n.id AND " . photo_base_sql('j') . ' = ' . photo_base_sql('n');
    return "(" . PHOTO_IS_RAW . " AND EXISTS($same AND j.mime IN ('image/jpeg','image/heic','image/heif')))";
}

// ---------------------------------------------------------------- tables

function photos_schema(): void
{
    static $done = false;
    if ($done) return;
    $done = true;
    if ((int)setting('photos_schema', '0') >= PHOTOS_SCHEMA) return;
    // an update the database refuses never stops SavPhotos: the error goes to the log, it is tried again next time
    try { photos_schema_run(); } catch (Throwable $e) { error_log('SavPhotos schema ' . PHOTOS_SCHEMA . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine()); }
}

function photos_schema_run(): void
{
    $p = (string)config_value('prefix', 'dr_');
    $e = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
    $fk = fn(string $name, string $col, string $table) => "CONSTRAINT `fk_{$p}{$name}` FOREIGN KEY (`$col`) REFERENCES " . ($table === 'users' ? t('users') : "`{$p}$table`") . " (`id`) ON DELETE CASCADE"; // the accounts of the suite
    foreach ([
        "CREATE TABLE IF NOT EXISTS `{$p}photo_users` (
            `user_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `enabled` TINYINT(1) NULL,
            `changed_at` DATETIME NULL,
            `seen_at` DATETIME NULL,
            `prefs` TEXT NULL,
            " . $fk('phu_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}photo_meta` (
            `node_id` INT UNSIGNED NOT NULL PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `bkey` CHAR(32) NOT NULL,
            `taken_at` DATETIME NOT NULL,
            `taken_src` VARCHAR(8) NOT NULL DEFAULT 'file',
            `width` INT UNSIGNED NULL,
            `height` INT UNSIGNED NULL,
            `duration` INT UNSIGNED NULL,
            `lat` DECIMAL(9,6) NULL,
            `lon` DECIMAL(9,6) NULL,
            `camera` VARCHAR(80) NULL,
            `hash` CHAR(64) NULL,
            KEY `ix_user_taken` (`user_id`, `taken_at`),
            KEY `ix_user_hash` (`user_id`, `hash`),
            " . $fk('phm_node', 'node_id', 'nodes') . ",
            " . $fk('phm_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}albums` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `uid` CHAR(16) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(120) NOT NULL,
            `cover_id` INT UNSIGNED NULL,
            `share_token` CHAR(32) NULL,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_uid` (`uid`),
            UNIQUE KEY `uq_share` (`share_token`),
            KEY `ix_user` (`user_id`),
            " . $fk('alb_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}album_items` (
            `album_id` INT UNSIGNED NOT NULL,
            `node_id` INT UNSIGNED NOT NULL,
            `added_at` DATETIME NOT NULL,
            PRIMARY KEY (`album_id`, `node_id`),
            KEY `ix_node` (`node_id`),
            " . $fk('ali_album', 'album_id', 'albums') . ",
            " . $fk('ali_node', 'node_id', 'nodes') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}photo_people` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `uid` CHAR(16) NOT NULL,
            `user_id` INT UNSIGNED NOT NULL,
            `name` VARCHAR(120) NULL,
            `contact` VARCHAR(16) NULL,
            `centroid` BLOB NULL,
            `faces` INT UNSIGNED NOT NULL DEFAULT 0,
            `hidden` TINYINT(1) NOT NULL DEFAULT 0,
            `me` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            UNIQUE KEY `uq_uid` (`uid`),
            KEY `ix_user` (`user_id`),
            " . $fk('php_user', 'user_id', 'users') . "
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}photo_faces` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `node_id` INT UNSIGNED NOT NULL,
            `bkey` CHAR(32) NOT NULL,
            `person_id` INT UNSIGNED NULL,
            `x` SMALLINT UNSIGNED NOT NULL,
            `y` SMALLINT UNSIGNED NOT NULL,
            `w` SMALLINT UNSIGNED NOT NULL,
            `h` SMALLINT UNSIGNED NOT NULL,
            `score` SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            `descriptor` BLOB NOT NULL,
            `crop` MEDIUMBLOB NULL,
            `manual` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            KEY `ix_user_person` (`user_id`, `person_id`),
            KEY `ix_node` (`node_id`),
            " . $fk('phf_node', 'node_id', 'nodes') . ",
            " . $fk('phf_user', 'user_id', 'users') . ",
            CONSTRAINT `fk_{$p}phf_person` FOREIGN KEY (`person_id`) REFERENCES `{$p}photo_people` (`id`) ON DELETE SET NULL
        ) $e",
        "CREATE TABLE IF NOT EXISTS `{$p}photo_notdup` (
            `user_id` INT UNSIGNED NOT NULL,
            `a` INT UNSIGNED NOT NULL,
            `b` INT UNSIGNED NOT NULL,
            PRIMARY KEY (`user_id`, `a`, `b`),
            " . $fk('phn_a', 'a', 'nodes') . ",
            " . $fk('phn_b', 'b', 'nodes') . ",
            " . $fk('phn_user', 'user_id', 'users') . "
        ) $e",
    ] as $sql) db()->exec($sql);
    // 2: every detail of a photo, its place, what it looks like, its faces
    $cols = array_column(db()->query("SHOW COLUMNS FROM `{$p}photo_meta`")->fetchAll(), 'Field');
    $add = [];
    foreach (['meta_v' => 'TINYINT UNSIGNED NOT NULL DEFAULT 0', 'exif' => 'TEXT NULL', 'place' => 'VARCHAR(120) NULL', 'region' => 'VARCHAR(120) NULL', 'country' => 'CHAR(2) NULL',
                 'search' => 'TEXT NULL', 'phash' => 'CHAR(64) NULL', 'faces_bkey' => 'CHAR(32) NULL'] as $c => $def) if (!in_array($c, $cols, true)) $add[] = "ADD COLUMN `$c` $def";
    if ($add) db()->exec("ALTER TABLE `{$p}photo_meta` " . implode(', ', $add));
    // 3: the person who is the owner of the account ("Me")
    if (!in_array('me', array_column(db()->query("SHOW COLUMNS FROM `{$p}photo_people`")->fetchAll(), 'Field'), true)) db()->exec("ALTER TABLE `{$p}photo_people` ADD COLUMN `me` TINYINT(1) NOT NULL DEFAULT 0 AFTER `hidden`");
    // 4: albums whose link lets people add photos (share_add), the folder where those go (inbox_id), who added each one
    $cols = array_column(db()->query("SHOW COLUMNS FROM `{$p}albums`")->fetchAll(), 'Field');
    if (!in_array('share_add', $cols, true)) db()->exec("ALTER TABLE `{$p}albums` ADD COLUMN `share_add` TINYINT(1) NOT NULL DEFAULT 0 AFTER `share_token`, ADD COLUMN `inbox_id` INT UNSIGNED NULL AFTER `share_add`");
    if (!in_array('added_by', array_column(db()->query("SHOW COLUMNS FROM `{$p}album_items`")->fetchAll(), 'Field'), true)) db()->exec("ALTER TABLE `{$p}album_items` ADD COLUMN `added_by` VARCHAR(80) NULL");
    // 5: faces SavPhotos is not sure of (doubt: the people it may be, it asks), faces not counted in the mean (sure = 0),
    // people marked as looking alike (alike: their ids)
    $cols = array_column(db()->query("SHOW COLUMNS FROM `{$p}photo_faces`")->fetchAll(), 'Field');
    if (!in_array('sure', $cols, true)) db()->exec("ALTER TABLE `{$p}photo_faces` ADD COLUMN `sure` TINYINT(1) NOT NULL DEFAULT 1 AFTER `manual`, ADD COLUMN `doubt` VARCHAR(60) NULL AFTER `sure`");
    if (!in_array('alike', array_column(db()->query("SHOW COLUMNS FROM `{$p}photo_people`")->fetchAll(), 'Field'), true)) db()->exec("ALTER TABLE `{$p}photo_people` ADD COLUMN `alike` VARCHAR(255) NULL AFTER `me`");
    // 6: the merges of two people ("Same person as…"), to separate them again: who the one that went was, which faces
    // moved, what the other one was called before. Only for «Undo»: when the database refuses it (its link to the accounts
    // first), without that link; refused anyway, SavPhotos goes on without it (photos_merges_ok) and the error is in the log
    $merges = "CREATE TABLE IF NOT EXISTS `{$p}photo_merges` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `into_id` INT UNSIGNED NOT NULL,
            `from_uid` CHAR(16) NOT NULL,
            `from_name` VARCHAR(120) NULL,
            `from_contact` VARCHAR(16) NULL,
            `from_me` TINYINT(1) NOT NULL DEFAULT 0,
            `from_hidden` TINYINT(1) NOT NULL DEFAULT 0,
            `from_alike` VARCHAR(255) NULL,
            `into_name` VARCHAR(120) NULL,
            `into_contact` VARCHAR(16) NULL,
            `into_me` TINYINT(1) NOT NULL DEFAULT 0,
            `face_id` INT UNSIGNED NULL,
            `faces` MEDIUMTEXT NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_into` (`into_id`),
            KEY `ix_user` (`user_id`)%s
        ) $e";
    try { db()->exec(sprintf($merges, ",\n            " . $fk('phm_user', 'user_id', 'users'))); } catch (Throwable $e1) {
        error_log('SavPhotos schema 6 (with the link to the accounts): ' . $e1->getMessage());
        try { db()->exec(sprintf($merges, '')); } catch (Throwable $e2) { error_log('SavPhotos schema 6: ' . $e2->getMessage()); }
    }
    // 7: the animals found in a photo (animals: their kinds, ANIMAL_KINDS) and the content looked at (animals_bkey). Refused,
    // SavPhotos goes on without them (photos_animals_ok) and the error is in the log
    try {
        $cols = array_column(db()->query("SHOW COLUMNS FROM `{$p}photo_meta`")->fetchAll(), 'Field');
        if (!in_array('animals', $cols, true)) db()->exec("ALTER TABLE `{$p}photo_meta` ADD COLUMN `animals` VARCHAR(80) NULL, ADD COLUMN `animals_bkey` CHAR(32) NULL");
    } catch (Throwable $e) { error_log('SavPhotos schema 7: ' . $e->getMessage()); }
    // 8: the name of each file without its extension, in lower case (computed by the database, not stored) and indexed: a
    // JPEG finds its RAW (photo_companion_sql) at once, instead of reading the whole folder for each photo of a page (seconds
    // with thousands of files in one folder). Refused, the same is computed each time (photo_base_sql)
    try {
        $cols = array_column(db()->query("SHOW COLUMNS FROM `{$p}nodes`")->fetchAll(), 'Field');
        if (!in_array('photo_base', $cols, true)) db()->exec("ALTER TABLE `{$p}nodes` ADD COLUMN `photo_base` VARCHAR(255) AS (" . photo_base_expr('name') . ") VIRTUAL, ADD INDEX `ix_photo_base` (`user_id`, `photo_base`, `parent_id`)");
    } catch (Throwable $e) { error_log('SavPhotos schema 8: ' . $e->getMessage()); }
    // 9: what was corrected by hand: the animals of a photo added or taken away ("+cat,-dog", kept when it is looked at
    // again), and the faces that are not of a person (an animal, a picture…: never found as faces again)
    try {
        $cols = array_column(db()->query("SHOW COLUMNS FROM `{$p}photo_meta`")->fetchAll(), 'Field');
        if (in_array('animals', $cols, true) && !in_array('animals_hand', $cols, true)) db()->exec("ALTER TABLE `{$p}photo_meta` ADD COLUMN `animals_hand` VARCHAR(160) NULL");
    } catch (Throwable $e) { error_log('SavPhotos schema 9 (animals): ' . $e->getMessage()); }
    try {
        db()->exec("CREATE TABLE IF NOT EXISTS `{$p}photo_notfaces` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `descriptor` VARBINARY(512) NOT NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_user` (`user_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    } catch (Throwable $e9) { error_log('SavPhotos schema 9 (not faces): ' . $e9->getMessage()); }
    // 10: a face said by hand not to be a person (not_person): it is nobody's, and a face like it never goes to them again
    try {
        $cols = array_column(db()->query("SHOW COLUMNS FROM `{$p}photo_faces`")->fetchAll(), 'Field');
        if (!in_array('not_person', $cols, true)) db()->exec("ALTER TABLE `{$p}photo_faces` ADD COLUMN `not_person` INT UNSIGNED NULL");
    } catch (Throwable $e10) { error_log('SavPhotos schema 10: ' . $e10->getMessage()); }
    // 11: the kinds of a photo seen in the browser (cats: CAT_SEEN) and the content looked at (cats_bkey)
    try {
        $cols = array_column(db()->query("SHOW COLUMNS FROM `{$p}photo_meta`")->fetchAll(), 'Field');
        if (!in_array('cats', $cols, true)) db()->exec("ALTER TABLE `{$p}photo_meta` ADD COLUMN `cats` VARCHAR(120) NULL, ADD COLUMN `cats_bkey` CHAR(32) NULL");
    } catch (Throwable $e11) { error_log('SavPhotos schema 11: ' . $e11->getMessage()); }
    // 12: the memories not to show again: one memory (what: memory, value: its key), every memory with a person (person,
    // its uid) or of a place (place, its name)
    try {
        db()->exec("CREATE TABLE IF NOT EXISTS `{$p}photo_memhide` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `what` VARCHAR(16) NOT NULL,
            `value` VARCHAR(190) NOT NULL,
            `created_at` DATETIME NOT NULL,
            UNIQUE KEY `ux_hide` (`user_id`, `what`, `value`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    } catch (Throwable $e12) { error_log('SavPhotos schema 12: ' . $e12->getMessage()); }
    // 13: the kinds of a photo changed by hand ("+food,-landscape"): kept when it is looked at again
    try {
        $cols = db()->query("SHOW COLUMNS FROM `{$p}photo_meta`")->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array('cats_hand', $cols, true)) db()->exec("ALTER TABLE `{$p}photo_meta` ADD COLUMN `cats_hand` VARCHAR(160) NULL AFTER `cats_bkey`");
    } catch (Throwable $e13) { error_log('SavPhotos schema 13: ' . $e13->getMessage()); }
    // 14: the face tags taken away by hand: where they were in the photo (never found there again when the photo is looked at
    // again) and the face itself (face: JSON, to put it back with Undo); notface: its row in photo_notfaces when it was not a face
    try {
        db()->exec("CREATE TABLE IF NOT EXISTS `{$p}photo_faceoff` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
            `user_id` INT UNSIGNED NOT NULL,
            `node_id` INT UNSIGNED NOT NULL,
            `x` SMALLINT UNSIGNED NOT NULL,
            `y` SMALLINT UNSIGNED NOT NULL,
            `w` SMALLINT UNSIGNED NOT NULL,
            `h` SMALLINT UNSIGNED NOT NULL,
            `face` MEDIUMTEXT NULL,
            `notface` INT UNSIGNED NULL,
            `created_at` DATETIME NOT NULL,
            KEY `ix_node` (`node_id`),
            KEY `ix_user` (`user_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
    } catch (Throwable $e14) { error_log('SavPhotos schema 14: ' . $e14->getMessage()); }
    // 15: what the photos of an album are kept from (NOSCAN_KINDS, comma separated): people, animals, kinds, copies, Memories
    try {
        $cols = db()->query("SHOW COLUMNS FROM `{$p}albums`")->fetchAll(PDO::FETCH_COLUMN);
        if (!in_array('noscan', $cols, true)) db()->exec("ALTER TABLE `{$p}albums` ADD COLUMN `noscan` VARCHAR(60) NULL");
    } catch (Throwable $e15) { error_log('SavPhotos schema 15: ' . $e15->getMessage()); }
    // 16: a merge teaches SavPhotos (person_merge): the faces it made count as chosen by hand (taught, to give them back as
    // they were with «Undo»). The merges made before learn it now, for the faces still in the person they went into
    try {
        if (photos_merges_ok()) {
            $cols = db()->query("SHOW COLUMNS FROM `{$p}photo_merges`")->fetchAll(PDO::FETCH_COLUMN);
            if (!in_array('taught', $cols, true)) {
                db()->exec("ALTER TABLE `{$p}photo_merges` ADD COLUMN `taught` MEDIUMTEXT NULL AFTER `faces`");
                $up = db()->prepare("UPDATE `{$p}photo_merges` SET taught = ? WHERE id = ?");
                foreach (db()->query("SELECT id, into_id, faces FROM `{$p}photo_merges`")->fetchAll() as $m) {
                    $t = merge_teach((int)$m['into_id'], id_list($m['faces']));
                    if ($t) $up->execute([implode(',', $t), $m['id']]);
                }
            }
        }
    } catch (Throwable $e16) { error_log('SavPhotos schema 16: ' . $e16->getMessage()); }
    // 17: learning from the corrections by hand (learn_*): the look of a photo (look: its 32 likeliest things for MobileNet,
    // LEARN_LOOK bytes; '' when the browser sent none) and what the models saw by themselves (cats_seen, animals_seen), before
    // what was learnt and what was said by hand
    try {
        $cols = db()->query("SHOW COLUMNS FROM `{$p}photo_meta`")->fetchAll(PDO::FETCH_COLUMN);
        if (in_array('cats_hand', $cols, true) && !in_array('look', $cols, true)) db()->exec("ALTER TABLE `{$p}photo_meta` ADD COLUMN `look` VARBINARY(" . LEARN_LOOK . ") NULL, ADD COLUMN `cats_seen` VARCHAR(160) NULL, ADD COLUMN `animals_seen` VARCHAR(160) NULL");
    } catch (Throwable $e17) { error_log('SavPhotos schema 17: ' . $e17->getMessage()); }
    set_setting('photos_schema', (string)PHOTOS_SCHEMA);
}

/** Whether the columns of the animals are there (photos_schema 7 done). */
function photos_animals_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = (bool)db()->query('SHOW COLUMNS FROM ' . t('photo_meta') . " LIKE 'animals_bkey'")->fetchColumn(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}

/** The kinds of one photo (its row of photo_meta, its faces as photos.item gives them): [] with the kinds of photo off */
function photo_cats_of(int $uid, array $m, array $faces): array
{
    if (!photos_cats_on($uid)) return [];
    $p = photo_prefs($uid);
    $out = [];
    if (($p['faces'] ?? true) !== false && array_filter($faces, fn($f) => !empty($f['person']))) $out[] = 'people';
    if (($p['animals'] ?? true) !== false && !empty($m['animals'])) $out[] = 'animals';
    foreach (array_filter(explode(',', (string)($m['cats'] ?? ''))) as $k) if (in_array($k, CAT_SEEN, true)) $out[] = $k;
    return $out;
}

/** Whether a photo can keep its look and what the models saw by themselves (schema 17). */
function photos_learn_ok(): bool
{
    static $ok = null;
    if ($ok === null) { try { $ok = (bool)db()->query('SHOW COLUMNS FROM ' . t('photo_meta') . " LIKE 'look'")->fetch(); } catch (Throwable $e) { $ok = false; } }
    return $ok;
}

/** A look sent by the browser (base64 of LEARN_LOOK bytes) as kept: '' when there is none or it cannot be read. */
function learn_look_in($b64): string
{
    $raw = is_string($b64) ? base64_decode($b64, true) : false;
    return $raw !== false && strlen($raw) === LEARN_LOOK ? $raw : '';
}

/** A look kept, as [class => square root of its probability (0..1)]; [] without one. */
function learn_look(?string $bin): array
{
    if ($bin === null || strlen($bin) !== LEARN_LOOK) return [];
    $out = [];
    for ($i = 0; $i < LEARN_LOOK; $i += 3) { $c = ord($bin[$i]) | (ord($bin[$i + 1]) << 8); $v = ord($bin[$i + 2]); if ($v && $c <= 1000) $out[$c] = $v / 255; }
    return $out;
}

/** How alike two looks are, 0..1. */
function learn_like(array $a, array $b): float
{
    if (count($a) > count($b)) [$a, $b] = [$b, $a];
    $s = 0.0;
    foreach ($a as $c => $v) if (isset($b[$c])) $s += $v * $b[$c];
    return min(1.0, $s);
}

/**
 * The examples of an account: the photos corrected by hand that have a look, for the kinds of photo ($what 'cats') or the
 * animals ('animals'): [kind => [[look, true (it is) / false (it is not), node id], …]]. Kept for the request; $fresh: read again.
 */
function learn_examples(int $uid, string $what, bool $fresh = false): array
{
    static $memo = [];
    $key = $what . ':' . $uid;
    if (!$fresh && isset($memo[$key])) return $memo[$key];
    $out = [];
    if (photos_learn_ok() && ($what === 'cats' ? photos_catshand_ok() : photos_hand_ok())) {
        $col = $what === 'cats' ? 'cats_hand' : 'animals_hand';
        $valid = $what === 'cats' ? CAT_SEEN : ANIMAL_KINDS;
        $st = db()->prepare('SELECT node_id, look, ' . $col . ' hand FROM ' . t('photo_meta') . " WHERE user_id = ? AND $col IS NOT NULL AND $col <> '' AND look IS NOT NULL AND look <> ''");
        $st->execute([$uid]);
        foreach ($st->fetchAll() as $r) {
            $look = learn_look($r['look']);
            if (!$look) continue;
            foreach (array_filter(explode(',', (string)$r['hand'])) as $x) if (in_array($k = substr($x, 1), $valid, true)) $out[$k][] = [$look, $x[0] === '+', (int)$r['node_id']];
        }
    }
    return $memo[$key] = $out;
}

/**
 * What the model saw ($seen), corrected by what the examples teach: for each kind with examples alike enough to this look,
 * their vote (the more alike, the more it counts) outvotes the model when strong and clear enough (LEARN_*). The photo
 * itself is never its own example ($self). Few examples: the model; many: the examples.
 */
function learn_apply(array $seen, array $look, array $examples, int $self = 0): array
{
    if (!$look) return $seen;
    foreach ($examples as $kind => $list) {
        $yes = $no = 0.0;
        foreach ($list as [$ex, $on, $nid]) {
            if ($nid === $self) continue;
            $like = learn_like($look, $ex);
            if ($like < LEARN_NEAR) continue;
            $w = (($like - LEARN_NEAR) / (1 - LEARN_NEAR)) ** 2;
            if ($on) $yes += $w; else $no += $w;
        }
        $all = $yes + $no;
        if ($all < LEARN_ENOUGH) continue;
        if ($yes / $all >= LEARN_SHARE) $seen[] = $kind;
        elseif ($no / $all >= LEARN_SHARE) $seen = array_diff($seen, [$kind]);
    }
    return array_values(array_unique($seen));
}

/**
 * The kinds and the animals of these photos decided again from what the models saw, what the examples teach now and what
 * was said by hand (after a correction: the photos that look like it). Returns how many changed.
 */
function learn_redo(int $uid, array $nodeIds): int
{
    if (!$nodeIds || !photos_learn_ok()) return 0;
    $cats = learn_examples($uid, 'cats', true);
    $animals = photos_animals_ok() ? learn_examples($uid, 'animals', true) : [];
    $changed = 0;
    foreach (array_chunk(array_values(array_unique($nodeIds)), 500) as $part) {
        $st = db()->prepare('SELECT node_id, look, cats, cats_seen, cats_hand, cats_bkey' . (photos_animals_ok() ? ', animals, animals_seen, animals_hand, animals_bkey' : '') . ' FROM ' . t('photo_meta') . ' WHERE user_id = ? AND node_id IN (' . implode(',', array_map('intval', $part)) . ')');
        $st->execute([$uid]);
        foreach ($st->fetchAll() as $r) {
            $look = learn_look($r['look']);
            if (!$look) continue;
            $nid = (int)$r['node_id'];
            $set = [];
            if ($r['cats_bkey'] !== null) {
                // looked at before the models' own answer was kept: what it has now, without what was added by hand
                $hand = cats_hand_of($nid);
                $seen = $r['cats_seen'] !== null ? array_filter(explode(',', $r['cats_seen'])) : array_diff(array_filter(explode(',', (string)$r['cats'])), array_keys(array_filter($hand)));
                if ($r['cats_seen'] === null) $set['cats_seen'] = implode(',', $seen);
                $now = implode(',', cats_hand_apply(learn_apply(array_values($seen), $look, $cats, $nid), $hand));
                if ($now !== (string)$r['cats']) $set['cats'] = $now;
            }
            if (isset($r['animals_bkey']) && $r['animals_bkey'] !== null) {
                $hand = animals_hand_of($nid);
                $seen = $r['animals_seen'] !== null ? array_filter(explode(',', $r['animals_seen'])) : array_diff(array_filter(explode(',', (string)$r['animals'])), array_keys(array_filter($hand)));
                if ($r['animals_seen'] === null) $set['animals_seen'] = implode(',', $seen);
                $now = implode(',', animals_hand_apply(learn_apply(array_values($seen), $look, $animals, $nid), $hand));
                if ($now !== (string)$r['animals']) $set['animals'] = $now;
            }
            if (!$set) continue;
            if (isset($set['cats']) || isset($set['animals'])) $changed++;
            db()->prepare('UPDATE ' . t('photo_meta') . ' SET ' . implode(', ', array_map(fn($k) => "$k = ?", array_keys($set))) . ' WHERE node_id = ?')->execute([...array_values($set), $nid]);
        }
    }
    return $changed;
}

/**
 * After corrections by hand on these photos: the photos of the account that look like them (LEARN_NEAR or more) decided
 * again with what they teach now. Bounded in time (a large library: the nearest part of it). Returns how many changed.
 */
function learn_spread(int $uid, array $nodeIds): int
{
    if (!$nodeIds || !photos_learn_ok()) return 0;
    $st = db()->prepare('SELECT look FROM ' . t('photo_meta') . " WHERE user_id = ? AND look IS NOT NULL AND look <> '' AND node_id IN (" . implode(',', array_map('intval', array_slice($nodeIds, 0, 200))) . ')');
    $st->execute([$uid]);
    $mine = array_filter(array_map(fn($b) => learn_look((string)$b), $st->fetchAll(PDO::FETCH_COLUMN)));
    if (!$mine) return learn_redo($uid, $nodeIds);
    $t0 = microtime(true);
    $near = $nodeIds;
    $st = db()->prepare('SELECT node_id, look FROM ' . t('photo_meta') . " WHERE user_id = ? AND look IS NOT NULL AND look <> '' ORDER BY taken_at DESC");
    $st->execute([$uid]);
    while (($r = $st->fetch()) && microtime(true) - $t0 < 8) {
        $look = learn_look($r['look']);
        foreach ($mine as $m) if (learn_like($look, $m) >= LEARN_NEAR) { $near[] = (int)$r['node_id']; break; }
    }
    $st->closeCursor();
    return learn_redo($uid, $near);
}

/** The memories not to show again: ['memory' => [keys], 'person' => [person ids], 'place' => [names]] (empty without the table) */
function mem_hidden(int $uid): array
{
    $out = ['memory' => [], 'person' => [], 'place' => []];
    try {
        $st = db()->prepare('SELECT h.what, h.value, p.id pid FROM ' . t('photo_memhide') . ' h LEFT JOIN ' . t('photo_people') . " p ON h.what = 'person' AND p.uid = h.value AND p.user_id = h.user_id WHERE h.user_id = ?");
        $st->execute([$uid]);
        foreach ($st->fetchAll() as $r) {
            if ($r['what'] === 'person') { if ($r['pid']) $out['person'][] = (int)$r['pid']; }
            elseif (isset($out[$r['what']])) $out[$r['what']][] = (string)$r['value'];
        }
    } catch (Throwable $e) { /* schema 12 not there yet */ }
    return $out;
}

/** Whether the columns of the kinds of photo are there (photos_schema 11 done). */
/** Whether the kinds changed by hand can be kept (photos_schema 13). */
function photos_catshand_ok(): bool
{
    static $ok = null;
    if ($ok === null) { try { $ok = (bool)db()->query('SHOW COLUMNS FROM ' . t('photo_meta') . " LIKE 'cats_hand'")->fetch(); } catch (Throwable $e) { $ok = false; } }
    return $ok;
}

/** The kinds of a photo changed by hand: ['food' => true (added), 'landscape' => false (taken away)]. */
function cats_hand_of(int $nodeId): array
{
    if (!photos_catshand_ok()) return [];
    $st = db()->prepare('SELECT cats_hand FROM ' . t('photo_meta') . ' WHERE node_id = ?');
    $st->execute([$nodeId]);
    $out = [];
    foreach (array_filter(explode(',', (string)$st->fetchColumn())) as $x) if (in_array($k = substr($x, 1), CAT_SEEN, true)) $out[$k] = $x[0] === '+';
    return $out;
}

/** The kinds seen, with those added and without those taken away by hand. */
function cats_hand_apply(array $kinds, array $hand): array
{
    foreach ($hand as $k => $on) $kinds = $on ? array_merge($kinds, [$k]) : array_diff($kinds, [$k]);
    return array_values(array_intersect(CAT_SEEN, array_unique($kinds)));
}

/** This photo is ($on) or is not of this kind, said by hand: kept, and its kinds at once. False: no such photo. */
function cats_hand_set(int $nodeId, string $kind, bool $on): bool
{
    $st = db()->prepare('SELECT cats FROM ' . t('photo_meta') . ' WHERE node_id = ?');
    $st->execute([$nodeId]);
    $row = $st->fetch();
    if (!$row) return false;
    $hand = cats_hand_of($nodeId);
    $hand[$kind] = $on;
    $kinds = cats_hand_apply(array_filter(explode(',', (string)$row['cats'])), $hand);
    $txt = implode(',', array_map(fn($k, $v) => ($v ? '+' : '-') . $k, array_keys($hand), $hand));
    db()->prepare('UPDATE ' . t('photo_meta') . ' SET cats = ?, cats_hand = ? WHERE node_id = ?')->execute([implode(',', $kinds), $txt, $nodeId]);
    return true;
}

function photos_cats_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = (bool)db()->query('SHOW COLUMNS FROM ' . t('photo_meta') . " LIKE 'cats_bkey'")->fetchColumn(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}

/** Whether the kinds of photo are on for $uid (the settings; on unless turned off) */
function photos_cats_on(int $uid): bool
{
    return (photo_prefs($uid)['cats'] ?? true) !== false;
}

/** The condition (SQL, on m) of a kind of photo; '' when it cannot be told (that recognition off, the columns missing) */
function cat_sql(string $k, int $uid): string
{
    $p = photo_prefs($uid);
    if ($k === 'people') return ($p['faces'] ?? true) === false ? '' : 'EXISTS (SELECT 1 FROM ' . t('photo_faces') . ' cf WHERE cf.node_id = m.node_id AND cf.bkey = m.bkey AND cf.person_id IS NOT NULL)';
    if ($k === 'animals') return ($p['animals'] ?? true) === false || !photos_animals_ok() ? '' : "m.animals <> ''";
    if (!in_array($k, CAT_SEEN, true) || !photos_cats_ok()) return '';
    return 'FIND_IN_SET(' . db()->quote($k) . ', m.cats)';
}

/** The kinds of photo a word of a search means, or [] */
function cat_word(string $w): array
{
    $w = mb_strtolower($w);
    $out = [];
    foreach (CAT_WORDS as $k => $words) if (in_array($w, $words, true)) $out[] = $k;
    return $out;
}

/** The kinds of animal a word of a search means ('*': any), or [] */
function animal_word(string $w): array
{
    $w = mb_strtolower($w);
    $out = [];
    foreach (ANIMAL_WORDS as $k => $words) if (in_array($w, $words, true)) $out[] = $k;
    return $out;
}

/** Whether the table of the merges is there (schema 6): without it, merges cannot be taken back, and nothing else changes. */
function photos_merges_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = (bool)db()->query("SHOW TABLES LIKE " . db()->quote(trim(t('photo_merges'), '`')))->fetchColumn(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}

// ---------------------------------------------------------------- who can use SavPhotos

/** Whether people without a choice of their own can use SavPhotos (off until the admins open it to everybody). */
function photos_default(): bool
{
    return setting('photos_default', '0') === '1';
}

/** The choice of an admin for this account: true, false, or null (= the default). */
function photo_choice(int $uid): ?bool
{
    $st = db()->prepare('SELECT enabled FROM ' . t('photo_users') . ' WHERE user_id = ?');
    $st->execute([$uid]);
    $v = $st->fetchColumn();
    return $v === false || $v === null ? null : (bool)(int)$v;
}

function photo_allowed(array $u): bool
{
    if (is_master($u)) return true;
    return photo_choice((int)$u['id']) ?? photos_default();
}

/** A signed-in account that can use SavDrive and SavPhotos. */
function photos_user(): array
{
    $u = require_user();
    if (!photo_allowed($u)) fail('photos_off', 403);
    return $u;
}

function photos_reader(): array
{
    only('GET');
    return photos_user();
}

function photos_writer(): array
{
    only('POST');
    $u = photos_user();
    require_csrf($u);
    return $u;
}

/** The address of SavPhotos, next to SavDrive (for the emails). */
function photos_url(): string
{
    return rtrim(dirname(rtrim(app_url(), '/')), '/') . '/savphotos/';
}

// ---------------------------------------------------------------- what a file says about itself

/** EXIF of a picture: every detail lib/exif.php reads (size as shown, date taken, camera, lens, exposure, place…). */
function photo_exif(string $path): array
{
    return exif_details($path);
}

/**
 * What an MP4 / MOV says about itself, read from its boxes (no other program needed): when it was recorded (mvhd, in
 * UTC), how long it lasts, and the size of its picture (tkhd, turned when the track is turned).
 */
function photo_mp4(string $path): array
{
    $fh = @fopen($path, 'rb');
    if (!$fh) return [];
    $size = (int)filesize($path);
    $out = [];
    $u32 = fn(string $s) => unpack('N', $s)[1];
    $u64 = function (string $s) { $p = unpack('N2', $s); return $p[1] * 4294967296 + $p[2]; };
    // the boxes between $from and $to: [type, start of the content, end]
    $boxes = function (int $from, int $to) use ($fh, $u32, $u64): array {
        $list = [];
        for ($pos = $from, $i = 0; $pos + 8 <= $to && $i < 4000; $i++) {
            fseek($fh, $pos);
            $head = fread($fh, 8);
            if (strlen($head) < 8) break;
            $len = $u32(substr($head, 0, 4));
            $type = substr($head, 4, 4);
            $body = $pos + 8;
            if ($len === 1) {
                $big = fread($fh, 8);
                if (strlen($big) < 8) break;
                $len = $u64($big);
                $body = $pos + 16;
            } elseif ($len === 0) $len = $to - $pos;
            if ($len < 8 || $pos + $len > $to + 8) break;
            $list[] = [$type, $body, min($to, $pos + $len)];
            $pos += $len;
        }
        return $list;
    };
    $moov = null;
    foreach ($boxes(0, $size) as $b) if ($b[0] === 'moov') { $moov = $b; break; }
    if ($moov) {
        foreach ($boxes($moov[1], $moov[2]) as $b) {
            if ($b[0] === 'mvhd') {
                fseek($fh, $b[1]);
                $d = fread($fh, 32);
                if (strlen($d) >= 20) {
                    $v1 = ord($d[0]) === 1;
                    $created = $v1 ? $u64(substr($d, 4, 8)) : $u32(substr($d, 4, 4));
                    $scale = $v1 ? $u32(substr($d, 20, 4)) : $u32(substr($d, 12, 4));
                    $dur = $v1 ? (strlen($d) >= 32 ? $u64(substr($d, 24, 8)) : 0) : $u32(substr($d, 16, 4));
                    $unix = $created - 2082844800; // the boxes count from 1904
                    if ($unix > 631152000 && $unix < time() + 86400) $out['created'] = $unix; // after 1990, not in the future
                    if ($scale > 0 && $dur > 0) $out['duration'] = (int)round($dur / $scale);
                }
            } elseif ($b[0] === 'trak' && !isset($out['width'])) {
                foreach ($boxes($b[1], $b[2]) as $c) {
                    if ($c[0] !== 'tkhd') continue;
                    fseek($fh, $c[1]);
                    $d = fread($fh, 96);
                    $v1 = strlen($d) > 0 && ord($d[0]) === 1;
                    $m = $v1 ? 52 : 40; // the matrix, then width and height (16.16)
                    if (strlen($d) < $m + 44) continue;
                    $w = (int)($u32(substr($d, $m + 36, 4)) / 65536);
                    $h = (int)($u32(substr($d, $m + 40, 4)) / 65536);
                    if ($w > 0 && $h > 0) {
                        $a = unpack('N', substr($d, $m, 4))[1];
                        $turned = $a === 0; // a = cos(angle): 0 when the picture is turned by 90° or 270°
                        [$out['width'], $out['height']] = $turned ? [$h, $w] : [$w, $h];
                    }
                }
            }
        }
    }
    fclose($fh);
    return $out;
}

/** Everything SavPhotos can read from a file on the server. */
function photo_read(array $n): array
{
    $path = blob_path((int)$n['user_id'], (string)$n['bkey']);
    if (!is_file($path)) return [];
    $mime = (string)$n['mime'];
    if (str_starts_with($mime, 'image/') || is_raw_name((string)$n['name'])) {
        $x = is_raw_name((string)$n['name']) ? raw_details($path) : photo_exif($path);
        // a RAW: its size as the JPEG inside says when EXIF gave none
        if (is_raw_name((string)$n['name']) && empty($x['width']) && ($prev = raw_preview_file($n)) && ($i = @getimagesize($prev))) [$x['width'], $x['height']] = [(int)$i[0], (int)$i[1]];
        return $x;
    }
    if (preg_match('#^video/(mp4|quicktime|x-m4v|3gpp)#', $mime)) {
        $m = photo_mp4($path);
        $out = array_intersect_key($m, ['width' => 1, 'height' => 1, 'duration' => 1]) + mp4_tags($path);
        if (isset($m['created'])) $out['mp4'] = gmdate('Y-m-d H:i:s', $m['created']);
        return $out;
    }
    return [];
}

/** The details kept in photo_meta.exif (those with no column of their own). */
const PHOTO_EXIF_KEYS = ['make', 'model', 'lens', 'iso', 'f', 'exposure', 'focal', 'focal35', 'flash', 'program', 'metering', 'wb', 'bias', 'software', 'artist', 'copyright', 'desc', 'alt', 'dir', 'offset',
    'title', 'caption', 'keywords', 'city', 'country'];

/**
 * Saves what is known of a file: read on the server ($read) and sent by the browser ($client: taken, src, w, h, d, hash).
 * The date taken: EXIF first, then what the browser read in the file, the date of the recording of a video, the date of
 * the file on the device, and last when it arrived in SavDrive. The place is named here (lib/geo/, no other site asked).
 */
function photo_store(array $n, array $read, array $client = []): void
{
    $taken = $src = null;
    foreach ([[$read['taken'] ?? null, 'exif'], [($client['src'] ?? '') === 'meta' ? ($client['taken'] ?? null) : null, 'meta'], [$read['mp4'] ?? null, 'mp4'],
                 [$client['taken'] ?? null, 'modified'], [$n['modified_at'] ?? null, 'modified']] as [$v, $s]) {
        if ($v) { [$taken, $src] = [$v, $s]; break; }
    }
    if (!$taken) [$taken, $src] = [(string)$n['created_at'], 'file'];
    $w = $read['width'] ?? ($client['w'] ?? null);
    $h = $read['height'] ?? ($client['h'] ?? null);
    $d = $read['duration'] ?? ($client['d'] ?? null);
    $lat = $read['lat'] ?? null;
    $lon = $read['lon'] ?? null;
    $geo = $lat !== null && $lon !== null ? geo_place((float)$lat, (float)$lon) : [];
    $exif = array_intersect_key($read, array_flip(PHOTO_EXIF_KEYS));
    // the words it can be found by: the place in many languages, the country in English and Italian, camera, lens, keywords
    $words = [$geo['place'] ?? '', $geo['region'] ?? '', $geo['names'] ?? '', $read['camera'] ?? '', $read['lens'] ?? '', $read['title'] ?? '', $read['caption'] ?? '', $read['desc'] ?? '',
        $read['city'] ?? '', $read['country'] ?? '', $read['artist'] ?? '', implode(' ', $read['keywords'] ?? [])];
    if (!empty($geo['cc'])) array_push($words, ...geo_country_names($geo['cc']));
    $search = mb_substr(trim(geo_fold(implode(' ', array_filter($words)))), 0, 2000);
    db()->prepare('INSERT INTO ' . t('photo_meta') . ' (node_id, user_id, bkey, taken_at, taken_src, width, height, duration, lat, lon, camera, hash, meta_v, exif, place, region, country, search) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE hash = COALESCE(VALUES(hash), IF(bkey = VALUES(bkey), hash, NULL)), phash = IF(bkey = VALUES(bkey), phash, NULL), bkey = VALUES(bkey), taken_at = VALUES(taken_at), taken_src = VALUES(taken_src),
        width = VALUES(width), height = VALUES(height), duration = VALUES(duration), lat = VALUES(lat), lon = VALUES(lon), camera = VALUES(camera), meta_v = VALUES(meta_v), exif = VALUES(exif),
        place = VALUES(place), region = VALUES(region), country = VALUES(country), search = VALUES(search)')
        ->execute([$n['id'], $n['user_id'], $n['bkey'], $taken, $src, $w ? (int)$w : null, $h ? (int)$h : null, $d !== null ? (int)$d : null,
            $lat, $lon, $read['camera'] ?? null, $client['hash'] ?? null, PHOTO_META_V, $exif ? json_out($exif) : null,
            isset($geo['place']) ? mb_substr($geo['place'], 0, 120) : null, isset($geo['region']) ? mb_substr((string)$geo['region'], 0, 120) : null, $geo['cc'] ?? null, $search !== '' ? $search : null]);
}

/**
 * Reads the photos of an account that were never read (or whose content changed), for at most $budget seconds.
 * Returns how many are still to read.
 */
function photos_scan(int $uid, float $budget = 2.0): int
{
    $T = t('nodes');
    $M = t('photo_meta');
    $where = "n.user_id = ? AND n.kind = 'file' AND n.trashed_at IS NULL AND n.bkey IS NOT NULL AND " . PHOTO_MEDIA . ' AND (m.node_id IS NULL OR m.bkey <> n.bkey OR m.meta_v < ' . PHOTO_META_V . ')';
    $st = db()->prepare("SELECT n.*, m.bkey m_bkey, m.taken_at m_taken, m.taken_src m_src FROM $T n LEFT JOIN $M m ON m.node_id = n.id WHERE $where ORDER BY n.id DESC LIMIT 500");
    $st->execute([$uid]);
    $t0 = microtime(true);
    foreach ($st->fetchAll() as $n) {
        // read again for the new details only (same content): what the browser had told about the date stays
        $client = $n['m_bkey'] === $n['bkey'] && in_array($n['m_src'], ['meta', 'modified'], true) ? ['taken' => $n['m_taken'], 'src' => $n['m_src']] : [];
        // a file that cannot be read (damaged, missing on the disk, a detail that does not fit) never stops the others nor
        // the list of the photos: it is kept with its date only, and not tried again until its content changes
        try { photo_store($n, photo_read($n), $client); } catch (Throwable $e) {
            if (db_in_transaction()) db()->rollBack();
            error_log('SavPhotos: cannot read node ' . $n['id'] . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
            try {
                db()->prepare("INSERT INTO $M (node_id, user_id, bkey, taken_at, taken_src, meta_v) VALUES (?,?,?,?,'file',?) ON DUPLICATE KEY UPDATE bkey = VALUES(bkey), meta_v = VALUES(meta_v)")
                    ->execute([$n['id'], $n['user_id'], $n['bkey'], $n['modified_at'] ?: $n['created_at'], PHOTO_META_V]);
            } catch (Throwable $e2) { error_log('SavPhotos: cannot mark node ' . $n['id'] . ': ' . $e2->getMessage()); }
        }
        if (microtime(true) - $t0 > $budget) break;
    }
    $st = db()->prepare("SELECT COUNT(*) FROM $T n LEFT JOIN $M m ON m.node_id = n.id WHERE $where");
    $st->execute([$uid]);
    return (int)$st->fetchColumn();
}

// ---------------------------------------------------------------- small pictures

/** The small picture of a photo: the one kept next to it, or one made now by GD (pictures only). */
function photo_thumb_file(array $n): ?string
{
    $mine = blob_path((int)$n['user_id'], (string)$n['bkey']) . '.t.jpg';
    if (is_file($mine)) return $mine;
    if (((str_starts_with((string)$n['mime'], 'image/') && $n['mime'] !== 'image/svg+xml') || is_raw_name((string)$n['name'])) && function_exists('thumb_path')) return thumb_path($n);
    return null;
}

function photo_send_thumb(array $n): void
{
    $path = photo_thumb_file($n);
    if (!$path) {
        http_response_code(404);
        exit;
    }
    $tag = '"' . substr((string)$n['bkey'], 0, 16) . '-' . filemtime($path) . '"';
    header('Content-Type: image/jpeg');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, max-age=2592000');
    header('ETag: ' . $tag);
    if (trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? '')) === $tag) {
        http_response_code(304);
        exit;
    }
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
}

/**
 * Keeps the small picture made by the browser next to the file (<bkey>.t.jpg): a JPEG of at most 1600 px, drawn again by
 * GD when it is there, so what is kept is surely a plain picture. False when it is not one.
 */
function photo_save_thumb(array $n, string $raw): bool
{
    $info = strlen($raw) > 100 && strlen($raw) <= PHOTO_THUMB_MAX ? @getimagesizefromstring($raw) : false;
    if (!$info || $info[2] !== IMAGETYPE_JPEG || $info[0] > 1600 || $info[1] > 1600) return false;
    if (function_exists('imagecreatefromstring')) {
        $im = @imagecreatefromstring($raw);
        if (!$im) return false;
        ob_start();
        imagejpeg($im, null, 82);
        $raw = (string)ob_get_clean();
        unset($im);
    }
    $dest = blob_path((int)$n['user_id'], (string)$n['bkey']) . '.t.jpg';
    $tmp = $dest . '.' . bin2hex(random_bytes(4));
    if (@file_put_contents($tmp, $raw) === false || !@rename($tmp, $dest)) {
        @unlink($tmp);
        throw new RuntimeException('thumb not saved');
    }
    return true;
}

/** Bytes a photo can have to travel in one request (photos.upload): what PHP accepts, with room for the rest, at most 15 MB. */
function photo_one_shot(): int
{
    $b = function (string $v): int { $v = trim($v); $n = (int)$v; $u = strtolower(substr($v, -1)); return $u === 'g' ? $n * 1073741824 : ($u === 'm' ? $n * 1048576 : ($u === 'k' ? $n * 1024 : $n)); };
    $lim = min($b((string)ini_get('post_max_size')) ?: PHP_INT_MAX, $b((string)ini_get('upload_max_filesize')) ?: PHP_INT_MAX);
    return max(0, min(15 * 1048576, $lim - 1048576));
}

/**
 * Many small pictures in one answer (the grid asks 40 at a time instead of one request each): {uid: base64 of the JPEG,
 * or null when there is none}; later: those GD had no time to draw now (asked again by the app).
 */
function photo_thumbs(array $nodes): array
{
    $out = [];
    $later = [];
    $t0 = microtime(true);
    foreach ($nodes as $uid => $n) {
        if (!$n) { $out[$uid] = null; continue; }
        $have = blob_path((int)$n['user_id'], (string)$n['bkey']) . '.t.jpg';
        if (!is_file($have) && microtime(true) - $t0 > 3) { $later[] = $uid; continue; } // drawing more would make the answer too slow
        $path = photo_thumb_file($n);
        $out[$uid] = $path ? base64_encode((string)file_get_contents($path)) : null;
    }
    return ['thumbs' => (object)$out, 'later' => $later];
}

/** The uids of a request (?ids=a,b,c), at most 40. */
function photo_ids(): array
{
    $ids = array_values(array_unique(array_filter(explode(',', (string)($_GET['ids'] ?? '')), fn($x) => preg_match('/^[A-Za-z0-9]{16}$/', $x))));
    if (!$ids || count($ids) > 40) fail('bad_request', 422);
    return $ids;
}

// ---------------------------------------------------------------- lists of photos

/** The folders of SavPhotos in My drive (the folder and every folder inside it): their ids, or [] when there is none. */
/** The folders the photos come from, as SQL on n (nodes): the folder SavPhotos only (the default), or every folder. */
function photo_scope_sql(int $uid): string
{
    if ((photo_prefs($uid)['source'] ?? 'folder') !== 'folder') return '';
    $ids = photo_root_ids($uid);
    return $ids ? ' AND n.parent_id IN (' . implode(',', $ids) . ')' : ' AND 0';
}

function photo_root_ids(int $uid): array
{
    $root = photo_folder($uid, null, PHOTO_ROOT, false);
    if (!$root) return [];
    $all = [(int)$root['id']];
    $level = $all;
    for ($i = 0; $level && $i <= MAX_DEPTH; $i++) {
        $st = db()->prepare('SELECT id FROM ' . t('nodes') . " WHERE user_id = ? AND kind = 'folder' AND trashed_at IS NULL AND parent_id IN (" . implode(',', $level) . ')');
        $st->execute([$uid]);
        $level = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
        $all = array_merge($all, $level);
    }
    return $all;
}

/** A folder by name (the oldest one), created when $create and missing. */
function photo_folder(int $uid, ?int $parent, string $name, bool $create): ?array
{
    $st = db()->prepare('SELECT * FROM ' . t('nodes') . " WHERE user_id = ? AND parent_id <=> ? AND kind = 'folder' AND trashed_at IS NULL AND LOWER(name) = LOWER(?) ORDER BY id LIMIT 1");
    $st->execute([$uid, $parent, $name]);
    $f = $st->fetch();
    if ($f || !$create) return $f ?: null;
    if (count_nodes($uid) >= MAX_NODES) fail('too_many', 422);
    $node = new_uid();
    db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, created_by, created_at, updated_at) VALUES (?,?,?,'folder',?,?,?,?)")
        ->execute([$node, $uid, $parent, $name, $uid, now_utc(), now_utc()]);
    return node_by_uid($node);
}

function photo_prefs(int $uid): array
{
    $st = db()->prepare('SELECT prefs FROM ' . t('photo_users') . ' WHERE user_id = ?');
    $st->execute([$uid]);
    $p = json_decode((string)$st->fetchColumn(), true);
    return is_array($p) ? $p : [];
}

/** What the browser knows of a photo. fmt: the kind of file (PHOTO_FMT), ext: its extension, pair: a JPEG with its RAW. */
function photo_out(array $r): array
{
    $x = ['id' => $r['uid'], 'name' => $r['name'], 'mime' => $r['mime'], 'size' => (int)$r['size'], 't' => $r['taken_at'], 'v' => substr((string)$r['bkey'], 0, 8)];
    if ($r['width']) [$x['w'], $x['h']] = [(int)$r['width'], (int)$r['height']];
    if ($r['duration'] !== null) $x['d'] = (int)$r['duration'];
    // the MIME says first; a generic one (octet-stream) falls back to the extension, so the rule matches SavDrive's kindOf
    $mime = (string)$r['mime'];
    $vext = (bool)preg_match('/\.(mp4|mov|m4v|3gp|3gpp|webm|mkv|avi|ogv)$/i', (string)$r['name']);
    if (str_starts_with($mime, 'video/') || ($vext && ($mime === '' || $mime === 'application/octet-stream'))) $x['video'] = true;
    if (!empty($r['starred'])) $x['star'] = true;
    $x['fmt'] = $r['fmt'] ?? 'other';
    $x['ext'] = strtoupper((string)pathinfo((string)$r['name'], PATHINFO_EXTENSION));
    if (!empty($r['pair'])) $x['pair'] = true;
    if (isset($r['lat']) && $r['lat'] !== null) $x['geo'] = true;
    // shared in SavDrive, as its marks say: with a link (or one whose time is over), with people (how many)
    if (!empty($r['share_token'])) { $x['link'] = true; if (!empty($r['release_until']) && strtotime($r['release_until'] . ' UTC') <= time()) $x['linkEnded'] = true; }
    if (!empty($r['people'])) $x['people'] = (int)$r['people'];
    return $x;
}

/** The columns of a photo in a list (photo_out). */
function photo_cols(): string
{
    return 'n.uid, n.name, n.mime, n.size, n.bkey, n.starred, n.share_token, n.release_until, m.node_id, m.taken_at, m.width, m.height, m.duration, m.lat, ' . PHOTO_FMT . ' fmt, ' . photo_pair_sql() . ' pair';
}

/**
 * The conditions of a list of photos ($o as photo_filters gives it), after "FROM photo_meta m JOIN nodes n": the album,
 * the kinds of file chosen in the settings, the RAW of a JPEG + RAW left out, favourites, videos, a person, a country, a
 * town, only those with a place, and the words searched (each in the name, the place, the camera, a person, or a year).
 */
function photo_where(int $uid, array $o, array &$args): string
{
    $sql = '';
    if (!empty($o['album'])) {
        $sql .= ' JOIN ' . t('album_items') . ' ai ON ai.node_id = m.node_id AND ai.album_id = ?';
        $args[] = (int)$o['album'];
    }
    $sql .= ' WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND ' . PHOTO_MEDIA . ' AND NOT ' . photo_companion_sql();
    $args[] = $uid;
    if (!empty($o['fav'])) $sql .= ' AND n.starred = 1';
    if (!empty($o['video'])) $sql .= " AND n.mime LIKE 'video/%'";
    if (($o['kind'] ?? '') === 'photo') $sql .= " AND n.mime NOT LIKE 'video/%'";
    if (!empty($o['types']) && count($o['types']) < count(PHOTO_FMTS)) $sql .= ' AND ' . PHOTO_FMT . " IN ('" . implode("','", array_intersect($o['types'], PHOTO_FMTS)) . "')";
    if (!empty($o['person'])) {
        $sql .= ' AND EXISTS (SELECT 1 FROM ' . t('photo_faces') . ' pf WHERE pf.node_id = m.node_id AND pf.bkey = m.bkey AND pf.person_id = ?)';
        $args[] = (int)$o['person'];
    }
    // people together: the photos with every one of them
    foreach ($o['people'] ?? [] as $pid) {
        $sql .= ' AND EXISTS (SELECT 1 FROM ' . t('photo_faces') . ' pg WHERE pg.node_id = m.node_id AND pg.bkey = m.bkey AND pg.person_id = ?)';
        $args[] = (int)$pid;
    }
    if (!empty($o['animal']) && photos_animals_ok()) {
        if ($o['animal'] === '*') $sql .= " AND m.animals <> ''";
        else { $sql .= ' AND FIND_IN_SET(?, m.animals)'; $args[] = $o['animal']; }
    }
    if (!empty($o['cat'])) { $c = cat_sql($o['cat'], $uid); $sql .= $c === '' ? ' AND 0' : " AND $c"; }
    if (!empty($o['nomem'])) $sql .= noscan_sql('memories', 'm.node_id');
    if (!empty($o['cc'])) { $sql .= ' AND m.country = ?'; $args[] = $o['cc']; }
    if (!empty($o['place'])) { $sql .= ' AND m.place = ?'; $args[] = $o['place']; }
    if (!empty($o['geo'])) $sql .= ' AND m.lat IS NOT NULL';
    if (!empty($o['from'])) { $sql .= ' AND m.taken_at >= ?'; $args[] = $o['from'] . ' 00:00:00'; }
    if (!empty($o['to'])) { $sql .= ' AND m.taken_at <= ?'; $args[] = $o['to'] . ' 23:59:59'; }
    if (!empty($o['bbox'])) {
        [$bs, $bw, $bn, $be] = $o['bbox'];
        $sql .= ' AND m.lat BETWEEN ? AND ? AND ' . ($bw <= $be ? 'm.lon BETWEEN ? AND ?' : '(m.lon >= ? OR m.lon <= ?)');
        array_push($args, $bs, $bn, $bw, $be);
    }
    if (($o['q'] ?? '') !== '') {
        foreach (array_slice(preg_split('/\s+/u', trim((string)$o['q'])) ?: [], 0, 6) as $w) {
            if ($w === '') continue;
            $like = '%' . addcslashes($w, '%_\\') . '%';
            $fold = '%' . addcslashes(geo_fold($w), '%_\\') . '%';
            $or = ['n.name LIKE ?', 'm.search LIKE ?', 'EXISTS (SELECT 1 FROM ' . t('photo_faces') . ' qf JOIN ' . t('photo_people') . ' qp ON qp.id = qf.person_id WHERE qf.node_id = m.node_id AND qf.bkey = m.bkey AND qp.name LIKE ?)'];
            array_push($args, $like, $fold, $like);
            // "me", "io"…: the photos of the person marked as the owner of the account
            if (in_array(mb_strtolower($w), ['me', 'io', 'myself', 'selfie', 'mine'], true) && db()->query('SELECT 1 FROM ' . t('photo_people') . ' WHERE me = 1 AND user_id = ' . $uid . ' LIMIT 1')->fetchColumn()) { array_splice($args, -3); $or = ['EXISTS (SELECT 1 FROM ' . t('photo_faces') . ' mf JOIN ' . t('photo_people') . ' mp ON mp.id = mf.person_id AND mp.me = 1 WHERE mf.node_id = m.node_id AND mf.bkey = m.bkey)']; }
            if (preg_match('/^(19|20)\d\d$/', $w)) { $or[] = 'YEAR(m.taken_at) = ?'; $args[] = (int)$w; }
            // "cane", "cats", "animali"…: the photos with that animal (with animal recognition on)
            if (($kinds = animal_word($w)) && photos_animals_ok()) {
                if (in_array('*', $kinds, true)) $or[] = "m.animals <> ''";
                else foreach ($kinds as $k) { $or[] = 'FIND_IN_SET(?, m.animals)'; $args[] = $k; }
            }
            // "paesaggi", "food", "schermate"…: the photos of that kind (with the kinds of photo on)
            if (photos_cats_on($uid)) foreach (cat_word($w) as $k) if (($c = cat_sql($k, $uid)) !== '') $or[] = $c;
            $sql .= ' AND (' . implode(' OR ', $or) . ')';
        }
    }
    if (isset($o['folders'])) $sql .= $o['folders'] ? ' AND n.parent_id IN (' . implode(',', array_map('intval', $o['folders'])) . ')' : ' AND 0';
    return $sql;
}

/**
 * One page of photos of $uid, newest first. $o: as photo_where, cursor ("taken|node id": after this one), before ("YYYY-MM":
 * from the end of that month), sort, limit.
 */
function photo_page(int $uid, array $o): array
{
    $args = [];
    $sql = 'SELECT ' . photo_cols() . ' FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id' . photo_where($uid, $o, $args);
    $sort = $o['sort'] ?? 'new';
    [$col, $dir] = ['new' => ['m.taken_at', 'DESC'], 'old' => ['m.taken_at', 'ASC'], 'name' => ['n.name', 'ASC'], 'size' => ['n.size', 'DESC']][$sort];
    $cmp = $dir === 'DESC' ? '<' : '>';
    if ($sort !== 'new' && !empty($o['cursor']) && preg_match('/^s:([A-Za-z0-9_-]+)$/', (string)$o['cursor'], $c)) {
        $k = json_decode((string)base64_decode(strtr($c[1], '-_', '+/')), true);
        if (is_array($k) && count($k) === 2 && is_scalar($k[0]) && is_int($k[1])) {
            $sql .= " AND ($col $cmp ? OR ($col = ? AND m.node_id $cmp ?))";
            array_push($args, $k[0], $k[0], $k[1]);
        }
    } elseif ($sort === 'new' && !empty($o['cursor']) && preg_match('/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\|(\d+)$/', (string)$o['cursor'], $c)) {
        $sql .= ' AND (m.taken_at < ? OR (m.taken_at = ? AND m.node_id < ?))';
        array_push($args, $c[1], $c[1], (int)$c[2]);
    } elseif ($sort === 'new' && !empty($o['before']) && preg_match('/^(\d{4})-(\d\d)$/', (string)$o['before'], $c)) {
        $y = (int)$c[1];
        $mo = (int)$c[2];
        $sql .= ' AND m.taken_at < ?';
        $args[] = $mo >= 12 ? sprintf('%04d-01-01 00:00:00', $y + 1) : sprintf('%04d-%02d-01 00:00:00', $y, $mo + 1);
    }
    $limit = max(1, min(600, (int)($o['limit'] ?? PHOTO_PAGE)));
    $st = db()->prepare("$sql ORDER BY $col $dir, m.node_id $dir LIMIT " . ($limit + 1));
    $st->execute($args);
    $rows = $st->fetchAll();
    $more = count($rows) > $limit;
    if ($more) array_pop($rows);
    $last = end($rows);
    $next = null;
    if ($more && $last) $next = $sort === 'new' ? $last['taken_at'] . '|' . $last['node_id']
        : 's:' . rtrim(strtr(base64_encode(json_encode([$sort === 'name' ? $last['name'] : ($sort === 'size' ? (int)$last['size'] : $last['taken_at']), (int)$last['node_id']])), '+/', '-_'), '=');
    $people = share_counts(array_column($rows, 'node_id'));
    foreach ($rows as &$r) $r['people'] = $people[(int)$r['node_id']] ?? 0;
    unset($r);
    return ['items' => array_map('photo_out', $rows), 'next' => $next];
}

/** One photo as photo_out gives it (for the grid), or null. */
function photo_one(int $nodeId): ?array
{
    $st = db()->prepare('SELECT ' . photo_cols() . ' FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id WHERE m.node_id = ? AND n.bkey = m.bkey');
    $st->execute([$nodeId]);
    $r = $st->fetch();
    return $r ? photo_out($r) : null;
}

/** The album of this account a photo just uploaded also goes into (dropped on an album), when the request names one. */
function photo_into_album(array $u, array $n, $albumUid): void
{
    if (!is_string($albumUid) || $albumUid === '') return;
    $st = db()->prepare('SELECT * FROM ' . t('albums') . ' WHERE uid = ? AND user_id = ?');
    $st->execute([$albumUid, $u['id']]);
    if ($a = $st->fetch()) album_add($a, [$n]);
}

/**
 * An album as a ZIP (lib/zipstream.php): its photos and videos as they are, in the order they were taken. With
 * ?check=1 only whether it can be made ({files, bytes} or the error), so the app asks before the download starts.
 */
function photo_album_zip(array $a): void
{
    require_once __DIR__ . '/zipstream.php';
    $st = db()->prepare('SELECT n.name, n.size, n.bkey, n.user_id, n.updated_at, n.modified_at FROM ' . t('album_items') . ' ai JOIN ' . t('nodes') . ' n ON n.id = ai.node_id LEFT JOIN ' . t('photo_meta') . ' m ON m.node_id = n.id
        WHERE ai.album_id = ? AND n.trashed_at IS NULL AND n.bkey IS NOT NULL AND ' . PHOTO_MEDIA . ' ORDER BY m.taken_at, n.id');
    $st->execute([$a['id']]);
    $entries = array_map(fn($n) => ['name' => $n['name'], 'path' => blob_path((int)$n['user_id'], (string)$n['bkey']), 'size' => (int)$n['size'], 'time' => $n['modified_at'] ?? $n['updated_at']], $st->fetchAll());
    $err = zip_check($entries);
    if (!empty($_GET['check'])) send_json($err ? ['ok' => false, 'error' => $err] : ['ok' => true, 'files' => count($entries), 'bytes' => array_sum(array_column($entries, 'size'))], $err ? 422 : 200);
    if ($err) fail($err, 422);
    zip_send(clean_name($a['name']) . '.zip', $entries);
}

/** The person of this account a request names (?person=uid): its id, or fail. */
function photo_person_id(int $uid, $puid): int
{
    if (!is_string($puid) || !preg_match('/^[A-Za-z0-9]{16}$/', $puid)) fail('not_found', 404);
    $st = db()->prepare('SELECT id FROM ' . t('photo_people') . ' WHERE uid = ? AND user_id = ?');
    $st->execute([$puid, $uid]);
    $id = $st->fetchColumn();
    if (!$id) fail('not_found', 404);
    return (int)$id;
}

/** The filters of a request (the folder of SavPhotos when the person chose to see only that one; the kinds of file chosen). */
function photo_filters(int $uid, array $q): array
{
    $o = ['fav' => !empty($q['fav']), 'video' => !empty($q['video']), 'q' => s($q, 'q', 120), 'cursor' => (string)($q['cursor'] ?? ''), 'before' => (string)($q['before'] ?? ''), 'limit' => (int)($q['limit'] ?? PHOTO_PAGE),
        // the order of the photos (newest first, oldest first, by name, the largest first) and which kind: photos only, videos only
        'sort' => in_array($q['sort'] ?? '', ['old', 'name', 'size'], true) ? $q['sort'] : 'new', 'kind' => in_array($q['kind'] ?? '', ['photo', 'video'], true) ? $q['kind'] : 'all',
        'geo' => !empty($q['geo']), 'cc' => preg_match('/^[A-Z]{2}$/', (string)($q['cc'] ?? '')) ? (string)$q['cc'] : '', 'place' => s($q, 'place', 120)];
    // an area of the map: south, west, north, east (degrees; west > east when it crosses the 180th meridian)
    $bb = array_map('floatval', explode(',', (string)($q['bbox'] ?? '')));
    if (count($bb) === 4 && $bb[0] >= -90 && $bb[2] <= 90 && $bb[0] <= $bb[2] && abs($bb[1]) <= 180 && abs($bb[3]) <= 180) $o['bbox'] = $bb;
    if ($o['kind'] === 'video') $o['video'] = true;
    $p = photo_prefs($uid);
    if (($p['source'] ?? 'folder') === 'folder') // only the folder SavPhotos unless every folder was chosen
        $o['folders'] = photo_root_ids($uid);
    if (isset($p['types']) && is_array($p['types'])) $o['types'] = array_values(array_intersect(PHOTO_FMTS, $p['types']));
    if (!empty($q['person'])) $o['person'] = photo_person_id($uid, $q['person']);
    if (!empty($q['people'])) $o['people'] = array_map(fn($p) => photo_person_id($uid, $p), array_slice(array_unique(explode(',', (string)$q['people'])), 0, 4));
    if (in_array($q['animal'] ?? '', ANIMAL_KINDS, true) || ($q['animal'] ?? '') === '*') $o['animal'] = (string)$q['animal'];
    if (in_array($q['cat'] ?? '', CAT_KINDS, true) && photos_cats_on($uid)) $o['cat'] = (string)$q['cat'];
    // a span of days (a memory: a day of a past year, a trip): from and to included
    foreach (['from', 'to'] as $k) if (preg_match('/^\d{4}-\d\d-\d\d$/', (string)($q[$k] ?? ''))) $o[$k] = (string)$q[$k];
    if (!empty($q['mem'])) $o['nomem'] = true; // a memory opened: without the photos of an album kept from Memories
    return $o;
}

/** Months with photos (the jump to a date) and the totals, with the same filters. */
function photo_months(int $uid, array $o): array
{
    $args = [];
    $sql = 'SELECT DATE_FORMAT(m.taken_at, \'%Y-%m\') ym, COUNT(*) c, SUM(n.mime LIKE \'video/%\') v, COALESCE(SUM(n.size),0) b FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id' . photo_where($uid, $o, $args);
    $st = db()->prepare("$sql GROUP BY ym ORDER BY ym DESC");
    $st->execute($args);
    $months = [];
    $tot = ['count' => 0, 'videos' => 0, 'bytes' => 0];
    foreach ($st->fetchAll() as $r) {
        $months[] = ['ym' => $r['ym'], 'n' => (int)$r['c']];
        $tot['count'] += (int)$r['c'];
        $tot['videos'] += (int)$r['v'];
        $tot['bytes'] += (int)$r['b'];
    }
    return ['months' => $months] + $tot;
}

/** Own photos of a request (ids: uids of files), as rows of the files. */
function photo_nodes(array $u, $ids, int $max = 1000): array
{
    if (!is_array($ids) || !$ids || count($ids) > $max) fail('bad_request', 422);
    $out = [];
    foreach (array_values(array_unique(array_filter($ids, 'is_string'))) as $id) {
        $n = own_node($u, $id, 'file');
        if (!$n['trashed_at'] && (preg_match('#^(image/(?!svg)|video/)#', (string)$n['mime']) || is_raw_name((string)$n['name']))) $out[] = $n;
    }
    return $out;
}

// ---------------------------------------------------------------- albums

function album_own(array $u, $uid): array
{
    if (!is_string($uid) || !preg_match('/^[A-Za-z0-9]{16}$/', $uid)) fail('not_found', 404);
    $st = db()->prepare('SELECT * FROM ' . t('albums') . ' WHERE uid = ? AND user_id = ?');
    $st->execute([$uid, $u['id']]);
    $a = $st->fetch();
    if (!$a) fail('not_found', 404);
    return $a;
}

function album_name($v): string
{
    $n = trim(preg_replace('/\s+/u', ' ', preg_replace('/[\x00-\x1F\x7F]/u', '', is_string($v) ? $v : '') ?? '') ?? '');
    $n = mb_substr($n, 0, 120);
    if ($n === '') fail('name_required', 422);
    return $n;
}

/**
 * An album for the browser: how many photos, its cover (chosen, or the newest one), the photos of its mosaic (covers:
 * up to 4, the cover first, then the newest ones), the link.
 */
function album_out(array $a): array
{
    $st = db()->prepare('SELECT COUNT(*) c, SUM(n.mime LIKE \'video/%\') v FROM ' . t('album_items') . ' ai JOIN ' . t('nodes') . ' n ON n.id = ai.node_id WHERE ai.album_id = ? AND n.trashed_at IS NULL AND ' . PHOTO_MEDIA);
    $st->execute([$a['id']]);
    $c = $st->fetch();
    $st = db()->prepare('SELECT n.id, n.uid, n.bkey FROM ' . t('album_items') . ' ai JOIN ' . t('nodes') . ' n ON n.id = ai.node_id LEFT JOIN ' . t('photo_meta') . ' m ON m.node_id = n.id
        WHERE ai.album_id = ? AND n.trashed_at IS NULL AND ' . PHOTO_MEDIA . ' ORDER BY n.id = ? DESC, m.taken_at DESC, n.id DESC LIMIT 4');
    $st->execute([$a['id'], (int)($a['cover_id'] ?? 0)]);
    $covers = array_map(fn($r) => ['id' => $r['uid'], 'v' => substr((string)$r['bkey'], 0, 8)], $st->fetchAll());
    $cover = $covers[0] ?? null;
    return ['id' => $a['uid'], 'name' => $a['name'], 'count' => (int)$c['c'], 'videos' => (int)$c['v'], 'cover' => $cover['id'] ?? null, 'coverV' => $cover['v'] ?? null, 'covers' => $covers,
        'shared' => $a['share_token'] !== null, 'token' => $a['share_token'], 'canAdd' => !empty($a['share_add']), 'created' => iso($a['created_at']), 'updated' => iso($a['updated_at']), 'noscan' => album_noscan($a)];
}

function album_add(array $a, array $nodes): int
{
    $n = 0;
    $ins = db()->prepare('INSERT IGNORE INTO ' . t('album_items') . ' (album_id, node_id, added_at) VALUES (?,?,?)');
    foreach ($nodes as $x) {
        $ins->execute([$a['id'], $x['id'], now_utc()]);
        $n += $ins->rowCount();
    }
    db()->prepare('UPDATE ' . t('albums') . ' SET updated_at = ? WHERE id = ?')->execute([now_utc(), $a['id']]);
    // an album that keeps its photos from some searches: what was found for them in the photos added goes
    if ($n && ($ns = album_noscan($a))) noscan_clear(array_column($nodes, 'id'), $ns);
    return $n;
}

/** Whether albums can keep their photos from searches and Memories (schema 15: albums.noscan). */
function photos_noscan_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = (bool)db()->query('SHOW COLUMNS FROM ' . t('albums') . " LIKE 'noscan'")->fetch(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}

/** SQL: the photo ($col: its node id) is in no album keeping it from this (NOSCAN_KINDS); '' before schema 15. */
function noscan_sql(string $kind, string $col = 'n.id'): string
{
    if (!photos_noscan_ok() || !in_array($kind, NOSCAN_KINDS, true)) return '';
    return ' AND NOT EXISTS (SELECT 1 FROM ' . t('album_items') . ' nsi JOIN ' . t('albums') . " nsa ON nsa.id = nsi.album_id WHERE nsi.node_id = $col AND FIND_IN_SET('$kind', nsa.noscan))";
}

/** Whether a photo is in an album keeping it from this. */
function noscan_has(int $nid, string $kind): bool
{
    if (!photos_noscan_ok()) return false;
    $st = db()->prepare('SELECT 1 FROM ' . t('album_items') . ' ai JOIN ' . t('albums') . ' a ON a.id = ai.album_id WHERE ai.node_id = ? AND FIND_IN_SET(?, a.noscan) LIMIT 1');
    $st->execute([$nid, $kind]);
    return (bool)$st->fetchColumn();
}

/** What the photos of an album are kept from: [kinds]. */
function album_noscan(array $a): array
{
    return array_values(array_intersect(NOSCAN_KINDS, explode(',', (string)($a['noscan'] ?? ''))));
}

/**
 * What was found in these photos for these searches goes (they are in an album that keeps them from it): the faces found by
 * themselves (those marked by hand stay; a person left without faces and a name goes), the animals, the kinds found (what was
 * corrected by hand stays). Looked at again by themselves once no album keeps them from it (their content marked as not
 * seen). Copies and Memories only leave them out (noscan_sql): nothing to take away.
 */
function noscan_clear(array $nids, array $kinds): void
{
    $nids = array_values(array_unique(array_map('intval', $nids)));
    if (!$nids) return;
    foreach (array_chunk($nids, 500) as $part) {
        $in = implode(',', $part);
        if (in_array('faces', $kinds, true)) {
            $F = t('photo_faces');
            $people = array_map('intval', db()->query("SELECT DISTINCT person_id FROM $F WHERE node_id IN ($in) AND manual = 0 AND person_id IS NOT NULL")->fetchAll(PDO::FETCH_COLUMN));
            db()->exec("DELETE FROM $F WHERE node_id IN ($in) AND manual = 0");
            db()->exec('UPDATE ' . t('photo_meta') . " SET faces_bkey = NULL WHERE node_id IN ($in)");
            foreach ($people as $pid) person_refresh($pid);
        }
        if (in_array('animals', $kinds, true) && photos_animals_ok()) db()->exec('UPDATE ' . t('photo_meta') . " SET animals = NULL, animals_bkey = NULL WHERE node_id IN ($in)");
        if (in_array('cats', $kinds, true) && photos_cats_ok()) db()->exec('UPDATE ' . t('photo_meta') . " SET cats = NULL, cats_bkey = NULL WHERE node_id IN ($in)");
    }
}

/** An album shared with a link, while its owner can still use SavDrive and SavPhotos. */
function album_public(string $tok): ?array
{
    if (!preg_match('/^[a-f0-9]{32}$/', $tok)) return null;
    $st = db()->prepare('SELECT a.*, u.name owner_name, u.email, u.email_verified_at, u.activated, u.status FROM ' . t('albums') . ' a JOIN ' . t('users') . ' u ON u.id = a.user_id WHERE a.share_token = ?');
    $st->execute([$tok]);
    $a = $st->fetch();
    if (!$a || $a['status'] !== 'active' || !is_activated($a)) return null;
    if (!photo_allowed(['id' => $a['user_id'], 'email' => $a['email'], 'email_verified_at' => $a['email_verified_at']])) return null;
    return $a;
}

/**
 * The folder where what people add through the link of an album goes: SavPhotos / Added to albums / <the album>, a folder
 * of the owner (made the first time, and again if it went to the trash). Its name follows the album only when it is made.
 */
function album_inbox(array $a): array
{
    $owner = (int)$a['user_id'];
    if ($a['inbox_id']) {
        $st = db()->prepare('SELECT * FROM ' . t('nodes') . " WHERE id = ? AND user_id = ? AND kind = 'folder' AND trashed_at IS NULL");
        $st->execute([$a['inbox_id'], $owner]);
        if ($f = $st->fetch()) return $f;
    }
    $root = photo_folder($owner, null, PHOTO_ROOT, true);
    $dir = photo_folder($owner, (int)$root['id'], PHOTO_ADD_DIR, true);
    $f = photo_folder($owner, (int)$dir['id'], clean_name($a['name']) ?: 'Album', true);
    db()->prepare('UPDATE ' . t('albums') . ' SET inbox_id = ? WHERE id = ?')->execute([$f['id'], $a['id']]);
    return $f;
}

/** An album whose link lets people add, from ?t= or the body; else 404 (also once the owner turned it off). */
function album_adding(): array
{
    $a = album_public((string)($_GET['t'] ?? body()['t'] ?? ''));
    if (!$a || empty($a['share_add'])) fail('not_found', 404);
    return $a;
}

/** The end of a file a visitor added: a file of the owner in the folder of the album, and a photo of the album. */
function album_add_done(array $a, array $up, string $part, string $by): array
{
    $owner = (int)$a['user_id'];
    $pid = (int)$up['parent_id'];
    $key = new_key();
    if (!@rename($part, blob_path($owner, $key))) throw new RuntimeException('cannot store the file');
    $uid = new_uid();
    db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, mime, size, bkey, created_by, modified_at, created_at, updated_at) VALUES (?,?,?,'file',?,?,?,?,NULL,?,?,?)")
        ->execute([$uid, $owner, $pid, free_name($owner, $pid, (string)$up['name']), $up['mime'], $up['size'], $key, $up['modified_at'] ?? null, now_utc(), now_utc()]);
    $n = node_by_uid($uid);
    try { photo_store($n, photo_read($n)); } catch (Throwable $e) { error_log('SavPhotos: ' . $e->getMessage()); } // in the album at once (else when the owner's SavPhotos reads it)
    db()->prepare('INSERT IGNORE INTO ' . t('album_items') . ' (album_id, node_id, added_at, added_by) VALUES (?,?,?,?)')->execute([$a['id'], $n['id'], now_utc(), $by]); // '' = someone with the link who gave no name (NULL: added by the owner)
    db()->prepare('UPDATE ' . t('albums') . ' SET updated_at = ? WHERE id = ?')->execute([now_utc(), $a['id']]);
    db()->prepare('DELETE FROM ' . t('uploads') . ' WHERE id = ?')->execute([$up['id']]);
    return ['id' => $n['uid'], 'name' => $n['name']];
}

/** A photo of an album shared with a link (the file, not in the trash). */
function album_public_node(array $a, $uid): ?array
{
    $n = is_string($uid) ? node_by_uid($uid) : null;
    if (!$n || $n['trashed_at'] || (int)$n['user_id'] !== (int)$a['user_id']) return null;
    $st = db()->prepare('SELECT 1 FROM ' . t('album_items') . ' WHERE album_id = ? AND node_id = ?');
    $st->execute([$a['id'], $n['id']]);
    return $st->fetchColumn() ? $n : null;
}

// ---------------------------------------------------------------- copies of the same photo (duplicates)

/**
 * What a picture looks like, in 256 bits (a "difference hash" of 17 × 16 greys, read from its small picture): two copies
 * of the same photo, also at another size or quality, have (almost) the same bits. 64 hex characters, or null.
 */
function photo_dhash(array $n): ?string
{
    if (!function_exists('imagecreatefromjpeg')) return null;
    $path = photo_thumb_file($n);
    $im = $path ? @imagecreatefromjpeg($path) : null;
    if (!$im) return null;
    $s = imagecreatetruecolor(17, 16);
    imagecopyresampled($s, $im, 0, 0, 0, 0, 17, 16, imagesx($im), imagesy($im));
    $bits = '';
    for ($y = 0; $y < 16; $y++) {
        $row = [];
        for ($x = 0; $x < 17; $x++) { $c = imagecolorat($s, $x, $y); $row[] = (($c >> 16) & 255) * 299 + (($c >> 8) & 255) * 587 + ($c & 255) * 114; }
        for ($x = 0; $x < 16; $x++) $bits .= $row[$x] > $row[$x + 1] ? '1' : '0';
    }
    $hex = '';
    foreach (str_split($bits, 4) as $q) $hex .= dechex(bindec($q));
    return $hex;
}

/** How many of the 256 bits two of those hashes do not share. */
function photo_hamming(string $a, string $b): int
{
    static $pop = null;
    $pop ??= array_map(fn($i) => substr_count(decbin($i), '1'), range(0, 255));
    $x = hex2bin($a) ^ hex2bin($b);
    $n = 0;
    for ($i = 0, $l = strlen($x); $i < $l; $i++) $n += $pop[ord($x[$i])];
    return $n;
}

/**
 * Prepares the photos of an account for the search of copies, for at most $budget seconds: what each picture looks like
 * (phash) and, for the files without it, the SHA-256 of the content (files sent by SavDrive or bigger than what the
 * browser reads). Returns how many are still to prepare.
 */
function photos_dupes_scan(int $uid, float $budget = 3.0): int
{
    $base = 'FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND ' . PHOTO_MEDIA;
    $need = " AND ((m.phash IS NULL AND n.mime NOT LIKE 'video/%') OR (m.hash IS NULL AND n.size <= 2147483648))";
    $todo = [];
    if ($budget > 0) { // 0: only how many are left
        $st = db()->prepare("SELECT n.*, m.hash m_hash, m.phash m_phash $base $need ORDER BY n.id DESC LIMIT 300");
        $st->execute([$uid]);
        $todo = $st->fetchAll();
    }
    $t0 = microtime(true);
    $up = db()->prepare('UPDATE ' . t('photo_meta') . " SET phash = COALESCE(?, NULLIF(phash, '-'), ?), hash = COALESCE(hash, ?) WHERE node_id = ? AND bkey = ?");
    $mark = db()->prepare('UPDATE ' . t('photo_meta') . " SET phash = '-' WHERE node_id = ? AND bkey = ? AND phash IS NULL");
    foreach ($todo as $n) {
        // marked first ("-": looked at): a picture that stops PHP all the same is not tried again at the next visit
        if ($n['m_phash'] === null && !str_starts_with((string)$n['mime'], 'video/')) $mark->execute([$n['id'], $n['bkey']]);
        $ph = $n['m_phash'] === null && !str_starts_with((string)$n['mime'], 'video/') ? photo_dhash($n) : null;
        $path = blob_path((int)$n['user_id'], (string)$n['bkey']);
        $h = $n['m_hash'] === null && is_file($path) ? hash_file('sha256', $path) : null;
        // "-": looked at, nothing to compare (not readable by GD): not looked at again
        $up->execute([$ph, $n['m_phash'] === null && !str_starts_with((string)$n['mime'], 'video/') ? '-' : null, $h ?: null, $n['id'], $n['bkey']]);
        if (microtime(true) - $t0 > $budget) break;
    }
    $st = db()->prepare("SELECT COUNT(*) $base $need");
    $st->execute([$uid]);
    return (int)$st->fetchColumn();
}

/**
 * The groups of copies of an account: the same content (SHA-256), or pictures that look the same (phash: at most 12 bits
 * of 256 apart, the same shape) — two shots taken seconds apart look alike too, so then they must be almost identical.
 * Pairs the person said are not copies are left apart: they come back only with a new copy of one of them, and then
 * 'apart' lists them (two ids each), so that neither goes to the trash for the other.
 * [['same' => bool, 'items' => [photo_out + created, src, place], 'apart' => [[id, id]…]]]
 */
/**
 * How far apart (bits of 256) the pictures of two photos can be to be copies of each other; -1: only the same content.
 * Copies (another size, recompressed by WhatsApp…) are 0-4 apart; different photos about 120, but similar shots of the same
 * scene, screenshots of the same app or dark pictures can come near, so: a strict limit, a little looser only for the
 * same moment (an edit, a crop), and nothing but the same picture for different moments or pictures with no detail.
 */
function photo_dupe_max(array $A, array $B): int
{
    foreach ([$A, $B] as $x) { $ones = 0; foreach (str_split(strtolower((string)$x['phash'])) as $c) $ones += [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4][hexdec($c)]; if ($ones < 64 || $ones > 192) return -1; }
    $exif = $A['taken_src'] === 'exif' && $B['taken_src'] === 'exif';
    $apart = $exif ? abs(strtotime((string)$A['taken_at']) - strtotime((string)$B['taken_at'])) : null;
    if ($apart !== null && $apart >= 2) return 2;  // taken at different moments: other shots, not copies
    if ($apart === 0) return 10;                   // the same moment: the same shot, edited or cropped
    return 6;
}

function photo_dupe_groups(int $uid): array
{
    $st = db()->prepare('SELECT ' . photo_cols() . ', m.hash, m.phash, m.taken_src, m.place, n.created_at, n.modified_at FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id
        WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND ' . PHOTO_MEDIA . ' AND NOT ' . photo_companion_sql() . noscan_sql('dupes') . photo_scope_sql($uid));
    $st->execute([$uid]);
    $rows = [];
    foreach ($st->fetchAll() as $r) $rows[(int)$r['node_id']] = $r;
    $not = [];
    $s2 = db()->prepare('SELECT a, b FROM ' . t('photo_notdup') . ' WHERE user_id = ?');
    $s2->execute([$uid]);
    foreach ($s2->fetchAll() as $p) $not[$p['a'] . '-' . $p['b']] = true;
    $parent = [];
    $find = function ($x) use (&$parent, &$find) { while (($parent[$x] ?? $x) !== $x) $x = $parent[$x] = $parent[$parent[$x]] ?? $parent[$x]; return $x; };
    $same = [];
    $members = [];
    $join = function (int $a, int $b, bool $exact) use (&$parent, $find, $not, &$same, &$members) {
        if ($not[min($a, $b) . '-' . max($a, $b)] ?? false) return;
        $members[$a] = $members[$b] = true;
        $ra = $find($a); $rb = $find($b);
        if ($ra !== $rb) $parent[$ra] = $rb;
        if ($exact) $same[min($a, $b) . '-' . max($a, $b)] = true;
    };
    // the same content
    $byHash = [];
    foreach ($rows as $id => $r) if ($r['hash']) $byHash[$r['hash']][] = $id;
    foreach ($byHash as $ids) for ($i = 1; $i < count($ids); $i++) $join($ids[0], $ids[$i], true);
    // pictures that look the same: bands of 16 bits (two hashes 15 bits apart or less share one band at least)
    $bands = [];
    $similar = [];
    foreach ($rows as $id => $r) if ($r['phash'] && strlen($r['phash']) === 64) for ($k = 0; $k < 16; $k++) $bands[$k . ':' . substr($r['phash'], $k * 4, 4)][] = $id;
    $seen = [];
    foreach ($bands as $ids) {
        if (count($ids) < 2 || count($ids) > 60) continue; // a band shared by very many is a plain picture (all black, all white)
        for ($i = 0; $i < count($ids); $i++) for ($j = $i + 1; $j < count($ids); $j++) {
            $a = $ids[$i]; $b = $ids[$j];
            $key = min($a, $b) . '-' . max($a, $b);
            if (isset($seen[$key])) continue;
            $seen[$key] = true;
            $A = $rows[$a]; $B = $rows[$b];
            if ($A['width'] && $B['width'] && $A['height'] && $B['height'] && abs($A['width'] / $A['height'] - $B['width'] / $B['height']) > 0.02) continue;
            $d = photo_hamming($A['phash'], $B['phash']);
            $apart = $A['taken_src'] === 'exif' && $B['taken_src'] === 'exif' ? abs(strtotime($A['taken_at']) - strtotime($B['taken_at'])) : 0;
            $max = photo_dupe_max($A, $B);
            if ($max >= 0 && $d <= $max) $similar[] = [$d, $a, $b];
        }
    }
    // pictures that look the same: each photo joins a group only if it looks like every photo already in it (never A like
    // B like C, with A and C nothing alike), the nearest first
    usort($similar, fn($x, $y) => $x[0] <=> $y[0]);
    $cl = [];      // node id → group
    $groupsOf = []; // group → node ids
    $fits = function (array $ids, int $x) use ($rows): bool {
        foreach ($ids as $y) { $m = photo_dupe_max($rows[$x], $rows[$y]); if ($m < 0 || photo_hamming($rows[$x]['phash'], $rows[$y]['phash']) > $m) return false; }
        return true;
    };
    foreach ($similar as [$d, $a, $b]) {
        if ($not[min($a, $b) . '-' . max($a, $b)] ?? false) continue;
        $ga = $cl[$a] ?? null; $gb = $cl[$b] ?? null;
        if ($ga === null && $gb === null) { $g = count($groupsOf); $groupsOf[$g] = [$a, $b]; $cl[$a] = $cl[$b] = $g; }
        elseif ($ga !== null && $gb === null) { if ($fits($groupsOf[$ga], $b)) { $groupsOf[$ga][] = $b; $cl[$b] = $ga; } else continue; }
        elseif ($ga === null && $gb !== null) { if ($fits($groupsOf[$gb], $a)) { $groupsOf[$gb][] = $a; $cl[$a] = $gb; } else continue; }
        elseif ($ga !== $gb) {
            $ok = true;
            foreach ($groupsOf[$ga] as $x) if (!$fits($groupsOf[$gb], $x)) { $ok = false; break; }
            if (!$ok) continue;
            foreach ($groupsOf[$ga] as $x) { $groupsOf[$gb][] = $x; $cl[$x] = $gb; }
            $groupsOf[$ga] = [];
        }
        $join($a, $b, $d === 0 && $rows[$a]['size'] === $rows[$b]['size']);
    }
    $groups = [];
    foreach (array_keys($members) as $id) $groups[$find($id)][] = $id;
    $out = [];
    foreach ($groups as $ids) {
        $ids = array_values(array_unique($ids));
        if (count($ids) < 2) continue;
        $exact = true;
        for ($i = 1; $i < count($ids); $i++) if (!($rows[$ids[0]]['hash'] && $rows[$ids[0]]['hash'] === $rows[$ids[$i]]['hash'])) $exact = false;
        $items = array_map(fn($id) => photo_out($rows[$id]) + ['created' => iso($rows[$id]['created_at']), 'modified' => iso($rows[$id]['modified_at']), 'exif' => $rows[$id]['taken_src'] === 'exif', 'place' => $rows[$id]['place']], $ids);
        usort($items, fn($x, $y) => $y['size'] <=> $x['size']);
        $apart = [];
        sort($ids);
        for ($i = 0; $i < count($ids); $i++) for ($j = $i + 1; $j < count($ids); $j++) if ($not[$ids[$i] . '-' . $ids[$j]] ?? false) $apart[] = [$rows[$ids[$i]]['uid'], $rows[$ids[$j]]['uid']];
        // a group made only of photos already said apart, two by two, is not shown again
        if ($apart && count($apart) === count($ids) * (count($ids) - 1) / 2) continue;
        $out[] = ['same' => $exact, 'items' => $items, 't' => max(array_column($items, 't'))] + ($apart ? ['apart' => $apart] : []);
    }
    usort($out, fn($a, $b) => strcmp($b['t'], $a['t']));
    return $out;
}

/**
 * Merges a group of copies into the one kept: the others go to the trash of SavDrive (30 days, they can be put back), and
 * what they had goes to the one kept — the albums (and the covers), the star, and what was read of them when the one
 * kept has nothing (date taken, place, camera…: a copy sent by a chat loses them). Returns the ids moved to the trash.
 */
function photo_dupe_merge(array $u, array $keep, array $gone): array
{
    $uid = (int)$u['id'];
    $A = t('album_items');
    $M = t('photo_meta');
    $ids = array_map(fn($n) => (int)$n['id'], $gone);
    if (!$ids) return [];
    $in = implode(',', $ids);
    db()->beginTransaction();
    db()->prepare("INSERT IGNORE INTO $A (album_id, node_id, added_at) SELECT album_id, ?, MIN(added_at) FROM $A WHERE node_id IN ($in) GROUP BY album_id")->execute([$keep['id']]);
    db()->prepare('UPDATE ' . t('albums') . " SET cover_id = ? WHERE user_id = ? AND cover_id IN ($in)")->execute([$keep['id'], $uid]);
    $st = db()->prepare('SELECT MAX(starred) FROM ' . t('nodes') . " WHERE id IN ($in)");
    $st->execute();
    if ((int)$st->fetchColumn() && !(int)$keep['starred']) db()->prepare('UPDATE ' . t('nodes') . ' SET starred = 1 WHERE id = ?')->execute([$keep['id']]);
    // what was read: the one kept takes the best of the copies where it has nothing
    $st = db()->prepare("SELECT * FROM $M WHERE node_id = ?");
    $st->execute([$keep['id']]);
    $k = $st->fetch();
    $st = db()->prepare("SELECT * FROM $M WHERE node_id IN ($in) ORDER BY (taken_src = 'exif') DESC, (lat IS NOT NULL) DESC");
    $st->execute();
    if ($k) foreach ($st->fetchAll() as $c) {
        $set = [];
        if ($k['taken_src'] !== 'exif' && $c['taken_src'] === 'exif') { $set['taken_at'] = $c['taken_at']; $set['taken_src'] = 'exif'; }
        if ($k['lat'] === null && $c['lat'] !== null) foreach (['lat', 'lon', 'place', 'region', 'country'] as $f) $set[$f] = $c[$f];
        if (!$k['camera'] && $c['camera']) $set['camera'] = $c['camera'];
        if (!$k['exif'] && $c['exif']) $set['exif'] = $c['exif'];
        if ($set) {
            $set['search'] = trim(($k['search'] ?? '') . ' ' . ($c['search'] ?? ''));
            db()->prepare("UPDATE $M SET " . implode(', ', array_map(fn($f) => "`$f` = ?", array_keys($set))) . ' WHERE node_id = ?')->execute([...array_values($set), $keep['id']]);
            $k = array_merge($k, $set);
        }
    }
    // as node.trash of SavDrive: each copy is the root of what it takes to the trash, its link stops working
    db()->prepare('UPDATE ' . t('nodes') . " SET trashed_at = ?, trash_root = 1, share_token = NULL WHERE user_id = ? AND trashed_at IS NULL AND id IN ($in)")->execute([now_utc(), $uid]);
    db()->commit();
    return array_map(fn($n) => $n['uid'], $gone);
}

// ---------------------------------------------------------------- faces and people

/** 128 numbers (float32, little endian) <-> the 512 bytes kept. */
function face_vec(string $bin): array
{
    return strlen($bin) === 512 ? array_values(unpack('g128', $bin)) : [];
}
function face_bin(array $v): string
{
    return pack('g*', ...array_map('floatval', $v));
}
/** The mean of the faces of a person, and how many, made again from its faces (after one was moved). */
function person_refresh(int $pid): void
{
    // the mean comes from the faces chosen by hand and those it was sure of (all of them only when there are none such)
    $st = db()->prepare('SELECT descriptor, manual, sure FROM ' . t('photo_faces') . ' WHERE person_id = ?');
    $st->execute([$pid]);
    $rows = $st->fetchAll();
    $good = array_filter($rows, fn($r) => (int)$r['manual'] || (int)$r['sure']);
    $all = count($rows);
    $rows = array_column($good ?: $rows, 'descriptor');
    $sum = array_fill(0, 128, 0.0);
    $n = 0;
    foreach ($rows as $bin) { $v = face_vec((string)$bin); if (!$v) continue; foreach ($v as $i => $x) $sum[$i] += $x; $n++; }
    if (!$n) {
        // a person without faces: gone, unless it has a name (then it waits for its photos)
        db()->prepare('DELETE FROM ' . t('photo_people') . ' WHERE id = ? AND name IS NULL')->execute([$pid]);
        db()->prepare('UPDATE ' . t('photo_people') . ' SET faces = 0, centroid = NULL WHERE id = ?')->execute([$pid]);
        return;
    }
    db()->prepare('UPDATE ' . t('photo_people') . ' SET centroid = ?, faces = ?, updated_at = ? WHERE id = ?')->execute([face_bin(array_map(fn($x) => $x / $n, $sum)), $all, now_utc(), $pid]);
}

/** The ids in a list kept as "1,2,3". */
function id_list(?string $s): array
{
    return array_values(array_unique(array_filter(array_map('intval', explode(',', (string)$s)))));
}

/** The ids of the people of an account named by their uids: [uid => id] (the others are left out). */
function people_ids(int $uid, array $uids): array
{
    $uids = array_values(array_unique(array_filter($uids, fn($x) => is_string($x) && preg_match('/^[A-Za-z0-9]{16}$/', $x))));
    $out = [];
    foreach (array_chunk($uids, 500) as $part) {
        $st = db()->prepare('SELECT uid, id FROM ' . t('photo_people') . ' WHERE user_id = ? AND uid IN (' . implode(',', array_fill(0, count($part), '?')) . ')');
        $st->execute(array_merge([$uid], $part));
        foreach ($st->fetchAll() as $r) $out[$r['uid']] = (int)$r['id'];
    }
    return $out;
}

/** The uids of people made for the keys the browser gave them: [key => uid] (one gone meanwhile is left out). */
function people_made(array $made): array
{
    if (!$made) return [];
    $st = db()->query('SELECT id, uid FROM ' . t('photo_people') . ' WHERE id IN (' . implode(',', array_map('intval', $made)) . ')');
    $uids = array_column($st->fetchAll(), 'uid', 'id');
    $out = [];
    foreach ($made as $k => $id) if (isset($uids[$id])) $out[$k] = $uids[$id];
    return $out;
}

/**
 * The person a decision of the browser names: the id of a person of the account ($ids: people_ids), or a key of $fresh
 * ('+…': somebody new, made once for each key, with that mean), or null (nobody's).
 */
function face_target($p, array $ids, array $fresh, array &$made, int $uid): ?int
{
    if (!is_string($p) || $p === '') return null;
    if (isset($ids[$p])) return $ids[$p];
    if ($p[0] !== '+' || strlen($p) > 24 || !isset($fresh[$p])) return null;
    if (!isset($made[$p])) {
        $bin = base64_decode((string)$fresh[$p], true);
        $made[$p] = person_new($uid, null, $bin !== false && strlen($bin) === 512 ? face_vec($bin) : null);
    }
    return $made[$p];
}

/**
 * What the browser needs to decide who a face is (match.js): the mean of each person, the faces chosen by hand (the newest
 * 30 of each: the truest examples), who was marked by hand as looking like whom, whether it has a name (or is "Me"); the
 * faces said not to be faces (the latest 2000) and not to be a person (the latest 3000); the version of the rules its
 * questions were asked with. Fingerprints in base64 (512 bytes: 128 float32).
 */
function faces_model(int $uid): array
{
    $st = db()->prepare('SELECT id, uid, centroid, faces, alike, name, me FROM ' . t('photo_people') . ' WHERE user_id = ? AND centroid IS NOT NULL');
    $st->execute([$uid]);
    $people = [];
    $byId = [];
    foreach ($st->fetchAll() as $p) {
        $byId[(int)$p['id']] = $p['uid'];
        if (strlen((string)$p['centroid']) !== 512) continue;
        $people[(int)$p['id']] = ['id' => $p['uid'], 'v' => base64_encode((string)$p['centroid']), 'n' => (int)$p['faces'], 'refs' => [], 'alike' => id_list($p['alike']), 'named' => $p['name'] !== null || (int)$p['me']];
    }
    if ($people) {
        $st = db()->prepare('SELECT person_id, descriptor FROM ' . t('photo_faces') . ' WHERE user_id = ? AND manual = 1 AND person_id IS NOT NULL ORDER BY id DESC');
        $st->execute([$uid]);
        foreach ($st->fetchAll() as $r) {
            $p = (int)$r['person_id'];
            if (isset($people[$p]) && count($people[$p]['refs']) < 30 && strlen((string)$r['descriptor']) === 512) $people[$p]['refs'][] = base64_encode((string)$r['descriptor']);
        }
        foreach ($people as &$p) $p['alike'] = array_values(array_filter(array_map(fn($i) => $byId[$i] ?? null, $p['alike'])));
        unset($p);
    }
    $not = [];
    if (photos_hand_ok()) {
        $st = db()->prepare('SELECT descriptor FROM ' . t('photo_notfaces') . ' WHERE user_id = ? ORDER BY id DESC LIMIT 2000');
        $st->execute([$uid]);
        foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $b) if (strlen((string)$b) === 512) $not[] = base64_encode((string)$b);
    }
    $notp = [];
    if (photos_notp_ok()) {
        $st = db()->prepare('SELECT not_person, descriptor FROM ' . t('photo_faces') . ' WHERE user_id = ? AND not_person IS NOT NULL ORDER BY id DESC LIMIT 3000');
        $st->execute([$uid]);
        foreach ($st->fetchAll() as $r) if (isset($byId[(int)$r['not_person']]) && strlen((string)$r['descriptor']) === 512) $notp[$byId[(int)$r['not_person']]][] = base64_encode((string)$r['descriptor']);
    }
    return ['people' => array_values($people), 'not' => $not, 'notp' => (object)$notp, 'rules' => (int)setting('photos_face_rules_' . $uid, '0')];
}

/** What the browser must know of a photo before deciding its faces: the faces chosen by hand (kept) and the tags taken away. */
function faces_prep(array $n): array
{
    $st = db()->prepare('SELECT f.id, p.uid, f.x, f.y, f.w, f.h FROM ' . t('photo_faces') . ' f LEFT JOIN ' . t('photo_people') . ' p ON p.id = f.person_id WHERE f.node_id = ? AND f.manual = 1');
    $st->execute([$n['id']]);
    return [
        'hand' => array_map(fn($r) => ['f' => (int)$r['id'], 'p' => $r['uid'], 'b' => array_map('intval', [$r['x'], $r['y'], $r['w'], $r['h']])], $st->fetchAll()),
        'off' => faceoff_boxes((int)$n['id']),
    ];
}

// ---------------------------------------------------------------- faces decided by the server
// Settings › Where faces are recognised: "device and server" (prefs recog = 'server'). The browser still finds the faces
// (face-api cannot run here) but sends them undecided, and the server decides who each one is, photo by photo, as SavPhotos
// did up to 1.2.10. The rules are the same as those of the browser (../savphotos/assets/match.js): change both together.

/** Whether the server decides who the faces of this account are (else the browser does: match.js). */
function faces_on_server(int $uid): bool
{
    return (photo_prefs($uid)['recog'] ?? 'device') === 'server';
}

// How strict matching a face to a person is (Settings › Recognition precision: prefs 'match', auto unless chosen). Distances
// are euclidean between the 128 numbers of two faces.
//   same:   a face this close to a person (its mean, or a face confirmed by hand) is that person (look-alikes: 0.08 less)
//   margin: from 'ask' on, a second person nearer than this to the first one too: SavPhotos asks ("Who is this?"), or gives
//           the face to the nearest when neither has a name
//   ask:    a face nearer than this to one person is that person, even with another one near too
//   weak:   the only match a small or uncertain face gets (face_weak)
//   mean, refs (auto only): a mean made of many faces lies nearer to everybody, strangers too, and the nearest of many faces
//           chosen by hand is near a stranger more easily: with n faces the mean is measured as if 'same' were
//           mean * (1 - 1/sqrt(n)) less, with k faces chosen by hand those as if it were refs * log2(k) less
// 'loose' is what SavPhotos did up to 1.2.3, when it gave many faces to the wrong person.
const FACE_LEVELS = [
    'auto'      => ['same' => 0.47, 'margin' => 0.07, 'ask' => 0.32, 'weak' => 0.36, 'mean' => 0.04, 'refs' => 0.008],
    'strictest' => ['same' => 0.43, 'margin' => 0.10, 'ask' => 0.30, 'weak' => 0.34],
    'strict'    => ['same' => 0.46, 'margin' => 0.08, 'ask' => 0.32, 'weak' => 0.36],
    'balanced'  => ['same' => 0.49, 'margin' => 0.06, 'ask' => 0.34, 'weak' => 0.38],
    'loose'     => ['same' => 0.52, 'margin' => 0.05, 'ask' => 0.36, 'weak' => 0.40],
];
const FACE_SURE = 0.40;                    // this close: sure enough to count in the mean of the person (else it never drifts it); 0.06 under 'same' at most
const FACE_ALIKE = 0.42;                   // two people whose means are this close look alike by themselves (twins): stricter, and it asks.
                                           // The means of different people are much nearer than their faces: 0.58 marked half an account
const FACE_WEAK_SCORE = 750;               // a face found with less certainty than this (0..1000)…
const FACE_WEAK_SIZE = 350;                // …or smaller than this (1/10000 of the photo, both sides): its fingerprint is not reliable.
                                           // It is never asked, never a new person; only a very near match ('weak' of the level) places it
const FACE_RULES = 2;                      // the version of these rules: the questions asked before are looked at again (faces_redoubt)
const FACE_ALIKE_GAP = 0.10;               // a face of one of two look-alikes this close to the other too: SavPhotos asks
const FACE_COPY = 0.20;                   // a face this near to one chosen by hand is the same picture (a copy, RAW+JPEG, a burst): it follows

function face_dist(array $a, array $b): float
{
    $s = 0.0;
    for ($i = 0; $i < 128; $i++) { $d = ($a[$i] ?? 0) - ($b[$i] ?? 0); $s += $d * $d; }
    return sqrt($s);
}

/**
 * What matching a face needs to know of the people of an account: the mean of each one, the faces chosen by hand (the
 * truest examples: a face is compared with the nearest of them too) and who looks like whom (marked by hand, or means
 * closer than FACE_ALIKE). $only: just these people.
 */
function face_people(int $uid, ?array $only = null): array
{
    face_rules($uid);
    $in = $only ? ' AND id IN (' . implode(',', array_map('intval', $only ?: [0])) . ')' : '';
    $st = db()->prepare('SELECT id, centroid, faces, alike, name, me FROM ' . t('photo_people') . ' WHERE user_id = ? AND centroid IS NOT NULL' . $in);
    $st->execute([$uid]);
    $people = [];
    foreach ($st->fetchAll() as $p) $people[(int)$p['id']] = ['v' => face_vec((string)$p['centroid']), 'n' => (int)$p['faces'], 'refs' => [], 'alike' => array_flip(id_list($p['alike'])), 'named' => $p['name'] !== null || (int)$p['me']];
    if (!$people) return [];
    // the faces chosen by hand, the newest 30 of each person
    $st = db()->prepare('SELECT person_id, descriptor FROM ' . t('photo_faces') . ' WHERE user_id = ? AND manual = 1 AND person_id IN (' . implode(',', array_keys($people)) . ') ORDER BY id DESC');
    $st->execute([$uid]);
    foreach ($st->fetchAll() as $r) { $p = (int)$r['person_id']; if (count($people[$p]['refs']) < 30 && ($v = face_vec((string)$r['descriptor']))) $people[$p]['refs'][] = $v; }
    // look-alikes found by themselves: among the people with a few faces (the largest 150, to stay quick), one of the two
    // with a name (between two people without one there is nothing to ask)
    $big = array_keys(array_filter($people, fn($p) => $p['n'] >= 5));
    usort($big, fn($a, $b) => $people[$b]['n'] <=> $people[$a]['n']);
    $big = array_slice($big, 0, 150);
    foreach ($big as $i => $a) for ($j = $i + 1; $j < count($big); $j++) {
        $b = $big[$j];
        if (($people[$a]['named'] || $people[$b]['named']) && face_dist($people[$a]['v'], $people[$b]['v']) < FACE_ALIKE) { $people[$a]['alike'][$b] = 1; $people[$b]['alike'][$a] = 1; }
    }
    foreach ($people as &$p) $p['alike'] = array_filter($p['alike'], fn($x, $k) => isset($people[$k]), ARRAY_FILTER_USE_BOTH);
    unset($p);
    return $people;
}

/** The precision of recognition chosen by an account (Settings › Recognition precision): a key of FACE_LEVELS. */
function face_level(int $uid): string
{
    $l = photo_prefs($uid)['match'] ?? 'auto';
    return is_string($l) && isset(FACE_LEVELS[$l]) ? $l : 'auto';
}

/** The rules of matching in use (FACE_LEVELS): those of the account given, kept for face_near() and face_decide(). */
function face_rules(?int $uid = null): array
{
    static $r = null;
    if ($uid !== null) $r = FACE_LEVELS[face_level($uid)];
    return $r ?? FACE_LEVELS['auto'];
}

/**
 * How near a face is to each person (the mean, or the nearest face chosen by hand), the nearest first: [[id, distance]].
 * With 'auto' the distances are stretched for a person with many faces or many chosen by hand (FACE_LEVELS: mean, refs),
 * so that they are all compared with the same 'same'.
 */
function face_near(array $vec, array $people): array
{
    $r = face_rules();
    $out = [];
    foreach ($people as $pid => $p) {
        $km = $kr = 1.0;
        if (isset($r['mean'])) {
            $km = $r['same'] / ($r['same'] - $r['mean'] * (1 - 1 / sqrt(max(1, (int)($p['n'] ?? 1)))));
            $kr = $r['same'] / ($r['same'] - $r['refs'] * log(max(1, count($p['refs'] ?? [])), 2));
        }
        $d = face_dist($vec, $p['v']) * $km;
        foreach ($p['refs'] ?? [] as $x) { $e = face_dist($vec, $x) * $kr; if ($e < $d) $d = $e; }
        if ($d < $r['same'] + FACE_ALIKE_GAP) $out[] = [$pid, $d];
    }
    usort($out, fn($a, $b) => $a[1] <=> $b[1]);
    return $out;
}

/**
 * Who a face is, among the people not already in the same photo ($taken: one person is never twice in a photo, the
 * strongest help with twins photographed together): ['person' => id or null (somebody new), 'doubt' => [ids] when it
 * may be more than one of them (then SavPhotos asks), 'sure' => counts in the mean].
 */
function face_decide(array $near, array $people, array $taken, bool $weak = false): array
{
    $near = array_values(array_filter($near, fn($c) => !isset($taken[$c[0]])));
    $r = face_rules();
    $same = $r['same'];
    // a small or uncertain face: only a very near match places it; never asked, never somebody new (none: nobody's)
    if ($weak) return $near && $near[0][1] < $r['weak'] ? ['person' => $near[0][0], 'doubt' => null, 'sure' => false] : ['person' => null, 'doubt' => null, 'sure' => false, 'none' => true];
    if (!$near) return ['person' => null, 'doubt' => null, 'sure' => true];
    [$p1, $d1] = $near[0];
    $alike = $people[$p1]['alike'] ?? [];
    $limit = $alike ? $same - 0.08 : $same;
    // asked only about people with a name (or "Me"): between people without one, the nearest (they can be merged later)
    $ask = fn(array $ids) => array_filter($ids, fn($id) => !empty($people[$id]['named'])) ? ['person' => null, 'doubt' => $ids, 'sure' => false] : ['person' => $p1, 'doubt' => null, 'sure' => false];
    // one of two look-alikes, and the other is near too: ask
    $twins = array_values(array_filter($near, fn($c) => $c[0] !== $p1 && isset($alike[$c[0]]) && $c[1] < $d1 + FACE_ALIKE_GAP));
    if ($alike && $d1 < $same && $twins) return $ask(array_merge([$p1], array_column(array_slice($twins, 0, 3), 0)));
    // near enough for anyone else, but this person looks like somebody: not decided alone, asked ("Is this Luca?")
    if ($alike && $d1 >= $limit && $d1 < $same) return $ask([$p1]);
    if ($d1 >= $limit) return ['person' => null, 'doubt' => null, 'sure' => true];
    // two people almost as near (and not very near to the first): ask
    if (isset($near[1]) && $d1 >= $r['ask'] && $near[1][1] < $same && $near[1][1] - $d1 < $r['margin']) return $ask([$p1, $near[1][0]]);
    return ['person' => $p1, 'doubt' => null, 'sure' => $d1 < min(FACE_SURE, $same - 0.06) && !$alike];
}

/**
 * The faces of one photo, together: the nearest match is decided first, then the others without the people already
 * taken. $known: the people of faces in it chosen by hand (kept). Returns, for each face (same keys), face_decide().
 */
function face_photo(array $vecs, array $people, array $known = [], array $weak = []): array
{
    $near = array_map(fn($v) => face_near($v, $people), $vecs);
    $order = array_keys($vecs);
    usort($order, fn($a, $b) => ($near[$a][0][1] ?? 9) <=> ($near[$b][0][1] ?? 9));
    $taken = array_flip($known);
    $out = [];
    foreach ($order as $k) {
        $out[$k] = face_decide($near[$k], $people, $taken, !empty($weak[$k]));
        if ($out[$k]['person']) $taken[$out[$k]['person']] = 1;
    }
    return $out;
}

/**
 * Looks again at the faces SavPhotos placed by itself among these people (after two were marked as looking alike, or
 * asked from a person): the doubtful ones are asked ("Who is this?"), the others stay. Returns how many are now asked.
 */
function faces_recheck(int $uid, array $pids): int
{
    foreach ($pids as $pid) person_refresh((int)$pid);
    $people = face_people($uid);
    $st = db()->prepare('SELECT id, node_id, person_id, descriptor, score, w, h FROM ' . t('photo_faces') . ' WHERE user_id = ? AND manual = 0 AND person_id IN (' . implode(',', array_map('intval', $pids)) . ')');
    $st->execute([$uid]);
    $byNode = [];
    foreach ($st->fetchAll() as $f) $byNode[(int)$f['node_id']][] = $f;
    $up = db()->prepare('UPDATE ' . t('photo_faces') . ' SET person_id = ?, sure = ?, doubt = ? WHERE id = ?');
    $kn = db()->prepare('SELECT person_id FROM ' . t('photo_faces') . ' WHERE node_id = ? AND manual = 1 AND person_id IS NOT NULL');
    $asked = 0;
    foreach ($byNode as $node => $faces) {
        $kn->execute([$node]);
        $vecs = $weak = [];
        foreach ($faces as $i => $f) { $vecs[$i] = face_vec((string)$f['descriptor']); $weak[$i] = face_weak((int)$f['score'], (int)$f['w'], (int)$f['h']); }
        foreach (face_photo($vecs, $people, array_map('intval', $kn->fetchAll(PDO::FETCH_COLUMN)), $weak) as $i => $r) {
            $f = $faces[$i];
            if ($r['doubt']) { $up->execute([null, 0, implode(',', $r['doubt']), $f['id']]); $asked++; }
            elseif (!empty($r['none'])) $up->execute([null, 0, null, $f['id']]); // too poor a face to say who it is
            elseif ($r['person'] && $r['person'] !== (int)$f['person_id']) $up->execute([$r['person'], (int)$r['sure'], null, $f['id']]);
            elseif (!$r['person'] && !in_array((int)$f['person_id'], $pids, true)) $up->execute([person_new($uid, null, $vecs[$i]), 1, null, $f['id']]);
            else $up->execute([(int)$f['person_id'], (int)($r['sure'] && $r['person'] === (int)$f['person_id']), null, $f['id']]);
        }
    }
    foreach ($pids as $pid) person_refresh((int)$pid);
    return $asked;
}

/**
 * The faces SavPhotos put by itself on people with a name (or "Me") looked at again with the precision chosen now (Settings ›
 * Recognition precision), from the face after $after on, for about $secs seconds: one no longer near enough to its person is
 * decided again among all the people (another person, a question "Who is this?", somebody new without a name, or nobody's
 * for a poor face). Faces chosen by hand stay. ['after' => the last face looked at, 'done', 'moved', 'asked'].
 */
function faces_relevel(int $uid, int $after = 0, float $secs = 6.0): array
{
    $t0 = microtime(true);
    $people = face_people($uid);
    $r = face_rules();
    $named = array_keys(array_filter($people, fn($p) => !empty($p['named'])));
    $out = ['after' => $after, 'done' => true, 'moved' => 0, 'asked' => 0];
    if (!$named) return $out;
    $F = t('photo_faces');
    $st = db()->prepare("SELECT id, node_id, person_id, descriptor, score, w, h FROM $F WHERE user_id = ? AND manual = 0 AND id > ? AND person_id IN (" . implode(',', $named) . ') ORDER BY id LIMIT 300');
    $up = db()->prepare("UPDATE $F SET person_id = ?, sure = ?, doubt = ? WHERE id = ?");
    // the people of the other faces of the photo: one person is never twice in a photo
    $others = db()->prepare("SELECT person_id FROM $F WHERE node_id = ? AND id <> ? AND person_id IS NOT NULL");
    $touched = [];
    for (;;) {
        $st->execute([$uid, $out['after']]);
        $rows = $st->fetchAll();
        if (!$rows) break;
        foreach ($rows as $f) {
            $out['after'] = (int)$f['id'];
            $pid = (int)$f['person_id'];
            $vec = face_vec((string)$f['descriptor']);
            if (!$vec) continue;
            $weak = face_weak((int)$f['score'], (int)$f['w'], (int)$f['h']);
            // still near enough to its own person (measured as face_decide would): it stays, quickly
            $own = face_near($vec, [$pid => $people[$pid]]);
            $limit = $weak ? $r['weak'] : (!empty($people[$pid]['alike']) ? $r['same'] - 0.08 : $r['same']);
            if ($own && $own[0][1] < $limit) continue;
            $others->execute([$f['node_id'], $f['id']]);
            $d = face_decide(face_near($vec, $people), $people, array_flip(array_map('intval', $others->fetchAll(PDO::FETCH_COLUMN))), $weak);
            if (!$d['doubt'] && $d['person'] === $pid) continue;
            if ($d['doubt']) { $up->execute([null, 0, implode(',', $d['doubt']), $f['id']]); $out['asked']++; }
            elseif (!empty($d['none'])) $up->execute([null, 0, null, $f['id']]);
            elseif ($d['person']) { $up->execute([$d['person'], (int)$d['sure'], null, $f['id']]); $touched[$d['person']] = true; }
            else { $np = person_new($uid, null, $vec); $people[$np] = ['v' => $vec, 'n' => 1, 'refs' => [], 'alike' => [], 'named' => false]; $up->execute([$np, 1, null, $f['id']]); }
            $touched[$pid] = true;
            $out['moved']++;
        }
        if (microtime(true) - $t0 > $secs) { $out['done'] = count($rows) < 300 ? $out['done'] : false; break; }
    }
    foreach (array_keys($touched) as $p) person_refresh((int)$p);
    return $out;
}

/**
 * Keeps the faces found by the browser in a photo and gives each one its person: the nearest of the account (the mean of
 * its faces) when close enough, otherwise a new person without a name (people are named by the person, never guessed).
 * $faces: [['b' => [x, y, w, h] (0..1), 's' => score, 'd' => base64 of 128 float32, 'c' => base64 of a small JPEG]]
 */
function faces_store_server(array $n, array $faces): int
{
    $uid = (int)$n['user_id'];
    $F = t('photo_faces');
    // the people of the faces found before (looked at again): set again at the end, gone when left without faces and a name
    $was = db()->prepare("SELECT DISTINCT person_id FROM $F WHERE node_id = ? AND manual = 0 AND person_id IS NOT NULL");
    $was->execute([$n['id']]);
    $before = array_map('intval', $was->fetchAll(PDO::FETCH_COLUMN));
    db()->prepare("DELETE FROM $F WHERE node_id = ? AND manual = 0")->execute([$n['id']]);
    $people = face_people($uid);
    // the people of faces of this photo chosen by hand (kept): nobody else here can be them
    $kn = db()->prepare("SELECT person_id FROM $F WHERE node_id = ? AND manual = 1 AND person_id IS NOT NULL");
    $kn->execute([$n['id']]);
    $known = array_map('intval', $kn->fetchAll(PDO::FETCH_COLUMN));
    // where the faces chosen by hand are (kept): a face found again in the same place is that one, not a second
    $mb = db()->prepare("SELECT id, person_id, x, y, w, h FROM $F WHERE node_id = ? AND manual = 1");
    $mb->execute([$n['id']]);
    $hand = $mb->fetchAll();
    // [share of a covered by b, intersection over union]
    $cover = function (array $a, array $m): array {
        $ix = max(0, min($a[0] + $a[2], $m['x'] + $m['w']) - max($a[0], (int)$m['x']));
        $iy = max(0, min($a[1] + $a[3], $m['y'] + $m['h']) - max($a[1], (int)$m['y']));
        $i = $ix * $iy;
        return [$i / max(1, $a[2] * $a[3]), $i / max(1, $a[2] * $a[3] + $m['w'] * $m['h'] - $i)];
    };
    $over = function (array $a) use (&$hand, $cover): bool {
        foreach ($hand as $m) if ($cover($a, $m)[1] > 0.4) return true;
        return false;
    };
    $ins = db()->prepare("INSERT INTO $F (user_id, node_id, bkey, person_id, x, y, w, h, score, descriptor, crop, sure, doubt, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
    $kept = 0;
    $touched = [];
    // first what each face is (read and checked), then who: all the faces of the photo together
    $ok = [];
    $all = [];
    $not = face_not_list($uid);
    $notp = face_notp_list($uid);
    foreach (array_slice($faces, 0, FACE_MAX_PER_PHOTO) as $f) {
        if (!is_array($f) || !is_array($f['b'] ?? null) || count($f['b']) !== 4) continue;
        $bin = base64_decode((string)($f['d'] ?? ''), true);
        if ($bin === false || strlen($bin) !== 512) continue;
        $vec = face_vec($bin);
        if (!$vec || array_filter($vec, fn($x) => !is_finite($x))) continue;
        if ($not && face_not($vec, $not)) continue; // said not to be a person
        [$x, $y, $w, $h] = array_map(fn($v) => max(0, min(10000, (int)round((float)$v * 10000))), $f['b']);
        if ($w < 50 || $h < 50) continue;
        $crop = null;
        if (is_string($f['c'] ?? null) && strlen($f['c']) < 60000 && ($raw = base64_decode($f['c'], true)) !== false && ($i = @getimagesizefromstring($raw)) && $i[2] === IMAGETYPE_JPEG && $i[0] <= 256 && $i[1] <= 256) $crop = $raw;
        $all[] = ['vec' => $vec, 'bin' => $bin, 'box' => [$x, $y, $w, $h], 's' => max(0, min(1000, (int)round((float)($f['s'] ?? 0) * 1000))), 'crop' => $crop];
    }
    // a face chosen by hand found again: it takes the new box and picture (the person stays). One that held two heads (a
    // box made before they were told apart: its picture shows both) keeps the one most like its person; the other head
    // becomes a face of its own
    $fix = db()->prepare("UPDATE $F SET x = ?, y = ?, w = ?, h = ?, score = ?, descriptor = ?, crop = COALESCE(?, crop), bkey = ? WHERE id = ?");
    $used = [];
    $redone = [];
    foreach ($hand as $k => $m) {
        $in = [];
        foreach ($all as $i => $f) if (!isset($used[$i])) { [$share, $iou] = $cover($f['box'], $m); if ($share > 0.6 || $iou > 0.4) $in[$i] = $iou; }
        if (!$in) continue;
        $pick = array_key_first($in);
        $pv = $m['person_id'] && isset($people[(int)$m['person_id']]) ? $people[(int)$m['person_id']]['v'] : null;
        foreach ($in as $i => $iou) if ($pv ? face_dist($all[$i]['vec'], $pv) < face_dist($all[$pick]['vec'], $pv) : $iou > $in[$pick]) $pick = $i;
        $f = $all[$pick];
        [$x, $y, $w, $h] = $f['box'];
        $fix->execute([$x, $y, $w, $h, $f['s'], $f['bin'], $f['crop'], $n['bkey'], $m['id']]);
        $used[$pick] = true;
        if ($m['person_id']) $redone[(int)$m['person_id']] = true;
        if (count($in) > 1) foreach (array_keys($in) as $i) if ($i !== $pick) $used[$i] = false; // the other head: free
        $hand[$k] = ['id' => $m['id'], 'person_id' => $m['person_id'], 'x' => $x, 'y' => $y, 'w' => $w, 'h' => $h];
    }
    $off = faceoff_boxes((int)$n['id']);
    foreach ($all as $i => $f) {
        if (($used[$i] ?? null) === true) continue;
        if (!isset($used[$i]) && $hand && $over($f['box'])) continue; // the same face as one chosen by hand
        if ($off && array_filter($off, fn($b) => box_iou($f['box'], $b) > 0.4)) continue; // a tag taken away there by hand
        $ok[] = $f;
    }
    foreach (face_photo(array_column($ok, 'vec'), $people, $known, array_map(fn($f) => face_weak($f['s'], $f['box'][2], $f['box'][3]), $ok)) as $i => $r) {
        $f = $ok[$i];
        $best = $r['person'];
        // a face like one said by hand not to be this person: never them again (nobody's, until it is named)
        $refused = $best !== null && !empty($notp[$best]) && array_filter($notp[$best], fn($v) => face_dist($f['vec'], $v) < 0.45);
        if ($refused) { $best = null; $r['doubt'] = null; $r['none'] = true; }
        if ($r['doubt'] || !empty($r['none'])) $best = null; // SavPhotos asks: nobody's until the answer; or a face too poor to say
        elseif ($best === null) { $best = person_new($uid, null, $f['vec']); $people[$best] = ['v' => $f['vec'], 'n' => 1, 'refs' => [], 'alike' => []]; }
        else {
            $p = &$people[$best];
            // only a face it is sure of moves the mean (towards it): doubtful matches never make a person drift
            if ($r['sure']) $p['v'] = array_map(fn($a, $b) => ($a * $p['n'] + $b) / ($p['n'] + 1), $p['v'], $f['vec']);
            $p['n']++;
            unset($p);
            $touched[$best] = true;
        }
        [$x, $y, $w, $h] = $f['box'];
        $ins->execute([$uid, $n['id'], $n['bkey'], $best, $x, $y, $w, $h, $f['s'], $f['bin'], $f['crop'], (int)$r['sure'], $r['doubt'] ? implode(',', $r['doubt']) : null, now_utc()]);
        $kept++;
    }
    $up = db()->prepare('UPDATE ' . t('photo_people') . ' SET centroid = ?, faces = ?, updated_at = ? WHERE id = ?');
    foreach (array_keys($touched) as $pid) $up->execute([face_bin($people[$pid]['v']), $people[$pid]['n'], now_utc(), $pid]);
    db()->prepare('UPDATE ' . t('photo_meta') . ' SET faces_bkey = ? WHERE node_id = ?')->execute([$n['bkey'], $n['id']]);
    foreach (array_unique(array_merge(array_diff($before, array_keys($touched)), array_keys($redone))) as $pid) person_refresh($pid);
    return $kept;
}

/**
 * The faces almost identical (FACE_COPY) to these, chosen by hand for $target: the same picture in another photo. Those
 * SavPhotos placed by itself in a person without a name, or asked about, go to $target too. Returns them (id, person_id before).
 */
function face_copies_follow(int $uid, array $ids, int $target): array
{
    $F = t('photo_faces');
    $st = db()->prepare("SELECT descriptor FROM $F WHERE user_id = ? AND id IN (" . implode(',', array_map('intval', $ids ?: [0])) . ')');
    $st->execute([$uid]);
    $mine = array_filter(array_map(fn($b) => face_vec((string)$b), $st->fetchAll(PDO::FETCH_COLUMN)));
    if (!$mine) return [];
    $st = db()->prepare("SELECT f.id, f.person_id, f.node_id, f.descriptor FROM $F f LEFT JOIN " . t('photo_people') . " p ON p.id = f.person_id
        WHERE f.user_id = ? AND f.manual = 0 AND (f.person_id IS NULL OR (p.name IS NULL AND p.me = 0)) AND (f.person_id IS NULL OR f.person_id <> ?) LIMIT 20000");
    $st->execute([$uid, $target]);
    $moved = [];
    $taken = db()->prepare("SELECT 1 FROM $F WHERE node_id = ? AND person_id = ? LIMIT 1");
    foreach ($st->fetchAll() as $f) {
        $v = face_vec((string)$f['descriptor']);
        if (!$v) continue;
        foreach ($mine as $m) if (face_dist($v, $m) < FACE_COPY) {
            // one person is never twice in a photo
            $taken->execute([$f['node_id'], $target]);
            if (!$taken->fetchColumn()) { $moved[] = ['id' => (int)$f['id'], 'person_id' => $f['person_id']]; db()->prepare("UPDATE $F SET person_id = ?, sure = 1, doubt = NULL WHERE id = ?")->execute([$target, $f['id']]); }
            break;
        }
    }
    return $moved;
}

/** A face whose fingerprint is not reliable: found with little certainty, or small in the photo. */
function face_weak(int $score, int $w, int $h): bool
{
    return $score < FACE_WEAK_SCORE || ($w < FACE_WEAK_SIZE && $h < FACE_WEAK_SIZE);
}

/**
 * The questions asked before the rules of now (FACE_RULES), once for each account: each face asked about is decided again,
 * and asked only if it still has to be.
 */
function faces_redoubt(int $uid): void
{
    $key = 'photos_face_rules_' . $uid;
    if ((int)setting($key, '0') >= FACE_RULES) return;
    $F = t('photo_faces');
    $st = db()->prepare("SELECT id, node_id, descriptor, score, w, h FROM $F WHERE user_id = ? AND doubt IS NOT NULL AND manual = 0 LIMIT 3000");
    $st->execute([$uid]);
    $byNode = [];
    foreach ($st->fetchAll() as $f) $byNode[(int)$f['node_id']][] = $f;
    if ($byNode) {
        $people = face_people($uid);
        $up = db()->prepare("UPDATE $F SET person_id = ?, sure = ?, doubt = ? WHERE id = ?");
        $kn = db()->prepare("SELECT person_id FROM $F WHERE node_id = ? AND doubt IS NULL AND person_id IS NOT NULL");
        $touched = [];
        db()->beginTransaction();
        foreach ($byNode as $node => $faces) {
            $kn->execute([$node]);
            $vecs = $weak = [];
            foreach ($faces as $i => $f) { $vecs[$i] = face_vec((string)$f['descriptor']); $weak[$i] = face_weak((int)$f['score'], (int)$f['w'], (int)$f['h']); }
            foreach (face_photo($vecs, $people, array_map('intval', $kn->fetchAll(PDO::FETCH_COLUMN)), $weak) as $i => $r) {
                $f = $faces[$i];
                if ($r['doubt']) { $up->execute([null, 0, implode(',', $r['doubt']), $f['id']]); continue; }
                $pid = $r['person'] ?? (!empty($r['none']) ? null : person_new($uid, null, $vecs[$i]));
                $up->execute([$pid, (int)$r['sure'], null, $f['id']]);
                if ($pid) $touched[$pid] = true;
            }
        }
        foreach (array_keys($touched) as $pid) person_refresh($pid);
        db()->commit();
    }
    set_setting($key, (string)FACE_RULES);
}

/** The faces said not to be each person: [person id => [vectors]]. */
function face_notp_list(int $uid): array
{
    if (!photos_notp_ok()) return [];
    $st = db()->prepare('SELECT not_person, descriptor FROM ' . t('photo_faces') . ' WHERE user_id = ? AND not_person IS NOT NULL ORDER BY id DESC LIMIT 3000');
    $st->execute([$uid]);
    $out = [];
    foreach ($st->fetchAll() as $r) if ($v = face_vec((string)$r['descriptor'])) $out[(int)$r['not_person']][] = $v;
    return $out;
}

/** The faces said not to be of a person (FACE_NOT apart at most): vectors, the latest 2000. */
function face_not_list(int $uid): array
{
    if (!photos_hand_ok()) return [];
    $st = db()->prepare('SELECT descriptor FROM ' . t('photo_notfaces') . ' WHERE user_id = ? ORDER BY id DESC LIMIT 2000');
    $st->execute([$uid]);
    return array_values(array_filter(array_map(fn($b) => face_vec((string)$b), $st->fetchAll(PDO::FETCH_COLUMN))));
}

/** Whether a face is one of those said not to be of a person (the same thing, found again). */
function face_not(array $vec, array $not): bool
{
    foreach ($not as $v) if (face_dist($vec, $v) < 0.4) return true;
    return false;
}


function person_new(int $uid, ?string $name = null, ?array $vec = null): int
{
    db()->prepare('INSERT INTO ' . t('photo_people') . ' (uid, user_id, name, centroid, faces, created_at, updated_at) VALUES (?,?,?,?,?,?,?)')
        ->execute([new_uid(), $uid, $name, $vec ? face_bin($vec) : null, $vec ? 1 : 0, now_utc(), now_utc()]);
    return (int)db()->lastInsertId();
}

/**
 * Keeps the faces the browser found in a photo, and who it decided each one is (match.js). $faces: [{b: [x, y, w, h] (0..1),
 * s: score (0..1), d: base64 of 128 float32, c: base64 of a small JPEG, and either hand: the id of a face of this photo
 * chosen by hand, found again (it takes the new box and picture; the person stays), or pid: the person (an id of the
 * account, already checked; null: nobody's), sure (counts in its mean), doubt: [person ids] (SavPhotos asks)}]. The faces
 * SavPhotos placed before in this photo go. [how many are kept, the people whose faces changed (person_refresh them)].
 */
function faces_store(array $n, array $faces): array
{
    $uid = (int)$n['user_id'];
    $F = t('photo_faces');
    $was = db()->prepare("SELECT DISTINCT person_id FROM $F WHERE node_id = ? AND manual = 0 AND person_id IS NOT NULL");
    $was->execute([$n['id']]);
    $touched = array_fill_keys(array_map('intval', $was->fetchAll(PDO::FETCH_COLUMN)), true);
    db()->prepare("DELETE FROM $F WHERE node_id = ? AND manual = 0")->execute([$n['id']]);
    $mb = db()->prepare("SELECT id, person_id FROM $F WHERE node_id = ? AND manual = 1");
    $mb->execute([$n['id']]);
    $hand = [];
    foreach ($mb->fetchAll() as $m) $hand[(int)$m['id']] = $m['person_id'] !== null ? (int)$m['person_id'] : null;
    // one person is never twice in a photo
    $here = array_fill_keys(array_filter($hand), true);
    $fix = db()->prepare("UPDATE $F SET x = ?, y = ?, w = ?, h = ?, score = ?, descriptor = ?, crop = COALESCE(?, crop), bkey = ? WHERE id = ?");
    $ins = db()->prepare("INSERT INTO $F (user_id, node_id, bkey, person_id, x, y, w, h, score, descriptor, crop, sure, doubt, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)");
    $kept = 0;
    $fixed = [];
    foreach (array_slice($faces, 0, FACE_MAX_PER_PHOTO) as $f) {
        if (!is_array($f) || !is_array($f['b'] ?? null) || count($f['b']) !== 4) continue;
        $bin = base64_decode((string)($f['d'] ?? ''), true);
        if ($bin === false || strlen($bin) !== 512 || array_filter(face_vec($bin), fn($x) => !is_finite($x))) continue;
        [$x, $y, $w, $h] = array_map(fn($v) => max(0, min(10000, (int)round((float)$v * 10000))), $f['b']);
        if ($w < 50 || $h < 50) continue;
        $crop = null;
        if (is_string($f['c'] ?? null) && strlen($f['c']) < 60000 && ($raw = base64_decode($f['c'], true)) !== false && ($i = @getimagesizefromstring($raw)) && $i[2] === IMAGETYPE_JPEG && $i[0] <= 256 && $i[1] <= 256) $crop = $raw;
        $s = max(0, min(1000, (int)round((float)($f['s'] ?? 0) * 1000)));
        if (isset($f['hand'])) {
            $hid = (int)$f['hand'];
            if (!array_key_exists($hid, $hand) || isset($fixed[$hid])) continue;
            $fix->execute([$x, $y, $w, $h, $s, $bin, $crop, $n['bkey'], $hid]);
            $fixed[$hid] = true;
            if ($hand[$hid]) $touched[$hand[$hid]] = true;
            continue;
        }
        $pid = isset($f['pid']) ? (int)$f['pid'] : null;
        if ($pid && isset($here[$pid])) $pid = null;
        $doubt = $pid ? [] : array_values(array_unique(array_map('intval', (array)($f['doubt'] ?? []))));
        $ins->execute([$uid, $n['id'], $n['bkey'], $pid, $x, $y, $w, $h, $s, $bin, $crop, $pid && !empty($f['sure']) ? 1 : 0, $doubt ? implode(',', $doubt) : null, now_utc()]);
        $kept++;
        if ($pid) { $here[$pid] = true; $touched[$pid] = true; }
    }
    db()->prepare('UPDATE ' . t('photo_meta') . ' SET faces_bkey = ? WHERE node_id = ?')->execute([$n['bkey'], $n['id']]);
    return [$kept, array_keys($touched)];
}

/** How many faces SavPhotos asks about ("Who is this?"), of photos still there. */
function faces_doubt_count(int $uid): int
{
    $st = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_faces') . ' f JOIN ' . t('nodes') . ' n ON n.id = f.node_id AND n.bkey = f.bkey AND n.trashed_at IS NULL WHERE f.user_id = ? AND f.doubt IS NOT NULL');
    $st->execute([$uid]);
    return (int)$st->fetchColumn();
}

/** A person of this account by its uid. */
function person_own(array $u, $puid): array
{
    if (!is_string($puid) || !preg_match('/^[A-Za-z0-9]{16}$/', $puid)) fail('not_found', 404);
    $st = db()->prepare('SELECT * FROM ' . t('photo_people') . ' WHERE uid = ? AND user_id = ?');
    $st->execute([$puid, $u['id']]);
    $p = $st->fetch();
    if (!$p) fail('not_found', 404);
    return $p;
}

function person_name($v): ?string
{
    $n = trim(preg_replace('/\s+/u', ' ', preg_replace('/[\x00-\x1F\x7F]/u', '', is_string($v) ? $v : '') ?? '') ?? '');
    return $n === '' ? null : mb_substr($n, 0, 120);
}

/** Whether the corrections by hand can be kept (schema 9: photo_meta.animals_hand and photo_notfaces). */
function photos_hand_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = (bool)db()->query('SHOW COLUMNS FROM ' . t('photo_meta') . " LIKE 'animals_hand'")->fetch() && (bool)db()->query("SHOW TABLES LIKE '" . trim(t('photo_notfaces'), '`') . "'")->fetch(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}

/** The animals of a photo changed by hand: ['cat' => true (added), 'dog' => false (taken away)]. */
function animals_hand_of(int $nodeId): array
{
    if (!photos_hand_ok()) return [];
    $st = db()->prepare('SELECT animals_hand FROM ' . t('photo_meta') . ' WHERE node_id = ?');
    $st->execute([$nodeId]);
    $out = [];
    foreach (array_filter(explode(',', (string)$st->fetchColumn())) as $x) if (in_array($k = substr($x, 1), ANIMAL_KINDS, true)) $out[$k] = $x[0] === '+';
    return $out;
}

/** The kinds found, with those added and without those taken away by hand. */
function animals_hand_apply(array $kinds, array $hand): array
{
    foreach ($hand as $k => $on) $kinds = $on ? array_merge($kinds, [$k]) : array_diff($kinds, [$k]);
    return array_values(array_intersect(ANIMAL_KINDS, array_unique($kinds)));
}

/** This animal is ($on) or is not in this photo, said by hand: kept, and its animals at once. False: no such photo. */
function animals_hand_set(int $nodeId, string $kind, bool $on): bool
{
    $st = db()->prepare('SELECT animals FROM ' . t('photo_meta') . ' WHERE node_id = ?');
    $st->execute([$nodeId]);
    $row = $st->fetch();
    if (!$row) return false;
    $hand = animals_hand_of($nodeId);
    $hand[$kind] = $on;
    $kinds = animals_hand_apply(array_filter(explode(',', (string)$row['animals'])), $hand);
    $txt = implode(',', array_map(fn($k, $v) => ($v ? '+' : '-') . $k, array_keys($hand), $hand));
    db()->prepare('UPDATE ' . t('photo_meta') . ' SET animals = ?, animals_hand = ? WHERE node_id = ?')->execute([implode(',', $kinds), $txt, $nodeId]);
    return true;
}

/** Whether a face can be said not to be someone (schema 10: photo_faces.not_person). */
function photos_notp_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = (bool)db()->query('SHOW COLUMNS FROM ' . t('photo_faces') . " LIKE 'not_person'")->fetch(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}

/** Whether the face tags taken away can be kept (schema 14: photo_faceoff). */
function photos_faceoff_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = (bool)db()->query("SHOW TABLES LIKE '" . trim(t('photo_faceoff'), '`') . "'")->fetch(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}

/** Where face tags were taken away by hand in a photo: [[x, y, w, h]] (0-10000). */
function faceoff_boxes(int $nid): array
{
    if (!photos_faceoff_ok()) return [];
    $st = db()->prepare('SELECT x, y, w, h FROM ' . t('photo_faceoff') . ' WHERE node_id = ?');
    $st->execute([$nid]);
    return array_map(fn($r) => array_map('intval', [$r['x'], $r['y'], $r['w'], $r['h']]), $st->fetchAll());
}

/** Intersection over union of two boxes [x, y, w, h]. */
function box_iou(array $a, array $b): float
{
    $ix = max(0, min($a[0] + $a[2], $b[0] + $b[2]) - max($a[0], $b[0]));
    $iy = max(0, min($a[1] + $a[3], $b[1] + $b[3]) - max($a[1], $b[1]));
    $i = $ix * $iy;
    return $i / max(1, $a[2] * $a[3] + $b[2] * $b[3] - $i);
}

/**
 * The order in which the faces of a person are chosen for their picture (then the largest): never a box much wider than
 * tall in the photo (two heads close together seen as one: the picture would show both), then a face with nobody right
 * next to it (cheek to cheek, the picture would show half of the other one too: whose is it?), then one chosen by hand.
 * $f: the alias of the face, $m: of its photo_meta (for the size of the photo: the box is a share of it).
 */
function face_cover_order(string $f, string $m): string
{
    $F = t('photo_faces');
    $wide = "(($f.w * COALESCE(NULLIF($m.width, 0), 1)) > 1.25 * ($f.h * COALESCE(NULLIF($m.height, 0), 1)))";
    $near = "EXISTS (SELECT 1 FROM $F o WHERE o.node_id = $f.node_id AND o.bkey = $f.bkey AND o.id <> $f.id AND ABS((o.x + o.w / 2) - ($f.x + $f.w / 2)) < 1.6 * GREATEST(o.w, $f.w) AND ABS((o.y + o.h / 2) - ($f.y + $f.h / 2)) < GREATEST(o.h, $f.h))";
    return "$wide ASC, $near ASC, $f.manual DESC";
}

/** The people of an account with how many photos (not in the trash) and the face on their card. */
function people_list(int $uid, ?int $only = null): array
{
    $F = t('photo_faces');
    $sql = 'SELECT p.*, COUNT(DISTINCT f.node_id) photos, ' . (photos_merges_ok() ? '(SELECT COUNT(*) FROM ' . t('photo_merges') . ' m WHERE m.into_id = p.id)' : '0') . ' merges,
        (SELECT f2.id FROM ' . $F . ' f2 JOIN ' . t('nodes') . ' n2 ON n2.id = f2.node_id AND n2.bkey = f2.bkey AND n2.trashed_at IS NULL LEFT JOIN ' . t('photo_meta') . ' m2 ON m2.node_id = f2.node_id WHERE f2.person_id = p.id AND f2.crop IS NOT NULL ORDER BY ' . face_cover_order('f2', 'm2') . ', (f2.w * f2.h * f2.score) DESC LIMIT 1) face
        FROM ' . t('photo_people') . ' p LEFT JOIN ' . $F . ' f ON f.person_id = p.id AND EXISTS (SELECT 1 FROM ' . t('nodes') . ' n WHERE n.id = f.node_id AND n.bkey = f.bkey AND n.trashed_at IS NULL)
        WHERE p.user_id = ?' . ($only ? ' AND p.id = ' . (int)$only : '') . ' GROUP BY p.id ORDER BY p.me DESC, p.name IS NULL, photos DESC, p.name';
    $st = db()->prepare($sql);
    $st->execute([$uid]);
    $rows = $st->fetchAll();
    // how many photos each one has as the page of the person shows them (the same filters: the folders and kinds of file
    // chosen, the RAW of a JPEG + RAW left out), not every file with a face of it
    $args = [];
    $where = photo_where($uid, photo_filters($uid, []), $args);
    $sc = db()->prepare('SELECT f.person_id, COUNT(DISTINCT m.node_id) c FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id JOIN ' . $F . ' f ON f.node_id = m.node_id AND f.bkey = m.bkey'
        . $where . ($only ? ' AND f.person_id = ' . (int)$only : '') . ' GROUP BY f.person_id');
    $sc->execute($args);
    $shown = array_map('intval', $sc->fetchAll(PDO::FETCH_KEY_PAIR));
    foreach ($rows as &$r) $r['photos'] = $shown[(int)$r['id']] ?? 0;
    unset($r);
    usort($rows, fn($a, $b) => [(int)$b['me'], $a['name'] === null, (int)$b['photos'], (string)$a['name']] <=> [(int)$a['me'], $b['name'] === null, (int)$a['photos'], (string)$b['name']]);
    return array_map(fn($p) => ['id' => $p['uid'], 'name' => $p['name'], 'contact' => $p['contact'], 'count' => (int)$p['photos'], 'face' => $p['face'] ? (int)$p['face'] : null, 'hidden' => (bool)$p['hidden'], 'me' => (bool)$p['me'], 'alike' => person_uids(id_list($p['alike'] ?? null)), 'merges' => (int)$p['merges']], $rows);
}

/** People (ids) as the browser knows them: [{id: uid, name, face}], those still there. */
function person_uids(array $ids): array
{
    if (!$ids) return [];
    $F = t('photo_faces');
    $st = db()->query('SELECT p.uid, p.name, p.me, (SELECT f.id FROM ' . $F . ' f LEFT JOIN ' . t('photo_meta') . ' fm ON fm.node_id = f.node_id WHERE f.person_id = p.id AND f.crop IS NOT NULL ORDER BY ' . face_cover_order('f', 'fm') . ', f.w * f.h DESC LIMIT 1) face FROM ' . t('photo_people') . ' p WHERE p.id IN (' . implode(',', array_map('intval', $ids)) . ')');
    return array_map(fn($r) => ['id' => $r['uid'], 'name' => $r['name'], 'me' => (bool)$r['me'], 'face' => $r['face'] ? (int)$r['face'] : null], $st->fetchAll());
}

/** Moves all the faces of a person into another one, then the first goes (its name and contact go to the second when it has none). */
function person_merge(array $from, array $into): int
{
    // what it takes to separate them again (person_unmerge): the faces that move, who the one going was, the other before
    $mid = 0;
    $faces = [];
    if (photos_merges_ok()) {
    $st = db()->prepare('SELECT id FROM ' . t('photo_faces') . ' WHERE person_id = ? ORDER BY manual DESC, (w * h * score) DESC');
    $st->execute([$from['id']]);
    $faces = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    db()->prepare('INSERT INTO ' . t('photo_merges') . ' (user_id, into_id, from_uid, from_name, from_contact, from_me, from_hidden, from_alike, into_name, into_contact, into_me, face_id, faces, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
        ->execute([$from['user_id'], $into['id'], $from['uid'], $from['name'], $from['contact'], !empty($from['me']) ? 1 : 0, !empty($from['hidden']) ? 1 : 0, $from['alike'] ?? null,
            $into['name'], $into['contact'], !empty($into['me']) ? 1 : 0, $faces[0] ?? null, implode(',', $faces), now_utc()]);
    $mid = (int)db()->lastInsertId();
    // the merges into the one going now belong to the other (separated from it, they come out of it)
    db()->prepare('UPDATE ' . t('photo_merges') . ' SET into_id = ? WHERE into_id = ?')->execute([$into['id'], $from['id']]);
    // kept: the last 300 of an account
    db()->prepare('DELETE FROM ' . t('photo_merges') . ' WHERE user_id = ? AND id <= ?')->execute([$from['user_id'], $mid - 300]);
    }
    db()->prepare('UPDATE ' . t('photo_faces') . ' SET person_id = ? WHERE person_id = ?')->execute([$into['id'], $from['id']]);
    // what the merge says (these faces are that person) is learnt: they count as chosen by hand (examples for the faces
    // of new photos, never moved by a check or by the photo looked at again); «Undo» gives them back as they were
    if ($mid && photos_taught_ok() && ($taught = merge_teach((int)$into['id'], $faces))) db()->prepare('UPDATE ' . t('photo_merges') . ' SET taught = ? WHERE id = ?')->execute([implode(',', $taught), $mid]);
    if (!$into['name'] && $from['name']) db()->prepare('UPDATE ' . t('photo_people') . ' SET name = ?, contact = COALESCE(contact, ?) WHERE id = ?')->execute([$from['name'], $from['contact'], $into['id']]);
    elseif (!$into['contact'] && $from['contact']) db()->prepare('UPDATE ' . t('photo_people') . ' SET contact = ? WHERE id = ?')->execute([$from['contact'], $into['id']]);
    if (!empty($from['me'])) db()->prepare('UPDATE ' . t('photo_people') . ' SET me = 1 WHERE id = ?')->execute([$into['id']]);
    db()->prepare('DELETE FROM ' . t('photo_people') . ' WHERE id = ?')->execute([$from['id']]);
    // who looked like the one gone now looks like the other (never like itself); the doubts about it are about the other
    $al = array_values(array_diff(array_unique(array_merge(id_list($into['alike'] ?? null), id_list($from['alike'] ?? null))), [(int)$into['id'], (int)$from['id']]));
    db()->prepare('UPDATE ' . t('photo_people') . ' SET alike = ? WHERE id = ?')->execute([$al ? implode(',', $al) : null, $into['id']]);
    person_refresh((int)$into['id']);
    return $mid;
}

/** Whether a merge can teach SavPhotos and be taken back exactly (schema 16: photo_merges.taught). */
function photos_taught_ok(): bool
{
    static $ok = null;
    if ($ok === null) {
        try { $ok = photos_merges_ok() && (bool)db()->query('SHOW COLUMNS FROM ' . t('photo_merges') . " LIKE 'taught'")->fetch(); } catch (Throwable $e) { $ok = false; }
    }
    return $ok;
}

/**
 * A merge learnt: of these faces (those of the person that went), the ones still in $into that SavPhotos had placed by itself
 * and was sure of become "chosen by hand". The doubtful ones stay automatic (they may be someone else and a check can still
 * move them). Returns the faces changed.
 */
function merge_teach(int $into, array $faces): array
{
    if (!$faces) return [];
    $out = [];
    foreach (array_chunk($faces, 1000) as $part) {
        $st = db()->prepare('SELECT id FROM ' . t('photo_faces') . ' WHERE person_id = ? AND manual = 0 AND sure = 1 AND id IN (' . implode(',', array_map('intval', $part)) . ')');
        $st->execute([$into]);
        $ids = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
        if (!$ids) continue;
        db()->prepare('UPDATE ' . t('photo_faces') . ' SET manual = 1 WHERE id IN (' . implode(',', $ids) . ')')->execute();
        $out = array_merge($out, $ids);
    }
    if ($out) person_refresh($into);
    return $out;
}

/**
 * A merge taken back: the person that went comes back (the same code, name, contact, "Me"), with the faces that moved and
 * are still in the other one; the other gets back the name or contact it took from it. Returns [the one back, the other].
 */
function person_unmerge(int $uid, int $mid): array
{
    if (!photos_merges_ok()) fail('not_found', 404);
    $st = db()->prepare('SELECT * FROM ' . t('photo_merges') . ' WHERE id = ? AND user_id = ?');
    $st->execute([$mid, $uid]);
    $m = $st->fetch();
    if (!$m) fail('not_found', 404);
    $st = db()->prepare('SELECT * FROM ' . t('photo_people') . ' WHERE id = ? AND user_id = ?');
    $st->execute([$m['into_id'], $uid]);
    $into = $st->fetch();
    if (!$into) fail('not_found', 404);
    $P = t('photo_people');
    // the name (and its contact) it took from the one that went: back as it was
    if ($m['from_name'] !== null && $m['into_name'] === null && $into['name'] === $m['from_name']) {
        db()->prepare("UPDATE $P SET name = NULL, contact = ? WHERE id = ?")->execute([$m['into_contact'], $into['id']]);
    } elseif ($m['from_contact'] !== null && $m['into_contact'] === null && $into['contact'] === $m['from_contact']) {
        db()->prepare("UPDATE $P SET contact = NULL WHERE id = ?")->execute([$into['id']]);
    }
    if ((int)$m['from_me'] && !(int)$m['into_me']) db()->prepare("UPDATE $P SET me = 0 WHERE id = ?")->execute([$into['id']]);
    // its code again, unless another person has it by now
    $st = db()->prepare("SELECT 1 FROM $P WHERE uid = ?");
    $st->execute([$m['from_uid']]);
    $code = $st->fetchColumn() ? new_uid() : $m['from_uid'];
    $alike = array_values(array_filter(id_list($m['from_alike']), fn($x) => $x !== (int)$into['id']));
    db()->prepare("INSERT INTO $P (uid, user_id, name, contact, faces, hidden, me, alike, created_at, updated_at) VALUES (?,?,?,?,0,?,?,?,?,?)")
        ->execute([$code, $uid, $m['from_name'], $m['from_name'] === null ? null : $m['from_contact'], (int)$m['from_hidden'], (int)$m['from_me'] && !(int)$m['into_me'] ? 1 : 0, $alike ? implode(',', $alike) : null, now_utc(), now_utc()]);
    $back = (int)db()->lastInsertId();
    // the faces the merge made "chosen by hand": automatic again, as they were (those still in that person)
    foreach (array_chunk(id_list($m['taught'] ?? null), 1000) as $part) {
        db()->prepare('UPDATE ' . t('photo_faces') . ' SET manual = 0 WHERE user_id = ? AND person_id = ? AND id IN (' . implode(',', array_map('intval', $part)) . ')')->execute([$uid, $into['id']]);
    }
    // the faces that moved and are still there (not given to someone else by hand since)
    foreach (array_chunk(id_list($m['faces']), 1000) as $part) {
        db()->prepare('UPDATE ' . t('photo_faces') . ' SET person_id = ? WHERE user_id = ? AND person_id = ? AND id IN (' . implode(',', array_map('intval', $part)) . ')')->execute([$back, $uid, $into['id']]);
    }
    db()->prepare('DELETE FROM ' . t('photo_merges') . ' WHERE id = ?')->execute([$mid]);
    person_refresh($back);
    person_refresh((int)$into['id']);
    return [$back, (int)$into['id']];
}

/** The merges into a person that can still be taken back, the newest first: [{id, name, me, face, faces, at}] */
function person_merges(int $uid, int $pid): array
{
    if (!photos_merges_ok()) return [];
    $st = db()->prepare('SELECT id, from_name, from_me, face_id, faces, created_at FROM ' . t('photo_merges') . ' WHERE user_id = ? AND into_id = ? ORDER BY id DESC LIMIT 100');
    $st->execute([$uid, $pid]);
    $out = [];
    foreach ($st->fetchAll() as $m) {
        $ids = id_list($m['faces']);
        $still = 0;
        foreach (array_chunk($ids, 1000) as $part) {
            $s2 = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_faces') . ' WHERE person_id = ? AND id IN (' . implode(',', array_map('intval', $part)) . ')');
            $s2->execute([$pid]);
            $still += (int)$s2->fetchColumn();
        }
        $out[] = ['id' => (int)$m['id'], 'name' => $m['from_name'], 'me' => (bool)$m['from_me'], 'face' => $m['face_id'] ? (int)$m['face_id'] : null, 'faces' => $still, 'at' => iso($m['created_at'])];
    }
    return $out;
}


// ---------------------------------------------------------------- the panel of the admins

/** The accounts of SavDrive with what SavPhotos knows of them. */
function photo_accounts(string $q = ''): array
{
    $like = '%' . addcslashes($q, '%_\\') . '%';
    $st = db()->prepare('SELECT u.*, p.enabled p_enabled, p.seen_at p_seen,
        (SELECT COUNT(*) FROM ' . t('nodes') . " n WHERE n.user_id = u.id AND n.kind = 'file' AND n.trashed_at IS NULL AND " . PHOTO_MEDIA . ') photos,
        (SELECT COALESCE(SUM(n.size),0) FROM ' . t('nodes') . " n WHERE n.user_id = u.id AND n.kind = 'file' AND n.trashed_at IS NULL AND " . PHOTO_MEDIA . ') bytes,
        (SELECT COUNT(*) FROM ' . t('albums') . ' a WHERE a.user_id = u.id) albums
        FROM ' . t('users') . ' u LEFT JOIN ' . t('photo_users') . ' p ON p.user_id = u.id WHERE (u.name LIKE ? OR u.email LIKE ?) ORDER BY u.id DESC LIMIT 500');
    $st->execute([$like, $like]);
    $def = photos_default();
    return array_map(function ($x) use ($def) {
        $own = $x['p_enabled'] === null ? null : (bool)(int)$x['p_enabled'];
        return ['id' => (int)$x['id'], 'name' => $x['name'], 'email' => $x['email'], 'verified' => !empty($x['email_verified_at']), 'driveOn' => is_activated($x) && $x['status'] === 'active',
            'master' => is_master($x), 'own' => $own, 'on' => is_master($x) || ($own ?? $def), 'photos' => (int)$x['photos'], 'bytes' => (int)$x['bytes'], 'albums' => (int)$x['albums'],
            'seen' => iso($x['p_seen']), 'created' => iso($x['created_at'])];
    }, $st->fetchAll());
}

const PHOTO_MAIL = [
    'en' => ['subject' => 'SavPhotos is ready for you', 'title' => 'SavPhotos is on for your account', 'button' => 'Open SavPhotos',
        'body' => 'An administrator has turned on SavPhotos for you: the photos and videos of your SavDrive, day by day, with albums and the backup of your phone. It uses your SavOffice account and your space of SavDrive.'],
    'it' => ['subject' => 'SavPhotos è pronto per te', 'title' => 'SavPhotos è attivo per il tuo account', 'button' => 'Apri SavPhotos',
        'body' => 'Un amministratore ha attivato SavPhotos per te: le foto e i video del tuo SavDrive, giorno per giorno, con gli album e il backup del telefono. Usa il tuo account SavOffice e il tuo spazio di SavDrive.'],
];

// ---------------------------------------------------------------- the routes: api/?r=photos.*

/**
 * Photos:   photos.me, photos.prefs, photos.scan, photos.list, photos.summary, photos.item, photos.upload (a photo, its data
 *           and its small picture in one request), photos.thumbs (many small pictures in one answer), photos.thumb (GET: the small
 *           picture), photos.thumbset (POST: the small picture made by the browser, as the body), photos.check (which of
 *           these are already there), photos.dest (the folder an upload goes into), photos.added (after an upload),
 *           photos.export
 * Albums:   photos.albums, photos.album.create, .rename, .delete, .add, .remove, .cover, .share, .zip (the album as a ZIP)
 * Links:    photos.pub.album, photos.pub.zip, photos.pub.thumbs, photos.pub.thumb, photos.pub.file (anyone with the link of an album)
 * Admins:   photos.admin.overview, photos.admin.users, photos.admin.set, photos.admin.settings
 * Stars, trash, downloads, details and uploads are the ones of SavDrive (node.star, node.trash, file.get, node.info, upload.*).
 */
function photos_route(string $r): void
{
    photos_schema();
    switch ($r) {

        // ============================================================ the account

        case 'photos.me':
            // Whether this account can use SavPhotos, and its settings. The last visit is kept for the admins.
            only('GET');
            $u = require_user();
            $ok = photo_allowed($u);
            if ($ok) db()->prepare('INSERT INTO ' . t('photo_users') . ' (user_id, seen_at) VALUES (?,?) ON DUPLICATE KEY UPDATE seen_at = VALUES(seen_at)')->execute([$u['id'], now_utc()]);
            $root = $ok ? photo_folder((int)$u['id'], null, PHOTO_ROOT, false) : null;
            send_json(['ok' => true, 'allowed' => $ok, 'master' => is_master($u), 'prefs' => (object)photo_prefs((int)$u['id']), 'folder' => $root ? $root['uid'] : null, 'oneShot' => photo_one_shot()]);

        case 'photos.prefs':
            // {prefs}: the settings of SavPhotos (where the photos come from, the size of the grid, the theme)
            $u = photos_writer();
            $p = json_out((object)(is_array(body()['prefs'] ?? null) ? body()['prefs'] : []));
            if (strlen($p) > 2000) fail('bad_request', 413);
            db()->prepare('INSERT INTO ' . t('photo_users') . ' (user_id, prefs) VALUES (?,?) ON DUPLICATE KEY UPDATE prefs = VALUES(prefs)')->execute([$u['id'], $p]);
            send_json(['ok' => true]);

        case 'photos.memories':
            // ?today=YYYY-MM-DD (the day of the device): memories of the photos, chosen again each day. day: this day in the
            // years before; trip: a month in a place that is not the usual one; person: someone named, over the years. Each
            // with how to open it (from/to, place) and up to 4 photos. {on: false} when turned off in the settings
            $u = photos_reader();
            $uid = (int)$u['id'];
            $pp = photo_prefs($uid);
            if (($pp['memories'] ?? true) === false) send_json(['ok' => true, 'on' => false, 'memories' => []]);
            $today = preg_match('/^\d{4}-\d\d-\d\d$/', (string)($_GET['today'] ?? '')) ? (string)$_GET['today'] : gmdate('Y-m-d');
            $o = photo_filters($uid, []);
            $args = [];
            $from = ' FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id';
            $where = photo_where($uid, $o, $args);
            // not to show again: the photos with a person hidden are left out of every memory
            $hid = mem_hidden($uid);
            $where .= noscan_sql('memories', 'm.node_id'); // the photos of an album kept from Memories
            if ($hid['person']) $where .= ' AND NOT EXISTS (SELECT 1 FROM ' . t('photo_faces') . ' hf WHERE hf.node_id = m.node_id AND hf.bkey = m.bkey AND hf.person_id IN (' . implode(',', $hid['person']) . '))';
            $covers = function (string $cond, array $a, int $n = 4) use ($from, $where, $args): array {
                $st = db()->prepare("SELECT n.uid, n.bkey, n.mime $from $where $cond ORDER BY (n.mime LIKE 'video/%'), n.starred DESC, m.taken_at LIMIT $n");
                $st->execute(array_merge($args, $a));
                return array_map(fn($r) => ['id' => $r['uid'], 'v' => substr((string)$r['bkey'], 0, 8)], $st->fetchAll());
            };
            $out = [];
            // this day, in the years before
            $st = db()->prepare("SELECT YEAR(m.taken_at) y, COUNT(*) c $from $where AND DATE_FORMAT(m.taken_at, '%m-%d') = ? AND m.taken_at < ? GROUP BY y ORDER BY y DESC LIMIT 12");
            $st->execute(array_merge($args, [substr($today, 5), substr($today, 0, 4) . '-01-01']));
            foreach ($st->fetchAll() as $r) {
                $day = $r['y'] . substr($today, 4);
                if (in_array('day:' . $day, $hid['memory'], true)) continue;
                $out[] = ['kind' => 'day', 'key' => 'day:' . $day, 'from' => $day, 'to' => $day, 'years' => (int)substr($today, 0, 4) - (int)$r['y'], 'count' => (int)$r['c'],
                    'covers' => $covers(' AND m.taken_at BETWEEN ? AND ?', [$day . ' 00:00:00', $day . ' 23:59:59'])];
            }
            // trips: a month in a place other than the usual one (where most photos are), at least a month ago
            $st = db()->prepare("SELECT m.place, COUNT(*) c $from $where AND m.place IS NOT NULL GROUP BY m.place ORDER BY c DESC LIMIT 1");
            $st->execute($args);
            $home = (string)($st->fetchColumn() ?: '');
            $st = db()->prepare("SELECT m.country cc, m.place, DATE_FORMAT(m.taken_at, '%Y-%m') ym, MIN(DATE(m.taken_at)) a, MAX(DATE(m.taken_at)) b, COUNT(*) c $from $where
                AND m.place IS NOT NULL AND m.place <> ? AND m.taken_at < ? GROUP BY m.country, m.place, ym HAVING c >= 5 ORDER BY CRC32(CONCAT(m.place, ym, ?)) LIMIT 6");
            $st->execute(array_merge($args, [$home, gmdate('Y-m-d', strtotime($today . ' -30 days')), $today]));
            foreach ($st->fetchAll() as $r) {
                $key = 'trip:' . $r['cc'] . '|' . $r['place'] . '|' . substr((string)$r['a'], 0, 7);
                if (in_array($key, $hid['memory'], true) || in_array((string)$r['place'], $hid['place'], true)) continue;
                $out[] = ['kind' => 'trip', 'key' => $key, 'from' => $r['a'], 'to' => $r['b'], 'place' => $r['place'], 'cc' => $r['cc'], 'count' => (int)$r['c'],
                    'covers' => $covers(' AND m.place = ? AND m.taken_at BETWEEN ? AND ?', [$r['place'], $r['a'] . ' 00:00:00', $r['b'] . ' 23:59:59'])];
            }
            // someone named (or you), over the years: photos in at least two years; one photo of each of 4 of those years
            if (($pp['faces'] ?? true) !== false) {
                $pf = $from . ' JOIN ' . t('photo_faces') . ' f ON f.node_id = m.node_id AND f.bkey = m.bkey JOIN ' . t('photo_people') . ' p ON p.id = f.person_id';
                $st = db()->prepare("SELECT p.id, p.uid, p.name, p.me, COUNT(DISTINCT m.node_id) c, COUNT(DISTINCT YEAR(m.taken_at)) ys, MIN(YEAR(m.taken_at)) y1, MAX(YEAR(m.taken_at)) y2 $pf $where
                    AND (p.name IS NOT NULL OR p.me = 1) AND p.hidden = 0 GROUP BY p.id, p.uid, p.name, p.me HAVING ys >= 2 ORDER BY CRC32(CONCAT(p.uid, ?)) LIMIT 4");
                $st->execute(array_merge($args, [$today]));
                foreach ($st->fetchAll() as $r) {
                    if (in_array('person:' . $r['uid'], $hid['memory'], true)) continue;
                    $sy = db()->prepare("SELECT DISTINCT YEAR(m.taken_at) y $pf $where AND p.id = ? ORDER BY y");
                    $sy->execute(array_merge($args, [$r['id']]));
                    $years = array_map('intval', $sy->fetchAll(PDO::FETCH_COLUMN));
                    $pick = count($years) <= 4 ? $years : array_map(fn($i) => $years[(int)round($i * (count($years) - 1) / 3)], [0, 1, 2, 3]);
                    $cv = [];
                    foreach ($pick as $y) {
                        $s1 = db()->prepare("SELECT n.uid, n.bkey $pf $where AND p.id = ? AND YEAR(m.taken_at) = ? ORDER BY n.starred DESC, f.w * f.h DESC LIMIT 1");
                        $s1->execute(array_merge($args, [$r['id'], $y]));
                        if ($x = $s1->fetch()) $cv[] = ['id' => $x['uid'], 'v' => substr((string)$x['bkey'], 0, 8)];
                    }
                    $out[] = ['kind' => 'person', 'key' => 'person:' . $r['uid'], 'person' => ['id' => $r['uid'], 'name' => $r['name'], 'me' => (bool)$r['me']], 'count' => (int)$r['c'], 'span' => [(int)$r['y1'], (int)$r['y2']], 'covers' => $cv];
                }
            }
            // birthdays coming up (from SavContacts, sent by the page: ?bdays=<contact>:<YYYY-MM-DD>[:<age>],…): the people
            // linked to those contacts, with their best photos; first among the memories
            $bd = [];
            if (($pp['faces'] ?? true) !== false && !empty($_GET['bdays'])) {
                foreach (array_slice(explode(',', (string)$_GET['bdays']), 0, 20) as $one) {
                    if (!preg_match('/^([A-Za-z0-9]{1,16}):(\d{4}-\d\d-\d\d)(?::(\d{1,3}))?$/', $one, $mm)) continue;
                    $sp = db()->prepare('SELECT id, uid, name, me FROM ' . t('photo_people') . ' WHERE user_id = ? AND contact = ? AND hidden = 0 LIMIT 1');
                    $sp->execute([$uid, $mm[1]]);
                    $p = $sp->fetch();
                    if (!$p || in_array((int)$p['id'], $hid['person'], true)) continue;
                    $key = 'bday:' . $p['uid'] . ':' . substr($mm[2], 0, 4);
                    if (in_array($key, $hid['memory'], true)) continue;
                    $cond = ' AND EXISTS (SELECT 1 FROM ' . t('photo_faces') . ' bf WHERE bf.node_id = m.node_id AND bf.bkey = m.bkey AND bf.person_id = ?)';
                    $sc = db()->prepare("SELECT COUNT(*) $from $where $cond");
                    $sc->execute(array_merge($args, [(int)$p['id']]));
                    $c = (int)$sc->fetchColumn();
                    if (!$c) continue;
                    $bd[] = ['kind' => 'birthday', 'key' => $key, 'day' => $mm[2], 'age' => isset($mm[3]) && $mm[3] !== '' ? (int)$mm[3] : null,
                        'person' => ['id' => $p['uid'], 'name' => $p['name'], 'me' => (bool)$p['me']], 'count' => $c, 'covers' => $covers($cond, [(int)$p['id']])];
                }
            }
            $out = array_merge($bd, $out);
            // people together: you and someone, or two or three people, in at least 3 photos on at least 2 days
            if (($pp['faces'] ?? true) !== false) {
                $named = fn($a) => "($a.name IS NOT NULL OR $a.me = 1) AND $a.hidden = 0";
                foreach ([[2, 'me', 2], [2, 'other', 2], [3, 'any', 2]] as [$size, $who, $lim]) {
                    $j = '';
                    $sel = [];
                    for ($i = 1; $i <= $size; $i++) {
                        $j .= ' JOIN ' . t('photo_faces') . " f$i ON f$i.node_id = m.node_id AND f$i.bkey = m.bkey" . ($i > 1 ? " AND f$i.person_id > f" . ($i - 1) . '.person_id' : '') . ' JOIN ' . t('photo_people') . " p$i ON p$i.id = f$i.person_id AND " . $named("p$i");
                        $sel[] = "f$i.person_id";
                    }
                    $meCond = $who === 'me' ? ' AND (p1.me = 1 OR p2.me = 1)' : ($who === 'other' ? ' AND p1.me = 0 AND p2.me = 0' : '');
                    $st = db()->prepare('SELECT ' . implode(', ', array_map(fn($s, $k) => "$s a$k", $sel, array_keys($sel))) . ", COUNT(DISTINCT m.node_id) c, COUNT(DISTINCT DATE(m.taken_at)) ds, MIN(YEAR(m.taken_at)) y1, MAX(YEAR(m.taken_at)) y2 $from $j $where $meCond GROUP BY " . implode(', ', $sel) . " HAVING c >= 3 AND ds >= 2 ORDER BY CRC32(CONCAT(" . implode(", '-', ", $sel) . ", ?)) LIMIT $lim");
                    $st->execute(array_merge($args, [$today]));
                    foreach ($st->fetchAll() as $r) {
                        $ids = array_map(fn($k) => (int)$r["a$k"], range(0, $size - 1));
                        $sp = db()->prepare('SELECT id, uid, name, me FROM ' . t('photo_people') . ' WHERE id IN (' . implode(',', $ids) . ') ORDER BY me DESC, name');
                        $sp->execute();
                        $people = $sp->fetchAll();
                        $uids = array_column($people, 'uid');
                        sort($uids);
                        $key = 'group:' . implode(',', $uids);
                        if (in_array($key, $hid['memory'], true)) continue;
                        $cond = implode('', array_map(fn() => ' AND EXISTS (SELECT 1 FROM ' . t('photo_faces') . ' cg WHERE cg.node_id = m.node_id AND cg.bkey = m.bkey AND cg.person_id = ?)', $ids));
                        $out[] = ['kind' => 'group', 'key' => $key, 'people' => array_map(fn($p) => ['id' => $p['uid'], 'name' => $p['name'], 'me' => (bool)$p['me']], $people),
                            'count' => (int)$r['c'], 'span' => [(int)$r['y1'], (int)$r['y2']], 'covers' => $covers($cond, $ids)];
                    }
                }
            }
            send_json(['ok' => true, 'on' => true, 'today' => $today, 'memories' => $out]);

        case 'photos.memories.hide':
            // {what: memory | person | place, value, on}: not to show again (on), or to show again
            $u = photos_writer();
            $b = body();
            $what = in_array($b['what'] ?? '', ['memory', 'person', 'place'], true) ? (string)$b['what'] : fail('bad_request', 422);
            $value = mb_substr(trim((string)($b['value'] ?? '')), 0, 190);
            if ($value === '') fail('bad_request', 422);
            if ($what === 'person') photo_person_id((int)$u['id'], $value);
            if (!empty($b['on'] ?? true)) db()->prepare('INSERT IGNORE INTO ' . t('photo_memhide') . ' (user_id, what, value, created_at) VALUES (?,?,?,?)')->execute([$u['id'], $what, $value, now_utc()]);
            else db()->prepare('DELETE FROM ' . t('photo_memhide') . ' WHERE user_id = ? AND what = ? AND value = ?')->execute([$u['id'], $what, $value]);
            send_json(['ok' => true]);

        case 'photos.memories.hidden':
            // What is not shown again among the memories, newest first (a person with its name)
            $u = photos_reader();
            try {
                $st = db()->prepare('SELECT h.what, h.value, h.created_at, p.name, p.me FROM ' . t('photo_memhide') . ' h LEFT JOIN ' . t('photo_people') . " p ON h.what = 'person' AND p.uid = h.value AND p.user_id = h.user_id WHERE h.user_id = ? ORDER BY h.id DESC");
                $st->execute([$u['id']]);
                $rows = $st->fetchAll();
            } catch (Throwable $e) { $rows = []; }
            send_json(['ok' => true, 'hidden' => array_map(fn($r) => ['what' => $r['what'], 'value' => $r['value'], 'name' => $r['name'], 'me' => !empty($r['me']), 'at' => iso($r['created_at'])], $rows)]);

        case 'photos.export':
            // What SavPhotos keeps about this account: settings, albums, what it read from each photo (the files are in SavDrive)
            $u = photos_reader();
            $st = db()->prepare('SELECT n.name, m.taken_at, m.taken_src, m.width, m.height, m.duration, m.lat, m.lon, m.camera FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id WHERE m.user_id = ? ORDER BY m.taken_at');
            $st->execute([$u['id']]);
            $photos = $st->fetchAll();
            $st = db()->prepare('SELECT * FROM ' . t('albums') . ' WHERE user_id = ? ORDER BY id');
            $st->execute([$u['id']]);
            $albums = [];
            foreach ($st->fetchAll() as $a) {
                $s2 = db()->prepare('SELECT n.name FROM ' . t('album_items') . ' ai JOIN ' . t('nodes') . ' n ON n.id = ai.node_id WHERE ai.album_id = ? ORDER BY ai.added_at');
                $s2->execute([$a['id']]);
                $albums[] = ['name' => $a['name'], 'created' => iso($a['created_at']), 'shared' => $a['share_token'] !== null, 'items' => $s2->fetchAll(PDO::FETCH_COLUMN)];
            }
            header('Content-Disposition: attachment; filename="savphotos-data.json"');
            send_json(['app' => 'SavPhotos', 'exported' => gmdate('c'), 'settings' => (object)photo_prefs((int)$u['id']), 'albums' => $albums, 'photos' => $photos]);

        // ============================================================ photos

        case 'photos.scan':
            // Reads the photos never read (a little at a time): {left}
            $u = photos_writer();
            send_json(['ok' => true, 'left' => photos_scan((int)$u['id'], 3.0)]);

        case 'photos.list':
            // ?cursor= | ?before=YYYY-MM · ?fav=1 · ?video=1 · ?kind=photo|video · ?sort=new|old|name|size · ?q= (in the name) · ?album=<id> · ?limit=. The first page also reads a few photos
            // never read, and says how many are left (the app reads them with photos.scan, then asks again)
            $u = photos_reader();
            $o = photo_filters((int)$u['id'], $_GET);
            if (!empty($_GET['album'])) {
                $a = album_own($u, (string)$_GET['album']);
                $o['album'] = (int)$a['id'];
                unset($o['folders']);
            }
            $left = $o['cursor'] === '' ? photos_scan((int)$u['id'], 1.5) : 0;
            send_json(['ok' => true, 'left' => $left] + photo_page((int)$u['id'], $o));

        case 'photos.summary':
            // The months with photos (to jump to a date) and the totals, with the filters of photos.list
            $u = photos_reader();
            $o = photo_filters((int)$u['id'], $_GET);
            if (!empty($_GET['album'])) {
                $o['album'] = (int)album_own($u, (string)$_GET['album'])['id'];
                unset($o['folders']);
            }
            send_json(['ok' => true] + photo_months((int)$u['id'], $o));

        case 'photos.item':
            // ?id=: what SavPhotos knows of a photo: every detail read from it, its place, its faces, the albums it is in, where
            // it is in SavDrive, the date it had on the device it came from
            $u = photos_reader();
            $n = own_node($u, (string)($_GET['id'] ?? ''), 'file');
            $st = db()->prepare('SELECT * FROM ' . t('photo_meta') . ' WHERE node_id = ?');
            $st->execute([$n['id']]);
            $m = $st->fetch() ?: [];
            $st = db()->prepare('SELECT a.uid id, a.name FROM ' . t('album_items') . ' ai JOIN ' . t('albums') . ' a ON a.id = ai.album_id WHERE ai.node_id = ? ORDER BY a.name');
            $st->execute([$n['id']]);
            $albums = $st->fetchAll();
            $path = array_map(fn($p) => ['id' => $p['uid'], 'name' => $p['name']], array_slice(node_path($n), 0, -1));
            $faces = [];
            if (($m['bkey'] ?? '') === $n['bkey']) {
                $sf = db()->prepare('SELECT f.id, f.x, f.y, f.w, f.h, f.manual, p.uid pid, p.name, p.me FROM ' . t('photo_faces') . ' f LEFT JOIN ' . t('photo_people') . ' p ON p.id = f.person_id WHERE f.node_id = ? AND f.bkey = ? ORDER BY f.x');
                $sf->execute([$n['id'], $n['bkey']]);
                $faces = array_map(fn($f) => ['id' => (int)$f['id'], 'box' => [(int)$f['x'] / 10000, (int)$f['y'] / 10000, (int)$f['w'] / 10000, (int)$f['h'] / 10000], 'person' => $f['pid'], 'name' => $f['name'], 'me' => !empty($f['me'])], $sf->fetchAll());
            }
            // the RAW of a JPEG + RAW (the same name in the same folder)
            $sr = db()->prepare('SELECT n.uid, n.name, n.size FROM ' . t('nodes') . ' n WHERE n.user_id = ? AND n.parent_id <=> ? AND n.kind = \'file\' AND n.trashed_at IS NULL AND n.id <> ? AND ' . photo_base_sql('n') . ' = ? LIMIT 5');
            $sr->execute([$u['id'], $n['parent_id'], $n['id'], mb_strtolower(preg_replace('/\.[^.]*$/', '', (string)$n['name']) ?? '')]);
            $companions = array_values(array_filter($sr->fetchAll(), fn($c) => is_raw_name((string)$c['name']) !== is_raw_name((string)$n['name'])));
            // added by somebody through the link of an album (photos.pub.add.*): the name they gave, or '' when none
            $sb = db()->prepare('SELECT added_by FROM ' . t('album_items') . ' WHERE node_id = ? AND added_by IS NOT NULL LIMIT 1');
            $sb->execute([$n['id']]);
            $by = $sb->fetchColumn();
            send_json(['ok' => true, 'item' => [
                'id' => $n['uid'], 'name' => $n['name'], 'mime' => $n['mime'], 'size' => (int)$n['size'], 'star' => (bool)$n['starred'], 'trashed' => (bool)$n['trashed_at'], 'addedBy' => $by === false ? null : (string)$by,
                'created' => iso($n['created_at']), 'updated' => iso($n['updated_at']), 'modified' => iso($n['modified_at'] ?? null), 'taken' => $m['taken_at'] ?? null, 'takenFrom' => $m['taken_src'] ?? null,
                'w' => isset($m['width']) ? (int)$m['width'] : null, 'h' => isset($m['height']) ? (int)$m['height'] : null, 'd' => isset($m['duration']) ? (int)$m['duration'] : null,
                'lat' => isset($m['lat']) ? (float)$m['lat'] : null, 'lon' => isset($m['lon']) ? (float)$m['lon'] : null, 'camera' => $m['camera'] ?? null,
                'exif' => json_decode((string)($m['exif'] ?? ''), true) ?: (object)[], 'place' => $m['place'] ?? null, 'region' => $m['region'] ?? null, 'country' => $m['country'] ?? null,
                'countryName' => !empty($m['country']) ? geo_country_names((string)$m['country']) : null, 'raw' => is_raw_name((string)$n['name']),
                'companions' => array_map(fn($c) => ['id' => $c['uid'], 'name' => $c['name'], 'size' => (int)$c['size']], $companions),
                'faces' => $faces, 'albums' => $albums, 'path' => $path, 'folder' => $n['parent_id'] === null ? null : end($path)['id'] ?? null,
                'cats' => photo_cats_of((int)$u['id'], $m ?: [], $faces), 'catsHand' => photos_cats_on((int)$u['id']) && photos_catshand_ok() && !preg_match('#^video/#', (string)$n['mime'])]]);

        case 'photos.exif':
            // ?id=: every field written in the file, section by section (to look at), and what a video says about itself
            $u = photos_reader();
            $n = own_node($u, (string)($_GET['id'] ?? ''), 'file');
            $path = blob_path((int)$n['user_id'], (string)$n['bkey']);
            $rows = [];
            if (is_file($path)) {
                if (str_starts_with((string)$n['mime'], 'video/')) { foreach (mp4_tags($path) + photo_mp4($path) as $k => $v) if (is_scalar($v)) $rows[] = ['VIDEO', (string)$k, (string)$v]; }
                else $rows = (is_raw_name((string)$n['name']) ? raw_exif_all($path) : exif_all($path));
            }
            send_json(['ok' => true, 'rows' => $rows]);

        case 'photos.preview':
            // ?id=: a RAW file shown as a picture: the JPEG it carries inside (the browser cannot read RAW files)
            $u = current_user();
            $n = $u && photo_allowed($u) ? node_by_uid((string)($_GET['id'] ?? '')) : null;
            if (!$n || $n['kind'] !== 'file' || (int)$n['user_id'] !== (int)$u['id'] || !is_raw_name((string)$n['name']) || !($prev = raw_preview_file($n))) {
                http_response_code(404);
                exit;
            }
            header('Content-Type: image/jpeg');
            header('X-Content-Type-Options: nosniff');
            header('Cache-Control: private, max-age=2592000');
            header('Content-Length: ' . filesize($prev));
            readfile($prev);
            exit;

        // ============================================================ places and the map

        case 'photos.places':
            // The countries and the towns where the photos were taken, with how many and a photo of each (the newest)
            $u = photos_reader();
            $o = photo_filters((int)$u['id'], []);
            $args = [];
            $where = photo_where((int)$u['id'], $o, $args) . ' AND m.country IS NOT NULL';
            $st = db()->prepare('SELECT m.country, m.place, MAX(m.region) region, COUNT(*) c, AVG(m.lat) lat, AVG(m.lon) lon, MAX(m.taken_at) last FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . " n ON n.id = m.node_id $where GROUP BY m.country, m.place ORDER BY c DESC LIMIT 2000");
            $st->execute($args);
            $cs = [];
            foreach ($st->fetchAll() as $r) {
                $cc = (string)$r['country'];
                $cs[$cc] ??= ['cc' => $cc, 'name' => geo_country_names($cc), 'count' => 0, 'places' => []];
                $cs[$cc]['count'] += (int)$r['c'];
                $cs[$cc]['places'][] = ['place' => $r['place'], 'region' => $r['region'], 'count' => (int)$r['c'], 'lat' => round((float)$r['lat'], 4), 'lon' => round((float)$r['lon'], 4), 'last' => $r['last']];
            }
            usort($cs, fn($a, $b) => $b['count'] <=> $a['count']);
            // a photo for each country and town: the newest one
            $pick = db()->prepare('SELECT n.uid, n.bkey FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . " n ON n.id = m.node_id $where AND m.country = ? AND m.place <=> ? ORDER BY m.taken_at DESC LIMIT 1");
            foreach ($cs as &$c) foreach ($c['places'] as $i => &$pl) {
                if ($i >= 12) break;
                $pick->execute([...$args, $c['cc'], $pl['place']]);
                if ($r = $pick->fetch()) $pl['cover'] = ['id' => $r['uid'], 'v' => substr((string)$r['bkey'], 0, 8)];
            }
            unset($c, $pl);
            $a2 = [];
            $sn = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id ' . photo_where((int)$u['id'], $o, $a2) . ' AND m.lat IS NOT NULL');
            $sn->execute($a2);
            send_json(['ok' => true, 'countries' => $cs, 'located' => (int)$sn->fetchColumn()]);

        case 'photos.map':
            // The photos with a place, as points of the map: [id, lat, lon, v, taken] (the newest 20000), with the filters of photos.list
            $u = photos_reader();
            $o = photo_filters((int)$u['id'], $_GET);
            $args = [];
            $st = db()->prepare('SELECT n.uid, n.bkey, m.lat, m.lon, m.taken_at FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id' . photo_where((int)$u['id'], $o, $args) . ' AND m.lat IS NOT NULL ORDER BY m.taken_at DESC LIMIT 20000');
            $st->execute($args);
            send_json(['ok' => true, 'points' => array_map(fn($r) => [$r['uid'], (float)$r['lat'], (float)$r['lon'], substr((string)$r['bkey'], 0, 8), $r['taken_at']], $st->fetchAll())]);

        // ============================================================ copies (duplicates)

        case 'photos.dupes.scan':
            // Prepares a few photos for the search of copies (what they look like, the SHA-256 of the content): {left}
            $u = photos_writer();
            send_json(['ok' => true, 'left' => photos_dupes_scan((int)$u['id'], 3.0)]);

        case 'photos.dupes':
            // The groups of copies: [{same, items}] (the largest file first), and how many photos are still to prepare.
            // quick=1: at once, with the photos prepared so far (the page then prepares the others and asks again)
            $u = photos_reader();
            $left = photos_dupes_scan((int)$u['id'], ($_GET['quick'] ?? '') === '1' ? 0.0 : 1.0);
            $groups = photo_dupe_groups((int)$u['id']);
            send_json(['ok' => true, 'left' => $left, 'groups' => $groups, 'extra' => array_sum(array_map(fn($g) => count($g['items']) - 1, $groups)),
                'bytes' => array_sum(array_map(fn($g) => array_sum(array_column(array_slice($g['items'], 1), 'size')), $groups))]);

        case 'photos.dupes.merge':
            // {groups: [{keep: id, remove: [ids]}]}: each group merged into the one kept (photo_dupe_merge); the others go to
            // the trash of SavDrive. {trashed: [ids]} (to put back with node.restore)
            $u = photos_writer();
            $gs = body()['groups'] ?? null;
            if (!is_array($gs) || !$gs || count($gs) > 500) fail('bad_request', 422);
            $trashed = [];
            foreach ($gs as $g) {
                if (!is_array($g) || !is_string($g['keep'] ?? null) || !is_array($g['remove'] ?? null)) continue;
                $keep = own_node($u, $g['keep'], 'file');
                if ($keep['trashed_at']) continue;
                $gone = array_values(array_filter(photo_nodes($u, array_values(array_diff($g['remove'], [$g['keep']])), 100), fn($x) => (int)$x['id'] !== (int)$keep['id']));
                array_push($trashed, ...photo_dupe_merge($u, $keep, $gone));
            }
            send_json(['ok' => true, 'trashed' => $trashed] + ($trashed ? drive_space($u) : []));

        case 'photos.dupes.ignore':
            // {ids}: these photos are not copies of each other: never shown together again (each pair; a new copy of one of
            // them brings it back). {ids, one}: only the photo one is not a copy of the others (it leaves a group of 3 or more).
            // {groups: [ids…]}: many groups at once, each on its own
            $u = photos_writer();
            if (isset(body()['groups'])) {
                $gs = body()['groups'];
                if (!is_array($gs) || !$gs || count($gs) > 500) fail('bad_request', 422);
                $ins = db()->prepare('INSERT IGNORE INTO ' . t('photo_notdup') . ' (user_id, a, b) VALUES (?,?,?)');
                db()->beginTransaction();
                foreach ($gs as $g) { $nodes = photo_nodes($u, $g, 100); foreach ($nodes as $i => $x) foreach (array_slice($nodes, $i + 1) as $y) $ins->execute([$u['id'], min($x['id'], $y['id']), max($x['id'], $y['id'])]); }
                db()->commit();
                send_json(['ok' => true]);
            }
            $nodes = photo_nodes($u, body()['ids'] ?? null, 100);
            $one = isset(body()['one']) ? (photo_nodes($u, [body()['one']], 1)[0] ?? null) : null;
            $ins = db()->prepare('INSERT IGNORE INTO ' . t('photo_notdup') . ' (user_id, a, b) VALUES (?,?,?)');
            if ($one) { foreach ($nodes as $y) if ((int)$y['id'] !== (int)$one['id']) $ins->execute([$u['id'], min($one['id'], $y['id']), max($one['id'], $y['id'])]); }
            else foreach ($nodes as $i => $x) foreach (array_slice($nodes, $i + 1) as $y) $ins->execute([$u['id'], min($x['id'], $y['id']), max($x['id'], $y['id'])]);
            send_json(['ok' => true]);

        case 'photos.dupes.unignore':
            // {ids[, one]}: these photos can be shown as copies again (the undo of photos.dupes.ignore); {all: true}: every pair
            $u = photos_writer();
            if (!empty(body()['all'])) { db()->prepare('DELETE FROM ' . t('photo_notdup') . ' WHERE user_id = ?')->execute([$u['id']]); send_json(['ok' => true]); }
            if (isset(body()['groups'])) {
                $gs = body()['groups'];
                if (!is_array($gs) || !$gs || count($gs) > 500) fail('bad_request', 422);
                $del = db()->prepare('DELETE FROM ' . t('photo_notdup') . ' WHERE user_id = ? AND a = ? AND b = ?');
                foreach ($gs as $g) { $nodes = photo_nodes($u, $g, 100); foreach ($nodes as $i => $x) foreach (array_slice($nodes, $i + 1) as $y) $del->execute([$u['id'], min($x['id'], $y['id']), max($x['id'], $y['id'])]); }
                send_json(['ok' => true]);
            }
            $nodes = photo_nodes($u, body()['ids'] ?? null, 100);
            $one = isset(body()['one']) ? (photo_nodes($u, [body()['one']], 1)[0] ?? null) : null;
            $del = db()->prepare('DELETE FROM ' . t('photo_notdup') . ' WHERE user_id = ? AND a = ? AND b = ?');
            if ($one) { foreach ($nodes as $y) if ((int)$y['id'] !== (int)$one['id']) $del->execute([$u['id'], min($one['id'], $y['id']), max($one['id'], $y['id'])]); }
            else foreach ($nodes as $i => $x) foreach (array_slice($nodes, $i + 1) as $y) $del->execute([$u['id'], min($x['id'], $y['id']), max($x['id'], $y['id'])]);
            send_json(['ok' => true]);

        case 'photos.dupes.ignored':
            // how many pairs of photos were said not to be copies (for the settings)
            $u = photos_reader();
            $st = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_notdup') . ' WHERE user_id = ?');
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'pairs' => (int)$st->fetchColumn()]);

        // ============================================================ faces and people

        case 'photos.faces.todo':
            // ?limit=: pictures whose faces were never looked for (the browser looks, with the model of face-api), newest first
            $u = photos_reader();
            if ((photo_prefs((int)$u['id'])['faces'] ?? true) === false) send_json(['ok' => true, 'items' => [], 'left' => 0]);
            $base = 'FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . " n ON n.id = m.node_id WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND n.mime NOT LIKE 'video/%' AND n.mime <> 'image/gif' AND " . PHOTO_MEDIA . ' AND (m.faces_bkey IS NULL OR m.faces_bkey <> m.bkey) AND n.size <= 62914560' . noscan_sql('faces') . photo_scope_sql((int)$u['id']);
            $st = db()->prepare("SELECT n.uid, n.name, n.mime, n.size, n.bkey, m.width, m.height $base ORDER BY m.taken_at DESC LIMIT " . max(1, min(40, (int)($_GET['limit'] ?? 12))));
            $st->execute([$u['id']]);
            $items = array_map(fn($r) => ['id' => $r['uid'], 'name' => $r['name'], 'mime' => $r['mime'], 'size' => (int)$r['size'], 'v' => substr((string)$r['bkey'], 0, 8), 'raw' => is_raw_name((string)$r['name'])], $st->fetchAll());
            $st = db()->prepare("SELECT COUNT(*) $base");
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'items' => $items, 'left' => (int)$st->fetchColumn()]);

        case 'photos.faces.model':
            // What the browser needs to decide who a face is (faces_model): the people, the faces said not to be faces or a person
            $u = photos_reader();
            send_json(['ok' => true] + faces_model((int)$u['id']));

        case 'photos.faces.prep':
            // ?ids=a,b,c (at most 40): for each photo of the account, the faces chosen by hand and the tags taken away (faces_prep)
            $u = photos_reader();
            $out = [];
            foreach (array_slice(array_filter(explode(',', (string)($_GET['ids'] ?? ''))), 0, 40) as $id) {
                $n = node_by_uid($id);
                if ($n && (int)$n['user_id'] === (int)$u['id'] && $n['kind'] === 'file') $out[$id] = faces_prep($n);
            }
            send_json(['ok' => true, 'items' => (object)$out]);

        case 'photos.faces.set':
            // {photos: [{id, v, faces}] (at most 12), fresh: {key: base64 mean}}: the faces the browser found in these photos and
            // who it decided each one is (match.js; faces_store): p a person's uid, a key of fresh (somebody new, made here: the
            // same key in several photos is the same new person) or null. v: the version of the content it looked at (a file
            // replaced meanwhile is looked at again). {photos: {id: faces kept | 'stale' | 'skip'}, fresh: {key: uid}}
            $u = photos_writer();
            $uid = (int)$u['id'];
            if ((photo_prefs($uid)['faces'] ?? true) === false) fail('faces_off', 409);
            $b = body();
            if (!is_array($b['photos'] ?? null)) {
                // {id, v, faces: [{b, s, d, c}]}: one photo, its faces undecided. Decided here with "device and server"
                // (faces_on_server); otherwise a page from before the faces were decided in the browser: the photo stays
                // to do, for a page reloaded
                if (!faces_on_server($uid)) fail('client_old', 409);
                $n = own_node($u, (string)($b['id'] ?? ''), 'file');
                if (!$n['bkey'] || substr((string)$n['bkey'], 0, 8) !== (string)($b['v'] ?? '')) send_json(['ok' => true, 'stale' => true]);
                if (noscan_has((int)$n['id'], 'faces')) send_json(['ok' => true, 'faces' => 0, 'noscan' => true]); // in an album kept from it
                db()->beginTransaction();
                $kept = faces_store_server($n, is_array($b['faces'] ?? null) ? $b['faces'] : []);
                db()->commit();
                send_json(['ok' => true, 'faces' => $kept]);
            }
            $list = array_values(array_filter(array_slice($b['photos'], 0, 12), 'is_array'));
            $fresh = is_array($b['fresh'] ?? null) ? $b['fresh'] : [];
            $named = [];
            foreach ($list as $P) foreach ((array)($P['faces'] ?? []) as $f) if (is_array($f)) {
                $named[] = $f['p'] ?? null;
                foreach ((array)($f['doubt'] ?? []) as $d) $named[] = $d;
            }
            $ids = people_ids($uid, $named);
            $made = [];
            $out = [];
            $touched = [];
            db()->beginTransaction();
            foreach ($list as $P) {
                $id = (string)($P['id'] ?? '');
                $n = node_by_uid($id);
                if (!$n || (int)$n['user_id'] !== $uid || $n['kind'] !== 'file') { $out[$id] = 'skip'; continue; }
                if (!$n['bkey'] || substr((string)$n['bkey'], 0, 8) !== (string)($P['v'] ?? '')) { $out[$id] = 'stale'; continue; }
                if (noscan_has((int)$n['id'], 'faces')) { $out[$id] = 0; continue; } // in an album kept from it
                $faces = [];
                foreach ((array)($P['faces'] ?? []) as $f) {
                    if (!is_array($f)) continue;
                    if (!isset($f['hand'])) $f = ['pid' => face_target($f['p'] ?? null, $ids, $fresh, $made, $uid), 'doubt' => array_values(array_filter(array_map(fn($d) => is_string($d) ? ($ids[$d] ?? null) : null, (array)($f['doubt'] ?? []))))] + $f;
                    $faces[] = $f;
                }
                [$out[$id], $t] = faces_store($n, $faces);
                foreach ($t as $p) $touched[$p] = true;
            }
            foreach ($made as $p) $touched[$p] = true;
            foreach (array_keys($touched) as $p) person_refresh((int)$p);
            db()->commit();
            send_json(['ok' => true, 'photos' => (object)$out, 'fresh' => (object)people_made($made)]);

        case 'photos.faces.list':
            // ?mode=&after=: faces kept, with their fingerprints (d), for the browser to decide them again (match.js), 500 at a
            // time from the face after "after". named: placed by SavPhotos on a person with a name or "Me" (Settings › Check
            // the people already found); people&ids=uids: placed by SavPhotos on these people; doubts: asked about; ids&ids=face
            // ids: these (at most 1000); copies&person=uid: placed by SavPhotos on nobody or on a person without a name other
            // than this one, 5000 at a time and without fingerprints (asked with ids), and (first page) taken: the photos this
            // person is in. ctx (not with ids, copies): for each photo of the page, its faces [id, person uid, chosen by hand,
            // asked about]. next: the "after" of the next page (null: the last)
            $u = photos_reader();
            $uid = (int)$u['id'];
            $F = t('photo_faces');
            $PP = t('photo_people');
            $mode = (string)($_GET['mode'] ?? '');
            $after = max(0, (int)($_GET['after'] ?? 0));
            $lim = 500;
            $taken = null;
            $sql = "SELECT f.id, f.node_id, p.uid AS puid, f.descriptor, f.score, f.w, f.h FROM $F f LEFT JOIN $PP p ON p.id = f.person_id WHERE f.user_id = ? AND f.id > ?";
            $none = ['ok' => true, 'faces' => [], 'ctx' => (object)[], 'next' => null];
            switch ($mode) {
                case 'named':
                    $sql .= ' AND f.manual = 0 AND (p.name IS NOT NULL OR p.me = 1)';
                    break;
                case 'people':
                    $pids = array_values(people_ids($uid, explode(',', (string)($_GET['ids'] ?? ''))));
                    if (!$pids) send_json($none);
                    $sql .= ' AND f.manual = 0 AND f.person_id IN (' . implode(',', $pids) . ')';
                    break;
                case 'doubts':
                    $sql .= ' AND f.manual = 0 AND f.doubt IS NOT NULL';
                    break;
                case 'ids':
                    $fids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', (string)($_GET['ids'] ?? '')))))), 0, 1000);
                    if (!$fids) send_json($none);
                    $sql .= ' AND f.id IN (' . implode(',', $fids) . ')';
                    $lim = 1000;
                    break;
                case 'copies':
                    $target = photo_person_id($uid, $_GET['person'] ?? '');
                    $sql .= " AND f.manual = 0 AND (f.person_id IS NULL OR (p.name IS NULL AND p.me = 0 AND f.person_id <> $target))";
                    $lim = 5000;
                    if (!$after) {
                        $st = db()->prepare("SELECT DISTINCT node_id FROM $F WHERE person_id = ?");
                        $st->execute([$target]);
                        $taken = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
                    }
                    break;
                default:
                    fail('bad_request', 422);
            }
            $st = db()->prepare($sql . ' ORDER BY f.id LIMIT ' . ($lim + 1));
            $st->execute([$uid, $after]);
            $rows = $st->fetchAll();
            $more = count($rows) > $lim;
            $faces = array_map(fn($r) => ['id' => (int)$r['id'], 'n' => (int)$r['node_id'], 'p' => $r['puid'], 's' => (int)$r['score'], 'w' => (int)$r['w'], 'h' => (int)$r['h']]
                + ($mode === 'copies' ? [] : ['d' => base64_encode((string)$r['descriptor'])]), array_slice($rows, 0, $lim));
            $ctx = [];
            if ($faces && $mode !== 'ids' && $mode !== 'copies') {
                $st = db()->query("SELECT f.id, f.node_id, p.uid AS puid, f.manual, f.doubt FROM $F f LEFT JOIN $PP p ON p.id = f.person_id WHERE f.node_id IN (" . implode(',', array_unique(array_column($faces, 'n'))) . ')');
                foreach ($st->fetchAll() as $r) $ctx[(int)$r['node_id']][] = [(int)$r['id'], $r['puid'], (int)$r['manual'], $r['doubt'] !== null ? 1 : 0];
            }
            send_json(['ok' => true, 'faces' => $faces, 'ctx' => (object)$ctx, 'next' => $more ? end($faces)['id'] : null] + ($taken !== null ? ['taken' => $taken] : []));

        case 'photos.faces.decide':
            // {changes: [{id, p, sure, doubt}] (at most 1000), fresh: {key: base64 mean}, rules}: faces SavPhotos placed by itself
            // decided again in the browser (match.js): p a person's uid, a key of fresh (somebody new, made here) or null
            // (nobody's), doubt: [uids] (SavPhotos asks). Faces chosen by hand are never moved this way. rules: the questions
            // are now those of these rules (match.js RULES). {fresh: {key: uid}, doubts: how many are asked}
            $u = photos_writer();
            $uid = (int)$u['id'];
            $b = body();
            $changes = array_values(array_filter(array_slice(is_array($b['changes'] ?? null) ? $b['changes'] : [], 0, 1000), 'is_array'));
            $fresh = is_array($b['fresh'] ?? null) ? $b['fresh'] : [];
            $named = [];
            foreach ($changes as $c) { $named[] = $c['p'] ?? null; foreach ((array)($c['doubt'] ?? []) as $d) $named[] = $d; }
            $ids = people_ids($uid, $named);
            $made = [];
            $touched = [];
            $F = t('photo_faces');
            $cur = db()->prepare("SELECT person_id FROM $F WHERE id = ? AND user_id = ? AND manual = 0");
            $up = db()->prepare("UPDATE $F SET person_id = ?, sure = ?, doubt = ? WHERE id = ?");
            db()->beginTransaction();
            foreach ($changes as $c) {
                $fid = (int)($c['id'] ?? 0);
                $cur->execute([$fid, $uid]);
                $was = $cur->fetch();
                if (!$was) continue;
                $doubt = array_values(array_unique(array_filter(array_map(fn($d) => is_string($d) ? ($ids[$d] ?? null) : null, (array)($c['doubt'] ?? [])))));
                $pid = $doubt ? null : face_target($c['p'] ?? null, $ids, $fresh, $made, $uid);
                $up->execute([$pid, $pid && !empty($c['sure']) ? 1 : 0, $doubt ? implode(',', $doubt) : null, $fid]);
                if ($was['person_id']) $touched[(int)$was['person_id']] = true;
                if ($pid) $touched[$pid] = true;
            }
            foreach ($made as $p) $touched[$p] = true;
            foreach (array_keys($touched) as $p) person_refresh((int)$p);
            if (isset($b['rules'])) set_setting('photos_face_rules_' . $uid, (string)max(0, (int)$b['rules']));
            db()->commit();
            send_json(['ok' => true, 'fresh' => (object)people_made($made), 'doubts' => faces_doubt_count($uid)]);

        case 'photos.animals.todo':
            // ?limit=: pictures never looked at for animals (the browser looks, with COCO-SSD), newest first
            $u = photos_reader();
            if ((photo_prefs((int)$u['id'])['animals'] ?? true) === false || !photos_animals_ok()) send_json(['ok' => true, 'items' => [], 'left' => 0]);
            $base = 'FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . " n ON n.id = m.node_id WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND n.mime NOT LIKE 'video/%' AND n.mime <> 'image/gif' AND " . PHOTO_MEDIA . ' AND (m.animals_bkey IS NULL OR m.animals_bkey <> m.bkey)' . noscan_sql('animals') . photo_scope_sql((int)$u['id']);
            $st = db()->prepare("SELECT n.uid, n.name, n.mime, n.size, n.bkey, m.width, m.height $base ORDER BY m.taken_at DESC LIMIT " . max(1, min(40, (int)($_GET['limit'] ?? 12))));
            $st->execute([$u['id']]);
            $items = array_map(fn($r) => ['id' => $r['uid'], 'name' => $r['name'], 'mime' => $r['mime'], 'size' => (int)$r['size'], 'v' => substr((string)$r['bkey'], 0, 8), 'raw' => is_raw_name((string)$r['name'])], $st->fetchAll());
            $st = db()->prepare("SELECT COUNT(*) $base");
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'items' => $items, 'left' => (int)$st->fetchColumn()]);

        case 'photos.animals.set':
            // {id, v, kinds: [...]}: the animals the browser found in a photo (none: there are none). v: the version of the content
            $u = photos_writer();
            if ((photo_prefs((int)$u['id'])['animals'] ?? true) === false) fail('animals_off', 409);
            if (!photos_animals_ok()) fail('server', 503);
            $b = body();
            $n = own_node($u, (string)($b['id'] ?? ''), 'file');
            if (!$n['bkey'] || substr((string)$n['bkey'], 0, 8) !== (string)($b['v'] ?? '')) send_json(['ok' => true, 'stale' => true]);
            if (noscan_has((int)$n['id'], 'animals')) send_json(['ok' => true, 'kinds' => [], 'noscan' => true]);
            $kinds = array_values(array_intersect(ANIMAL_KINDS, is_array($b['kinds'] ?? null) ? $b['kinds'] : []));
            if (photos_learn_ok()) {
                // what COCO-SSD saw, kept; then what the corrections by hand teach (with the look of the photo: sent with the
                // animals when the kinds of photo are off, otherwise from those) and what was said by hand for this one
                $seen = $kinds;
                $look = learn_look_in($b['look'] ?? null);
                if ($look === '') { $st = db()->prepare('SELECT look FROM ' . t('photo_meta') . ' WHERE node_id = ?'); $st->execute([$n['id']]); $look = (string)$st->fetchColumn(); }
                $kinds = animals_hand_apply(learn_apply($seen, learn_look($look), learn_examples((int)$u['id'], 'animals'), (int)$n['id']), animals_hand_of((int)$n['id']));
                db()->prepare('UPDATE ' . t('photo_meta') . ' SET animals = ?, animals_seen = ?, animals_bkey = ?' . (isset($b['look']) ? ', look = ?' : '') . ' WHERE node_id = ? AND bkey = ?')
                    ->execute(array_merge([implode(',', $kinds), implode(',', $seen), $n['bkey']], isset($b['look']) ? [$look] : [], [$n['id'], $n['bkey']]));
                send_json(['ok' => true, 'kinds' => $kinds]);
            }
            $kinds = animals_hand_apply($kinds, animals_hand_of((int)$n['id']));
            db()->prepare('UPDATE ' . t('photo_meta') . ' SET animals = ?, animals_bkey = ? WHERE node_id = ? AND bkey = ?')->execute([implode(',', $kinds), $n['bkey'], $n['id'], $n['bkey']]);
            send_json(['ok' => true, 'kinds' => $kinds]);

        case 'photos.animals':
            // The kinds of animal in the photos (how many photos each, the newest as cover), and how many photos are still to look at
            $u = photos_reader();
            $uid = (int)$u['id'];
            $on = (photo_prefs($uid)['animals'] ?? true) !== false;
            if (!$on || !photos_animals_ok()) send_json(['ok' => true, 'on' => $on, 'kinds' => [], 'left' => 0, 'total' => 0]);
            $o = photo_filters($uid, []);
            $kinds = [];
            foreach (ANIMAL_KINDS as $k) {
                $args = [];
                $where = photo_where($uid, ['animal' => $k] + $o, $args);
                $st = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id' . $where);
                $st->execute($args);
                if (!($c = (int)$st->fetchColumn())) continue;
                $st = db()->prepare('SELECT ' . photo_cols() . ' FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id' . $where . ' ORDER BY m.taken_at DESC LIMIT 1');
                $st->execute($args);
                $kinds[] = ['kind' => $k, 'count' => $c, 'cover' => photo_out($st->fetch())];
            }
            usort($kinds, fn($a, $b) => $b['count'] <=> $a['count']);
            $args = [];
            $st = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id' . photo_where($uid, ['animal' => '*'] + $o, $args));
            $st->execute($args);
            $total = (int)$st->fetchColumn();
            $st = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . " n ON n.id = m.node_id WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND n.mime NOT LIKE 'video/%' AND n.mime <> 'image/gif' AND " . PHOTO_MEDIA . ' AND (m.animals_bkey IS NULL OR m.animals_bkey <> m.bkey)' . noscan_sql('animals') . photo_scope_sql($uid));
            $st->execute([$uid]);
            send_json(['ok' => true, 'on' => true, 'kinds' => $kinds, 'total' => $total, 'left' => (int)$st->fetchColumn()]);

        case 'photos.animal.hand':
            // {ids: [photos], kind, on}: this animal is (on) or is not in these photos, as said by hand: kept when they are
            // looked at again ("Not a cat" in Animals; "Not a person, it is a cat" in People)
            $u = photos_writer();
            if (!photos_animals_ok() || !photos_hand_ok()) fail('server', 503);
            $b = body();
            $kind = (string)($b['kind'] ?? '');
            $ids = is_array($b['ids'] ?? null) ? array_slice($b['ids'], 0, 500) : [];
            if (!in_array($kind, ANIMAL_KINDS, true) || !$ids) fail('bad_request', 422);
            $done = 0;
            $nodes = [];
            foreach ($ids as $id) {
                $n = own_node($u, (string)$id, 'file');
                if (animals_hand_set((int)$n['id'], $kind, !empty($b['on']))) { $done++; $nodes[] = (int)$n['id']; }
            }
            // learnt: the photos that look like these decided again
            $learnt = learn_spread((int)$u['id'], $nodes);
            send_json(['ok' => true, 'photos' => $done, 'learnt' => $learnt]);

        case 'photos.person.faces':
            // ?id=&before=: the faces of a person, to check them one by one: the newest first, 120 at a time (before: the
            // last face id of the page before), each with its photo
            $u = photos_reader();
            $p = person_own($u, (string)($_GET['id'] ?? ''));
            $before = (int)($_GET['before'] ?? 0);
            $st = db()->prepare('SELECT f.id, f.manual, f.sure, n.uid, n.name, n.mime, n.size, n.bkey, m.taken_at, m.width, m.height FROM ' . t('photo_faces') . ' f JOIN ' . t('nodes') . ' n ON n.id = f.node_id AND n.bkey = f.bkey AND n.trashed_at IS NULL LEFT JOIN ' . t('photo_meta') . ' m ON m.node_id = n.id
                WHERE f.user_id = ? AND f.person_id = ? AND f.crop IS NOT NULL' . ($before ? ' AND f.id < ' . $before : '') . ' ORDER BY f.id DESC LIMIT 121');
            $st->execute([$u['id'], $p['id']]);
            $rows = $st->fetchAll();
            $more = count($rows) > 120;
            $faces = array_map(fn($r) => ['face' => (int)$r['id'], 'id' => $r['uid'], 'name' => $r['name'], 'mime' => $r['mime'], 'v' => substr((string)$r['bkey'], 0, 8), 't' => $r['taken_at'], 'size' => (int)$r['size'], 'w' => $r['width'] ? (int)$r['width'] : null, 'h' => $r['height'] ? (int)$r['height'] : null, 'manual' => (bool)$r['manual'], 'sure' => (bool)$r['sure']], array_slice($rows, 0, 120));
            send_json(['ok' => true, 'faces' => $faces, 'next' => $more ? end($faces)['face'] : null]);

        case 'photos.person.notthis':
            // {id, faces: [face ids] | photos: [photo ids]}: these faces (or the faces of this person in these photos) are not
            // this person, said by hand: nobody's (a name can be given later from the photo), and faces like them never go to
            // this person again (not_person). The faces, for Undo (photos.face.assign gives them back)
            $u = photos_writer();
            if (!photos_notp_ok()) fail('server', 503);
            $b = body();
            $pid = (int)person_own($u, (string)($b['id'] ?? ''))['id'];
            $F = t('photo_faces');
            $ids = array_values(array_unique(array_map('intval', is_array($b['faces'] ?? null) ? array_slice($b['faces'], 0, 500) : [])));
            if (!$ids && is_array($b['photos'] ?? null) && $b['photos']) {
                $uids = array_values(array_filter(array_slice($b['photos'], 0, 500), 'is_string'));
                $st = db()->prepare("SELECT f.id FROM $F f JOIN " . t('nodes') . ' n ON n.id = f.node_id WHERE f.user_id = ? AND f.person_id = ? AND n.uid IN (' . implode(',', array_fill(0, count($uids), '?')) . ')');
                $st->execute(array_merge([$u['id'], $pid], $uids));
                $ids = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
            }
            if (!$ids) send_json(['ok' => true, 'faces' => []]);
            $in = implode(',', $ids);
            $st = db()->prepare("SELECT id FROM $F WHERE user_id = ? AND person_id = ? AND id IN ($in)");
            $st->execute([$u['id'], $pid]);
            $ids = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
            if ($ids) {
                db()->beginTransaction();
                db()->prepare("UPDATE $F SET person_id = NULL, manual = 1, sure = 0, doubt = NULL, not_person = ? WHERE user_id = ? AND id IN (" . implode(',', $ids) . ')')->execute([$pid, $u['id']]);
                person_refresh($pid);
                db()->commit();
            }
            send_json(['ok' => true, 'faces' => $ids, 'person' => people_list((int)$u['id'], $pid)[0] ?? null]);

        case 'photos.person.notface':
            // {id, animal}: the faces of this person are not of a person (an animal, a statue, a picture…): they go, and are
            // never found as faces again (photo_notfaces: the browser leaves them out, match.js); animal: the kind they are, added to those photos
            $u = photos_writer();
            if (!photos_hand_ok()) fail('server', 503);
            $b = body();
            $pid = (int)person_own($u, (string)($b['id'] ?? ''))['id'];
            $animal = in_array($b['animal'] ?? null, ANIMAL_KINDS, true) ? (string)$b['animal'] : null;
            $F = t('photo_faces');
            $st = db()->prepare("SELECT id, node_id, descriptor FROM $F WHERE person_id = ? AND user_id = ?");
            $st->execute([$pid, $u['id']]);
            $faces = $st->fetchAll();
            db()->beginTransaction();
            $ins = db()->prepare('INSERT INTO ' . t('photo_notfaces') . ' (user_id, descriptor, created_at) VALUES (?,?,?)');
            foreach ($faces as $f) $ins->execute([$u['id'], $f['descriptor'], now_utc()]);
            if ($faces) db()->prepare("DELETE FROM $F WHERE person_id = ? AND user_id = ?")->execute([$pid, $u['id']]);
            $nodes = array_values(array_unique(array_map(fn($f) => (int)$f['node_id'], $faces)));
            if ($animal && photos_animals_ok()) foreach ($nodes as $nid) animals_hand_set($nid, $animal, true);
            person_refresh($pid); // gone, unless it has a name
            db()->commit();
            // learnt: the photos that look like these decided again (it is an animal)
            $learnt = $animal && photos_animals_ok() && photos_hand_ok() ? learn_spread((int)$u['id'], $nodes) : 0;
            send_json(['ok' => true, 'faces' => count($faces), 'photos' => count($nodes), 'learnt' => $learnt]);

        case 'photos.animals.reset':
            // The animals found go (animal recognition turned off): nothing is looked at again until it is on
            $u = photos_writer();
            if (photos_animals_ok()) db()->prepare('UPDATE ' . t('photo_meta') . ' SET animals = NULL, animals_bkey = NULL WHERE user_id = ?')->execute([$u['id']]);
            send_json(['ok' => true]);

        case 'photos.cats.todo':
            // ?limit=: pictures never looked at for their kind (the browser looks, with MobileNet), newest first
            $u = photos_reader();
            if (!photos_cats_on((int)$u['id']) || !photos_cats_ok()) send_json(['ok' => true, 'items' => [], 'left' => 0]);
            $base = 'FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . " n ON n.id = m.node_id WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND n.mime NOT LIKE 'video/%' AND n.mime <> 'image/gif' AND " . PHOTO_MEDIA . ' AND (m.cats_bkey IS NULL OR m.cats_bkey <> m.bkey' . (photos_learn_ok() ? ' OR m.look IS NULL' : '') . ')' . noscan_sql('cats') . photo_scope_sql((int)$u['id']);
            $st = db()->prepare("SELECT n.uid, n.name, n.mime, n.size, n.bkey, m.width, m.height, m.camera $base ORDER BY m.taken_at DESC LIMIT " . max(1, min(40, (int)($_GET['limit'] ?? 12))));
            $st->execute([$u['id']]);
            $items = array_map(fn($r) => ['id' => $r['uid'], 'name' => $r['name'], 'mime' => $r['mime'], 'size' => (int)$r['size'], 'v' => substr((string)$r['bkey'], 0, 8), 'raw' => is_raw_name((string)$r['name']),
                'w' => $r['width'] ? (int)$r['width'] : null, 'h' => $r['height'] ? (int)$r['height'] : null, 'camera' => $r['camera'] !== null && $r['camera'] !== ''], $st->fetchAll());
            $st = db()->prepare("SELECT COUNT(*) $base");
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'items' => $items, 'left' => (int)$st->fetchColumn()]);

        case 'photos.cats.set':
            // {id, v, kinds: [...]}: the kinds the browser saw in a photo (none: none of them). v: the version of the content
            $u = photos_writer();
            if (!photos_cats_on((int)$u['id'])) fail('cats_off', 409);
            if (!photos_cats_ok()) fail('server', 503);
            $b = body();
            $n = own_node($u, (string)($b['id'] ?? ''), 'file');
            if (!$n['bkey'] || substr((string)$n['bkey'], 0, 8) !== (string)($b['v'] ?? '')) send_json(['ok' => true, 'stale' => true]);
            if (noscan_has((int)$n['id'], 'cats')) send_json(['ok' => true, 'kinds' => [], 'noscan' => true]);
            $kinds = array_values(array_intersect(CAT_SEEN, is_array($b['kinds'] ?? null) ? $b['kinds'] : []));
            if (photos_learn_ok()) {
                // what MobileNet saw and the look of the photo, kept (a browser that sent none: '' and never asked again);
                // then what the corrections by hand teach and what was said by hand for this one. Its animals, found
                // before the look arrived, learn now too
                $seen = $kinds;
                $look = learn_look_in($b['look'] ?? null);
                $kinds = cats_hand_apply(learn_apply($seen, learn_look($look), learn_examples((int)$u['id'], 'cats'), (int)$n['id']), cats_hand_of((int)$n['id']));
                db()->prepare('UPDATE ' . t('photo_meta') . ' SET cats = ?, cats_seen = ?, cats_bkey = ?, look = ? WHERE node_id = ? AND bkey = ?')->execute([implode(',', $kinds), implode(',', $seen), $n['bkey'], $look, $n['id'], $n['bkey']]);
                if ($look !== '' && photos_animals_ok() && learn_examples((int)$u['id'], 'animals')) learn_redo((int)$u['id'], [(int)$n['id']]);
                send_json(['ok' => true, 'kinds' => $kinds]);
            }
            $kinds = cats_hand_apply($kinds, cats_hand_of((int)$n['id']));
            db()->prepare('UPDATE ' . t('photo_meta') . ' SET cats = ?, cats_bkey = ? WHERE node_id = ? AND bkey = ?')->execute([implode(',', $kinds), $n['bkey'], $n['id'], $n['bkey']]);
            send_json(['ok' => true, 'kinds' => $kinds]);

        case 'photos.cats':
            // The kinds of photo (how many photos each, the newest as cover), and how many photos are still to look at
            $u = photos_reader();
            $uid = (int)$u['id'];
            if (!photos_cats_on($uid)) send_json(['ok' => true, 'on' => false, 'kinds' => [], 'left' => 0]);
            $o = photo_filters($uid, []);
            $kinds = [];
            foreach (CAT_KINDS as $k) {
                if (cat_sql($k, $uid) === '') continue;
                $args = [];
                $where = photo_where($uid, ['cat' => $k] + $o, $args);
                $st = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id' . $where);
                $st->execute($args);
                if (!($c = (int)$st->fetchColumn())) continue;
                $st = db()->prepare('SELECT ' . photo_cols() . ' FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id' . $where . ' ORDER BY n.starred DESC, m.taken_at DESC LIMIT 1');
                $st->execute($args);
                $kinds[] = ['kind' => $k, 'count' => $c, 'cover' => photo_out($st->fetch())];
            }
            $left = 0;
            if (photos_cats_ok()) {
                $st = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . " n ON n.id = m.node_id WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND n.mime NOT LIKE 'video/%' AND n.mime <> 'image/gif' AND " . PHOTO_MEDIA . ' AND (m.cats_bkey IS NULL OR m.cats_bkey <> m.bkey)' . noscan_sql('cats') . photo_scope_sql($uid));
                $st->execute([$uid]);
                $left = (int)$st->fetchColumn();
            }
            send_json(['ok' => true, 'on' => true, 'kinds' => $kinds, 'left' => $left]);

        case 'photos.cats.hand':
            // {ids: [photos], kind, on}: these photos are (on) or are not of this kind, as said by hand: kept when they are
            // looked at again ("Change" in the details of a photo; "Not food" in a kind)
            $u = photos_writer();
            if (!photos_cats_on((int)$u['id'])) fail('cats_off', 409);
            if (!photos_catshand_ok()) fail('server', 503);
            $b = body();
            $kind = (string)($b['kind'] ?? '');
            $ids = is_array($b['ids'] ?? null) ? array_slice($b['ids'], 0, 500) : [];
            if (!in_array($kind, CAT_SEEN, true) || !$ids) fail('bad_request', 422);
            $done = 0;
            $nodes = [];
            foreach ($ids as $id) {
                $n = own_node($u, (string)$id, 'file');
                if (cats_hand_set((int)$n['id'], $kind, !empty($b['on']))) { $done++; $nodes[] = (int)$n['id']; }
            }
            // learnt: the photos that look like these decided again
            $learnt = learn_spread((int)$u['id'], $nodes);
            send_json(['ok' => true, 'photos' => $done, 'learnt' => $learnt]);

        case 'photos.cats.reset':
            // The kinds seen go (turned off): nothing is looked at again until it is on
            $u = photos_writer();
            if (photos_cats_ok()) db()->prepare('UPDATE ' . t('photo_meta') . ' SET cats = NULL, cats_bkey = NULL WHERE user_id = ?')->execute([$u['id']]);
            send_json(['ok' => true]);

        case 'photos.cats.rescan':
            // Every photo looked at again for its kind (the browser): what was seen stays until each one is looked at again
            $u = photos_writer();
            if (!photos_cats_on((int)$u['id'])) fail('cats_off', 409);
            if (!photos_cats_ok()) send_json(['ok' => true, 'photos' => 0]);
            $st = db()->prepare('UPDATE ' . t('photo_meta') . ' SET cats_bkey = NULL WHERE user_id = ?');
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'photos' => $st->rowCount()]);

        case 'photos.animals.rescan':
            // Every photo looked at again for animals (the browser): what was found stays until each one is looked at again
            $u = photos_writer();
            if ((photo_prefs((int)$u['id'])['animals'] ?? true) === false) fail('animals_off', 409);
            if (!photos_animals_ok()) send_json(['ok' => true, 'photos' => 0]);
            $st = db()->prepare('UPDATE ' . t('photo_meta') . ' SET animals_bkey = NULL WHERE user_id = ?');
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'photos' => $st->rowCount()]);

        case 'photos.faces.rescan':
            // Every photo looked at again for faces (the browser, as new ones): the faces chosen by hand and the names stay; the
            // others are found and placed again
            $u = photos_writer();
            if ((photo_prefs((int)$u['id'])['faces'] ?? true) === false) fail('faces_off', 409);
            $st = db()->prepare('UPDATE ' . t('photo_meta') . ' SET faces_bkey = NULL WHERE user_id = ?');
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'photos' => $st->rowCount()]);

        case 'photos.faces.reset':
            // Every face and person of this account goes (face recognition turned off), and nothing is looked at again until it is on
            $u = photos_writer();
            db()->prepare('DELETE FROM ' . t('photo_faces') . ' WHERE user_id = ?')->execute([$u['id']]);
            db()->prepare('DELETE FROM ' . t('photo_people') . ' WHERE user_id = ?')->execute([$u['id']]);
            db()->prepare('UPDATE ' . t('photo_meta') . ' SET faces_bkey = NULL WHERE user_id = ?')->execute([$u['id']]);
            send_json(['ok' => true]);

        case 'photos.faces.wipe':
            // {faces, animals, cats}: recognition from zero for what is chosen, with every correction by hand of it. faces: every
            // face, person, name and merge goes (the faces said not to be faces, the tags taken away, the memories of people not
            // to show); animals, cats: the animals, the kinds of photo found. The photos are looked at again as new for it.
            // Cannot be undone: {people, named} (those that went)
            $u = photos_writer();
            $uid = (int)$u['id'];
            $b = body();
            $what = array_filter(['faces' => !empty($b['faces']), 'animals' => !empty($b['animals']), 'cats' => !empty($b['cats'])]);
            if (!$what) fail('bad_request', 422);
            $people = $named = 0;
            db()->beginTransaction();
            if (!empty($what['faces'])) {
                $st = db()->prepare('SELECT COUNT(*), COALESCE(SUM(name IS NOT NULL OR me = 1), 0) FROM ' . t('photo_people') . ' WHERE user_id = ?');
                $st->execute([$uid]);
                [$people, $named] = array_map('intval', $st->fetch(PDO::FETCH_NUM));
                db()->prepare('DELETE FROM ' . t('photo_faces') . ' WHERE user_id = ?')->execute([$uid]);
                db()->prepare('DELETE FROM ' . t('photo_people') . ' WHERE user_id = ?')->execute([$uid]);
                if (photos_merges_ok()) db()->prepare('DELETE FROM ' . t('photo_merges') . ' WHERE user_id = ?')->execute([$uid]);
                if (photos_hand_ok()) db()->prepare('DELETE FROM ' . t('photo_notfaces') . ' WHERE user_id = ?')->execute([$uid]);
                if (photos_faceoff_ok()) db()->prepare('DELETE FROM ' . t('photo_faceoff') . ' WHERE user_id = ?')->execute([$uid]);
                try {
                    db()->prepare('DELETE FROM ' . t('photo_memhide') . " WHERE user_id = ? AND (what = 'person' OR (what = 'memory' AND (value LIKE 'person:%' OR value LIKE 'group:%' OR value LIKE 'bday:%')))")->execute([$uid]);
                } catch (Throwable $e) { /* no memories hidden yet (schema 12) */ }
                db()->prepare('UPDATE ' . t('photo_meta') . ' SET faces_bkey = NULL WHERE user_id = ?')->execute([$uid]);
            }
            if (!empty($what['animals']) && photos_animals_ok()) db()->prepare('UPDATE ' . t('photo_meta') . ' SET animals = NULL, animals_bkey = NULL' . (photos_hand_ok() ? ', animals_hand = NULL' : '') . ' WHERE user_id = ?')->execute([$uid]);
            if (!empty($what['cats']) && photos_cats_ok()) db()->prepare('UPDATE ' . t('photo_meta') . ' SET cats = NULL, cats_bkey = NULL' . (photos_catshand_ok() ? ', cats_hand = NULL' : '') . ' WHERE user_id = ?')->execute([$uid]);
            db()->commit();
            send_json(['ok' => true, 'people' => $people, 'named' => $named]);

        case 'photos.people':
            // The people found in the photos (named first, then by how many photos), and how many photos are still to look at
            $u = photos_reader();
            if (faces_on_server((int)$u['id'])) faces_redoubt((int)$u['id']); // the questions asked before the rules of now: looked at again, once
            $st = db()->prepare('SELECT COUNT(*) FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . " n ON n.id = m.node_id WHERE m.user_id = ? AND n.trashed_at IS NULL AND n.bkey = m.bkey AND n.mime NOT LIKE 'video/%' AND n.mime <> 'image/gif' AND " . PHOTO_MEDIA . ' AND (m.faces_bkey IS NULL OR m.faces_bkey <> m.bkey) AND n.size <= 62914560' . noscan_sql('faces') . photo_scope_sql((int)$u['id']));
            $st->execute([$u['id']]);
            $left = (int)$st->fetchColumn();
            send_json(['ok' => true, 'people' => people_list((int)$u['id']), 'left' => $left, 'doubts' => faces_doubt_count((int)$u['id']), 'on' => (photo_prefs((int)$u['id'])['faces'] ?? true) !== false]);

        case 'photos.person':
            // ?id=: one person. One merged into another (its page opened again, e.g. with Back): {person: null, into: the uid
            // of the one it is in now}, so the page can open that one
            $u = photos_reader();
            $pu = $_GET['id'] ?? '';
            if (is_string($pu) && preg_match('/^[A-Za-z0-9]{16}$/', $pu) && photos_merges_ok()) {
                $st = db()->prepare('SELECT (SELECT 1 FROM ' . t('photo_people') . ' WHERE uid = ? AND user_id = ?) here, (SELECT p.uid FROM ' . t('photo_merges') . ' m JOIN ' . t('photo_people') . ' p ON p.id = m.into_id
                    WHERE m.user_id = ? AND m.from_uid = ? ORDER BY m.id DESC LIMIT 1) into_uid');
                $st->execute([$pu, $u['id'], $u['id'], $pu]);
                $m = $st->fetch();
                if (!$m['here'] && $m['into_uid']) send_json(['ok' => true, 'person' => null, 'into' => $m['into_uid']]);
            }
            $p = person_own($u, $pu);
            send_json(['ok' => true, 'person' => people_list((int)$u['id'], (int)$p['id'])[0] ?? null]);

        case 'photos.contacts.sync':
            // {names: {contact code: its name now}, gone: [codes]}: SavContacts as it is now (read there by the page): the people
            // linked to a contact take its name; those linked to a contact that no longer exists keep their name, unlinked
            $u = photos_writer();
            $b = body();
            $names = is_array($b['names'] ?? null) ? $b['names'] : [];
            $gone = array_values(array_filter(is_array($b['gone'] ?? null) ? $b['gone'] : [], fn($c) => is_string($c) && preg_match('/^[a-z0-9]{10}$/', $c)));
            $P = t('photo_people');
            $up = db()->prepare("UPDATE $P SET name = ?, updated_at = ? WHERE user_id = ? AND contact = ? AND (name IS NULL OR name <> ?)");
            $n = 0;
            foreach (array_slice($names, 0, 500, true) as $cid => $name) {
                if (!is_string($cid) || !preg_match('/^[a-z0-9]{10}$/', $cid) || ($name = person_name($name)) === null) continue;
                $up->execute([$name, now_utc(), $u['id'], $cid, $name]);
                $n += $up->rowCount();
            }
            if ($gone) {
                $st = db()->prepare("UPDATE $P SET contact = NULL, updated_at = ? WHERE user_id = ? AND contact IN (" . implode(',', array_fill(0, count($gone), '?')) . ')');
                $st->execute(array_merge([now_utc(), $u['id']], array_slice($gone, 0, 500)));
                $n += $st->rowCount();
            }
            send_json(['ok' => true, 'changed' => $n]);

        case 'photos.contacts.relink':
            // {from: [codes], into: code}: contacts merged in SavContacts (the others went to the trash): the people linked to
            // them are linked to the one kept
            $u = photos_writer();
            $b = body();
            $into = is_string($b['into'] ?? null) && preg_match('/^[a-z0-9]{10}$/', $b['into']) ? $b['into'] : null;
            $from = array_values(array_filter(is_array($b['from'] ?? null) ? $b['from'] : [], fn($c) => is_string($c) && preg_match('/^[a-z0-9]{10}$/', $c) && $c !== $into));
            if (!$into || !$from || count($from) > 20) fail('bad_request', 422);
            $st = db()->prepare('UPDATE ' . t('photo_people') . ' SET contact = ?, updated_at = ? WHERE user_id = ? AND contact IN (' . implode(',', array_fill(0, count($from), '?')) . ')');
            $st->execute(array_merge([$into, now_utc(), $u['id']], $from));
            send_json(['ok' => true, 'changed' => $st->rowCount()]);

        case 'photos.contact':
            // ?contact=<code of SavContacts>: the person of SavPhotos linked to that contact and a few of their photos (the
            // card of the contact in SavContacts shows them). {person: null} when no person is linked to it
            $u = photos_reader();
            $cid = (string)($_GET['contact'] ?? '');
            if (!preg_match('/^[a-z0-9]{10}$/', $cid)) fail('bad_request', 422);
            $st = db()->prepare('SELECT id, uid FROM ' . t('photo_people') . ' WHERE user_id = ? AND contact = ? ORDER BY me DESC, id LIMIT 1');
            $st->execute([$u['id'], $cid]);
            $p = $st->fetch();
            if (!$p || (photo_prefs((int)$u['id'])['faces'] ?? true) === false) send_json(['ok' => true, 'person' => null, 'items' => []]);
            // faces=1: the faces of that person instead (to choose the picture of the contact): the photo, where the face is in
            // it (0..1), the best ones first (the largest, then the newest), one for each photo
            if (!empty($_GET['faces'])) {
                $sf = db()->prepare('SELECT f.id, f.x, f.y, f.w, f.h, n.uid, n.name, n.bkey FROM ' . t('photo_faces') . ' f JOIN ' . t('nodes') . ' n ON n.id = f.node_id
                    WHERE f.user_id = ? AND f.person_id = ? AND f.bkey = n.bkey AND n.trashed_at IS NULL AND n.mime NOT LIKE \'video/%\' ORDER BY f.w * f.h DESC, n.id DESC LIMIT 400');
                $sf->execute([$u['id'], $p['id']]);
                $seen = [];
                $faces = [];
                foreach ($sf->fetchAll() as $f) {
                    if (isset($seen[$f['uid']])) continue;
                    $seen[$f['uid']] = true;
                    $faces[] = ['face' => (int)$f['id'], 'id' => $f['uid'], 'name' => $f['name'], 'v' => substr((string)$f['bkey'], 0, 8), 'box' => [(int)$f['x'] / 10000, (int)$f['y'] / 10000, (int)$f['w'] / 10000, (int)$f['h'] / 10000]];
                    if (count($faces) >= max(1, min(120, (int)($_GET['limit'] ?? 60)))) break;
                }
                send_json(['ok' => true, 'person' => people_list((int)$u['id'], (int)$p['id'])[0] ?? null, 'faces' => $faces]);
            }
            $o = photo_filters((int)$u['id'], ['person' => $p['uid'], 'limit' => max(1, min(12, (int)($_GET['limit'] ?? 6)))]);
            $page = photo_page((int)$u['id'], $o);
            send_json(['ok' => true, 'person' => people_list((int)$u['id'], (int)$p['id'])[0] ?? null, 'items' => $page['items'] ?? []]);

        case 'photos.person.save':
            // {id, name, contact}: the name of a person ('' takes it away) and the contact of SavContacts it is (its code, or
            // null). Another person of the account with the same name: {error: name_used, other} unless merge, then they become one
            $u = photos_writer();
            $b = body();
            $p = person_own($u, $b['id'] ?? '');
            $name = array_key_exists('name', $b) ? person_name($b['name']) : $p['name'];
            $contact = array_key_exists('contact', $b) ? (is_string($b['contact']) && preg_match('/^[a-z0-9]{10}$/', $b['contact']) ? $b['contact'] : null) : $p['contact'];
            if ($name !== null) {
                $st = db()->prepare('SELECT * FROM ' . t('photo_people') . ' WHERE user_id = ? AND id <> ? AND LOWER(name) = LOWER(?) LIMIT 1');
                $st->execute([$u['id'], $p['id'], $name]);
                if ($other = $st->fetch()) {
                    if (empty($b['merge'])) send_json(['ok' => false, 'error' => 'name_used', 'other' => $other['uid']], 409);
                    db()->beginTransaction();
                    $mid = person_merge($p, $other);
                    if ($contact && !$other['contact']) db()->prepare('UPDATE ' . t('photo_people') . ' SET contact = ? WHERE id = ?')->execute([$contact, $other['id']]);
                    db()->commit();
                    send_json(['ok' => true, 'merged' => true, 'merge' => $mid, 'person' => people_list((int)$u['id'], (int)$other['id'])[0] ?? null]);
                }
            }
            db()->prepare('UPDATE ' . t('photo_people') . ' SET name = ?, contact = ?, hidden = IF(? IS NULL, hidden, 0), updated_at = ? WHERE id = ?')->execute([$name, $name === null ? null : $contact, $name, now_utc(), $p['id']]);
            send_json(['ok' => true, 'person' => people_list((int)$u['id'], (int)$p['id'])[0] ?? null]);

        case 'photos.person.merge':
            // {id, into}: the two are the same person
            $u = photos_writer();
            $from = person_own($u, body()['id'] ?? '');
            $into = person_own($u, body()['into'] ?? '');
            if ($from['id'] === $into['id']) fail('bad_request', 422);
            db()->beginTransaction();
            $mid = person_merge($from, $into);
            db()->commit();
            send_json(['ok' => true, 'merge' => $mid, 'person' => people_list((int)$u['id'], (int)$into['id'])[0] ?? null]);

        case 'photos.person.merges':
            // ?id=: the merges into this person that can be taken back
            $u = photos_reader();
            $p = person_own($u, $_GET['id'] ?? '');
            send_json(['ok' => true, 'merges' => person_merges((int)$u['id'], (int)$p['id'])]);

        case 'photos.person.unmerge':
            // {merge}: a merge taken back, the two are separate again. {person: the one back, into: the other}
            $u = photos_writer();
            db()->beginTransaction();
            [$back, $into] = person_unmerge((int)$u['id'], (int)(body()['merge'] ?? 0));
            db()->commit();
            send_json(['ok' => true, 'person' => people_list((int)$u['id'], $back)[0] ?? null, 'into' => people_list((int)$u['id'], $into)[0] ?? null]);

        case 'photos.person.me':
            // {id, me}: this person is (or is no longer) the owner of the account; one at most
            $u = photos_writer();
            $p = person_own($u, body()['id'] ?? '');
            $me = !empty(body()['me']);
            db()->beginTransaction();
            if ($me) db()->prepare('UPDATE ' . t('photo_people') . ' SET me = 0 WHERE user_id = ? AND me = 1')->execute([$u['id']]);
            db()->prepare('UPDATE ' . t('photo_people') . ' SET me = ?, hidden = IF(? = 1, 0, hidden), updated_at = ? WHERE id = ?')->execute([$me ? 1 : 0, $me ? 1 : 0, now_utc(), $p['id']]);
            db()->commit();
            send_json(['ok' => true, 'person' => people_list((int)$u['id'], (int)$p['id'])[0] ?? null]);

        case 'photos.person.hide':
            // {id, hidden}: not shown among the people (its photos stay)
            $u = photos_writer();
            $p = person_own($u, body()['id'] ?? '');
            db()->prepare('UPDATE ' . t('photo_people') . ' SET hidden = ? WHERE id = ?')->execute([!empty(body()['hidden']) ? 1 : 0, $p['id']]);
            send_json(['ok' => true]);

        case 'photos.faces.doubts':
            // ?limit=: the faces SavPhotos is not sure of ("Who is this?"), each with the people it may be
            $u = photos_reader();
            if (faces_on_server((int)$u['id'])) faces_redoubt((int)$u['id']);
            $st = db()->prepare('SELECT f.id, f.doubt, n.uid, n.name, n.bkey FROM ' . t('photo_faces') . ' f JOIN ' . t('nodes') . ' n ON n.id = f.node_id AND n.bkey = f.bkey AND n.trashed_at IS NULL
                WHERE f.user_id = ? AND f.doubt IS NOT NULL ORDER BY f.id DESC LIMIT ' . max(1, min(100, (int)($_GET['limit'] ?? 40))));
            $st->execute([$u['id']]);
            $items = [];
            foreach ($st->fetchAll() as $f) {
                $cands = person_uids(id_list($f['doubt']));
                if ($cands) $items[] = ['face' => (int)$f['id'], 'id' => $f['uid'], 'name' => $f['name'], 'v' => substr((string)$f['bkey'], 0, 8), 'people' => $cands];
            }
            send_json(['ok' => true, 'items' => $items, 'total' => faces_doubt_count((int)$u['id'])]);

        case 'photos.person.alike':
            // {id, other, on}: these two people look alike (twins, siblings): stricter, and SavPhotos asks when a face could be
            // either. Turned on, the faces it placed by itself among them are looked at again: here with "device and server"
            // ({asked: how many it now asks}), otherwise by the browser (match.js recheck)
            $u = photos_writer();
            $a = person_own($u, body()['id'] ?? '');
            $b = person_own($u, body()['other'] ?? '');
            if ((int)$a['id'] === (int)$b['id']) fail('bad_request', 422);
            $on = !empty(body()['on']);
            db()->beginTransaction();
            foreach ([[$a, $b], [$b, $a]] as [$x, $y]) {
                $l = array_diff(id_list($x['alike']), [(int)$y['id']]);
                if ($on) $l[] = (int)$y['id'];
                db()->prepare('UPDATE ' . t('photo_people') . ' SET alike = ? WHERE id = ?')->execute([$l ? implode(',', array_values($l)) : null, $x['id']]);
            }
            $asked = $on && faces_on_server((int)$u['id']) ? faces_recheck((int)$u['id'], [(int)$a['id'], (int)$b['id']]) : null;
            db()->commit();
            send_json(['ok' => true, 'asked' => $asked, 'person' => people_list((int)$u['id'], (int)$a['id'])[0] ?? null]);

        case 'photos.faces.relevel':
            // {after}: with "device and server", the faces SavPhotos put by itself on people with a name looked at again with
            // the precision chosen now (faces_relevel), a part at a time: the browser asks again with the "after" of the
            // answer until done (on the device: match.js relevel)
            $u = photos_writer();
            if ((photo_prefs((int)$u['id'])['faces'] ?? true) === false) fail('faces_off', 409);
            if (!faces_on_server((int)$u['id'])) fail('faces_device', 409);
            db()->beginTransaction();
            $r = faces_relevel((int)$u['id'], max(0, (int)(body()['after'] ?? 0)));
            db()->commit();
            send_json(['ok' => true] + $r + ['doubts' => faces_doubt_count((int)$u['id'])]);

        case 'photos.person.recheck':
            // {id}: with "device and server", the faces SavPhotos placed by itself in this person looked at again (the doubtful
            // ones are asked; on the device: match.js recheck)
            $u = photos_writer();
            if (!faces_on_server((int)$u['id'])) fail('faces_device', 409);
            $p = person_own($u, body()['id'] ?? '');
            db()->beginTransaction();
            $asked = faces_recheck((int)$u['id'], array_merge([(int)$p['id']], id_list($p['alike'])));
            db()->commit();
            send_json(['ok' => true, 'asked' => $asked, 'person' => people_list((int)$u['id'], (int)$p['id'])[0] ?? null]);

        case 'photos.face.crop':
            // ?id=: the small picture of a face of this account
            $u = current_user();
            $st = $u ? db()->prepare('SELECT crop FROM ' . t('photo_faces') . ' WHERE id = ? AND user_id = ?') : null;
            $st?->execute([(int)($_GET['id'] ?? 0), $u['id']]);
            $img = $st ? $st->fetchColumn() : null;
            if (!$img) { http_response_code(404); exit; }
            header('Content-Type: image/jpeg');
            header('X-Content-Type-Options: nosniff');
            header('Cache-Control: private, max-age=31536000, immutable');
            echo $img;
            exit;

        case 'photos.face.add':
            // {id, v, b: [x, y, w, h] (0..1), s, d, c}: a face the search missed, marked by hand on the photo (read by the
            // browser inside the box). Kept as chosen by hand: never moved or dropped when the photo is looked at again (a face
            // found there later takes its box). A person of its own without a name, until named: {face: {id, person, box}}
            $u = photos_writer();
            if ((photo_prefs((int)$u['id'])['faces'] ?? true) === false) fail('faces_off', 409);
            $b = body();
            $n = own_node($u, (string)($b['id'] ?? ''), 'file');
            if (!$n['bkey'] || substr((string)$n['bkey'], 0, 8) !== (string)($b['v'] ?? '')) fail('stale', 409);
            if (!is_array($b['b'] ?? null) || count($b['b']) !== 4) fail('bad_request', 422);
            [$x, $y, $w, $h] = array_map(fn($v) => max(0, min(10000, (int)round((float)$v * 10000))), array_values($b['b']));
            if ($w < 30 || $h < 30) fail('bad_request', 422);
            $bin = base64_decode((string)($b['d'] ?? ''), true);
            $vec = $bin !== false && strlen($bin) === 512 ? face_vec($bin) : null;
            if (!$vec || array_filter($vec, fn($v) => !is_finite($v))) fail('bad_request', 422);
            // a face already there (found, or added before), about as large and in the same place: that one is named instead.
            // A box found by itself much larger than this face and holding it (two heads close together seen as one) goes:
            // its heads are marked one by one
            $st = db()->prepare('SELECT id, person_id, manual, x, y, w, h FROM ' . t('photo_faces') . ' WHERE node_id = ? AND bkey = ?');
            $st->execute([$n['id'], $n['bkey']]);
            $merged = [];
            foreach ($st->fetchAll() as $o) {
                $ix = max(0, min($x + $w, $o['x'] + $o['w']) - max($x, (int)$o['x']));
                $iy = max(0, min($y + $h, $o['y'] + $o['h']) - max($y, (int)$o['y']));
                $i = $ix * $iy;
                $ratio = ($o['w'] * $o['h']) / max(1, $w * $h);
                $cx = $x + $w / 2;
                $cy = $y + $h / 2;
                $holds = $cx > $o['x'] && $cx < $o['x'] + $o['w'] && $cy > $o['y'] && $cy < $o['y'] + $o['h'];
                if (!(int)$o['manual'] && $holds && $ratio >= 1.6) { $merged[] = $o; continue; }
                if ($i / max(1, $w * $h + $o['w'] * $o['h'] - $i) > 0.4 && $ratio > 0.55 && $ratio < 1.8) fail('face_there', 409);
            }
            $crop = null;
            if (is_string($b['c'] ?? null) && strlen($b['c']) < 60000 && ($raw = base64_decode($b['c'], true)) !== false && ($i = @getimagesizefromstring($raw)) && $i[2] === IMAGETYPE_JPEG && $i[0] <= 256 && $i[1] <= 256) $crop = $raw;
            db()->beginTransaction();
            $pid = person_new((int)$u['id']);
            db()->prepare('INSERT INTO ' . t('photo_faces') . ' (user_id, node_id, bkey, person_id, x, y, w, h, score, descriptor, crop, manual, sure, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,1,?)')
                ->execute([$u['id'], $n['id'], $n['bkey'], $pid, $x, $y, $w, $h, max(0, min(1000, (int)round((float)($b['s'] ?? 0) * 1000))), $bin, $crop, now_utc()]);
            $fid = (int)db()->lastInsertId();
            foreach ($merged as $o) {
                db()->prepare('DELETE FROM ' . t('photo_faces') . ' WHERE id = ?')->execute([$o['id']]);
                if ($o['person_id']) person_refresh((int)$o['person_id']);
            }
            person_refresh($pid);
            db()->commit();
            $st = db()->prepare('SELECT uid FROM ' . t('photo_people') . ' WHERE id = ?');
            $st->execute([$pid]);
            send_json(['ok' => true, 'face' => ['id' => $fid, 'person' => $st->fetchColumn(), 'box' => [$x / 10000, $y / 10000, $w / 10000, $h / 10000]]]);

        case 'photos.face.drop':
            // {id}: a face marked by hand taken away again (its person goes too when left without faces and a name)
            $u = photos_writer();
            $st = db()->prepare('SELECT id, person_id FROM ' . t('photo_faces') . ' WHERE user_id = ? AND id = ? AND manual = 1');
            $st->execute([$u['id'], (int)(body()['id'] ?? 0)]);
            if (!($f = $st->fetch())) fail('not_found', 404);
            db()->beginTransaction();
            db()->prepare('DELETE FROM ' . t('photo_faces') . ' WHERE id = ?')->execute([$f['id']]);
            if ($f['person_id']) person_refresh((int)$f['person_id']);
            db()->commit();
            send_json(['ok' => true]);

        case 'photos.face.remove':
            // {id, notface}: a face tag taken away from its photo by hand (nobody known, or wrong): never found in that place
            // of the photo again; notface: it is not a face at all (a statue, a picture…), never found as a face anywhere
            // again. Its person goes when left without faces and a name. off: what puts it back (photos.face.restore)
            $u = photos_writer();
            if (!photos_faceoff_ok()) fail('server', 503);
            $b = body();
            $F = t('photo_faces');
            $st = db()->prepare("SELECT f.*, p.uid puid, p.name pname FROM $F f LEFT JOIN " . t('photo_people') . ' p ON p.id = f.person_id WHERE f.user_id = ? AND f.id = ?');
            $st->execute([$u['id'], (int)($b['id'] ?? 0)]);
            if (!($f = $st->fetch())) fail('not_found', 404);
            db()->beginTransaction();
            $nf = null;
            if (!empty($b['notface']) && photos_hand_ok()) {
                db()->prepare('INSERT INTO ' . t('photo_notfaces') . ' (user_id, descriptor, created_at) VALUES (?,?,?)')->execute([$u['id'], $f['descriptor'], now_utc()]);
                $nf = (int)db()->lastInsertId();
            }
            $keep = ['bkey' => $f['bkey'], 'person' => $f['person_id'] ? (int)$f['person_id'] : null, 'score' => (int)$f['score'], 'manual' => (int)$f['manual'], 'sure' => (int)$f['sure'],
                'doubt' => $f['doubt'], 'not_person' => isset($f['not_person']) ? $f['not_person'] : null, 'd' => base64_encode((string)$f['descriptor']), 'c' => $f['crop'] !== null ? base64_encode((string)$f['crop']) : null, 'at' => $f['created_at']];
            db()->prepare('INSERT INTO ' . t('photo_faceoff') . ' (user_id, node_id, x, y, w, h, face, notface, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
                ->execute([$u['id'], $f['node_id'], $f['x'], $f['y'], $f['w'], $f['h'], json_encode($keep), $nf, now_utc()]);
            $off = (int)db()->lastInsertId();
            db()->prepare("DELETE FROM $F WHERE id = ?")->execute([$f['id']]);
            if ($f['person_id']) person_refresh((int)$f['person_id']);
            // kept: the last 2000 of an account (older ones only say where not to look)
            db()->prepare('UPDATE ' . t('photo_faceoff') . ' SET face = NULL WHERE user_id = ? AND id <= ?')->execute([$u['id'], $off - 2000]);
            db()->commit();
            send_json(['ok' => true, 'off' => $off]);

        case 'photos.face.restore':
            // {off}: a face tag taken away put back as it was (Undo); its person made again (without a name) when it is gone
            $u = photos_writer();
            if (!photos_faceoff_ok()) fail('server', 503);
            $st = db()->prepare('SELECT * FROM ' . t('photo_faceoff') . ' WHERE user_id = ? AND id = ?');
            $st->execute([$u['id'], (int)(body()['off'] ?? 0)]);
            if (!($o = $st->fetch())) fail('not_found', 404);
            $k = json_decode((string)$o['face'], true);
            if (!is_array($k)) fail('not_found', 404);
            db()->beginTransaction();
            $pid = null;
            if ($k['person']) {
                $s2 = db()->prepare('SELECT id FROM ' . t('photo_people') . ' WHERE id = ? AND user_id = ?');
                $s2->execute([$k['person'], $u['id']]);
                $pid = $s2->fetchColumn() ? (int)$k['person'] : person_new((int)$u['id']);
            }
            $cols = 'user_id, node_id, bkey, person_id, x, y, w, h, score, descriptor, crop, manual, sure, doubt, created_at';
            $vals = [$u['id'], $o['node_id'], $k['bkey'], $pid, $o['x'], $o['y'], $o['w'], $o['h'], $k['score'], base64_decode((string)$k['d']), $k['c'] !== null ? base64_decode((string)$k['c']) : null, $k['manual'], $k['sure'], $k['doubt'], $k['at']];
            if (photos_notp_ok()) { $cols .= ', not_person'; $vals[] = $k['not_person']; }
            db()->prepare('INSERT INTO ' . t('photo_faces') . " ($cols) VALUES (" . implode(',', array_fill(0, count($vals), '?')) . ')')->execute($vals);
            $fid = (int)db()->lastInsertId();
            if ($o['notface']) db()->prepare('DELETE FROM ' . t('photo_notfaces') . ' WHERE id = ? AND user_id = ?')->execute([$o['notface'], $u['id']]);
            db()->prepare('DELETE FROM ' . t('photo_faceoff') . ' WHERE id = ?')->execute([$o['id']]);
            if ($pid) person_refresh($pid);
            db()->commit();
            send_json(['ok' => true, 'face' => $fid]);

        case 'photos.face.assign':
            // {ids: [face ids], person: uid | null, name}: these faces are this person (chosen by the person: never moved again
            // by itself); name instead of person: a person with that name (made when there is none); person null: nobody
            // known (a person of its own, without a name)
            $u = photos_writer();
            $b = body();
            $ids = array_values(array_unique(array_map('intval', is_array($b['ids'] ?? null) ? $b['ids'] : [])));
            if (!$ids || count($ids) > 200) fail('bad_request', 422);
            $st = db()->prepare('SELECT id, person_id FROM ' . t('photo_faces') . ' WHERE user_id = ? AND id IN (' . implode(',', $ids) . ')');
            $st->execute([$u['id']]);
            $faces = $st->fetchAll();
            if (!$faces) fail('not_found', 404);
            db()->beginTransaction();
            if (!empty($b['person'])) $target = (int)person_own($u, $b['person'])['id'];
            elseif (($name = person_name($b['name'] ?? null)) !== null) {
                $s2 = db()->prepare('SELECT id FROM ' . t('photo_people') . ' WHERE user_id = ? AND LOWER(name) = LOWER(?) LIMIT 1');
                $s2->execute([$u['id'], $name]);
                $target = (int)($s2->fetchColumn() ?: person_new((int)$u['id'], $name));
                if (is_string($b['contact'] ?? null) && preg_match('/^[a-z0-9]{10}$/', $b['contact'])) db()->prepare('UPDATE ' . t('photo_people') . ' SET contact = COALESCE(contact, ?) WHERE id = ?')->execute([$b['contact'], $target]);
            } else $target = person_new((int)$u['id']);
            db()->prepare('UPDATE ' . t('photo_faces') . ' SET person_id = ?, manual = 1, doubt = NULL' . (photos_notp_ok() ? ', not_person = NULL' : '') . ' WHERE user_id = ? AND id IN (' . implode(',', array_map(fn($f) => (int)$f['id'], $faces)) . ')')->execute([$target, $u['id']]);
            // the same face in other photos (copies, RAW+JPEG, bursts) follows the answer: found here with "device and server",
            // otherwise by the browser (match.js copiesFollow)
            if (faces_on_server((int)$u['id'])) $faces = array_merge($faces, face_copies_follow((int)$u['id'], array_map(fn($f) => (int)$f['id'], $faces), $target));
            foreach (array_unique(array_filter(array_map(fn($f) => (int)$f['person_id'], $faces))) as $old) if ($old !== $target) person_refresh($old);
            person_refresh($target);
            db()->commit();
            $s3 = db()->prepare('SELECT uid FROM ' . t('photo_people') . ' WHERE id = ?');
            $s3->execute([$target]);
            send_json(['ok' => true, 'person' => people_list((int)$u['id'], $target)[0] ?? ['id' => $s3->fetchColumn()]]);

        case 'photos.thumb':
            // ?id=&v=: the small picture of a photo of this account (v changes with the content: it can be kept long)
            $u = current_user();
            if (!$u || $u['status'] !== 'active' || !is_activated($u) || !photo_allowed($u)) {
                http_response_code(404);
                exit;
            }
            $n = node_by_uid((string)($_GET['id'] ?? ''));
            if (!$n || $n['kind'] !== 'file' || (int)$n['user_id'] !== (int)$u['id']) {
                http_response_code(404);
                exit;
            }
            photo_send_thumb($n);

        case 'photos.thumbs':
            // ?ids=a,b,c (at most 40): the small pictures of these photos of the account, in one answer
            $u = photos_reader();
            $nodes = [];
            foreach (photo_ids() as $id) { $n = node_by_uid($id); $nodes[$id] = $n && $n['kind'] === 'file' && (int)$n['user_id'] === (int)$u['id'] ? $n : null; }
            header('Cache-Control: private, no-store');
            send_json(['ok' => true] + photo_thumbs($nodes));

        case 'photos.thumbset':
            // ?id=: the body is a small JPEG made by the browser (a video opened in the viewer without one)
            $u = photos_writer();
            $n = own_node($u, (string)($_GET['id'] ?? ''), 'file');
            if (!preg_match('#^(image/|video/)#', (string)$n['mime'])) fail('bad_request', 422);
            if (!photo_save_thumb($n, (string)file_get_contents('php://input', false, null, 0, PHOTO_THUMB_MAX + 1))) fail('bad_thumb', 422);
            send_json(['ok' => true]);

        case 'photos.check':
            // {items: [{h: SHA-256, n: name, s: size}]}: the positions of those already in the drive (the same content, or
            // a photo or video with the same name and size), with the id of the file that is there (ids: position -> id):
            // a backup sent again sends only what is new, and a folder uploaded again still fills its album
            $u = photos_writer();
            $items = body()['items'] ?? null;
            if (!is_array($items) || count($items) > 1000) fail('bad_request', 422);
            $hashes = array_values(array_unique(array_filter(array_map(fn($x) => is_array($x) ? strtolower((string)($x['h'] ?? '')) : '', $items), fn($h) => preg_match('/^[a-f0-9]{64}$/', $h))));
            $known = [];
            if ($hashes) {
                $st = db()->prepare('SELECT m.hash, n.uid FROM ' . t('photo_meta') . ' m JOIN ' . t('nodes') . ' n ON n.id = m.node_id WHERE m.user_id = ? AND n.trashed_at IS NULL AND m.bkey = n.bkey AND m.hash IN (' . implode(',', array_fill(0, count($hashes), '?')) . ')');
                $st->execute(array_merge([$u['id']], $hashes));
                foreach ($st->fetchAll() as $r) $known[$r['hash']] ??= $r['uid'];
            }
            $sizes = array_values(array_unique(array_filter(array_map(fn($x) => is_array($x) ? (int)($x['s'] ?? 0) : 0, $items))));
            $named = [];
            foreach (array_chunk($sizes, 500) as $part) {
                $st = db()->prepare('SELECT LOWER(n.name) nm, n.size, n.uid FROM ' . t('nodes') . " n WHERE n.user_id = ? AND n.kind = 'file' AND n.trashed_at IS NULL AND " . PHOTO_MEDIA . ' AND n.size IN (' . implode(',', array_map('intval', $part)) . ') ORDER BY n.id');
                $st->execute([$u['id']]);
                foreach ($st->fetchAll() as $r) $named[$r['nm'] . '|' . $r['size']] ??= $r['uid'];
            }
            $have = [];
            $ids = [];
            foreach ($items as $i => $x) {
                if (!is_array($x)) continue;
                $h = strtolower((string)($x['h'] ?? ''));
                $id = ($h !== '' ? ($known[$h] ?? null) : null) ?? ($named[mb_strtolower(clean_name($x['n'] ?? '')) . '|' . (int)($x['s'] ?? 0)] ?? null);
                if ($id !== null) { $have[] = $i; $ids[$i] = $id; }
            }
            send_json(['ok' => true, 'have' => $have, 'ids' => (object)$ids]);

        case 'photos.dest':
            // {year}: the folder of My drive an upload goes into: SavPhotos/<year> (made when missing)
            $u = photos_writer();
            $root = photo_folder((int)$u['id'], null, PHOTO_ROOT, true);
            $y = (int)(body()['year'] ?? 0);
            $f = $y >= 1900 && $y <= 2100 ? photo_folder((int)$u['id'], (int)$root['id'], (string)$y, true) : $root;
            send_json(['ok' => true, 'folder' => $f['uid'], 'root' => $root['uid']]);

        case 'photos.upload':
            // A whole photo in one request (multipart): file, folder (a folder of SavPhotos of this account), name, mime,
            // and what photos.added takes (hash, taken, src, w, h, d) with the small picture (thumb, a JPEG). For files that
            // fit in a request (oneShot of photos.me): a backup asks the hosting once per photo instead of 3 or 4 times.
            // Bigger files travel in pieces (upload.start / upload.chunk of SavDrive).
            $u = photos_writer();
            $f = $_FILES['file'] ?? null;
            // a body bigger than what PHP takes arrives empty: the app sends that file in pieces instead
            if (!$f && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) fail('too_big', 413);
            if (!$f || !is_array($f) || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || !is_uploaded_file((string)$f['tmp_name'])) fail(in_array($f['error'] ?? 0, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'too_big' : 'bad_request', 422);
            $size = (int)$f['size'];
            $parent = target_folder($u, (string)($_POST['folder'] ?? ''));
            $pid = $parent ? (int)$parent['id'] : null;
            $name = clean_name($_POST['name'] ?? ($f['name'] ?? ''));
            if ($name === '') fail('name_required', 422);
            $uid = (int)$u['id'];
            if (user_used($uid, true) + $size > user_quota(user_row($uid))) send_json(['ok' => false, 'error' => 'quota', 'used' => user_used($uid), 'quota' => user_quota(user_row($uid))], 413);
            if (count_nodes($uid) >= MAX_NODES) fail('too_many', 422);
            $key = new_key();
            if (!@move_uploaded_file((string)$f['tmp_name'], blob_path($uid, $key))) throw new RuntimeException('cannot store the file');
            $node = new_uid();
            db()->prepare('INSERT INTO ' . t('nodes') . " (uid, user_id, parent_id, kind, name, mime, size, bkey, created_by, modified_at, created_at, updated_at) VALUES (?,?,?,'file',?,?,?,?,?,?,?,?)")
                ->execute([$node, $uid, $pid, free_name($uid, $pid, $name), guess_mime($name, (string)($_POST['mime'] ?? ($f['type'] ?? ''))), $size, $key, $uid, modified_from($_POST['modified'] ?? null), now_utc(), now_utc()]);
            $n = node_by_uid($node);
            // what the browser knows of it, as photos.added
            $p = $_POST;
            $c = [];
            if (preg_match('/^[a-f0-9]{64}$/', strtolower((string)($p['hash'] ?? '')))) $c['hash'] = strtolower((string)$p['hash']);
            if (preg_match('/^(\d{4})-\d\d-\d\d \d\d:\d\d:\d\d$/', (string)($p['taken'] ?? ''), $m) && (int)$m[1] >= 1900 && (int)$m[1] <= 2100) {
                $c['taken'] = (string)$p['taken'];
                $c['src'] = ($p['src'] ?? '') === 'meta' ? 'meta' : 'modified';
            }
            foreach (['w', 'h', 'd'] as $k) if (isset($p[$k]) && is_numeric($p[$k]) && $p[$k] >= 0 && $p[$k] < 100000) $c[$k] = (int)$p[$k];
            if (preg_match('#^(image/|video/)#', (string)$n['mime']) || is_raw_name((string)$n['name'])) photo_store($n, photo_read($n), $c);
            $th = $_FILES['thumb'] ?? null;
            if ($th && ($th['error'] ?? 1) === UPLOAD_ERR_OK && is_uploaded_file((string)$th['tmp_name']) && (int)$th['size'] <= PHOTO_THUMB_MAX) photo_save_thumb($n, (string)file_get_contents((string)$th['tmp_name']));
            photo_into_album($u, $n, $_POST['album'] ?? null);
            // photo: as in photos.list, so the page shows it at once, while the rest is still travelling
            send_json(['ok' => true, 'done' => true, 'item' => out_node($n), 'photo' => photo_one((int)$n['id'])] + drive_space($u));

        case 'photos.added':
            // {id, hash, taken, src: meta | modified, w, h, d, thumb}: a photo just uploaded, with what the browser knows of it
            // and the small picture it made (base64 of a JPEG: in the same request, so a backup asks the hosting less)
            $u = photos_writer();
            $b = body();
            $n = own_node($u, (string)($b['id'] ?? ''), 'file');
            $c = [];
            if (preg_match('/^[a-f0-9]{64}$/', strtolower((string)($b['hash'] ?? '')))) $c['hash'] = strtolower((string)$b['hash']);
            if (preg_match('/^(\d{4})-\d\d-\d\d \d\d:\d\d:\d\d$/', (string)($b['taken'] ?? ''), $m) && (int)$m[1] >= 1900 && (int)$m[1] <= 2100) {
                $c['taken'] = (string)$b['taken'];
                $c['src'] = ($b['src'] ?? '') === 'meta' ? 'meta' : 'modified';
            }
            foreach (['w', 'h', 'd'] as $k) if (isset($b[$k]) && is_numeric($b[$k]) && $b[$k] >= 0 && $b[$k] < 100000) $c[$k] = (int)$b[$k];
            if ($n['bkey'] && (preg_match('#^(image/|video/)#', (string)$n['mime']) || is_raw_name((string)$n['name']))) {
                photo_store($n, photo_read($n), $c);
                $th = is_string($b['thumb'] ?? null) && strlen($b['thumb']) <= PHOTO_THUMB_MAX * 1.4 ? base64_decode($b['thumb'], true) : false;
                if ($th !== false && $th !== '') photo_save_thumb($n, $th);
                photo_into_album($u, $n, $b['album'] ?? null);
            }
            send_json(['ok' => true, 'photo' => photo_one((int)$n['id'])]);

        // ============================================================ albums

        case 'photos.albums':
            $u = photos_reader();
            $st = db()->prepare('SELECT * FROM ' . t('albums') . ' WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1000');
            $st->execute([$u['id']]);
            send_json(['ok' => true, 'albums' => array_map('album_out', $st->fetchAll())]);

        case 'photos.album.create':
            // {name, ids, reuse}: a new album, with these photos already in it. reuse: an album of this account with the
            // same name gets them instead (a folder uploaded again fills the album it made the first time)
            $u = photos_writer();
            $name = album_name(body()['name'] ?? '');
            $nodes = isset(body()['ids']) ? photo_nodes($u, body()['ids']) : [];
            if (!empty(body()['reuse'])) {
                $st = db()->prepare('SELECT * FROM ' . t('albums') . ' WHERE user_id = ? AND LOWER(name) = LOWER(?) ORDER BY id LIMIT 1');
                $st->execute([$u['id'], $name]);
                if ($same = $st->fetch()) {
                    $added = $nodes ? album_add($same, $nodes) : 0;
                    send_json(['ok' => true, 'reused' => true, 'added' => $added, 'album' => album_out(album_own($u, $same['uid']))]);
                }
            }
            $st = db()->prepare('SELECT COUNT(*) FROM ' . t('albums') . ' WHERE user_id = ?');
            $st->execute([$u['id']]);
            if ((int)$st->fetchColumn() >= 1000) fail('too_many', 422);
            $uid = new_uid();
            db()->prepare('INSERT INTO ' . t('albums') . ' (uid, user_id, name, created_at, updated_at) VALUES (?,?,?,?,?)')->execute([$uid, $u['id'], $name, now_utc(), now_utc()]);
            $a = album_own($u, $uid);
            $added = $nodes ? album_add($a, $nodes) : 0;
            send_json(['ok' => true, 'added' => $added, 'album' => album_out(album_own($u, $uid))]);

        case 'photos.album.rename':
            $u = photos_writer();
            $a = album_own($u, body()['id'] ?? '');
            db()->prepare('UPDATE ' . t('albums') . ' SET name = ?, updated_at = ? WHERE id = ?')->execute([album_name(body()['name'] ?? ''), now_utc(), $a['id']]);
            send_json(['ok' => true, 'album' => album_out(album_own($u, $a['uid']))]);

        case 'photos.album.delete':
            // {id, photos}: the album; with photos, also its photos go to the trash of SavDrive (30 days, they can be put
            // back from there; they leave the other albums too). Without, they stay in SavPhotos and SavDrive.
            $u = photos_writer();
            $a = album_own($u, body()['id'] ?? '');
            $trashed = 0;
            if (!empty(body()['photos'])) {
                $st = db()->prepare('SELECT ai.node_id FROM ' . t('album_items') . ' ai JOIN ' . t('nodes') . " n ON n.id = ai.node_id WHERE ai.album_id = ? AND n.user_id = ? AND n.kind = 'file' AND n.trashed_at IS NULL");
                $st->execute([$a['id'], $u['id']]);
                $ids = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
                foreach (array_chunk($ids, 500) as $part) {
                    // as node.trash of SavDrive: each file is the root of what it takes to the trash, its link stops working
                    $q = db()->prepare('UPDATE ' . t('nodes') . ' SET trashed_at = ?, trash_root = 1, share_token = NULL WHERE user_id = ? AND trashed_at IS NULL AND id IN (' . implode(',', $part) . ')');
                    $q->execute([now_utc(), $u['id']]);
                    $trashed += $q->rowCount();
                }
            }
            db()->prepare('DELETE FROM ' . t('albums') . ' WHERE id = ?')->execute([$a['id']]);
            send_json(['ok' => true, 'trashed' => $trashed] + ($trashed ? drive_space($u) : []));

        case 'photos.album.add':
            // {id, ids}
            $u = photos_writer();
            $a = album_own($u, body()['id'] ?? '');
            $added = album_add($a, photo_nodes($u, body()['ids'] ?? null));
            send_json(['ok' => true, 'added' => $added, 'album' => album_out(album_own($u, $a['uid']))]);

        case 'photos.album.remove':
            // {id, ids}: out of the album (they stay in SavDrive)
            $u = photos_writer();
            $a = album_own($u, body()['id'] ?? '');
            $ids = body()['ids'] ?? null;
            if (!is_array($ids) || !$ids || count($ids) > 1000) fail('bad_request', 422);
            $del = db()->prepare('DELETE ai FROM ' . t('album_items') . ' ai JOIN ' . t('nodes') . ' n ON n.id = ai.node_id WHERE ai.album_id = ? AND n.uid = ?');
            foreach (array_filter($ids, 'is_string') as $id) $del->execute([$a['id'], $id]);
            db()->prepare('UPDATE ' . t('albums') . ' SET updated_at = ?, cover_id = IF(cover_id IN (SELECT node_id FROM ' . t('album_items') . ' WHERE album_id = ?), cover_id, NULL) WHERE id = ?')->execute([now_utc(), $a['id'], $a['id']]);
            send_json(['ok' => true, 'album' => album_out(album_own($u, $a['uid']))]);

        case 'photos.vault.files':
            // {ids}: the files these photos are made of, to move them into the Vault (a JPEG with its RAW: both, or a copy in
            // clear would stay behind): [{id, name, mime, size, of}] (of: the photo it belongs to)
            $u = photos_writer();
            $ids = body()['ids'] ?? null;
            if (!is_array($ids) || !$ids || count($ids) > 500) fail('bad_request', 422);
            $out = [];
            $raw = db()->prepare("SELECT uid, name, mime, size FROM " . t('nodes') . " j WHERE j.user_id = ? AND j.parent_id <=> ? AND j.kind = 'file' AND j.trashed_at IS NULL AND j.id <> ? AND "
                . photo_base_sql('j') . " = ? AND LOWER(j.name) REGEXP '\\.(" . RAW_EXT . ")$'");
            foreach (array_filter($ids, 'is_string') as $id) {
                $n = own_node($u, $id, 'file');
                if ($n['trashed_at']) continue;
                $out[] = ['id' => $n['uid'], 'name' => $n['name'], 'mime' => $n['mime'], 'size' => (int)$n['size'], 'of' => $n['uid']];
                if (in_array($n['mime'], ['image/jpeg', 'image/heic', 'image/heif'], true)) {
                    $st = db()->prepare('SELECT ' . photo_base_sql('n') . ' FROM ' . t('nodes') . ' n WHERE n.id = ?');
                    $st->execute([$n['id']]);
                    $raw->execute([$u['id'], $n['parent_id'], $n['id'], $st->fetchColumn()]);
                    foreach ($raw->fetchAll() as $r) $out[] = ['id' => $r['uid'], 'name' => $r['name'], 'mime' => $r['mime'], 'size' => (int)$r['size'], 'of' => $n['uid']];
                }
            }
            send_json(['ok' => true, 'files' => $out]);

        case 'photos.album.noscan':
            // {id, kinds: [NOSCAN_KINDS]}: what the photos of this album are kept from. What was found for a search just chosen
            // goes from its photos; a search no longer chosen looks at them again by itself (unless another album keeps them from it)
            $u = photos_writer();
            if (!photos_noscan_ok()) fail('server', 503);
            $a = album_own($u, body()['id'] ?? '');
            $kinds = array_values(array_intersect(NOSCAN_KINDS, is_array(body()['kinds'] ?? null) ? body()['kinds'] : []));
            $new = array_values(array_diff($kinds, album_noscan($a)));
            db()->beginTransaction();
            db()->prepare('UPDATE ' . t('albums') . ' SET noscan = ? WHERE id = ?')->execute([$kinds ? implode(',', $kinds) : null, $a['id']]);
            if ($new) {
                $st = db()->prepare('SELECT node_id FROM ' . t('album_items') . ' WHERE album_id = ?');
                $st->execute([$a['id']]);
                noscan_clear($st->fetchAll(PDO::FETCH_COLUMN), $new);
            }
            db()->commit();
            send_json(['ok' => true, 'album' => album_out(album_own($u, $a['uid']))]);

        case 'photos.album.cover':
            // {id, item}: the photo on the cover (one of the album)
            $u = photos_writer();
            $a = album_own($u, body()['id'] ?? '');
            $n = own_node($u, (string)(body()['item'] ?? ''), 'file');
            $st = db()->prepare('SELECT 1 FROM ' . t('album_items') . ' WHERE album_id = ? AND node_id = ?');
            $st->execute([$a['id'], $n['id']]);
            if (!$st->fetchColumn()) fail('not_found', 404);
            db()->prepare('UPDATE ' . t('albums') . ' SET cover_id = ? WHERE id = ?')->execute([$n['id'], $a['id']]);
            send_json(['ok' => true, 'album' => album_out(album_own($u, $a['uid']))]);

        case 'photos.album.zip':
            // ?id=(&check=1): the album as a ZIP
            $u = photos_reader();
            photo_album_zip(album_own($u, (string)($_GET['id'] ?? '')));

        case 'photos.pub.zip':
            // ?t=(&check=1): an album shared with a link, as a ZIP
            only('GET');
            $a = album_public((string)($_GET['t'] ?? ''));
            if (!$a) fail('not_found', 404);
            photo_album_zip($a);

        case 'photos.album.share':
            // {id, on, add?}: a link anyone can open to see the album and download its photos; off = the link stops working.
            // add: who has the link can also add photos and videos (never change or remove them; photos.pub.add.*)
            $u = photos_writer();
            $a = album_own($u, body()['id'] ?? '');
            $tok = !empty(body()['on']) ? ($a['share_token'] ?: bin2hex(random_bytes(16))) : null;
            $add = array_key_exists('add', body()) ? (int)!empty(body()['add']) : (int)$a['share_add'];
            db()->prepare('UPDATE ' . t('albums') . ' SET share_token = ?, share_add = ? WHERE id = ?')->execute([$tok, $add, $a['id']]);
            send_json(['ok' => true, 'token' => $tok, 'album' => album_out(album_own($u, $a['uid']))]);

        // ============================================================ albums shared with a link

        case 'photos.pub.album':
            // ?t=&cursor=: the album and one page of its photos
            only('GET');
            $a = album_public((string)($_GET['t'] ?? ''));
            if (!$a) fail('not_found', 404);
            $page = photo_page((int)$a['user_id'], ['album' => (int)$a['id'], 'cursor' => (string)($_GET['cursor'] ?? ''), 'limit' => PHOTO_PAGE]);
            // what people see: no stars of the owner, nor how the owner shares each file in SavDrive
            $page['items'] = array_map(function ($x) { unset($x['star'], $x['link'], $x['linkEnded'], $x['people']); return $x; }, $page['items']);
            send_json(['ok' => true, 'album' => ['name' => $a['name'], 'owner' => $a['owner_name'], 'count' => album_out($a)['count'], 'updated' => iso($a['updated_at']), 'canAdd' => !empty($a['share_add']), 'chunk' => CHUNK_BYTES]] + $page);

        // ============================================================ adding to an album through its link (no account needed)
        // Only new files: nothing of the album can be changed or removed. A name already in the folder gets "(2)"; the owner
        // tidies up with Duplicates. Everything counts in the space of the owner. Public: no CSRF, rate-limited by IP.

        case 'photos.pub.add.start':
            // {t, name, size, mime, modified}: where the pieces of the file go
            only('POST');
            $a = album_adding();
            if (too_many_attempts('pub_add', 600, 60)) fail('rate_limited', 429);
            record_attempt('pub_add');
            $b = body();
            $name = clean_name($b['name'] ?? '');
            $size = (int)($b['size'] ?? -1);
            if ($name === '' || $size < 0) fail('bad_request', 422);
            if ($size > PHOTO_ADD_MAX) fail('too_big', 413);
            $mime = guess_mime($name, (string)($b['mime'] ?? ''));
            $media = (str_starts_with($mime, 'image/') && $mime !== 'image/svg+xml') || str_starts_with($mime, 'video/') || preg_match('/\.(' . RAW_EXT . ')$/i', $name);
            if (!$media) fail('not_media', 415);
            $owner = (int)$a['user_id'];
            if (user_used($owner, true) + $size > user_quota(user_row($owner))) fail('quota', 413); // not how much: that is the owner's
            if (count_nodes($owner) >= MAX_NODES) fail('too_many', 422);
            $inbox = album_inbox($a);
            $id = new_key();
            db()->prepare('INSERT INTO ' . t('uploads') . ' (id, user_id, parent_id, name, mime, size, modified_at, created_at, expires_at) VALUES (?,?,?,?,?,?,?,?,?)')
                ->execute([$id, $owner, $inbox['id'], $name, $mime, $size, modified_from($b['modified'] ?? null), now_utc(), gmdate('Y-m-d H:i:s', time() + UPLOAD_HOURS * 3600)]);
            $part = storage_dir($owner) . "/$id.part";
            if (@file_put_contents($part, '') === false) throw new RuntimeException('storage not writable');
            if ($size > 0) send_json(['ok' => true, 'upload' => $id, 'chunk' => CHUNK_BYTES]);
            db()->beginTransaction();
            $st = db()->prepare('SELECT * FROM ' . t('uploads') . ' WHERE id = ? FOR UPDATE');
            $st->execute([$id]);
            $item = album_add_done($a, $st->fetch(), $part, s($b, 'by', 80));
            db()->commit();
            send_json(['ok' => true, 'done' => true, 'item' => $item]);

        case 'photos.pub.add.chunk':
            // ?t=&id=&offset=(&by=): a piece of the file, as itself (application/octet-stream)
            only('POST');
            $a = album_adding();
            $owner = (int)$a['user_id'];
            $id = (string)($_GET['id'] ?? '');
            if (!preg_match('/^[a-f0-9]{32}$/', $id)) fail('bad_request', 422);
            db()->beginTransaction();
            // only an upload of this album: of its owner, into its folder, a new file (never the content of another one)
            $st = db()->prepare('SELECT * FROM ' . t('uploads') . ' WHERE id = ? AND user_id = ? AND parent_id <=> ? AND replace_id IS NULL AND temp_id IS NULL AND vault_id IS NULL FOR UPDATE');
            $st->execute([$id, $owner, $a['inbox_id']]);
            $up = $st->fetch();
            if (!$up) { db()->rollBack(); fail('upload_gone', 410); }
            $part = storage_dir($owner) . "/$id.part";
            $offset = (int)($_GET['offset'] ?? 0);
            if ($offset !== (int)$up['received']) { db()->rollBack(); send_json(['ok' => false, 'error' => 'offset', 'received' => (int)$up['received']], 409); }
            $in = fopen('php://input', 'rb');
            $out = fopen($part, 'ab');
            $got = stream_copy_to_stream($in, $out, CHUNK_BYTES + 1);
            fclose($in);
            fclose($out);
            if ($got === false || $got > CHUNK_BYTES || $offset + $got > (int)$up['size']) {
                $fh = fopen($part, 'r+');
                ftruncate($fh, $offset);
                fclose($fh);
                db()->rollBack();
                fail('bad_chunk', 422);
            }
            $received = $offset + $got;
            if ($received < (int)$up['size']) {
                db()->prepare('UPDATE ' . t('uploads') . ' SET received = ? WHERE id = ?')->execute([$received, $id]);
                db()->commit();
                send_json(['ok' => true, 'received' => $received]);
            }
            clearstatcache(true, $part);
            if (filesize($part) !== (int)$up['size']) { db()->rollBack(); fail('bad_chunk', 422); }
            $item = album_add_done($a, $up, $part, s($_GET, 'by', 80));
            db()->commit();
            send_json(['ok' => true, 'done' => true, 'item' => $item]);

        case 'photos.pub.add.cancel':
            // {t, id}: a file the visitor no longer sends
            only('POST');
            $a = album_adding();
            $id = (string)(body()['id'] ?? '');
            if (!preg_match('/^[a-f0-9]{32}$/', $id)) fail('bad_request', 422);
            $st = db()->prepare('DELETE FROM ' . t('uploads') . ' WHERE id = ? AND user_id = ? AND parent_id <=> ? AND replace_id IS NULL');
            $st->execute([$id, $a['user_id'], $a['inbox_id']]);
            if ($st->rowCount()) @unlink(storage_dir((int)$a['user_id']) . "/$id.part");
            send_json(['ok' => true]);

        case 'photos.pub.thumbs':
            // ?t=&ids=: the small pictures of photos of an album shared with a link, in one answer
            only('GET');
            $a = album_public((string)($_GET['t'] ?? ''));
            if (!$a) fail('not_found', 404);
            $nodes = [];
            foreach (photo_ids() as $id) $nodes[$id] = album_public_node($a, $id);
            send_json(['ok' => true] + photo_thumbs($nodes));

        case 'photos.pub.thumb':
        case 'photos.pub.file':
            // ?t=&id=(&inline=1): a photo of an album shared with a link
            $a = album_public((string)($_GET['t'] ?? ''));
            $n = $a ? album_public_node($a, $_GET['id'] ?? null) : null;
            if (!$n) {
                http_response_code(404);
                exit;
            }
            if ($r === 'photos.pub.thumb') photo_send_thumb($n);
            stream_file(blob_path((int)$n['user_id'], (string)$n['bkey']), (string)$n['name'], (string)$n['mime'], !empty($_GET['inline']));

        // ============================================================ the panel of the master admins

        case 'photos.admin.overview':
            only('GET');
            require_master();
            $n = fn(string $sql) => (int)db()->query($sql)->fetchColumn();
            $acc = photo_accounts();
            $media = "kind = 'file' AND trashed_at IS NULL AND ((mime LIKE 'image/%' AND mime <> 'image/svg+xml') OR mime LIKE 'video/%')";
            send_json(['ok' => true, 'accounts' => count($acc), 'on' => count(array_filter($acc, fn($x) => $x['on'])), 'used' => count(array_filter($acc, fn($x) => $x['on'] && $x['seen'])),
                'photos' => $n('SELECT COUNT(*) FROM ' . t('nodes') . " WHERE $media AND mime LIKE 'image/%'"), 'videos' => $n('SELECT COUNT(*) FROM ' . t('nodes') . " WHERE $media AND mime LIKE 'video/%'"),
                'bytes' => $n('SELECT COALESCE(SUM(size),0) FROM ' . t('nodes') . " WHERE $media"), 'albums' => $n('SELECT COUNT(*) FROM ' . t('albums')),
                'sharedAlbums' => $n('SELECT COUNT(*) FROM ' . t('albums') . ' WHERE share_token IS NOT NULL'), 'defaultOn' => photos_default()]);

        case 'photos.admin.users':
            // ?q= name or email · ?show=all|on|off
            only('GET');
            require_master();
            $show = (string)($_GET['show'] ?? 'all');
            $list = photo_accounts(s($_GET, 'q', 80));
            if ($show === 'on' || $show === 'off') $list = array_values(array_filter($list, fn($x) => $x['on'] === ($show === 'on')));
            send_json(['ok' => true, 'defaultOn' => photos_default(), 'users' => $list]);

        case 'photos.admin.set':
            // {ids, on: true | false | null}: SavPhotos on or off for these accounts, or back to the default (null). An
            // account that gets it is told by email.
            $u = require_master();
            only('POST');
            require_csrf($u);
            $b = body();
            $on = array_key_exists('on', $b) && $b['on'] !== null ? (bool)$b['on'] : null;
            $ids = $b['ids'] ?? (isset($b['id']) ? [$b['id']] : []);
            if (!is_array($ids) || !$ids || count($ids) > 500) fail('bad_request', 422);
            $done = 0;
            $who = [];
            foreach (array_unique(array_map('intval', $ids)) as $id) {
                $x = user_row($id);
                if (!$x) continue;
                $who[] = (string)$x['email'];
                $before = photo_allowed($x);
                db()->prepare('INSERT INTO ' . t('photo_users') . ' (user_id, enabled, changed_at) VALUES (?,?,?) ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), changed_at = VALUES(changed_at)')
                    ->execute([$id, $on === null ? null : ($on ? 1 : 0), now_utc()]);
                $after = photo_allowed($x);
                if ($after && !$before && !empty($x['email_verified_at']) && is_activated($x) && mail_settings()) {
                    $L = in_array($x['ui_lang'], LANGS, true) ? $x['ui_lang'] : 'en';
                    $T = PHOTO_MAIL[$L];
                    send_notice((string)$x['email'], (string)$x['name'], $L, $T['subject'], $T['title'], [fill(mail_t($L)['hello'], ['name' => $x['name']]), $T['body']], photos_url(), $T['button']);
                }
                if ($after !== $before || $on === null) $done++;
            }
            if ($who) admin_log('savphotos', $u, $on === null ? 'photos_default' : ($on ? 'photos_on' : 'photos_off'), count($who) > 3 ? count($who) . ' accounts' : implode(', ', $who), count($who) > 3 ? implode(', ', array_slice($who, 0, 10)) : '');
            send_json(['ok' => true, 'changed' => $done]);

        case 'photos.admin.settings':
            // {defaultOn}: whether the accounts without a choice of their own can use SavPhotos
            $u = require_master();
            only('POST');
            require_csrf($u);
            if (array_key_exists('defaultOn', body())) {
                set_setting('photos_default', !empty(body()['defaultOn']) ? '1' : '0');
                admin_log('savphotos', $u, 'photos_settings', '', !empty(body()['defaultOn']) ? 'on' : 'off');
            }
            send_json(['ok' => true, 'defaultOn' => photos_default()]);

        default:
            fail('not_found', 404);
    }
}
