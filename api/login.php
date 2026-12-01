<?php
require_once __DIR__ . '/../includes/auth.php';

require_method('POST');
$in = read_json();

$errors = [];
$email = v_email($in, 'email', $errors);
$password = isset($in['password']) && is_string($in['password']) ? $in['password'] : '';
if ($password === '') {
    $errors['password'] = 'Password is required.';
}
fail_if_errors($errors);

try {
    $stmt = db()->prepare(
        'SELECT id, full_name, email, password_hash, role, student_no, office_id
         FROM users WHERE email = :email LIMIT 1'
    );
    $stmt->execute([':email' => $email]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($password, $row['password_hash'])) {
        json_error('Invalid email or password.', 401);
    }

    session_regenerate_id(true);
    $_SESSION['user'] = [
        'id'         => (int) $row['id'],
        'full_name'  => $row['full_name'],
        'email'      => $row['email'],
        'role'       => $row['role'],
        'student_no' => $row['student_no'],
        'office_id'  => $row['office_id'] !== null ? (int) $row['office_id'] : null,
    ];

    json_response(['ok' => true, 'user' => $_SESSION['user']]);
} catch (Throwable $e) {
    server_error($e);
}
