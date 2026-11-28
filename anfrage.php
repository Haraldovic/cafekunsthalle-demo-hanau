<?php
// Cached versions of the form can still call this route and offer their email fallback.
http_response_code(410);
header('Cache-Control: no-store');
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['message' => 'Bitte öffnen Sie den E-Mail-Entwurf und senden Sie Ihre Anfrage in Ihrem E-Mail-Programm.'], JSON_UNESCAPED_UNICODE);
