ALLOWED_HOST_CHARS = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-")


def parse_server_address(server):
    server = server.strip() if isinstance(server, str) else ""
    if not server or any(ch in server for ch in "/\\@#?[]") or any(ch.isspace() for ch in server):
        return None
    try:
        host, port_text = server.rsplit(":", 1)
        if not port_text.isascii() or not port_text.isdigit():
            return None
        port = int(port_text)
    except ValueError:
        return None
    host = host.strip().lower()
    labels = host.split(".")
    if (
        not host
        or len(host) > 253
        or ":" in host
        or any(ch not in ALLOWED_HOST_CHARS for ch in host)
        or any(not label or len(label) > 63 or label[0] == "-" or label[-1] == "-" for label in labels)
        or (len(labels) == 4 and all(label.isdigit() for label in labels) and any(int(label) > 255 for label in labels))
        or not 1 <= port <= 65535
    ):
        return None
    return f"{host}:{port}", host, port


def normalize_server_address(server):
    parsed = parse_server_address(server)
    return parsed[0] if parsed else None


def normalize_server_list(servers):
    if servers is None or isinstance(servers, str):
        return []
    try:
        servers = iter(servers)
    except TypeError:
        return []
    result = []
    seen = set()
    for server in servers:
        normalized = normalize_server_address(server)
        if normalized and normalized not in seen:
            result.append(normalized)
            seen.add(normalized)
    return result
