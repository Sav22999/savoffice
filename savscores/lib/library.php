<?php
/**
 * SavScores — the library of SavScores: scores of works in the public domain (Bach, Beethoven, Mozart…), written out by
 * hand for the Catalogue or read from MusicXML editions in the public domain and checked (CC0 like the rest of it).
 * tools/library.mjs writes each, checked, into library/<key>.json, and their keys and hashes into library.json; a master publishes them from SavOffice Admin (SavScores › Catalogue: master.library), as «SavScores», of the kind «sys» (official: the Catalogue marks it).
 *
 * Each piece has an address of its own (library_pid: from its key, always the same), so publishing again updates the
 * pieces already in the Catalogue (their plays, copies and likes stay) and adds the new ones. A piece a master suspended
 * stays suspended. The account of the master who publishes them owns them (sc_pubs.user_id), with no score behind them.
 */

declare(strict_types=1);

const LIBRARY_BY = 'SavScores';
/** The kind of what SavScores publishes itself: users cannot choose it (PUB_KINDS), the Catalogue marks it as official. */
const LIBRARY_KIND = 'sys';

/** The index of the library (library.json): [{key, hash}], without the pieces themselves. */
function library_index(): array
{
    $x = json_decode((string)@file_get_contents(__DIR__ . '/library.json'), true);
    return is_array($x['pieces'] ?? null) ? array_values(array_filter($x['pieces'], fn($p) => preg_match('/^[a-z0-9-]{1,60}$/', (string)($p['key'] ?? '')))) : [];
}

/** One piece (library/<key>.json): {key, title, composer, era, genre, level, about, settings, items}, or null. */
function library_piece(string $key): ?array
{
    if (!preg_match('/^[a-z0-9-]{1,60}$/', $key)) return null;
    $p = json_decode((string)@file_get_contents(__DIR__ . '/library/' . $key . '.json'), true);
    return is_array($p) ? $p : null;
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
    $pids = array_map(fn($p) => library_pid((string)$p['key']), library_index());
    $in = $pids ? (int)q('SELECT COUNT(*) FROM ' . t('sc_pubs') . ' WHERE pid IN (' . implode(',', array_fill(0, count($pids), '?')) . ')', $pids)->fetchColumn() : 0;
    return ['total' => count($pids), 'published' => $in];
}

/**
 * The library in the Catalogue by itself, without a master pressing «Publish them»: when a piece is missing, or one
 * changed since the last time (the hashes of library.json, kept in a small file of the temporary folder), the pieces that
 * need it are published or updated, in the account of the first master (master_emails) that exists. Cheap otherwise:
 * one COUNT and a small file.
 */
function library_ensure(): void
{
    try {
        $index = library_index();
        if (!$index) return;
        $mark = library_mark();
        $done = json_decode((string)@file_get_contents($mark), true);
        $st = library_status();
        if ($st['published'] >= $st['total'] && is_array($done) && !array_diff_assoc(library_hashes($index), $done)) return;
        $emails = array_values(array_filter(array_map(fn($e) => mb_strtolower(trim((string)$e)), (array)config_value('master_emails', []))));
        if (!$emails) return;
        $admin = q('SELECT * FROM ' . t('users') . ' WHERE LOWER(email) IN (' . implode(',', array_fill(0, count($emails), '?')) . ') AND email_verified_at IS NOT NULL ORDER BY id LIMIT 1', $emails)->fetch();
        if (!$admin) return;
        library_publish($admin, is_array($done) ? $done : []);
    } catch (Throwable $e) {
        error_log('SavScores library: ' . $e->getMessage()); // the Catalogue goes on without it
    }
}

/** The small file that remembers which version (hash) of each piece is in the Catalogue. */
function library_mark(): string
{
    return rtrim(sys_get_temp_dir(), '/') . '/savscores-library-' . substr(sha1(__DIR__ . t('sc_pubs')), 0, 12) . '.json';
}

/** {key: hash} of the index, the hash marked with who publishes it and how (a change of those publishes again). */
function library_hashes(array $index): array
{
    $out = [];
    foreach ($index as $p) $out[(string)$p['key']] = (string)($p['hash'] ?? '') . ':' . LIBRARY_BY . ':' . LIBRARY_KIND;
    return $out;
}

/**
 * The pieces into the Catalogue, one at a time (a quartet is megabytes): the new ones added (owned by $admin), the
 * changed ones updated; $done {key: hash} those already there as they are now (all of them, from Admin: none). Returns
 * [added, updated].
 */
function library_publish(array $admin, array $done = []): array
{
    $added = $updated = 0;
    $index = library_index();
    $hashes = library_hashes($index);
    $mark = library_mark();
    foreach ($index as $entry) {
        $k = (string)$entry['key'];
        $pid = library_pid($k);
        $there = q('SELECT id FROM ' . t('sc_pubs') . ' WHERE pid = ?', [$pid])->fetchColumn();
        if ($there && ($done[$k] ?? null) === $hashes[$k]) continue;
        $p = library_piece($k);
        if (!$p) continue;
        $settings = clean_settings($p['settings'] ?? []);
        $items = clean_items($p['items'] ?? []);
        if (!pub_has_notes($items)) continue;
        $json = json_out($items);
        [$key, $time] = pub_start($items);
        $level = sc_int($p['level'] ?? 0, 0, 3, 0);
        $genre = in_array($p['genre'] ?? '', PUB_GENRES, true) ? $p['genre'] : 'classical';
        $vals = [sc_text($p['title'] ?? '', 120), sc_text($p['composer'] ?? '', 120), sc_text($p['era'] ?? '', 40), LIBRARY_BY, LIBRARY_KIND, $genre, $level,
            multiline($p, 'about', 4000), implode(',', pub_instruments($settings)), $key, $time, json_out($settings), $json, count_measures($items), strlen($json), (string)clean_thumb($p['thumb'] ?? ''), now_utc()];
        $id = $there;
        if ($id) {
            q('UPDATE ' . t('sc_pubs') . ' SET title = ?, composer = ?, era = ?, byname = ?, kind = ?, genre = ?, level = ?, about = ?, ins = ?, key_sig = ?, time_sig = ?, settings = ?, items = ?, n_measures = ?, bytes = ?, thumb = ?, updated_at = ? WHERE id = ?', array_merge($vals, [$id]));
            $updated++;
        } else {
            q('INSERT INTO ' . t('sc_pubs') . ' (title, composer, era, byname, kind, genre, level, about, ins, key_sig, time_sig, settings, items, n_measures, bytes, thumb, updated_at, pid, user_id, score_id, published_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,NULL,?)',
                array_merge($vals, [$pid, $admin['id'], now_utc()]));
            $added++;
        }
        unset($p, $settings, $items, $json, $vals);
        // remembered piece by piece: a publishing cut short goes on from here the next time
        $done[$k] = $hashes[$k];
        @file_put_contents($mark, json_encode($done), LOCK_EX);
    }
    // a piece no longer in the library (an excerpt replaced, a piece taken out) leaves the Catalogue
    $pids = array_map(fn($p) => library_pid((string)$p['key']), $index);
    $gone = $pids ? q('DELETE FROM ' . t('sc_pubs') . ' WHERE kind = ? AND byname = ? AND pid NOT IN (' . implode(',', array_fill(0, count($pids), '?')) . ')', array_merge([LIBRARY_KIND, LIBRARY_BY], $pids))->rowCount() : 0;
    pub_audit($admin, 'library', LIBRARY_BY, "$added added, $updated updated" . ($gone ? ", $gone taken out" : ''));
    return [$added, $updated];
}
