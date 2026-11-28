<?php
declare(strict_types=1);

// Keep the hosting mailbox as sender. The visitor's address is used only for replies.
const CAFE_MAILBOX = 'info@cafe-kunsthalle.de';

function respond(int $status, array $result): void
{
    http_response_code($status);
    echo json_encode($result, JSON_UNESCAPED_UNICODE);
    exit;
}

function rejectInput(string $message): void
{
    respond(422, ['message' => $message]);
}

function field(array $data, string $key, int $maxLength, bool $multiline = false): string
{
    $value = $data[$key] ?? '';
    if (!is_string($value)) {
        rejectInput('Bitte überprüfen Sie Ihre Eingaben.');
    }
    $value = trim($value);
    $pattern = $multiline ? '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/' : '/[\x00-\x1F\x7F]/';
    if (preg_match($pattern, $value) || preg_match_all('/./us', $value) > $maxLength) {
        rejectInput('Eine Angabe ist zu lang oder enthält ungültige Zeichen.');
    }
    return $value;
}

function serviceUnavailable(): void
{
    respond(503, ['message' => 'Der Direktversand ist gerade nicht verfügbar. Bitte nutzen Sie den E-Mail-Entwurf oder rufen Sie im Café an.']);
}

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if (!function_exists('mail')) {
    serviceUnavailable();
}
header('X-Kunsthalle-Form: 1');
if ($method === 'HEAD') {
    exit;
}
if ($method !== 'POST') {
    header('Allow: HEAD, POST');
    respond(405, ['message' => 'Bitte nutzen Sie das Anfrageformular.']);
}
if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
    respond(415, ['message' => 'Unbekanntes Nachrichtenformat.']);
}
if (isset($_SERVER['HTTP_ORIGIN'])) {
    $originHost = parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST);
    $originPort = parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_PORT);
    $originAuthority = strtolower((string) $originHost . ($originPort ? ':' . $originPort : ''));
    if ($originAuthority === '' || $originAuthority !== strtolower($_SERVER['HTTP_HOST'] ?? '')) {
        respond(403, ['message' => 'Bitte nutzen Sie das Anfrageformular des Cafés.']);
    }
}
$body = file_get_contents('php://input', false, null, 0, 16385);
if ($body === false || strlen($body) > 16384) {
    respond(413, ['message' => 'Die Nachricht ist zu lang. Bitte kürzen Sie den Text.']);
}
$data = json_decode($body, true);
if (!is_array($data)) {
    respond(400, ['message' => 'Die Nachricht konnte nicht gelesen werden.']);
}
$subjects = [
    'tisch' => 'Tischreservierung',
    'feier' => 'Veranstaltungsanfrage',
    'bankett' => 'Anfrage zur Bankettmappe',
    'gutschein' => 'Gutscheinanfrage',
];
$type = field($data, 'type', 20);
$id = field($data, 'requestId', 32);
if (!isset($subjects[$type]) || !preg_match('/^[a-f0-9]{32}$/D', $id)) {
    rejectInput('Bitte öffnen Sie das Formular erneut.');
}
$name = field($data, 'name', 120);
$email = field($data, 'email', 254);
$phone = field($data, 'phone', 45);
$message = field($data, 'message', 1800, true);
if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    rejectInput('Bitte geben Sie Ihren Namen und eine gültige E-Mail-Adresse an.');
}

