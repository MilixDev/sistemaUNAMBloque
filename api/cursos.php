<?php
/**
 * cursos.php — API REST para cursos (SQLite)
 * ControlBloque · UNAM
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

require __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'];
$id     = $_GET['id'] ?? null;

function castCurso(array $row): array {
    $row['activo'] = (bool)$row['activo'];
    return $row;
}

function input(): array {
    return json_decode(file_get_contents('php://input'), true) ?? [];
}

try {
    switch ($method) {

        case 'GET':
            if ($id) {
                $s = $pdo->prepare('SELECT * FROM cursos WHERE id = ?');
                $s->execute([$id]);
                echo json_encode(($r = $s->fetch()) ? castCurso($r) : null);
            } else {
                $s = $pdo->query('SELECT * FROM cursos ORDER BY nombre ASC');
                echo json_encode(array_map('castCurso', $s->fetchAll()));
            }
            break;

        case 'POST':
            $d = input();
            $pdo->prepare('INSERT OR IGNORE INTO cursos (id, nombre, activo) VALUES (?, ?, ?)')
                ->execute([$d['id'], $d['nombre'], isset($d['activo']) ? ($d['activo'] ? 1 : 0) : 1]);
            echo json_encode(['ok' => true, 'id' => $d['id']]);
            break;

        case 'PUT':
            $d        = input();
            $targetId = $id ?? $d['id'];
            $pdo->prepare('UPDATE cursos SET nombre=?, activo=?, updatedAt=? WHERE id=?')
                ->execute([
                    $d['nombre'],
                    isset($d['activo']) ? ($d['activo'] ? 1 : 0) : 1,
                    date('Y-m-d H:i:s'),
                    $targetId,
                ]);
            echo json_encode(['ok' => true]);
            break;

        case 'DELETE':
            $s = $pdo->prepare('DELETE FROM cursos WHERE id = ?');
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
