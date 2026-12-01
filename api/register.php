<?php
require_once __DIR__ . '/../includes/auth.php';

require_method('POST');
$in = read_json();

$errors = [];
$fullName  = v_string($in, 'full_name', 'Full name', 2, 100, $errors);
$email     = v_email($in, 'email', $errors);
$password  = v_password($in, 'password', $errors);
$studentNo = v_student_no($in, 'student_no', $errors);
fail_if_errors($errors);

try {
    $stmt = db()->prepare(
        'INSERT INTO users (full_name, email, password_hash, role, student_no)
         VALUES (:full_name, :email, :hash, \'student\', :student_no)'
    );
    $stmt->execute([
        ':full_name'  => $fullName,
        ':email'      => $email,
        ':hash'       => password_hash($password, PASSWORD_DEFAULT),
        ':student_no' => $studentNo,
    ]);
    json_response(['ok' => true, 'message' => 'Account created. You can now log in.'], 201);
} catch (PDOException $e) {
    if (($e->errorInfo[1] ?? null) === 1062) {
        json_error('That email or student number is already registered.', 409);
    }
    server_error($e);
} catch (Throwable $e) {
    server_error($e);
}
