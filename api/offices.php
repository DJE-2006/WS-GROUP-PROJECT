<?php
require_once __DIR__ . '/../includes/auth.php';

$method = require_method('GET', 'POST', 'PUT', 'DELETE');

try {
    if ($method === 'GET') {
        require_login();
        $rows = db()->query(
            'SELECT o.id, o.name, o.description, o.created_at,
                    (SELECT COUNT(*) FROM requirements r
                      WHERE r.office_id = o.id AND r.is_active = 1) AS requirement_count,
                    (SELECT COUNT(*) FROM users u
                      WHERE u.office_id = o.id AND u.role = \'staff\') AS staff_count
             FROM offices o
             ORDER BY o.name'
        )->fetchAll();
        json_response(['ok' => true, 'offices' => $rows]);
    }

    require_role('admin');

    if ($method === 'DELETE') {
        $id = require_query_id();
        $stmt = db()->prepare('DELETE FROM offices WHERE id = :id');
        $stmt->execute([':id' => $id]);
        if ($stmt->rowCount() === 0) {
            json_error('Office not found.', 404);
        }
        json_response(['ok' => true, 'message' => 'Office deleted.']);
    }

    $in = read_json();
    $errors = [];
    $name        = v_string($in, 'name', 'Office name', 2, 100, $errors);
    $description = v_string($in, 'description', 'Description', 1, 255, $errors, false);
    fail_if_errors($errors);

    if ($method === 'POST') {
        $stmt = db()->prepare('INSERT INTO offices (name, description) VALUES (:name, :description)');
        $stmt->execute([':name' => $name, ':description' => $description]);
        json_response(['ok' => true, 'id' => (int) db()->lastInsertId(), 'message' => 'Office added.'], 201);
    }

    $id = require_query_id();
    $check = db()->prepare('SELECT id FROM offices WHERE id = :id');
    $check->execute([':id' => $id]);
    if (!$check->fetch()) {
        json_error('Office not found.', 404);
    }
    $stmt = db()->prepare('UPDATE offices SET name = :name, description = :description WHERE id = :id');
    $stmt->execute([':name' => $name, ':description' => $description, ':id' => $id]);
    json_response(['ok' => true, 'message' => 'Office updated.']);
} catch (PDOException $e) {
    $code = $e->errorInfo[1] ?? null;
    if ($code === 1062) {
        json_error('An office with that name already exists.', 409, ['fields' => ['name' => 'Name already used.']]);
    }
    if ($code === 1451) {
        json_error('This office still has requirements or staff. Remove or reassign them first.', 409);
    }
    server_error($e);
} catch (Throwable $e) {
    server_error($e);
}
