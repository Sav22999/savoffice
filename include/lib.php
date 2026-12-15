<?php
/** Small helpers: no database, no sessions, no cookies. */

function e(?string $s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

/** Where a project opens ('' = not yet). */
function app_url(string $slug, array $p): string
{
    return $p['url'];
}

function source_url(array $p, array $site): string
{
    if ($p['source'] === '') return '';
    return preg_match('#^https://#', $p['source']) ? $p['source'] : $site['source'] . $p['source'];
}

function is_external(string $url): bool
{
    return (bool)preg_match('#^https?://#', $url);
}
