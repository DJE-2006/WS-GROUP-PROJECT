<?php
require_once __DIR__ . '/../includes/auth.php';

$method = require_method('GET', 'POST', 'PUT', 'DELETE');
$user = require_login();
$role = $user['role'];

const REQUEST_LIST_SQL = 'SELECT c.id, c.status, c.remarks, c.submitted_at, c.reviewed_at,
                                 s.id AS student_id, s.full_name AS student_name, s.student_no,
                                 r.id AS requirement_id, r.title AS requirement_title,
                                 o.id AS office_id, o.name AS office_name,
                                 rv.full_name AS reviewed_by_name
                          FROM clearances c
                          JOIN users s ON s.id = c.student_id
                          JOIN requirements r ON r.id = c.requirement_id
                          JOIN offices o ON o.id = r.office_id
                          LEFT JOIN users rv ON rv.id = c.reviewed_by
                          WHERE 1 = 1';

function status_filter(): ?string
{
    $s = $_GET['status'] ?? '';
    return in_array($s, ['pending', 'approved', 'rejected'], true) ? $s : null;
}

function list_requests(?int $officeId): array
{
    $sql = REQUEST_LIST_SQL;
    $params = [];
    if ($officeId !== null) {
        $sql .= ' AND r.office_id = :office_id';
        $params[':office_id'] = $officeId;
    }
    $status = status_filter();
    if ($status !== null) {
        $sql .= ' AND c.status = :status';
        $params[':status'] = $status;
    }
    $sql .= ' ORDER BY FIELD(c.status, \'pending\', \'rejected\', \'approved\'), c.submitted_at DESC';
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

try {

    if ($role === 'student') {
        $sid = $user['id'];

        if ($method === 'GET') {
            $stmt = db()->prepare(
                'SELECT r.id AS requirement_id, r.title, r.description, o.name AS office_name,
                        c.id AS clearance_id, c.status, c.remarks, c.submitted_at, c.reviewed_at
                 FROM requirements r
                 JOIN offices o ON o.id = r.office_id
                 LEFT JOIN clearances c ON c.requirement_id = r.id AND c.student_id = :sid
                 WHERE r.is_active = 1
                 ORDER BY o.name, r.title'
            );
            $stmt->execute([':sid' => $sid]);
            $rows = $stmt->fetchAll();

            $summary = ['total' => count($rows), 'approved' => 0, 'pending' => 0, 'rejected' => 0, 'not_submitted' => 0];
            foreach ($rows as $r) {
                if ($r['status'] === null) {
                    $summary['not_submitted']++;
                } else {
                    $summary[$r['status']]++;
                }
            }
            $summary['cleared'] = $summary['total'] > 0 && $summary['approved'] === $summary['total'];
            json_response(['ok' => true, 'requirements' => $rows, 'summary' => $summary]);
        }

        if ($method === 'POST') {
            $in = read_json();
            $errors = [];
            $reqId = v_int($in, 'requirement_id', 'Requirement', $errors);
            fail_if_errors($errors);

            $req = db()->prepare('SELECT id, is_active FROM requirements WHERE id = :id');
            $req->execute([':id' => $reqId]);
            $requirement = $req->fetch();
            if (!$requirement) {
                json_error('Requirement not found.', 404);
            }
            if ((int) $requirement['is_active'] !== 1) {
                json_error('This requirement is no longer active.', 422);
            }

            $existing = db()->prepare('SELECT id, status FROM clearances WHERE student_id = :sid AND requirement_id = :rid');
            $existing->execute([':sid' => $sid, ':rid' => $reqId]);
            $row = $existing->fetch();

            if ($row && $row['status'] !== 'rejected') {
                json_error('You already submitted this requirement.', 409);
            }
            if ($row) {
                $stmt = db()->prepare(
                    "UPDATE clearances
                     SET status = 'pending', remarks = NULL, reviewed_by = NULL, reviewed_at = NULL, submitted_at = NOW()
                     WHERE id = :id"
                );
                $stmt->execute([':id' => $row['id']]);
                json_response(['ok' => true, 'id' => $row['id'], 'message' => 'Requirement resubmitted.']);
            }
            $stmt = db()->prepare('INSERT INTO clearances (student_id, requirement_id) VALUES (:sid, :rid)');
            $stmt->execute([':sid' => $sid, ':rid' => $reqId]);
            json_response(['ok' => true, 'id' => (int) db()->lastInsertId(), 'message' => 'Requirement submitted.'], 201);
        }

        if ($method === 'DELETE') {
            $id = require_query_id();
            $stmt = db()->prepare("DELETE FROM clearances WHERE id = :id AND student_id = :sid AND status = 'pending'");
            $stmt->execute([':id' => $id, ':sid' => $sid]);
            if ($stmt->rowCount() === 0) {
                json_error('No pending submission found to cancel.', 404);
            }
            json_response(['ok' => true, 'message' => 'Submission cancelled.']);
        }

        json_error('You do not have permission to do that.', 403);
    }

    if ($role === 'staff' && $user['office_id'] === null) {
        json_error('Your account is not assigned to an office yet. Ask an admin.', 403);
    }
    $scopeOffice = $role === 'staff' ? (int) $user['office_id'] : null;

    if ($method === 'GET') {
        if ($role === 'staff') {
            json_response(['ok' => true, 'clearances' => list_requests($scopeOffice)]);
        }

        $db = db();
        $stats = $db->query(
            "SELECT
                (SELECT COUNT(*) FROM users WHERE role = 'student') AS students,
                (SELECT COUNT(*) FROM clearances WHERE status = 'pending') AS pending,
                (SELECT COUNT(*) FROM clearances WHERE status = 'approved') AS approved,
                (SELECT COUNT(*) FROM clearances WHERE status = 'rejected') AS rejected,
                (SELECT COUNT(*) FROM offices) AS offices,
                (SELECT COUNT(*) FROM requirements WHERE is_active = 1) AS requirements"
        )->fetch();
        $stats = array_map('intval', $stats);

        $progress = $db->query(
            "SELECT u.id, u.full_name, u.student_no,
                    COUNT(CASE WHEN c.status = 'approved' AND r.is_active = 1 THEN 1 END) AS approved,
                    COUNT(CASE WHEN c.status = 'pending' AND r.is_active = 1 THEN 1 END) AS pending,
                    COUNT(CASE WHEN c.status = 'rejected' AND r.is_active = 1 THEN 1 END) AS rejected
             FROM users u
             LEFT JOIN clearances c ON c.student_id = u.id
             LEFT JOIN requirements r ON r.id = c.requirement_id
             WHERE u.role = 'student'
             GROUP BY u.id, u.full_name, u.student_no
             ORDER BY u.full_name"
        )->fetchAll();

        $total = $stats['requirements'];
        $cleared = 0;
        for ($i = 0; $i < count($progress); $i++) {
            $progress[$i]['approved'] = (int) $progress[$i]['approved'];
            $progress[$i]['pending'] = (int) $progress[$i]['pending'];
            $progress[$i]['rejected'] = (int) $progress[$i]['rejected'];
            $progress[$i]['total'] = $total;
            $progress[$i]['cleared'] = $total > 0 && $progress[$i]['approved'] === $total;
            if ($progress[$i]['cleared']) {
                $cleared++;
            }
        }
        $stats['cleared_students'] = $cleared;

        json_response(['ok' => true, 'stats' => $stats, 'progress' => $progress, 'clearances' => list_requests(null)]);
    }

    if ($method === 'PUT') {
        $id = require_query_id();
        $in = read_json();
        $errors = [];
        $status = v_enum($in, 'status', 'Status', ['approved', 'rejected'], $errors);
        $remarks = v_string($in, 'remarks', 'Remarks', 1, 500, $errors, false);
        if ($status === 'rejected' && $remarks === null && !isset($errors['remarks'])) {
            $errors['remarks'] = 'Please tell the student why it was rejected.';
        }
        fail_if_errors($errors);

        $check = db()->prepare(
            'SELECT c.id, r.office_id FROM clearances c JOIN requirements r ON r.id = c.requirement_id WHERE c.id = :id'
        );
        $check->execute([':id' => $id]);
        $row = $check->fetch();
        if (!$row) {
            json_error('Request not found.', 404);
        }
        if ($scopeOffice !== null && (int) $row['office_id'] !== $scopeOffice) {
            json_error('This request belongs to another office.', 403);
        }

        $stmt = db()->prepare(
            'UPDATE clearances
             SET status = :status, remarks = :remarks, reviewed_by = :reviewer, reviewed_at = NOW()
             WHERE id = :id'
        );
        $stmt->execute([':status' => $status, ':remarks' => $remarks, ':reviewer' => $user['id'], ':id' => $id]);
        json_response(['ok' => true, 'message' => $status === 'approved' ? 'Request approved.' : 'Request rejected.']);
    }

    json_error('You do not have permission to do that.', 403);
} catch (PDOException $e) {
    if (($e->errorInfo[1] ?? null) === 1062) {
        json_error('You already submitted this requirement.', 409);
    }
    server_error($e);
} catch (Throwable $e) {
    server_error($e);
}
