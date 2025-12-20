import json
from server_addresses import normalize_server_address

def extract_ips(json_file):
    # 读取 JSON 文件，指定 UTF-8 编码
    with open(json_file, 'r', encoding='utf-8') as f:
        data = json.load(f)

    if not isinstance(data, dict):
        data = {}
    
    # 获取所有合法 IP:端口 组合并排序
    ips = sorted({ip for ip in (normalize_server_address(key) for key in data.keys()) if ip})
    
    # 写入结果到文件，同样使用 UTF-8 编码
    with open('server_ips.txt', 'w', encoding='utf-8') as f:
        for ip in ips:
            f.write(f"{ip}\n")
    
    print(f"已提取 {len(ips)} 个服务器地址到 server_ips.txt")

if __name__ == "__main__":
    extract_ips('model_servers.txt')
