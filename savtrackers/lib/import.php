<?php
/**
 * SavTrackers — a recipe read from a page of the Internet (schema.org Recipe, as JSON-LD or microdata), for a tracker with
 * ingredients and steps, and a picture of the Internet kept as a photo of an item.
 *
 * The network comes from SavPodcasts (../../savpodcasts/lib/net.php): before every request (and every redirect) the name
 * is resolved and only public addresses are accepted (never the server itself, the local network or reserved ranges),
 * curl is pinned to the address that was checked, redirects are followed by hand and answers are cut at a size. The page
 * is parsed with the DOM helpers of SavReads (../../savreads/lib/extract.php).
 */

declare(strict_types=1);

if (!defined('NET_AGENT')) define('NET_AGENT', 'SavTrackers/1.0 (+https://www.savoffice.eu/savtrackers/; recipe import)');
require_once dirname(__DIR__, 2) . '/savpodcasts/lib/net.php';
require_once dirname(__DIR__, 2) . '/savreads/lib/extract.php';

const IMPORT_PAGE_MAX = 6000000;
const IMPORT_IMAGE_MAX = 12000000;

/** Minutes of an ISO 8601 duration (PT1H20M, P0DT0H45M, PT90M…); 0 when it is not one. */
function iso_minutes($v): int
{
    if (!is_string($v) || !preg_match('/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i', trim($v), $m)) return 0;
    return (int)round(((float)($m[1] ?? 0)) * 1440 + ((float)($m[2] ?? 0)) * 60 + (float)($m[3] ?? 0) + ((float)($m[4] ?? 0)) / 60);
}

