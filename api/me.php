<?php
require_once __DIR__ . '/../includes/auth.php';

require_method('GET');
json_response(['ok' => true, 'user' => require_login()]);
