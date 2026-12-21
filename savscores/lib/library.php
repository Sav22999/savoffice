<?php
/**
 * SavScores — the library of SavScores: scores of works in the public domain (Bach, Beethoven, Mozart…), written out by
 * hand for the Catalogue (our own transcriptions, CC0 like the rest of it). tools/library.mjs writes them, checked, into
 * library.json; a master publishes them from SavOffice Admin (SavScores › Catalogue: master.library), as «SavScores», of the kind «sys» (official: the Catalogue marks it).
 *
 * Each piece has an address of its own (library_pid: from its key, always the same), so publishing again updates the
 * pieces already in the Catalogue (their plays, copies and likes stay) and adds the new ones. A piece a master suspended
 * stays suspended. The account of the master who publishes them owns them (sc_pubs.user_id), with no score behind them.
 */

declare(strict_types=1);

const LIBRARY_BY = 'SavScores';
/** The kind of what SavScores publishes itself: users cannot choose it (PUB_KINDS), the Catalogue marks it as official. */
const LIBRARY_KIND = 'sys';

/** The pieces of library.json: [{key, title, composer, era, genre, level, about, settings, items}]. */
function library_pieces(): array
{
    $f = __DIR__ . '/library.json';
    $list = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
    return is_array($list) ? $list : [];
}

/** The address of a piece in the Catalogue: ten letters and digits from its key, the same every time. */
function library_pid(string $key): string
{
    $h = hash('sha256', 'savscores-library:' . $key);
    $abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    $out = '';
    for ($i = 0; $i < 10; $i++) $out .= $abc[hexdec(substr($h, $i * 2, 2)) % strlen($abc)];
    return $out;
}

/** How many pieces there are, and how many of them are in the Catalogue (active or suspended). */
function library_status(): array
{
    $pids = array_map(fn($p) => library_pid((string)$p['key']), library_pieces());
    $in = $pids ? (int)q('SELECT COUNT(*) FROM ' . t('sc_pubs') . ' WHERE pid IN (' . implode(',', array_fill(0, count($pids), '?')) . ')', $pids)->fetchColumn() : 0;
    return ['total' => count($pids), 'published' => $in];
}

/**
 * The library in the Catalogue by itself, without a master pressing «Publish them»: when a piece is missing, or
 * library.json changed since the last time (its hash, kept in a small file of the temporary folder), every piece is
 * published or updated, in the account of the first master (master_emails) that exists. Cheap otherwise: one COUNT.
 */
function library_ensure(): void
{
    try {
        $f = __DIR__ . '/library.json';
        if (!is_file($f)) return;
        $hash = sha1_file($f) . ':' . LIBRARY_BY . ':' . LIBRARY_KIND;
        $mark = rtrim(sys_get_temp_dir(), '/') . '/savscores-library-' . substr(sha1(__DIR__ . t('sc_pubs')), 0, 12);
        $st = library_status();
        if ($st['published'] >= $st['total'] && @file_get_contents($mark) === $hash) return;
        $emails = array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), (array)config_value('master_emails', []))));
        if (!$emails) return;
        $admin = q('SELECT * FROM ' . t('users') . ' WHERE LOWER(email) IN (' . implode(',', array_fill(0, count($emails), '?')) . ') AND email_verified_at IS NOT NULL ORDER BY id LIMIT 1', $emails)->fetch();
        if (!$admin) return;
        library_publish($admin);
        @file_put_contents($mark, $hash, LOCK_EX);
    } catch (Throwable $e) {
        error_log('SavScores library: ' . $e->getMessage()); // the Catalogue goes on without it
    }
}

/** Every piece into the Catalogue: the new ones added (owned by $admin), the others updated. Returns [added, updated]. */
function library_publish(array $admin): array
{
    $added = $updated = 0;
    foreach (library_pieces() as $p) {
        $settings = clean_settings($p['settings'] ?? []);
        $items = clean_items($p['items'] ?? []);
        if (!pub_has_notes($items)) continue;
        $json = json_out($items);
        [$key, $time] = pub_start($items);
        $level = sc_int($p['level'] ?? 0, 0, 3, 0);
        $genre = in_array($p['genre'] ?? '', PUB_GENRES, true) ? $p['genre'] : 'classical';
        $vals = [sc_text($p['title'] ?? '', 120), sc_text($p['composer'] ?? '', 120), sc_text($p['era'] ?? '', 40), LIBRARY_BY, LIBRARY_KIND, $genre, $level,
            sc_text($p['about'] ?? '', 1000), implode(',', pub_instruments($settings)), $key, $time, json_out($settings), $json, count_measures($items), strlen($json), now_utc()];
        $pid = library_pid((string)$p['key']);
        $id = q('SELECT id FROM ' . t('sc_pubs') . ' WHERE pid = ?', [$pid])->fetchColumn();
        if ($id) {
            q('UPDATE ' . t('sc_pubs') . ' SET title = ?, composer = ?, era = ?, byname = ?, kind = ?, genre = ?, level = ?, about = ?, ins = ?, key_sig = ?, time_sig = ?, settings = ?, items = ?, n_measures = ?, bytes = ?, updated_at = ? WHERE id = ?', array_merge($vals, [$id]));
            $updated++;
        } else {
            q('INSERT INTO ' . t('sc_pubs') . ' (title, composer, era, byname, kind, genre, level, about, ins, key_sig, time_sig, settings, items, n_measures, bytes, updated_at, pid, user_id, score_id, thumb, published_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL,\'\',?)',
                array_merge($vals, [$pid, $admin['id'], now_utc()]));
            $added++;
        }
    }
    pub_audit($admin, 'library', LIBRARY_BY, "$added added, $updated updated");
    return [$added, $updated];
}
