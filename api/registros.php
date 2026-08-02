<?php
/**
 * registros.php — API REST para registros de niños (SQLite)
 * ControlBloque · UNAM
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

require __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$id     = $_GET['id']     ?? null;
$buscar = $_GET['buscar'] ?? null;

function castRow(array $row): array {
    if (isset($row['edad']))   $row['edad']   = (int)$row['edad'];
    if (isset($row['activo'])) $row['activo'] = (bool)$row['activo'];
    return $row;
}

function input(): array {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}

try {
    switch ($method) {

        // ── GET ─────────────────────────────────────────────────────────
        case 'GET':
            if ($id) {
                $s = $pdo->prepare('SELECT * FROM registros WHERE id = ?');
                $s->execute([$id]);
                echo json_encode(($r = $s->fetch()) ? castRow($r) : null);

            } elseif ($buscar !== null) {
                // Deduplicar por nombreCompleto: si el niño estuvo en varios cursos,
                // solo aparece una vez (tomamos el registro más reciente).
                $s = $pdo->prepare('
                    SELECT * FROM registros
                    WHERE id IN (
                        SELECT id FROM registros
                        WHERE nombreCompleto LIKE ?
                        GROUP BY nombreCompleto
                        HAVING id = MAX(id)
                    )
                    ORDER BY nombreCompleto
                ');
                $s->execute(['%' . $buscar . '%']);
                echo json_encode(array_map('castRow', $s->fetchAll()));

            } else {
                $s = $pdo->query('SELECT * FROM registros ORDER BY fechaRegistro DESC');
                echo json_encode(array_map('castRow', $s->fetchAll()));
            }
            break;

        // ── POST ─────────────────────────────────────────────────────────
        case 'POST':
            $d = input();
            $pdo->prepare('
                INSERT INTO registros
                    (id,cursoId,cursoNombre,nombres,apellidos,nombreCompleto,
                     tutorNombre,edad,sexo,numeroEmergencia,documentacion,
                     foto,estado,fechaRegistro,fechaEntrada,fechaEntrega)
                VALUES
                    (:id,:cursoId,:cursoNombre,:nombres,:apellidos,:nombreCompleto,
                     :tutorNombre,:edad,:sexo,:numeroEmergencia,:documentacion,
                     :foto,:estado,:fechaRegistro,:fechaEntrada,:fechaEntrega)
            ')->execute([
                ':id'               => $d['id'],
                ':cursoId'          => $d['cursoId'],
                ':cursoNombre'      => $d['cursoNombre']      ?? null,
                ':nombres'          => $d['nombres']          ?? null,
                ':apellidos'        => $d['apellidos']        ?? null,
                ':nombreCompleto'   => $d['nombreCompleto']   ?? null,
                ':tutorNombre'      => $d['tutorNombre']      ?? null,
                ':edad'             => $d['edad']             ?? null,
                ':sexo'             => $d['sexo']             ?? null,
                ':numeroEmergencia' => $d['numeroEmergencia'] ?? null,
                ':documentacion'    => $d['documentacion']    ?? 'no',
                ':foto'             => $d['foto']             ?? null,
                ':estado'           => $d['estado']           ?? 'pendiente',
                ':fechaRegistro'    => $d['fechaRegistro']    ?? null,
                ':fechaEntrada'     => $d['fechaEntrada']     ?? null,
                ':fechaEntrega'     => $d['fechaEntrega']     ?? null,
            ]);
            echo json_encode(['ok' => true, 'id' => $d['id']]);
            break;

        // ── PUT ──────────────────────────────────────────────────────────
        case 'PUT':
            $d        = input();
            $targetId = $id ?? $d['id'];
            $pdo->prepare('
                UPDATE registros SET
                    cursoId=:cursoId, cursoNombre=:cursoNombre,
                    nombres=:nombres, apellidos=:apellidos, nombreCompleto=:nombreCompleto,
                    tutorNombre=:tutorNombre, edad=:edad, sexo=:sexo,
                    numeroEmergencia=:numeroEmergencia, documentacion=:documentacion,
                    foto=:foto, estado=:estado,
                    fechaRegistro=:fechaRegistro, fechaEntrada=:fechaEntrada,
                    fechaEntrega=:fechaEntrega,
                    updatedAt=:updatedAt
                WHERE id=:id
            ')->execute([
                ':id'               => $targetId,
                ':cursoId'          => $d['cursoId']          ?? null,
                ':cursoNombre'      => $d['cursoNombre']      ?? null,
                ':nombres'          => $d['nombres']          ?? null,
                ':apellidos'        => $d['apellidos']        ?? null,
                ':nombreCompleto'   => $d['nombreCompleto']   ?? null,
                ':tutorNombre'      => $d['tutorNombre']      ?? null,
                ':edad'             => $d['edad']             ?? null,
                ':sexo'             => $d['sexo']             ?? null,
                ':numeroEmergencia' => $d['numeroEmergencia'] ?? null,
                ':documentacion'    => $d['documentacion']    ?? 'no',
                ':foto'             => $d['foto']             ?? null,
                ':estado'           => $d['estado']           ?? 'pendiente',
                ':fechaRegistro'    => $d['fechaRegistro']    ?? null,
                ':fechaEntrada'     => $d['fechaEntrada']     ?? null,
                ':fechaEntrega'     => $d['fechaEntrega']     ?? null,
                ':updatedAt'        => date('Y-m-d H:i:s'),
            ]);
            echo json_encode(['ok' => true]);
            break;

        // ── DELETE ───────────────────────────────────────────────────────
        case 'DELETE':
            $s = $pdo->prepare('DELETE FROM registros WHERE id = ?');
            $s->execute([$id]);
            echo json_encode(['ok' => true, 'deleted' => $s->rowCount()]);
            break;

        default:
            http_response_code(405);
            echo json_encode(['error' => 'Método no permitido']);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
}