/** Plain text of what a page wrote (it may be HTML, with entities). */
function plain_text($v, int $max = 6000): string
{
    if (is_array($v)) $v = implode(' ', array_filter(array_map(fn($x) => is_string($x) ? $x : '', $v)));
    if (!is_string($v)) return '';
    $v = preg_replace('#<br\s*/?>|</p>|</li>#i', "\n", $v) ?? $v;
    $v = html_entity_decode(strip_tags($v), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $v = html_entity_decode($v, ENT_QUOTES | ENT_HTML5, 'UTF-8'); // some pages encode twice
    $v = preg_replace('/[ \t\x{00A0}]+/u', ' ', $v) ?? $v;
    return str_of(preg_replace('/ *\n */', "\n", $v) ?? $v, $max, true);
}

/** Our category for what a page calls it (English and Italian words), or ''. */
function guess_category(string $s): string
{
    $s = mb_strtolower($s);
    $map = [
        'dessert' => 'dessert|dolc|cake|torta|biscott|cookie|pastry|pasticc|gelat|ice cream|tiramis|crostat|pudding|budin|sweet',
        'first' => 'primi|primo|pasta|risott|rice|riso|gnocch|lasagn|noodle|ravioli|tortell',
        'main' => 'secondi|secondo|main|entr[ée]e|carne|meat|pesce|fish|pollo|chicken|beef|manzo|maiale|pork',
        'starter' => 'antipast|starter|appetizer|aperitiv|finger food|tapas',
        'side' => 'contorn|side',
        'soup' => 'zupp|minestr|soup|vellutat|brodo|broth|stew',
        'salad' => 'insalat|salad',
        'bread' => 'pane|bread|pizz|focacc|lievitat|brioche|panin|bun|roll',
        'breakfast' => 'colazion|breakfast|brunch|pancake',
        'drink' => 'bevand|drink|cocktail|smoothie|frullat|beverage',
        'sauce' => 'salse|salsa|sauce|sugo|condiment|dressing|pesto|ragù|ragu',
    ];
    foreach ($map as $k => $re) if (preg_match('/' . $re . '/u', $s)) return $k;
    return '';
}

/** The steps of recipeInstructions, whatever its shape: text, HowToStep, HowToSection, lists of them. */
function jsonld_steps($v, string $section = ''): array
{
    $out = [];
    if (is_string($v)) {
        $t = plain_text($v, 20000);
        // one long text: a step per line (or per numbered sentence)
        foreach (preg_split('/\n+|(?<=[.!?])\s+(?=\d+[.)]\s)/u', $t) ?: [] as $p) {
            $p = trim(preg_replace('/^\d+[.)]\s*/u', '', $p) ?? $p);
            if ($p !== '') $out[] = $p;
        }
    } elseif (is_array($v)) {
        if (!array_is_list($v)) $v = [$v];
        foreach ($v as $x) {
            if (is_string($x)) {
                if (($t = plain_text($x)) !== '') $out[] = $t;
                continue;
            }
            if (!is_array($x)) continue;
            $type = strtolower(implode(' ', (array)($x['@type'] ?? '')));
            if (strpos($type, 'howtosection') !== false || isset($x['itemListElement'])) {
                foreach (jsonld_steps($x['itemListElement'] ?? [], plain_text($x['name'] ?? '', 120)) as $s) $out[] = $s;
                continue;
            }
            $t = plain_text($x['text'] ?? ($x['description'] ?? ($x['name'] ?? '')));
            if ($t !== '') $out[] = $t;
        }
    }
    // the name of a section goes in front of its first step
    if ($section !== '' && $out) $out[0] = $section . ' — ' . $out[0];
    return $out;
}

/** The first Recipe of the JSON-LD of a page. */
function jsonld_recipe(DOMXPath $xp): ?array
{
    $found = null;
    $walk = function ($d) use (&$walk, &$found) {
        if ($found || !is_array($d)) return;
        if (isset($d['@graph'])) $walk($d['@graph']);
        if (array_is_list($d)) {
            foreach ($d as $x) $walk($x);
            return;
        }
        foreach ((array)($d['@type'] ?? '') as $tt) if (strtolower((string)$tt) === 'recipe') {
            $found = $d;
            return;
        }
        if (isset($d['mainEntity'])) $walk($d['mainEntity']);
    };
    foreach ($xp->query('//script[@type="application/ld+json"]') ?: [] as $s) {
        $raw = trim((string)$s->textContent);
        $j = json_decode($raw, true);
        if (!is_array($j)) $j = json_decode(preg_replace('/[\x00-\x1F]+/', ' ', $raw) ?? '', true); // line breaks inside strings
        if (is_array($j)) $walk($j);
        if ($found) break;
    }
    return $found;
}

/** A Recipe written with microdata (itemtype schema.org/Recipe), as JSON-LD would say it. */
function microdata_recipe(DOMXPath $xp): ?array
{
    $root = $xp->query('//*[@itemtype and contains(translate(@itemtype, "RECIP", "recip"), "schema.org/recipe")]')->item(0);
    if (!$root) return null;
    $prop = fn(string $n) => $xp->query('.//*[@itemprop="' . $n . '"]', $root);
    $val = function ($el) {
        if (!$el) return '';
        foreach (['content', 'datetime'] as $a) if ($el->hasAttribute($a)) return (string)$el->getAttribute($a);
        return trim((string)$el->textContent);
    };
    $all = function (string $n) use ($prop, $val) {
        $o = [];
        foreach ($prop($n) ?: [] as $el) if (($t = $val($el)) !== '') $o[] = $t;
        return $o;
    };
    $img = $prop('image')->item(0);
    return [
        'name' => $all('name')[0] ?? '', 'description' => $all('description')[0] ?? '',
        'recipeIngredient' => $all('recipeIngredient') ?: $all('ingredients'), 'recipeInstructions' => $all('recipeInstructions'),
        'recipeYield' => $all('recipeYield')[0] ?? '', 'prepTime' => $all('prepTime')[0] ?? '', 'cookTime' => $all('cookTime')[0] ?? '', 'totalTime' => $all('totalTime')[0] ?? '',
        'recipeCategory' => $all('recipeCategory')[0] ?? '', 'recipeCuisine' => $all('recipeCuisine')[0] ?? '', 'keywords' => $all('keywords')[0] ?? '',
        'image' => $img ? ($img->getAttribute('src') ?: $img->getAttribute('content')) : '',
    ];
}

/**
 * A page → the draft of a recipe: ['title', 'descr', 'category', 'cuisine', 'tags', 'prep', 'cook', 'rest', 'servings',
 * 'servUnit', 'source', 'url', 'lines' (the ingredients as written: the browser reads quantity and unit), 'steps' (texts),
 * 'image'] or null when the page says nothing of a recipe.
 */
function recipe_from_page(string $html, string $url, string $type): ?array
{
    $doc = rd_dom($html, $type);
    if (!$doc) return null;
    $xp = new DOMXPath($doc);
    $d = jsonld_recipe($xp) ?: microdata_recipe($xp);
    if (!$d) return null;
    $lines = [];
    foreach ((array)($d['recipeIngredient'] ?? ($d['ingredients'] ?? [])) as $l) {
        $l = str_of(plain_text($l, 400), 300);
        if ($l !== '') $lines[] = $l;
    }
    $steps = array_slice(jsonld_steps($d['recipeInstructions'] ?? []), 0, 120);
    $title = str_of(plain_text($d['name'] ?? '', 300), 200);
    if ($title === '' && !$lines && !$steps) return null;
    // the servings: the first number of recipeYield ("4", "4 servings", ["4", "4 porzioni"]), the rest is its unit
    $yield = $d['recipeYield'] ?? '';
    if (is_array($yield)) {
        $best = '';
        foreach ($yield as $y) {
            $y = is_scalar($y) ? (string)$y : '';
            if (strlen($y) > strlen($best)) $best = $y;
        }
        $yield = $best;
    }
    $servings = 4;
    $unit = '';
    if (preg_match('/(\d+(?:[.,]\d+)?)\s*(.*)$/u', plain_text((string)$yield, 80), $m)) {
        $servings = max(0.25, min(999, (float)str_replace(',', '.', $m[1])));
        $unit = str_of(preg_replace('/^(servings?|porzion[ei]|persone?|people|serves?|dosi?)\b\s*/iu', '', $m[2]) ?? '', 40);
        if (preg_match('/^(servings?|porzion[ei]|persone?|people|serves?)$/iu', $unit)) $unit = '';
    }
    $prep = iso_minutes($d['prepTime'] ?? '');
    $cook = iso_minutes($d['cookTime'] ?? '');
    $total = iso_minutes($d['totalTime'] ?? '');
    $rest = $total > $prep + $cook && $prep + $cook > 0 ? $total - $prep - $cook : 0;
    if (!$prep && !$cook && $total) $prep = $total;
    $kw = $d['keywords'] ?? '';
    $tags = list_of_texts(array_map('trim', is_array($kw) ? $kw : explode(',', plain_text((string)$kw, 600))), 12, 60);
    $cat = plain_text(is_array($d['recipeCategory'] ?? null) ? implode(', ', $d['recipeCategory']) : (string)($d['recipeCategory'] ?? ''), 200);
    $cuisine = plain_text(is_array($d['recipeCuisine'] ?? null) ? implode(', ', $d['recipeCuisine']) : (string)($d['recipeCuisine'] ?? ''), 60);
    $img = $d['image'] ?? '';
    if (is_array($img)) $img = array_is_list($img) ? ($img[0]['url'] ?? (is_string($img[0] ?? null) ? $img[0] : '')) : ($img['url'] ?? ($img['contentUrl'] ?? ''));
    $site = rd_meta($xp, ['og:site_name', 'application-name']) ?: preg_replace('/^www\./', '', (string)parse_url($url, PHP_URL_HOST));
    return [
        'title' => $title ?: str_of(rd_meta($xp, ['og:title']), 200), 'descr' => plain_text($d['description'] ?? '', 4000),
        'category' => guess_category($cat . ' ' . implode(' ', $tags)), 'cuisine' => str_of($cuisine, 60), 'tags' => $tags,
        'prep' => min(30000, $prep), 'cook' => min(30000, $cook), 'rest' => min(30000, $rest), 'servings' => round($servings, 2), 'servUnit' => $unit,
        'source' => str_of($site, 120), 'url' => mb_substr($url, 0, 2000), 'lines' => array_slice($lines, 0, MAX_LIST), 'steps' => $steps,
        'image' => is_string($img) && $img !== '' ? url_of(net_resolve($url, html_entity_decode($img, ENT_QUOTES | ENT_HTML5, 'UTF-8'))) : '',
    ];
}

/** The draft of a recipe from an address, or a failure the app can say. */
function import_recipe(string $url): array
{
    $url = net_clean_url($url);
    if ($url === '') fail('import_url', 422);
    $r = net_fetch($url, ['max' => IMPORT_PAGE_MAX, 'accept' => 'text/html, application/xhtml+xml;q=0.9, */*;q=0.5'], 15);
    if (!$r['ok']) fail($r['error'] === 'blocked' || $r['error'] === 'bad_url' ? 'import_url' : 'import_fetch', 422);
    $draft = recipe_from_page((string)$r['body'], (string)($r['url'] ?? $url), (string)($r['type'] ?? ''));
    if (!$draft) fail('import_none', 422);
    return $draft;
}

/** The bytes of a picture of the Internet (for the photo of an imported recipe). */
function fetch_image(string $url): string
{
    $url = url_of($url);
    if ($url === '') fail('import_url', 422);
    $r = net_fetch($url, ['max' => IMPORT_IMAGE_MAX, 'accept' => 'image/webp, image/jpeg, image/png, image/gif, image/*;q=0.8'], 15);
    if (!$r['ok'] || (string)($r['body'] ?? '') === '') fail('import_fetch', 422);
    return (string)$r['body'];
}
