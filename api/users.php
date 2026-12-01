<?php
require_once __DIR__ . '/../includes/auth.php';

$method = require_method('GET', 'POST', 'PUT', 'DELETE');
$me = require_role('admin');

function read_user_input(array $in, bool $passwordRequired): array
{
    $errors = [];
    $data = [
        'full_name'  => v_string($in, 'full_name', 'Full name', 2, 100, $errors),
        'email'      => v_email($in, 'email', $errors),
        'role'       => v_enum($in, 'role', 'Role', ['student', 'staff', 'admin'], $errors),
        'student_no' => null,
        'office_id'  => null,
        'password'   => null,
    ];
    if ($data['role'] === 'student') {
        $data['student_no'] = v_student_no($in, 'student_no', $errors);
    }
    if ($data['role'] === 'staff') {
        $data['office_id'] = v_int($in, 'office_id', 'Office', $errors);
    }
    $hasPassword = isset($in['password']) && $in['password'] !== '';
    if ($passwordRequired || $hasPassword) {
        $data['password'] = v_password($in, 'password', $errors);
    }
    fail_if_errors($errors);
    return $data;
}

try {
    if ($method === 'GET') {
        $sql = 'SELECT u.id, u.full_name, u.email, u.role, u.student_no, u.office_id,
                       o.name AS office_name, u.created_at
                FROM users u
                LEFT JOIN offices o ON o.id = u.office_id';
        $params = [];
        $role = $_GET['role'] ?? '';
        if (in_array($role, ['student', 'staff', 'admin'], true)) {
            $sql .= ' WHERE u.role = :role';
            $params[':role'] = $role;
        }
        $sql .= ' ORDER BY FIELD(u.role, \'admin\', \'staff\', \'student\'), u.full_name';
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        json_response(['ok' => true, 'users' => $stmt->fetchAll()]);
    }

    if ($method === 'DELETE') {
        $id = require_query_id();
        if ($id === $me['id']) {
            json_error('You cannot delete your own account.', 422);
        }
        $stmt = db()->prepare('DELETE FROM users WHERE id = :id');
        $stmt->execute([':id' => $id]);
        if ($stmt->rowCount() === 0) {
            json_error('User not found.', 404);
        }
        json_response(['ok' => true, 'message' => 'User deleted.']);
    }

    $in = read_json();

    if ($method === 'POST') {
        $d = read_user_input($in, true);
        $stmt = db()->prepare(
            'INSERT INTO users (full_name, email, password_hash, role, student_no, office_id)
             VALUES (:full_name, :email, :hash, :role, :student_no, :office_id)'
        );
        $stmt->execute([
            ':full_name'  => $d['full_name'],
            ':email'      => $d['email'],
            ':hash'       => password_hash($d['password'], PASSWORD_DEFAULT),
            ':role'       => $d['role'],
            ':student_no' => $d['student_no'],
            ':office_id'  => $d['office_id'],
        ]);
        json_response(['ok' => true, 'id' => (int) db()->lastInsertId(), 'message' => 'User created.'], 201);
    }

    $id = require_query_id();
    $d = read_user_input($in, false);
    if ($id === $me['id'] && $d['role'] !== 'admin') {
        json_error('You cannot remove your own admin role.', 422, ['fields' => ['role' => 'Keep this as admin.']]);
    }
    $check = db()->prepare('SELECT id FROM users WHERE id = :id');
    $check->execute([':id' => $id]);
    if (!$check->fetch()) {
        json_error('User not found.', 404);
    }

    $sql = 'UPDATE users SET full_name = :full_name, email = :email, role = :role,
                             student_no = :student_no, office_id = :office_id';
    $params = [
        ':full_name'  => $d['full_name'],
        ':email'      => $d['email'],
        ':role'       => $d['role'],
        ':student_no' => $d['student_no'],
        ':office_id'  => $d['office_id'],
        ':id'         => $id,
    ];
    if ($d['password'] !== null) {
        $sql .= ', password_hash = :hash';
        $params[':hash'] = password_hash($d['password'], PASSWORD_DEFAULT);
    }
    $stmt = db()->prepare($sql . ' WHERE id = :id');
    $stmt->execute($params);

    if ($id === $me['id']) {
        $_SESSION['user']['full_name'] = $d['full_name'];
        $_SESSION['user']['email'] = $d['email'];
    }
    json_response(['ok' => true, 'message' => 'User updated.']);
} catch (PDOException $e) {
    $code = $e->errorInfo[1] ?? null;
    if ($code === 1062) {
        json_error('That email or student number is already in use.', 409);
    }
    if ($code === 1452) {
        json_error('Please fix the highlighted fields.', 422, ['fields' => ['office_id' => 'That office does not exist.']]);
    }
    if ($code === 1451) {
        json_error('This user has clearance records, so the account cannot be deleted.', 409);
    }
    server_error($e);
} catch (Throwable $e) {
    server_error($e);
}
