<?php
require_once __DIR__ . '/../includes/auth.php';

$method = require_method('GET', 'POST', 'PUT', 'DELETE');

try {
    if ($method === 'GET') {
        $user = require_login();
        $sql = 'SELECT r.id, r.office_id, o.name AS office_name, r.title, r.description,
                       r.is_active, r.created_at
                FROM requirements r
                JOIN offices o ON o.id = r.office_id
                WHERE 1 = 1';
        $params = [];
        if ($user['role'] === 'student') {
            $sql .= ' AND r.is_active = 1';
        }
        $officeId = filter_var($_GET['office_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if (is_int($officeId)) {
            $sql .= ' AND r.office_id = :office_id';
            $params[':office_id'] = $officeId;
        }
        $sql .= ' ORDER BY o.name, r.title';

        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        $rows = array_map(static function (array $r): array {
            $r['is_active'] = (bool) $r['is_active'];
            return $r;
        }, $stmt->fetchAll());
        json_response(['ok' => true, 'requirements' => $rows]);
    }

    require_role('admin');

    if ($method === 'DELETE') {
        $id = require_query_id();
        $stmt = db()->prepare('DELETE FROM requirements WHERE id = :id');
        $stmt->execute([':id' => $id]);
        if ($stmt->rowCount() === 0) {
            json_error('Requirement not found.', 404);
        }
        json_response(['ok' => true, 'message' => 'Requirement deleted.']);
    }

    $in = read_json();
    $errors = [];
    $officeId    = v_int($in, 'office_id', 'Office', $errors);
    $title       = v_string($in, 'title', 'Title', 3, 150, $errors);
    $description = v_string($in, 'description', 'Description', 1, 500, $errors, false);
    $isActive    = v_bool($in, 'is_active', true);
    fail_if_errors($errors);

    $params = [
        ':office_id'   => $officeId,
        ':title'       => $title,
        ':description' => $description,
        ':is_active'   => $isActive ? 1 : 0,
    ];

    if ($method === 'POST') {
        $stmt = db()->prepare(
            'INSERT INTO requirements (office_id, title, description, is_active)
             VALUES (:office_id, :title, :description, :is_active)'
        );
        $stmt->execute($params);
        json_response(['ok' => true, 'id' => (int) db()->lastInsertId(), 'message' => 'Requirement added.'], 201);
    }

    $id = require_query_id();
    $check = db()->prepare('SELECT id FROM requirements WHERE id = :id');
    $check->execute([':id' => $id]);
    if (!$check->fetch()) {
        json_error('Requirement not found.', 404);
    }
    $params[':id'] = $id;
    $stmt = db()->prepare(
        'UPDATE requirements
         SET office_id = :office_id, title = :title, description = :description, is_active = :is_active
         WHERE id = :id'
    );
    $stmt->execute($params);
    json_response(['ok' => true, 'message' => 'Requirement updated.']);
} catch (PDOException $e) {
    $code = $e->errorInfo[1] ?? null;
    if ($code === 1452) {
        json_error('Please fix the highlighted fields.', 422, ['fields' => ['office_id' => 'That office does not exist.']]);
    }
    if ($code === 1451) {
        json_error('Students already submitted this requirement. Deactivate it instead of deleting.', 409);
    }
    server_error($e);
} catch (Throwable $e) {
    server_error($e);
}
