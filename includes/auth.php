<?php
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/validate.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function json_response(array $data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

function json_error(string $message, int $status = 400, array $extra = []): void
{
    json_response(['ok' => false, 'error' => $message] + $extra, $status);
}

function server_error(Throwable $e): void
{
    error_log('[ClearTrack] ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    try {
        $debug = !empty(config()['debug']);
    } catch (Throwable $ignored) {
        $debug = true; // config.php itself is missing or broken; say so.
    }
    json_error($debug ? 'Server error: ' . $e->getMessage() : 'Something went wrong. Please try again later.', 500);
}

function read_json(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_error('Invalid request body.', 400);
    }
    return $data;
}

function require_method(string ...$methods): string
{
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, $methods, true)) {
        header('Allow: ' . implode(', ', $methods));
        json_error('Method not allowed.', 405);
    }
    return $method;
}

function start_secure_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_name('CLEARTRACKSID');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_start();
}

function current_user(): ?array
{
    static $checked = false;
    if (!$checked && isset($_SESSION['user']['id'])) {
        $checked = true;
        try {
            // Reload so role/office changes and deleted accounts take effect on open sessions.
            $stmt = db()->prepare('SELECT id, full_name, email, role, student_no, office_id FROM users WHERE id = :id');
            $stmt->execute([':id' => $_SESSION['user']['id']]);
            $row = $stmt->fetch();
        } catch (Throwable $e) {
            server_error($e);
        }
        if (!$row) {
            $_SESSION = [];
            return null;
        }
        $row['id'] = (int) $row['id'];
        $row['office_id'] = $row['office_id'] !== null ? (int) $row['office_id'] : null;
        $_SESSION['user'] = $row;
    }
    return $_SESSION['user'] ?? null;
}

function require_login(): array
{
    $user = current_user();
    if ($user === null) {
        json_error('Please log in first.', 401);
    }
    return $user;
}

function require_role(string ...$roles): array
{
    $user = require_login();
    if (!in_array($user['role'], $roles, true)) {
        json_error('You do not have permission to do that.', 403);
    }
    return $user;
}

start_secure_session();
