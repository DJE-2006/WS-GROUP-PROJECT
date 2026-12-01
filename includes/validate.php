<?php
function v_string(array $in, string $key, string $label, int $min, int $max, array &$errors, bool $required = true): ?string
{
    $value = isset($in[$key]) && is_scalar($in[$key]) ? trim((string) $in[$key]) : '';
    if ($value === '') {
        if ($required) {
            $errors[$key] = "$label is required.";
        }
        return null;
    }
    $len = mb_strlen($value);
    if ($len < $min || $len > $max) {
        $errors[$key] = "$label must be $min to $max characters.";
        return null;
    }
    return $value;
}

function v_email(array $in, string $key, array &$errors): ?string
{
    $value = v_string($in, $key, 'Email', 5, 150, $errors);
    if ($value === null) {
        return null;
    }
    if (filter_var($value, FILTER_VALIDATE_EMAIL) === false) {
        $errors[$key] = 'Email is not valid.';
        return null;
    }
    return strtolower($value);
}

function v_password(array $in, string $key, array &$errors): ?string
{
    $value = isset($in[$key]) && is_string($in[$key]) ? $in[$key] : '';
    if ($value === '') {
        $errors[$key] = 'Password is required.';
        return null;
    }
    if (strlen($value) < 8 || strlen($value) > 72) {
        $errors[$key] = 'Password must be 8 to 72 characters.';
        return null;
    }
    if (!preg_match('/[A-Za-z]/', $value) || !preg_match('/\d/', $value)) {
        $errors[$key] = 'Password must contain a letter and a number.';
        return null;
    }
    return $value;
}

function v_int(array $in, string $key, string $label, array &$errors, bool $required = true): ?int
{
    if (!isset($in[$key]) || $in[$key] === '' || $in[$key] === null) {
        if ($required) {
            $errors[$key] = "$label is required.";
        }
        return null;
    }
    $value = filter_var($in[$key], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($value === false) {
        $errors[$key] = "$label is not valid.";
        return null;
    }
    return $value;
}

function v_enum(array $in, string $key, string $label, array $allowed, array &$errors): ?string
{
    $value = isset($in[$key]) && is_string($in[$key]) ? $in[$key] : '';
    if (!in_array($value, $allowed, true)) {
        $errors[$key] = "$label must be one of: " . implode(', ', $allowed) . '.';
        return null;
    }
    return $value;
}

function v_student_no(array $in, string $key, array &$errors): ?string
{
    $value = v_string($in, $key, 'Student number', 1, 20, $errors);
    if ($value !== null && !preg_match('/^\d{4}-\d{5}$/', $value)) {
        $errors[$key] = 'Student number must look like 2024-00001.';
        return null;
    }
    return $value;
}

function v_bool(array $in, string $key, bool $default): bool
{
    if (!array_key_exists($key, $in)) {
        return $default;
    }
    return filter_var($in[$key], FILTER_VALIDATE_BOOLEAN);
}

function require_query_id(): int
{
    $id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if (!is_int($id)) {
        json_error('A valid id is required.', 400);
    }
    return $id;
}

function fail_if_errors(array $errors): void
{
    if ($errors) {
        json_error('Please fix the highlighted fields.', 422, ['fields' => $errors]);
    }
}
