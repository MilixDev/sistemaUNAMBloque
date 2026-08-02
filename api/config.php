<?php
/**
 * config.php — Base de datos SQLite (archivo en el servidor)
 * No requiere MySQL ni ninguna configuración.
 * El archivo .sqlite se crea automáticamente la primera vez.
 * ControlBloque · UNAM
 */

// Ruta al archivo de base de datos
// Está en database/ (fuera del flujo normal, protegida por .htaccess)
$dbPath = __DIR__ . '/../database/controlbloque.sqlite';

// Crear el directorio si no existe
$dbDir = dirname($dbPath);
if (!is_dir($dbDir)) {
    mkdir($dbDir, 0755, true);
}

try {
    $pdo = new PDO('sqlite:' . $dbPath, null, null, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    // WAL mode: mejor rendimiento con múltiples lecturas simultáneas
    $pdo->exec('PRAGMA journal_mode = WAL');
    $pdo->exec('PRAGMA synchronous  = NORMAL');
    $pdo->exec('PRAGMA foreign_keys = ON');

    // ── Crear tablas si no existen ──────────────────────────────────────
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS cursos (
            id        TEXT NOT NULL PRIMARY KEY,
            nombre    TEXT NOT NULL,
            activo    INTEGER NOT NULL DEFAULT 1,
            createdAt TEXT DEFAULT (datetime('now','localtime')),
            updatedAt TEXT DEFAULT (datetime('now','localtime'))
        )
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS registros (
            id               TEXT NOT NULL PRIMARY KEY,
            cursoId          TEXT NOT NULL,
            cursoNombre      TEXT,
            nombres          TEXT,
            apellidos        TEXT,
            nombreCompleto   TEXT,
            tutorNombre      TEXT,
            edad             INTEGER,
            sexo             TEXT,
            numeroEmergencia TEXT,
            documentacion    TEXT DEFAULT 'no',
            foto             TEXT,
            estado           TEXT DEFAULT 'pendiente',
            fechaRegistro    TEXT,
            fechaEntrada     TEXT,
            fechaEntrega     TEXT,
            createdAt        TEXT DEFAULT (datetime('now','localtime')),
            updatedAt        TEXT DEFAULT (datetime('now','localtime'))
        )
    ");

    // Índices para búsquedas rápidas
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_reg_curso   ON registros(cursoId)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_reg_nombre  ON registros(nombreCompleto)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_reg_updated ON registros(updatedAt)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_cur_updated ON cursos(updatedAt)');

    // ── Insertar cursos predeterminados (solo si la tabla está vacía) ────
    $empty = (int)$pdo->query('SELECT COUNT(*) FROM cursos')->fetchColumn() === 0;
    if ($empty) {
        $ins = $pdo->prepare('INSERT OR IGNORE INTO cursos (id, nombre) VALUES (?, ?)');
        foreach ([
            ['curso-marketing',   'Marketing para niños'],
            ['curso-mecatronica', 'Mecatrónica básica para la sustentación'],
            ['curso-3d',          'Modelado 3D para videojuegos'],
            ['curso-ia',          'Entrena tu primer IA con imágenes'],
            ['curso-allende',     '¿Qué hay más allá?'],
            ['curso-binaria',     'Misión Binaria'],
            ['curso-python',      'Python'],
        ] as $c) { $ins->execute($c); }
    }

} catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json');
    die(json_encode(['error' => 'Error al inicializar la base de datos: ' . $e->getMessage()]));
}
