<?php
ini_set('display_errors', '1');
error_reporting(E_ALL);
header("Content-Type: application/json; charset=utf-8");
require "conexion.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "GET") {
    $sql = "SELECT id, name, date, DATE_FORMAT(time, '%H:%i') AS time, phone, notes, status
            FROM citas
            ORDER BY date ASC, time ASC";
    $res = $conexion->query($sql);

    if (!$res) {
        http_response_code(500);
        echo json_encode(["ok" => false, "error" => "Error al consultar citas"]);
        exit;
    }

    $rows = [];
    while ($r = $res->fetch_assoc()) {
        $rows[] = $r;
    }

    echo json_encode(["ok" => true, "data" => $rows]);
    exit;
}

$input = json_decode(file_get_contents("php://input"), true);
if (!is_array($input)) {
    $input = [];
}

if ($method === "POST") {
    $id     = trim($input["id"] ?? "");
    $name   = trim($input["name"] ?? "");
    $date   = trim($input["date"] ?? "");
    $time   = trim($input["time"] ?? "");
    $phone  = trim($input["phone"] ?? "");
    $notes  = trim($input["notes"] ?? "");
    $status = $input["status"] ?? "pendiente";

    if ($id === "" || $name === "" || $date === "" || $time === "") {
        http_response_code(400);
        echo json_encode(["ok" => false, "error" => "Faltan datos obligatorios"]);
        exit;
    }

    if (!in_array($status, ["pendiente", "notificado", "realizada"], true)) {
        $status = "pendiente";
    }

    $stmt = $conexion->prepare(
        "INSERT INTO citas (id, name, date, time, phone, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    $stmt->bind_param("sssssss", $id, $name, $date, $time, $phone, $notes, $status);

    if ($stmt->execute()) {
        echo json_encode(["ok" => true, "id" => $id]);
    } else {
        http_response_code(500);
        echo json_encode(["ok" => false, "error" => "No se pudo crear la cita"]);
    }
    exit;
}

if ($method === "PUT") {
    $id     = trim($input["id"] ?? "");
    $name   = trim($input["name"] ?? "");
    $date   = trim($input["date"] ?? "");
    $time   = trim($input["time"] ?? "");
    $phone  = trim($input["phone"] ?? "");
    $notes  = trim($input["notes"] ?? "");
    $status = $input["status"] ?? "pendiente";

    if ($id === "" || $name === "" || $date === "" || $time === "") {
        http_response_code(400);
        echo json_encode(["ok" => false, "error" => "Faltan datos para actualizar"]);
        exit;
    }

    if (!in_array($status, ["pendiente", "notificado", "realizada"], true)) {
        $status = "pendiente";
    }

    $stmt = $conexion->prepare(
        "UPDATE citas SET name = ?, date = ?, time = ?, phone = ?, notes = ?, status = ? WHERE id = ?"
    );
    $stmt->bind_param("sssssss", $name, $date, $time, $phone, $notes, $status, $id);

    if ($stmt->execute()) {
        echo json_encode(["ok" => true]);
    } else {
        http_response_code(500);
        echo json_encode(["ok" => false, "error" => "No se pudo actualizar la cita"]);
    }
    exit;
}

if ($method === "DELETE") {
    $id = trim($_GET["id"] ?? ($input["id"] ?? ""));
    if ($id === "") {
        http_response_code(400);
        echo json_encode(["ok" => false, "error" => "Falta el ID de la cita"]);
        exit;
    }

    $stmt = $conexion->prepare("DELETE FROM citas WHERE id = ?");
    $stmt->bind_param("s", $id);

    if ($stmt->execute()) {
        echo json_encode(["ok" => true]);
    } else {
        http_response_code(500);
        echo json_encode(["ok" => false, "error" => "No se pudo eliminar la cita"]);
    }
    exit;
}

http_response_code(405);
echo json_encode(["ok" => false, "error" => "Método no permitido"]);