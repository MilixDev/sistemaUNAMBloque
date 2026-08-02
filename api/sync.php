<?php
/**
 * sync.php — Timestamp de última modificación (compatible con SQLite)
 * ControlBloque · UNAM
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Pragma: no-cache');

require __DIR__ . '/config.php';

try {
    // SQLite y MySQL aceptan esta misma sintaxis de UNION
    $stmt = $pdo->query("
        SELECT MAX(updatedAt) AS lastUpdated FROM (
            SELECT updatedAt FROM registros
            UNION ALL
            SELECT updatedAt FROM cursos
        )
    ");
    $row = $stmt->fetch();
    echo json_encode(['ok' => true, 'lastUpdated' => $row['lastUpdated'] ?? null]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage(), 'lastUpdated' => null]);
}
