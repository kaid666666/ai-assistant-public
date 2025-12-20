from pathlib import Path

from server_addresses import normalize_server_address, normalize_server_list, parse_server_address


def demo():
    assert parse_server_address(" LOCALHOST:11434 ")[0] == "localhost:11434"
    assert normalize_server_address("255.255.255.255:1") == "255.255.255.255:1"
    assert normalize_server_address("localhost:+1") is None
    assert normalize_server_address("localhost:1_2") is None
    assert normalize_server_address("256.0.0.1:1") is None
    assert normalize_server_address("bad/path:1") is None
    assert normalize_server_address("a" * 64 + ".com:1") is None
    assert normalize_server_list(None) == []
    assert normalize_server_list("localhost:11434") == []
    assert normalize_server_list(["LOCALHOST:11434", "localhost:11434", "bad"]) == ["localhost:11434"]
    checker = Path("check_servers.py").read_text(encoding="utf-8")
    assert '/api/tags' in checker
    assert 'ThreadPoolExecutor(max_workers=6)' in checker
    assert 'session.trust_env = False' in checker


if __name__ == "__main__":
    demo()
    print("server address checks ok")