$lines = [$subjects[$type], '', 'Name: ' . $name, 'E-Mail: ' . $email];
if ($phone !== '') {
    $lines[] = 'Telefon: ' . $phone;
}
if ($type === 'feier') {
    $occasions = [
        'hochzeit' => 'Hochzeit', 'geburtstag' => 'Geburtstag', 'jubilaeum' => 'Jubiläum',
        'firmenfeier' => 'Firmenfeier', 'fruehstueck' => 'Frühstück', 'kongress' => 'Kongress',
        'empfang' => 'Empfang', 'lesung' => 'Lesung',
        'musik' => 'Musik & Tanz', 'anderes' => 'Anderer Anlass',
    ];
    $occasion = field($data, 'occasion', 20);
    // Allow requests from cached versions of the form which have no occasion field.
    if ($occasion !== '') {
        if (!isset($occasions[$occasion])) {
            rejectInput('Bitte wählen Sie einen Anlass aus der Liste.');
        }
        $lines[] = 'Anlass: ' . $occasions[$occasion];
    }
}
if ($type === 'tisch' || $type === 'feier') {
    $date = field($data, 'date', 10);
    $guests = field($data, 'guests', 4);
    $now = new DateTimeImmutable('now', new DateTimeZone('Europe/Berlin'));
    $when = DateTimeImmutable::createFromFormat('!Y-m-d', $date, $now->getTimezone());
    if ($type === 'tisch' || $date !== '') {
        if (!$when || $when->format('Y-m-d') !== $date || $date < $now->format('Y-m-d')) {
            rejectInput('Bitte wählen Sie ein gültiges zukünftiges Datum oder den heutigen Tag.');
        }
        $lines[] = 'Wunschdatum: ' . $when->format('d.m.Y');
    }
    $time = field($data, 'time', 5);
    $timeHasPassed = $date === $now->format('Y-m-d') && $time <= $now->format('H:i');
    if ($type === 'tisch') {
        if ($when->format('N') === '1') {
            rejectInput('Montags ist das Café geschlossen. Bitte wählen Sie Dienstag bis Sonntag.');
        }
        if (!preg_match('/^1[0-7]:(00|30)$/D', $time) || $timeHasPassed) {
            rejectInput('Bitte wählen Sie eine noch bevorstehende Uhrzeit zwischen 10 und 17.30 Uhr.');
        }
    } elseif ($time !== '' && (!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D', $time) || $timeHasPassed)) {
        rejectInput('Bitte geben Sie eine gültige Uhrzeit für Ihre Veranstaltung ein.');
    }
    if ($time !== '') {
        $lines[] = 'Uhrzeit: ' . $time . ' Uhr';
    }
    if ($type === 'tisch' || $guests !== '') {
        if (!preg_match('/^[1-9]\d{0,3}$/D', $guests)) {
            rejectInput('Bitte geben Sie eine gültige Personenzahl ein.');
        }
        $lines[] = ($type === 'feier' ? 'Gästezahl (ca.): ' : 'Personenzahl: ') . $guests;
    }
}
if ($type === 'gutschein') {
    $value = field($data, 'value', 5);
    if ($value !== '') {
        if (!preg_match('/^[1-9]\d{0,4}$/D', $value)) {
            rejectInput('Bitte geben Sie den gewünschten Wert in vollen Euro ein.');
        }
        $lines[] = 'Gewünschter Gutscheinwert: ' . $value . ' €';
    }
}
if ($message !== '') {
    $lines[] = '';
    $lines[] = $message;
}

// A locked, non-public temporary file handles repeated submissions across PHP processes.
// It contains only keyed hashes and timestamps. Expired records are pruned on use.
$directory = sys_get_temp_dir() . '/kunsthalle-' . substr(hash('sha256', __FILE__), 0, 20);
if ((!is_dir($directory) && !@mkdir($directory, 0700) && !is_dir($directory)) || is_link($directory)) {
    serviceUnavailable();
}
umask(0077);
$file = @fopen($directory . '/requests.json', 'c+');
if (!$file || !flock($file, LOCK_EX)) {
    serviceUnavailable();
}
$stored = stream_get_contents($file);
$state = $stored === '' ? ['key' => bin2hex(random_bytes(32)), 'sent' => [], 'visitors' => []] : json_decode($stored, true);
if (!is_array($state) || !isset($state['key'], $state['sent'], $state['visitors'])) {
    serviceUnavailable();
}
$timestamp = time();
$state['sent'] = array_filter($state['sent'], static function ($entry) use ($timestamp): bool { return $entry > $timestamp - 86400; });
foreach ($state['visitors'] as $visitor => $visits) {
    $recent = array_values(array_filter($visits, static function ($entry) use ($timestamp): bool { return $entry > $timestamp - 3600; }));
    if ($recent) {
        $state['visitors'][$visitor] = $recent;
    } else {
        unset($state['visitors'][$visitor]);
    }
}
$text = implode("\n", $lines);
$receipt = hash_hmac('sha256', $id . "\0" . $text, $state['key']);
if (isset($state['sent'][$receipt])) {
    respond(200, ['accepted' => true]);
}
$visitor = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? 'unknown', $state['key']);
if (count($state['visitors'][$visitor] ?? []) >= 6) {
    respond(429, ['message' => 'Von diesem Anschluss wurden bereits mehrere Anfragen gestellt. Bitte kontaktieren Sie uns direkt oder versuchen Sie es später erneut.']);
}

$headers = [
    'From' => 'Cafe Kunsthalle <' . CAFE_MAILBOX . '>',
    'Reply-To' => $email,
    'MIME-Version' => '1.0',
    'Content-Type' => 'text/plain; charset=UTF-8',
    'Content-Transfer-Encoding' => 'quoted-printable',
];
$wireText = preg_replace('/\r\n|\r|\n/', "\r\n", $text);
if (!@mail(CAFE_MAILBOX, $subjects[$type] . ' - Cafe Kunsthalle', quoted_printable_encode($wireText), $headers)) {
    serviceUnavailable();
}
$state['sent'][$receipt] = $timestamp;
$state['visitors'][$visitor][] = $timestamp;
rewind($file);
if (!ftruncate($file, 0) || fwrite($file, json_encode($state)) === false || !fflush($file)) {
    // The mail handoff already succeeded; do not invite the guest to resubmit.
    error_log('Cafe Kunsthalle: receipt cache unavailable after mail handoff.');
}
fclose($file);
respond(200, ['accepted' => true]);
